# CaterPro Acceptance Criteria

## Authentication and authorization

- AC-AUTH-01: A visitor can register/sign in without receiving an elevated role.
- AC-AUTH-02: Sign-in failure gives a safe, meaningful error and does not reveal account-sensitive details.
- AC-AUTH-03: Private API requests without a valid, unexpired, correctly signed JWT are rejected.
- AC-AUTH-04: Requests for another customer's or manager's resources are rejected.
- AC-AUTH-05: Customer requests cannot create Manager/Admin roles.
- AC-AUTH-06: Manager promotion works only through an Admin-authorized operation.
- AC-AUTH-07: Deactivated users cannot authenticate or perform role operations.

## Categories and packages

- AC-CAT-01: Admin can create and update a category.
- AC-CAT-02: A category cannot be used to publish a package unless its state permits it.
- AC-PKG-01: Manager can create and edit a package belonging to that manager.
- AC-PKG-02: Negative, zero, or non-numeric package prices are rejected.
- AC-PKG-03: Only Published packages appear as customer-bookable packages.
- AC-PKG-04: Archived packages cannot be selected for new bookings.
- AC-PKG-05: Package and menu updates do not mutate existing bookings.
- AC-PKG-06: Only an Admin can curate `isFeatured` for homepage highlights; Managers cannot set it, and leaving `published` clears it.

## Menus and packages

- AC-MENU-01: Manager menu changes validate all required fields.
- AC-MENU-02: A published package has a complete menu snapshot available at booking creation.
- AC-MENU-03: Package snapshot and menu snapshot are persisted in the booking and remain unchanged afterward.

## Booking creation

- AC-BOOK-01: An authenticated Customer can create a booking for a Published package.
- AC-BOOK-02: Guest count is required and must be a positive integer.
- AC-BOOK-03: The server rejects or ignores a client-supplied price and total.
- AC-BOOK-04: The server retrieves the package price and computes `price × guestCount`.
- AC-BOOK-05: The booking initial status is Pending and initial payment status is Unpaid.
- AC-BOOK-06: The booking stores package and menu snapshots.
- AC-BOOK-07: Booking creation cannot succeed if the package is inactive, unpublished, or missing.

## Acceptance, rejection, and cancellation

- AC-BOOK-08: Only an authorized manager can accept or reject Pending bookings.
- AC-BOOK-09: Acceptance changes Pending to Confirmed.
- AC-BOOK-10: Rejection changes Pending to Rejected.
- AC-BOOK-11: The Customer can cancel its own Pending booking.
- AC-BOOK-12: Customer cancellation of Confirmed or later bookings is rejected.
- AC-BOOK-13: Cancellation changes Pending to Cancelled and does not create a refund.
- AC-BOOK-14: Repeated stale accept/reject/cancel actions do not corrupt state.
- AC-BOOK-15: A Customer or assigned Manager can report an issue on their own booking (one Open report at a time); Admins can resolve/dismiss reports and cancel only active unpaid bookings, with audit records and notifications.

## Event workflow

- AC-EVT-01: Only Confirmed can transition to Preparation.
- AC-EVT-02: Only Preparation can transition to In Progress.
- AC-EVT-03: Only In Progress can transition to Completed.
- AC-EVT-04: Only the authorized manager can perform event transitions.
- AC-EVT-05: A terminal or unpaid status change cannot create a skipped transition.
- AC-EVT-06: Only Completed bookings become payment-eligible.

## Payments

- AC-PAY-01: A Customer can initiate payment only for its own Completed, Unpaid booking.
- AC-PAY-02: The server calculates or retrieves the gateway amount from the booking snapshot.
- AC-PAY-03: Client-supplied payment amount, status, or success value is ignored or rejected.
- AC-PAY-04: Browser redirect alone cannot mark the booking Paid.
- AC-PAY-05: A callback without valid gateway verification is rejected and leaves payment Unpaid.
- AC-PAY-06: Verified successful gateway confirmation atomically marks the booking Paid for the exact full amount.
- AC-PAY-07: Duplicate callbacks do not create duplicate charges or duplicate payment records.
- AC-PAY-08: Failed, cancelled, and abandoned payment sessions remain Unpaid.
- AC-PAY-09: Manager APIs cannot mark payment as Paid.

## Dashboards and analytics

- AC-CUST-01: Customer dashboard shows only the customer's own bookings.
- AC-MGR-02: Manager profile at `/dashboard/manager/profile` supports both business details/image and personal name/phone/profile image.
- AC-MGR-01: Manager dashboard shows only authorized manager resources.
- AC-ADM-01: Admin dashboard has aggregate or authorized administrative data.
- AC-ANA-01: Analytics are role-scoped and sourced from persisted server data.
- AC-ANA-02: Received revenue includes only gateway-verified Paid payments; refunded payments reduce net revenue once; pending, failed, and unverified payments never count as received revenue.
- AC-UI-01: Loading, empty, error, and success states are displayed appropriately.
- AC-UI-02: Lists and tables remain usable on mobile and desktop.

## AI, notifications, and public pages

- AC-AI-01: Gemini credentials are never sent to or present in client code.
- AC-AI-02: AI requests are authenticated and validated where private.
- AC-AI-03: AI cannot bypass authorization or execute booking/payment operations itself.
- AC-NOT-01: Status and business events trigger persistent notification records according to the event matrix in `docs/notifications.md`.
- AC-NOT-02: Notifications do not expose other users' private resources; all list/count/read/delete operations are user-scoped and foreign IDs return `NOTIFICATION_NOT_FOUND`.
- AC-NOT-03: Retried or concurrent notification event processing does not create duplicates for the same user and event key.
- AC-NOT-04: Notification read/unread states, unread count, read-all, deletion, and bell/dropdown/center UI work across sessions for Customer, Manager, and Admin roles.
- AC-NOT-05: Notification events are generated only from backend business events (or a verified payment integration point), never from frontend-only state.
- AC-NOT-06: No notification email provider is invented or configured without approved credentials; email delivery remains documented as deferred.
- AC-PUB-01: Public catalog pages expose only published package and public manager data.
- AC-PUB-02: Public pages do not expose customer, payment, or private booking data.

## Accessibility and responsiveness

- AC-A11Y-01: Core interactions are keyboard accessible.
- AC-A11Y-02: Forms expose labels, errors, and focus states.
- AC-A11Y-03: Icons used as controls have accessible names.
- AC-A11Y-04: Motion is disabled or reduced for users who request reduced motion.
- AC-A11Y-05: Layout works at mobile, tablet, and desktop breakpoints.

## API and architecture

- AC-API-01: REST endpoints use consistent success/error response structures.
- AC-API-02: Backend validation rejects malformed, unknown, and unsafe fields where appropriate.
- AC-API-03: Centralized error handling produces safe error messages.
- AC-API-04: Controller, service, repository, and route responsibilities follow the modular structure.

## Testing and deployment

- AC-TEST-01: Server unit/integration tests cover business transitions and payment verification.
- AC-TEST-02: Supertest verifies protected API authorization.
- AC-TEST-03: Playwright covers the key Customer, Manager, and Admin journeys.
- AC-DEP-01: Frontend deploys to Vercel with server environment variables excluded from client bundles.
- AC-DEP-02: Backend deploys to Render or Railway.
- AC-DEP-03: Production database is MongoDB Atlas.

