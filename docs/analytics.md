# CaterPro Dashboard Analytics

Dashboard analytics are read-only, role-scoped MongoDB aggregation pipelines
implemented in `server/src/modules/analytics/`. No analytics endpoint accepts a
client-supplied user ID, manager ID, date range, or metric expression: every
scope value comes from the authenticated account, and every amount is computed
inside MongoDB from persisted `bookings` and `payments` documents.

## 1. Endpoints and authorization

| Endpoint                        | Allowed role        | Data scope                                                      |
| ------------------------------- | ------------------- | --------------------------------------------------------------- |
| `GET /api/v1/analytics/customer` | Active Customer     | `customerId === authenticatedUser.id`                            |
| `GET /api/v1/analytics/manager`  | Active Manager      | `managerId === authenticatedUser.id`                             |
| `GET /api/v1/analytics/admin`    | Active Admin        | Platform aggregate (no per-customer identity)                    |

- Routes stack `requireAuth` and `requireRole(...)` before the controller
  (`analytics.routes.js`), so anonymous requests return `401 UNAUTHENTICATED`,
  wrong-role requests return `403 FORBIDDEN`, and inactive accounts are rejected
  by authentication/authorization middleware.
- `analytics-aggregation.test.js` verifies scoping and values against real
  in-memory MongoDB; `analytics-access.test.js` verifies route authorization
  and that repositories receive only the authenticated account's ID.
- All money values are returned as decimal strings (e.g. `"8000"` or
  `"0"`), never JSON floating point.

## 2. Payment state model

Each payment document carries exactly one `paymentStatus` (plus
`verification.verified` for Paid captures). Every analytics pipeline buckets
payments exactly once into one of four buckets:

| Bucket     | Statuses                                | Extra rule                     | Meaning                                  |
| ---------- | --------------------------------------- | ------------------------------ | ---------------------------------------- |
| `received` | `Paid`                                  | `verification.verified === true` | Verified funds actually held             |
| `refunded` | `Refunded`                              | —                              | Funds returned to the customer           |
| `pending`  | `Initiated`, `PendingVerification`       | —                              | Not yet settled                          |
| `failed`   | `Failed`, `Cancelled`, `Expired`         | —                              | Never collected                          |

Important consequences:

- A `Paid` payment that is not gateway-verified is **not** received revenue.
  It still appears in the raw `paymentStatusDistribution` on the Admin
  endpoint (labelled by its stored status), but is excluded from revenue.
- A refunded payment is **not** also counted as received; its status is
  `Refunded`, which removes it from the Paid bucket automatically.
- Unpaid bookings, pending payments, failed payments, and `completedBookingAmount`
  are never treated as received money.

## 3. Financial formulas

Shared building blocks live in `server/src/modules/analytics/payment-metrics.js`
so every endpoint uses the same definitions.

```text
received        = sum(amount) where paymentStatus = "Paid" and verification.verified = true
refunded        = sum(amount) where paymentStatus = "Refunded"
grossCollected  = received + refunded
netRevenue      = grossCollected - refunded = received
```

- `grossCollected` is every capture ever verified, including amounts later
  refunded.
- Refunds reduce revenue **exactly once** through `netRevenue = gross - refunded`.
  A refunded payment is never counted as received in the first place, so the
  refund is not subtracted twice.
- `totalRevenueReceived` (Manager/Admin) and `totalAmountPaid` (Customer) are
  both the **net** figure (`netRevenueReceived`). Manager responses also expose
  `netRevenueReceived` explicitly for clarity.
- `completedBookingAmount` is the contracted `totalAmount` of bookings with
  `bookingStatus = "Completed"`. It is a booking-value metric, not money
  received, and can include completed-but-unpaid events.
- `monthlyRevenue` groups verified Paid payments by `verifiedAt` (UTC month)
  and excludes refunds, pending, failed, and unverified records.

Worked example (from `analytics-aggregation.test.js`, `mgr-1`):

| Component                            | Amount (BDT) |
| ------------------------------------ | -----------: |
| Verified Paid (`received`)           |         8000 |
| Refunded                             |         2500 |
| `grossCollected` = 8000 + 2500       |        10500 |
| `netRevenue` = 10500 − 2500          |         8000 |
| Pending (`PendingVerification` + `Initiated`) |  4000 |
| Failed                               |         4000 |

## 4. Metric definitions by endpoint

### 4.1 Customer analytics

Response data (`getCustomerAnalytics(customerId)`):

- `totalBookings`: all bookings for the customer.
- `pendingRequests`: `bookingStatus === "Pending"`.
- `confirmedBookings`: `Confirmed`, `Preparation`, `In Progress`.
- `completedEvents`: `Completed`.
- `cancelledBookings`: `Cancelled`.
- `completedBookingAmount`: contracted total of the customer's Completed bookings.
- `totalAmountPaid`: net received amount (`netRevenueReceived`).
- `grossAmountCollected`: `received + refunded`.
- `totalAmountRefunded`: refunded amount.
- `paymentBreakdown`: `received`, `refunded`, `pending`, `failed` (each
  `{ count, amount }`) plus `total` payment count.
- `recentBookings`: newest 5 bookings by `createdAt`, `_id`, serialized with the
  booking serializer (never other customers' bookings).

All-time payment figures cover every payment for the customer regardless of
age; only the recent-booking list is limited.

### 4.2 Manager analytics

Response data (`getManagerAnalytics(managerId, now)`):

- `totalPackages`: packages owned by the manager with
  `publicationStatus !== "archived"` and `isActive !== false`.
- Booking metrics (scoped to `bookings.managerId = managerId`):
  `totalBookingRequests`, `confirmedBookings` (`Confirmed`), `completedEvents`
  (`Completed`), `completedEventsAwaitingPayment` (`Completed` + payment status
  `Unpaid`), and `completedBookingAmount`.
- Payment metrics (scoped to payments whose `managerId` matches **and** whose
  `bookingId` resolves to a booking owned by the same manager, via `$lookup`):
  - `successfulTransactions`: `{ count, amount }` verified Paid.
  - `refundedTransactions`: `{ count, amount }` Refunded.
  - `pendingPayments`: `{ count, amount }` Initiated/PendingVerification.
  - `failedTransactions`: `{ count, amount }` Failed/Cancelled/Expired.
  - `grossCollected`: received + refunded.
  - `totalRevenueReceived` / `netRevenueReceived`: gross − refunded.
  - `monthlyRevenue`: `[{ month: "YYYY-MM", amount }]` verified Paid grouped by
    `verifiedAt`.
- Booking breakdowns: `bookingTrends` (`[{ month, count }]` by `createdAt`),
  `bookingStatusDistribution` (`[{ status, count }]`), and `popularPackages`
  (top 5 by booking count, grouped by `packageSnapshot.name`).

Payments whose `managerId` points at a manager but whose booking belongs to a
different manager are excluded from that manager's revenue.

### 4.3 Admin analytics

Response data (`getAdminAnalytics(now)`):

- Totals: `totalCustomers` (`role: "customer"`), `totalManagers`
  (`role: "manager"`), `totalPackages` (all package documents), `totalBookings`,
  `completedEvents`, and `completedBookingAmount` (contracted value of
  Completed bookings).
- Platform payment metrics: `totalRevenueReceived` / `netRevenueReceived`,
  `grossCollected`, `successfulTransactions`, `refundedTransactions`,
  `pendingPayments`, `failedTransactions`.
- `paymentStatusDistribution`: `[{ status, count, amount }]` for every stored
  `paymentStatus` (raw status view; an unverified `Paid` record appears here
  with its stored status while still being excluded from revenue).
- Breakdowns: `monthlyRevenue` (verified Paid by `verifiedAt`),
  `bookingTrends` (bookings by `createdAt`), `bookingStatusDistribution`, and
  `popularPackages` (top 5 platform-wide).
- `recentActivity`: up to 10 recent admin audit log entries.
- No customer PII is included in aggregate responses.

## 5. Time windows

- Monthly series (`monthlyRevenue`, `bookingTrends`) use an **inclusive
  12-month window**: from `00:00:00.000 UTC` on the first day of the month 11
  months before "now" through the current moment. A record exactly on the lower
  boundary is included; one millisecond earlier is excluded.
- Month buckets use `$dateToString` with format `%Y-%m` and `timezone: "UTC"`.
- Revenue months use `verifiedAt`; booking trend months use `createdAt`.
- All-time totals (Customer/Manager/Admin payment summaries, booking counts) are
  not truncated by the monthly window.

## 6. Indexes

Analytics indexes are registered with `registerCollectionIndexes` and created
at startup by `initializeIndexes()`:

| Collection | Index name                     | Keys                                             | Supports                               |
| ---------- | ------------------------------ | ------------------------------------------------ | -------------------------------------- |
| `bookings` | `admin_booking_trends`         | `{ createdAt: -1, _id: -1 }`                     | Admin trend/status scan               |
| `bookings` | `customer_booking_status`      | `{ customerId: 1, bookingStatus: 1, createdAt: -1 }` | Customer booking facet             |
| `bookings` | `manager_booking_status` / `manager_booking_events` | `managerId`-prefixed            | Manager booking facets                 |
| `payments` | `customer_payment_revenue`     | `{ customerId: 1, paymentStatus: 1, verifiedAt: -1 }` | Customer payment summary/facets    |
| `payments` | `manager_payment_revenue`      | `{ managerId: 1, paymentStatus: 1, verifiedAt: -1 }`  | Manager payment summary/monthly    |
| `payments` | `admin_payment_revenue`        | `{ paymentStatus: 1, verifiedAt: -1, _id: -1 }`       | Admin payment distribution/monthly |
| `users`    | `admin_user_role_counts`       | `{ role: 1, createdAt: -1, _id: -1 }`                 | Admin role counts                  |

Every pipeline begins with an equality `$match` on the scoped ID where
applicable so MongoDB can use these indexes, then combines sub-pipelines in a
single `$facet`. See `docs/database-indexes.md` for the full index catalog.

## 7. Empty platform and failure behavior

- Aggregations on empty or missing data return zero counts, zero amounts
  (`"0"`), and empty arrays rather than throwing; this is covered by the
  "empty platform" tests.
- Repositories never load full collections into Node.js for metric math.
- Unexpected MongoDB failures surface through the centralized error handler as
  safe errors (e.g. `DATABASE_UNAVAILABLE`) without exposing query details.

## 8. Verification

Commands from `server/`:

```bash
npm run lint
npm test
```

Relevant test files:

- `tests/analytics-aggregation.test.js` — known seed dataset, exact monetary
  assertions, empty platform, boundaries, 12-month windows, refunds, unverified
  Paid exclusion, cross-manager isolation.
- `tests/analytics-access.test.js` — route-level 401/403 and role scoping.
- `tests/manager-analytics-repository.test.js` — manager repository behavior.
