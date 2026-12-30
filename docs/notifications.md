# CaterPro Notification System

Phase 20 implements persistent, database-backed in-app notifications generated
from real backend business events. Notifications are stored in the
`notifications` MongoDB collection, survive page reloads and sessions, and are
always scoped to the authenticated recipient.

## 1. API contract

All notification endpoints require `requireAuth` and an active account. The
caller's user ID is always taken from the verified JWT/session-backed user, never
from query, path, or body input. Ownership is enforced inside every repository
filter by including `userId`; a missing notification and another user's
notification both return `404 NOTIFICATION_NOT_FOUND`.

| Method   | Endpoint                                      | Purpose                                         | Success data                                                       |
| -------- | --------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------ |
| `GET`    | `/api/v1/notifications`                       | Own notification list                           | `data: Notification[]`, `meta` including `unreadCount`             |
| `GET`    | `/api/v1/notifications/unread-count`          | Own unread count for the bell badge             | `{ unreadCount }`                                                  |
| `PATCH`  | `/api/v1/notifications/:notificationId/read`  | Mark one owned notification read                | Updated notification `{ id, isRead: true, readAt, ... }`           |
| `PATCH`  | `/api/v1/notifications/read-all`              | Mark all own unread notifications read          | `{ modifiedCount }`                                                |
| `DELETE` | `/api/v1/notifications/:notificationId`       | Delete one owned notification                   | `{ id, deleted: true }`                                            |

`GET /api/v1/notifications` supports strict query filters: `page`, `limit`
(1–100), `isRead` (`true`/`false`), `type` (allowlisted event type), and
`resourceType` (`booking`, `payment`, `user`, `package`, `category`). Results
are sorted newest first (`createdAt: -1, _id: -1`). `meta.unreadCount` always
counts all unread notifications for the caller, independent of the current
filter. The previous `POST /api/v1/notifications/read-all` route is no longer
part of the contract.

## 2. Event matrix

Every notification is emitted from a server-side business service, never from
the frontend. Booking workflow notifications are written in the same MongoDB
transaction as the domain change. Administrative/audit workflows persist the
audit record first and write the notification best-effort so notification
failure never reverses a committed business action.

| Event type                 | Recipient                           | Backend trigger                                                                 | Related resource |
| -------------------------- | ----------------------------------- | ------------------------------------------------------------------------------- | ---------------- |
| `BOOKING_SUBMITTED`        | Customer                            | `createCustomerBooking` after booking insert (booking transaction)              | `booking`        |
| `BOOKING_REQUEST_RECEIVED` | Assigned Manager                    | `createCustomerBooking` after booking insert (booking transaction)              | `booking`        |
| `BOOKING_REQUEST_RECEIVED` | All active Admins                   | `createCustomerBooking` (platform oversight broadcast)                          | `booking`        |
| `BOOKING_CANCELLED`        | Customer, assigned Manager, Admins  | `cancelCustomerBooking` for Pending-only cancellation (booking transaction)     | `booking`        |
| `BOOKING_ACCEPTED`         | Customer                            | `decideManagerBooking` accept (booking transaction)                             | `booking`        |
| `BOOKING_REJECTED`         | Customer                            | `decideManagerBooking` reject (booking transaction)                             | `booking`        |
| `EVENT_PREPARATION`        | Customer                            | `progressManagerBooking` Confirmed → Preparation (booking transaction)          | `booking`        |
| `EVENT_IN_PROGRESS`        | Customer                            | `progressManagerBooking` Preparation → In Progress (booking transaction)        | `booking`        |
| `EVENT_COMPLETED`          | Customer                            | `progressManagerBooking` In Progress → Completed (booking transaction)          | `booking`        |
| `PAYMENT_SUCCESSFUL`       | Customer                            | `createPaymentOutcomeNotifications` after gateway-verified Paid outcome          | `payment`        |
| `PAYMENT_FAILED`           | Customer, Admins                    | `createPaymentOutcomeNotifications` after verified Failed outcome               | `payment`        |
| `PAYMENT_RECEIVED`         | Manager, Admins (for successful pay) | `createPaymentOutcomeNotifications` after gateway-verified Paid outcome         | `payment`        |
| `BOOKING_ISSUE_REPORTED`   | Admins                              | Customer/Manager issue report (`report*BookingIssue`) or `recordBookingInvestigation` | `booking`  |
| `BOOKING_ISSUE_RESOLVED`   | Reporting Customer/Manager          | `resolveAdminBookingIssue` resolves or dismisses an Open issue report           | `booking`        |
| `BOOKING_CANCELLED`        | Customer, assigned Manager          | `cancelAdminBooking` cancels an active unpaid booking (audit-backed, best-effort) | `booking`      |
| `PAYMENT_ISSUE_REPORTED`   | Admins                              | `recordPaymentInvestigation` when an Admin records a payment investigation note | `payment`        |
| `ACCOUNT_CREATED`          | Created Manager                     | `createManagerAccount` after authorized account creation                       | `user`           |
| `ACCOUNT_ROLE_CHANGED`     | Affected user                       | `changeUserRole` / `approveUserAsManager`                                       | `user`           |
| `ACCOUNT_STATUS_CHANGED`   | Affected user                       | `changeUserStatus`                                                              | `user`           |
| `PACKAGE_MODERATION`       | Owning Manager                      | `moderatePackageStatus` after an Admin changes package status                   | `package`        |
| `PACKAGE_UPDATED`          | Owning Manager                      | `editAdminPackage` after an Admin edits package content/featured state          | `package`        |

The server allowlists event types and related-resource types in
`server/src/modules/notifications/notification-types.js`; unknown values are
rejected.

### Payment and issue-reporting status

- SSLCommerz Sandbox payment initiation, server-verified callback/IPN handling,
  Customer/Manager payment history, and Admin transaction monitoring are
  implemented. `createPaymentOutcomeNotifications` emits `PAYMENT_SUCCESSFUL`,
  `PAYMENT_RECEIVED`, and `PAYMENT_FAILED` only after server-side verification.
  Refunds are not implemented and no Manager endpoint can mark a booking Paid.
- Customers and Managers can report an issue on their own booking
  (`POST /api/v1/bookings/:id/issues` and
  `POST /api/v1/manager/bookings/:id/issues`). One Open report is allowed per
  booking. Admins review reported issues in the booking detail view, resolve or
  dismiss them (`PATCH /api/v1/admin/bookings/:id/issue`), and may cancel
  active unpaid bookings (`PATCH /api/v1/admin/bookings/:id/cancel`) for
  policy/fraud reasons. Admins can also record internal investigation notes on
  bookings and payments; these emit `*_ISSUE_REPORTED` to Admins.

## 3. Duplicate prevention and retries

Each notification stores a server-generated `dedupeKey`. By default it is
derived deterministically from the event and related resource:

```text
<type>:<relatedResource.type>:<relatedResource.id>
```

Callers may supply an explicit `dedupeKey` (or `idempotencyKey`) for finer
scope. Before insert the service checks
`{ userId, dedupeKey }`; a MongoDB partial unique index
`notification_user_dedupe` on `{ userId: 1, dedupeKey: 1 }` with
`partialFilterExpression: { dedupeKey: { $type: "string" } }` guarantees no
duplicate even under concurrent retries. A duplicate-key error (`11000`) is
recovered by reading and returning the existing notification with
`duplicate: true` instead of failing or inserting twice.

Role broadcasts resolve active users by `{ role, status: { $ne: "inactive" } }`
and insert one deduped notification per recipient, so retries never multiply
notifications for any user. Transactional triggers pass their MongoDB session
through to the notification insert.

## 4. Frontend behavior

- Customer, Manager, and Admin dashboard shells render a shared notification
  bell with an unread-count badge and accessible trigger label.
- Opening the bell shows a popover of the latest notifications with unread
  indicators, mark-one-read controls, a mark-all-read action, loading/error/empty
  states, and a link to the full notification center.
- Notification centers for all three roles use a shared component with read-state
  and resource filters, pagination, mark-one-read, mark-all-read, delete with
  confirmation, loading/error/empty states, and deep links to the related
  booking/payment/package/account view appropriate to the role.
- Read/unread state and deletion invalidate all notification queries so the bell
  badge, popover, and center stay consistent.
- Freshness uses reliable periodic refetching (unread count every 30 seconds,
  open preview every 15 seconds, notification center every 30 seconds) plus
  React Query cache invalidation after mutations. WebSocket/SSE infrastructure
  is intentionally not required.

## 5. Email delivery decision

Email delivery was evaluated and is **not implemented** in Phase 20. No email
provider or sender credentials are configured or provided by the assignment,
and inventing sender credentials or sending from an unverified domain is not
acceptable. In-app notifications are reliable and persist across sessions
without an external dependency.

If email is approved later, implement a dedicated server-side email adapter
with its own provider-specific environment configuration and secrets (never
committed, never exposed to the browser), an opt-in/user-consent policy, and
outbox/retry semantics keyed by the same notification dedupe key. Email delivery
failures must be recorded without reversing or duplicating the domain event.

## 6. Tests

- `server/tests/notifications.test.js`: event creation, related-resource
  normalization, transactional session pass-through, explicit and default dedupe
  keys, pre-check and concurrent `11000` duplicate recovery, role broadcast
  resolution, unsupported type/resource rejection.
- `server/tests/notifications-repository.test.js`: user-scoped listing, filters,
  pagination meta, unread count, read/read-all updates, deletion, and ownership
  isolation.
- `server/tests/notifications-routes.test.js`: route contract, query validation,
  unread-count, `PATCH read-all`, per-notification read/delete, ownership 404s,
  invalid IDs, and absence of the old `POST read-all` route.
- `server/tests/payment-notifications.test.js`: successful/failed payment event
  emissions, manager inclusion rules, terminal-state guard, and retry keys.
- `server/tests/bookings.test.js` and
  `server/tests/manager-bookings.test.js`: transactional booking creation,
  cancellation, decision, and event-progress notification triggers.
- `server/tests/admin-manager-account.test.js` and
  `server/tests/packages-manager-service.test.js`: account moderation and package
  moderation notifications, including notification-failure isolation.
