# CaterPro Assumptions and Open Questions

## Source limitation

No separate CaterPro assignment specification was present in the workspace. The only requirements source was the master engineering instructions. Therefore, this phase has not silently inferred every missing assignment feature, metric, field, or page. Items below require confirmation before implementation.

## A. Quotation versus fixed-price booking

**Question:** Should the platform support quotations or negotiated packages, or is every package strictly fixed per person?

**Master instruction:** Fixed per-person package price; total = package price × guest count; no negotiated or partial payment.

**Assumption for implementation:** No quotation workflow, negotiation, or variable package quote is supported. Customers submit fixed-price bookings only.

**Blocking:** Yes for package/booking models and payment UX.

## B. Cancel after manager acceptance

**Question:** May Customers cancel a booking after it becomes Confirmed or later?

**Master instruction:** Customer may cancel only Pending.

**Assumption:** Customer cancellation is unavailable after manager acceptance.

**Blocking:** Yes for cancellation UI/API.

## C. Unavailable event dates

**Question:** How does the platform determine unavailable dates?

**Candidates:** manager-specific blocked calendar, capacity limits, package-specific blackout dates, first-come first-served date reservation, or no restriction.

**Assumption:** Basic future-date validation is required, but no date-blocking model is added until a rule is supplied.

**Blocking:** Yes for booking creation and availability UX.

## D. Multiple manager business profiles

**Question:** Can one authenticated Manager own multiple catering business profiles?

**Assumption:** One active business profile per Manager account.

**Blocking:** Yes for data ownership and package ownership.

## E. Manager becomes inactive

**Question:** What happens to published packages, pending bookings, confirmed events, and in-progress events when a Manager is deactivated?

**Assumption:** Deactivation blocks new actions and new bookings, prevents package changes, and preserves existing bookings unchanged. Automatic reassignment/cancellation is not implemented.

**Blocking:** Yes for account deactivation and event continuity.

## F. Failed or abandoned payment sessions

**Question:** Should the system permit retry, expire sessions, apply a timeout, or retain a Failed/Abandoned state?

**Master instruction:** Failed and abandoned sessions must not mark a booking paid.

**Assumption:** One retryable Payment Session record may exist per unpaid booking, with session expiry handled by provider/server time, and the booking remains Unpaid until verified success.

**Blocking:** Yes for the payment state model and retry UX.

## G. Refund handling

**Question:** Are refunds required, who can request/approve them, and how are gateway refunds reconciled?

**Assumption:** No refunds are implemented in Phase 01. Paid bookings are terminal absent a separate approved requirement.

**Blocking:** Yes for refund APIs and UI.

## H. Missing assignment fields

The separate assignment is likely to define fields and screens not present in the master instructions. Examples include:

- registration field requirements;
- manager profile fields;
- category fields;
- package fields and upload limits;
- menu item model;
- booking address/contact fields;
- user/booking search and filters;
- exact notification channels;
- exact AI capabilities;
- exact analytics metrics;
- pagination, sorting, and export requirements;
- acceptance test thresholds;
- performance targets;
- legal/privacy requirements.

**Decision:** Do not invent these details; confirm by supplying the complete assignment.

## I. Package approval

**Question:** Is package publication immediate for Managers, or must Admin approve it?

**Assumption:** Manager-managed package publication is immediate for active Managers, and no Admin approval step exists unless the assignment adds one.

**Blocking:** Yes for workflow and Manager/Admin UI.

## J. Customer cancellation after payment

**Question:** If an event is later cancelled after payment, is a refund or cancellation workflow required?

**Assumption:** No cancellation/refund workflow is available; this is unresolved and must not be implemented as an implied rule.

**Blocking:** Yes for paid booking workflow.

## K. Event date mutation

**Question:** May a Manager change an event date after Acceptance/Confirmation?

**Assumption:** Event date is immutable after booking creation unless a future approved feature explicitly adds controlled mutation.

**Blocking:** Yes for edit forms and rescheduling.

## L. Notifications

**Question:** Which channels are required: in-app, email, push, SMS, or webhook?

**Resolution for Phase 20:** Persistent, database-backed in-app notifications are
implemented for Customer, Manager, and Admin roles from real backend business
events, with unread counts, read/read-all, delete, bell/dropdown UI, and
notification-center pages. The event matrix and API contract are documented in
`docs/notifications.md`.

**Deferred channels:** Email, push, SMS, and webhooks are not implemented. No
email provider or sender credentials were supplied; inventing sender
credentials or sending from an unverified domain is not acceptable. Any future
email channel requires an approved provider, dedicated secure server-side
configuration, consent/retention policy, and outbox/retry semantics keyed by
the existing notification dedupe key. Push/SMS/webhook delivery is similarly
deferred until an approved provider is selected.

**Blocking:** No for the implemented in-app notification workflow; yes before
adding any external delivery channel.

## M. Role activation and promotion

**Question:** Can Admin deactivate an Admin or Manager, and can users request Manager status?

**Assumption:** Admin controls activation and promotion. A separate identity cannot promote itself.

**Blocking:** Yes for user management behavior.

## N. Security and compliance

**Question:** Are there exact password, MFA, session, retention, privacy, or regional compliance requirements?

**Assumption:** Minimum requirements are secure cookies, JWT verification, validation, least privilege, rate limiting, and secret protection.

**Blocking:** Confirm before production deployment.
