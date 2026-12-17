# CaterPro Business Rules

## 1. Roles and permissions

### Customer

- May register and manage its own profile.
- May browse published public packages.
- May create bookings.
- May view and cancel only its own eligible bookings.
- May initiate payment only for its own Completed booking.
- May not assign roles or change package, booking workflow, or payment status.

### Catering Manager

- May manage only its own packages, menus, profiles, and authorized bookings, unless the separate assignment defines a broader multi-profile model.
- May accept or reject Pending bookings.
- May advance Confirmed bookings through Preparation and In Progress to Completed.
- May not manually mark Paid.
- May not change a package price or booking amount after creation.
- Promotion or creation of a Manager account requires an authorized Admin action.

### Admin

- May manage catering categories and user accounts.
- May activate or deactivate users and promote approved users to Manager.
- May have aggregate analytics and operational oversight.
- May not mark a booking Paid based on UI action alone.
- Any refund authority is pending assignment clarification.

## 2. Account activation and deactivation

- A deactivated account may not authenticate or perform active role operations.
- Existing historical bookings remain available for authorized audit and read access.
- Deactivation must not delete, mutate, or falsely cancel historical records.
- Reactivation may restore access only if the account remains valid and role permissions are retained or separately reauthorized.
- Manager deactivation prevents creating or updating packages and processing bookings. Existing data remains preserved.
- Whether in-progress bookings are automatically cancelled or reassigned is an open decision.

## 3. Package publication

- Package price is fixed per person.
- A package must contain valid ownership, price, category, and menu/package content before publication.
- Package status must use explicit lifecycle values, at minimum Draft and Published.
- Only Published packages are selectable by customers.
- Archived packages cannot be selected for new bookings.
- Updating or archiving a package does not rewrite existing booking snapshots or amounts.
- Package publication by an inactive manager or with invalid category/menu data is prohibited.

## 4. Booking creation

- A booking is created by an authenticated Customer.
- Customer identity is derived from the verified authenticated session, not an untrusted request field.
- Package identity is supplied explicitly and resolved to a package owned and published by an active manager.
- Guest count is a positive integer within assignment-defined limits.
- Backend retrieves the package price from MongoDB.
- Backend calculates `totalAmount = packagePrice × guestCount`.
- The booking stores:
  - customer and manager identifiers;
  - package snapshot;
  - menu snapshot;
  - guest count;
  - event date and location/contact details required by the assignment;
  - authoritative total amount;
  - initial Pending status;
  - unpaid payment state.
- Client-supplied price, total, role, manager, and payment status are ignored or rejected.

## 5. Booking acceptance and rejection

- Only Pending bookings may be accepted or rejected.
- The owning/authorized manager performs acceptance or rejection.
- Acceptance atomically changes the status to Confirmed.
- Rejection atomically changes the status to Rejected and closes the booking workflow.
- Each decision records the Manager, timestamp, optional reason, and append-only status history entry.
- Acceptance and rejection create an in-app notification for the Customer in the same transaction.
- Acceptance must not establish or change payment status.
- Event completion records `paymentEligibleAt`; payment status remains `Unpaid` until a verified gateway confirmation.
- Each event progression records a timestamp and Manager audit entry, and notifies the Customer transactionally.
- A stale or duplicate action must not create inconsistent transitions.

## 6. Booking cancellation

- A Customer may cancel only its own Pending booking.
- Cancellation is not available after acceptance/Confirmation under the supplied master instructions.
- An Admin or Manager cancellation authority after acceptance is not defined and must not be added until specified.
- Cancellation changes the status to Cancelled and is terminal.
- Cancelling a Pending booking must not process a refund because no eligible full payment should exist.

## 7. Event status transitions

Allowed sequence:

```text
Confirmed -> Preparation -> In Progress -> Completed
```

Rules:

- Only the authorized manager of the booking may advance or record the transition.
- All transitions are validated against the current status.
- Backward transitions are not allowed unless an explicit assignment rule introduces a controlled exception.
- Confirmed is the state established by manager acceptance.
- Preparation and In Progress are operational states.
- Completed makes full payment eligible.
- Rejected and Cancelled are terminal statuses.
- A booking cannot become Completed from Pending, Rejected, or Cancelled.
- Event date changes after Confirmation require a separate authorization/validation rule; none is defined in the current source.

## 8. Payment eligibility

- The booking must belong to the authenticated Customer.
- The booking status must be Completed.
- The booking payment status must be Unpaid.
- Payment amount must equal the persisted historical `totalAmount`.
- Only one active full-payment session may exist per booking.
- Partial, advance, negotiated, and free-form payment amounts are prohibited.
- The Manager cannot change payment status.

## 9. Payment verification

- The server creates the SSLCommerz payment session using a server-side verified amount.
- Browser success/failure/cancel redirects are UI signals only.
- Gateway callback or webhook authenticity and transaction validation must be verified server-side.
- Payment status becomes Paid only after verification succeeds.
- Verification must confirm:
  - transaction reference;
  - paid amount equals booking amount;
  - currency is approved;
  - booking identity;
  - booking Completed and unpaid;
  - gateway success state;
  - callback signature/source authenticity required by SSLCommerz.
- Duplicate callbacks must be idempotent.
- Failed, cancelled, expired, or abandoned sessions remain Unpaid.
- A verified gateway failure must not create a paid booking.

## 10. Refund handling

- No refund rule is supplied in the master instructions.
- Refund capability is prohibited from implementation unless a later assignment or approved requirement defines eligibility, originator, approval, gateway flow, and ledger behavior.
- No automatic refund follows cancellation or rejection because no full paid state can normally exist.

## 11. Historical snapshots

- Every booking stores its package snapshot and menu snapshot at creation.
- Package name, price, description, and menu entries in an existing booking remain unchanged by package or menu updates.
- Historical snapshot data must be immutable after booking creation.
- The booking total is calculated once and stored for financial consistency.
- Archiving or deletion of a package must not delete or alter historical bookings.
- Booking totals are calculated in BDT minor units using integer arithmetic and persisted as exact Decimal128 values.
- Booking creation reads the package and inserts the booking in a MongoDB transaction; deployment and transaction tests require a replica set.

## 12. Date availability

- The master instructions do not define whether availability is first-come-first-served, date-blocked, or assigned to a manager calendar.
- Unavailability must not be assumed or silently invented.
- A Pending booking is a request for manager review, not a reservation. The implementation does not claim that a date is available or block other requests for that date.
- Until clarified, the system must:
  - validate event date format and future-date rules;
  - prevent obvious conflicting creation logic if a manager availability model is later supplied;
  - not claim a booking is accepted until its manager explicitly accepts it.

## 13. Multiple manager business profiles

- The master instructions do not state whether a manager may own multiple business profiles.
- Default implementation assumption: one active business profile per Manager account.
- A separate requirement is needed before supporting multiple profiles.

## 14. Refund and payment edge-state matrix

| State | Booking status | Payment status | Allowed behavior |
|---|---|---|---|
| Pending | Pending | Unpaid | Customer cancellation; manager accept/reject |
| Confirmed | Confirmed | Unpaid | Event workflow |
| Preparation | Preparation | Unpaid | Event workflow |
| In Progress | In Progress | Unpaid | Event workflow |
| Completed, unpaid | Completed | Unpaid | Customer can initiate full payment |
| Completed, paid | Completed | Paid | Gateway-confirmed full payment |
| Cancelled | Cancelled | Unpaid | Terminal |
| Rejected | Rejected | Unpaid | Terminal |

