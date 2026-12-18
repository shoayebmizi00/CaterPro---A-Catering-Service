# CaterPro Data Integrity

## 1. BSON and monetary consistency

- Use `Decimal128` for package prices, booking totals, payment amounts, and snapshots.
- Never use JavaScript binary floating-point values for money.
- JavaScript must convert strings or approved decimal representations to `Decimal128` server-side.
- Use `Int32` for guest and item counts.
- Use `Date` for all temporal values.
- Reject out-of-range, negative, infinite, and non-numeric money values.
- Currency must match in package, booking, and payment records.

## 2. Booking invariants

The service must enforce:

```text
booking.pricePerPersonSnapshot == packageSnapshot.pricePerPerson
booking.totalAmount == booking.pricePerPersonSnapshot * guestCount
booking.currency == packageSnapshot.currency
booking.packageSnapshot.menuItems == package menu snapshot at creation
booking.customerId == authenticated customer
booking.managerId == package.managerId
booking.bookingStatus == Pending
booking.paymentStatus == Unpaid
```

The package snapshot and menu snapshot are immutable after booking creation.

The package reference may remain for analytics, but the snapshot is authoritative for historical display and amount.

## 3. Package invariants

- `managerId` must refer to an active Manager.
- `categoryId` must refer to an active category.
- Public discovery treats a package as active only while its publication status
  is `published` and both referenced records remain active. Listing queries
  constrain these references in MongoDB; detail requests return not-found for
  unavailable references.
- Category deletion is a soft deactivation. Categories are never physically
  removed while package references or historical records may exist.
- `pricePerPerson` must be greater than zero.
- `minGuestCount` must be a positive integer.
- if `maxGuestCount` exists, it must be greater than or equal to `minGuestCount`.
- `publicationStatus` must be one of `draft`, `published`, or `archived`.
- only Published packages may be booked.
- package updates must not update existing booking snapshots.

## 4. Status transition invariants

### Booking

```text
Pending -> Confirmed
Pending -> Rejected
Pending -> Cancelled
Confirmed -> Preparation
Preparation -> In Progress
In Progress -> Completed
```

Atomic updates must include the expected current status:

```javascript
{
  _id: bookingId,
  bookingStatus: "Pending"
}
```

The update must set only the approved next status and timestamp.

Terminal states `Rejected` and `Cancelled` do not accept transitions.

### Payment

The gateway callback must:

1. locate the payment by unique server transaction ID or verified gateway reference;
2. verify the callback;
3. validate amount/currency;
4. load the booking;
5. verify `bookingStatus == Completed`;
6. verify `paymentStatus == Unpaid` or a retryable pending state;
7. atomically set payment and booking to Paid.

The update should use an expected-state predicate to avoid races.

## 5. Payment invariants

- A payment amount must equal `booking.totalAmount`.
- Currency must match.
- Only the gateway verification service may set Paid.
- The booking and payment update must be a transaction or use a compensating reconciliation mechanism.
- Browser redirect state is never accepted.
- Callback replay is idempotent.
- Payment records use unique server transaction IDs.
- Only a single verified Paid payment record may exist for a booking.
- Partial, advance, and free-form amounts are invalid.

## 6. Unique and partial constraints

Recommended application constraints:

- unique category slug;
- unique package `slug`, or unique compound `managerId + slug`;
- unique BetterAuth email;
- unique BetterAuth session token;
- unique BetterAuth provider/account pair;
- unique payment `transactionId`;
- partial unique gateway reference;
- partial or compound unique active booking payment reference.

MongoDB unique constraints only cover concurrent writes. Application validation remains necessary for status and snapshot correctness.

## 7. Transactions

Use MongoDB transactions for multi-document operations including:

- booking creation plus rate availability reservation if availability is approved;
- manager acceptance plus status history/notification;
- event transitions plus status history/notification;
- verified payment plus payment and booking updates;
- cancellation plus status history/notification.

Each transaction must include:

- short timeout;
- majority write concern;
- bounded retry logic;
- idempotency key or expected-state predicate;
- no external provider call inside the transaction.

The MongoDB adapter for BetterAuth enables transactions when passed a `MongoClient` connected to a replica set. CaterPro's application database operations must use the same replica-set topology.

For standalone MongoDB, external provider calls must use reconciliation records and compensating state checks because MongoDB transactions are unavailable.

## 8. Concurrency control

### Optimistic state update

Use `updateOne` with a current-state predicate and compare values.

If `modifiedCount !== 1`, return a conflict or verify whether the operation is an idempotent duplicate.

### Duplicate booking creation

Until date availability is defined, use a client-generated idempotency key stored in a unique application field if approved. Otherwise protect payment and transition actions with MongoDB uniqueness and state predicates.

### Duplicate callback

Use the unique transaction ID and gateway reference to prevent duplicate processing.

Repeated verified callbacks must return the same successful result without creating duplicate payment or booking updates.

## 9. Collection validation

Use JSON Schema validators for application collections.

Validators should require:

- required `_id`;
- required ownership references;
- enum status values;
- valid string lengths;
- Decimal128 money or convert through service;
- Date types;
- arrays with bounded item counts.

Use `validationLevel: "strict"` for new application writes. For migration, use `validationLevel: "moderate"` only after the legacy data compatibility plan is reviewed.

Validation is a defense-in-depth layer and not a replacement for Zod and service-layer rules.

## 10. NoSQL injection prevention

- never pass raw user input as a MongoDB operator;
- validate ObjectId and string types;
- sanitize field names used for sorting;
- use allowlists for sort keys and filter enums;
- reject keys beginning with `$` where user-controlled;
- use parameterized/structured repository queries;
- never use object spread of unvalidated request bodies.

## 11. Archival and deletion

### Public contact and newsletter records

- Contact messages contain personal information and must be readable only by Admins.
- Store message content as plain text, validate lengths, and do not log it.
- Newsletter subscriptions require explicit consent; store the consent timestamp and version.
- Do not send campaigns from the subscription endpoint.
- Do not configure TTL deletion until a retention policy is approved.

### Categories

- set `isActive: false`;
- do not delete categories referenced by historical packages.

### Packages

- set `publicationStatus: archived`;
- do not delete packages referenced by bookings.
- historical package snapshots remain in bookings.

### Users

- set `status: inactive`;
- do not delete users with historical bookings or packages.
- prevent hard deletion of role owners.
- schedule lawful account deletion only under a separate privacy requirement.

### Sessions

- expire or delete through BetterAuth.
- optional TTL for expired records.

### Verifications

- expire/delete by TTL or BetterAuth cleanup.

### Notifications

- soft retention is preferred.
- TTL requires an approved retention period.

### Payments

- never delete paid or reconciliation records.
- failed/abandoned records may be archived by retention policy after an approved period.

### Audit logs

The implementation records append-only audit entries in the `auditLogs`
collection for privileged and financial operations. This collection was not
listed in the assignment but is needed for data integrity and accountability.

Recorded actions:

| Action | Written when |
| --- | --- |
| `USER_ROLE_CHANGED` | Admin changes an account role (transactional; protects the last active Admin) |
| `USER_STATUS_CHANGED` | Admin activates or deactivates an account |
| `MANAGER_ACCOUNT_APPROVED` | Admin promotes an existing Customer to Manager |
| `MANAGER_ACCOUNT_CREATED` | Admin creates an authorized Manager account |
| `CATEGORY_CREATED` / `CATEGORY_UPDATED` / `CATEGORY_DEACTIVATED` | Admin category changes |
| `PACKAGE_MODERATION_CHANGED` | Admin changes package moderation or visibility |
| `BOOKING_INVESTIGATION_RECORDED` | Admin records a booking investigation note |
| `PAYMENT_INVESTIGATION_RECORDED` | Admin records a transaction investigation note |

Each entry stores `actorId`, `action`, `resourceType`, `resourceId`, `details`,
and `createdAt`, is never updated or deleted by the API, and is surfaced on the
admin Overview as recent activity. Investigation notes append to this trail;
they never mutate booking or payment status.

## 12. Reconciliation

Payment reconciliation should compare:

- paid bookings;
- successful payment records;
- gateway transaction references;
- amount and currency;
- callback verification status.

Discrepancies produce an operational alert and remain unresolved until manually or automatically reconciled. The system must not silently mark Paid from an unverified redirect.

## 13. Migration strategy

Recommended migration stages:

1. configure BetterAuth custom model names;
2. verify adapter-created indexes;
3. create application collections;
4. apply JSON Schema validators;
5. create indexes;
6. seed controlled development/test data;
7. backfill or migrate existing data before production use;
8. validate counts and invariants;
9. enforce strict validation.

