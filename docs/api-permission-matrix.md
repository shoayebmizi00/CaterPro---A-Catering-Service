# CaterPro API Permission Matrix

Legend:

- **Public**: no authentication.
- **Self**: authenticated user, current resource owner only.
- **Own manager**: authenticated Manager, resource manager ID must match.
- **Admin**: active Admin.
- **Gateway**: SSLCommerz server callback; provider verification required.
- **Read-only**: no state mutation.
- Every authenticated request also requires valid JWT signature, issuer, audience, expiration, and active current user status.

| Method     | Endpoint                                                        |      Public |             Customer |               Manager |                Admin | Ownership / special restriction                                            |
| ---------- | --------------------------------------------------------------- | ----------: | -------------------: | --------------------: | -------------------: | ------------------------------------------------------------------- |
| BetterAuth | `/api/auth/sign-up/email`                                       |         Yes |                  n/a |                   n/a |                  n/a | Customer role only; role cannot be set                                     |
| BetterAuth | `/api/auth/sign-in/email`                                       |         Yes |                  n/a |                   n/a |                  n/a | Rate limited                                                               |
| BetterAuth | `/api/auth/sign-in/social`                                      |         Yes |                  n/a |                   n/a |                  n/a | Google; verified provider email required                                   |
| BetterAuth | `/api/auth/sign-out`                                            |     Session |              Session |               Session |              Session | Current BetterAuth session                                                 |
| BetterAuth | `/api/auth/get-session`                                         |     Session |              Session |               Session |              Session | Current session only                                                       |
| BetterAuth | `/api/auth/token`                                               |     Session |              Session |               Session |              Session | JWT token issued from valid BetterAuth session                             |
| BetterAuth | `/api/auth/jwks`                                                |         Yes |                  Yes |                   Yes |                  Yes | Public verification keys only                                              |
| BetterAuth | `/api/auth/request-password-reset`                              |         Yes |                  n/a |                   n/a |                  n/a | Rate limited; BetterAuth-native                                            |
| BetterAuth | `/api/auth/reset-password`                                      | Reset token |                  n/a |                   n/a |                  n/a | BetterAuth-native token and password validation                            |
| GET        | `/api/v1/auth/me`                                               |          No |                 Self |                  Self |                 Self | Verified JWT; role/status loaded from MongoDB                              |
| GET        | `/api/v1/profiles/me`                                           |          No |                 Self |                  Self |                 Self | Own profile                                                                |
| PATCH      | `/api/v1/profiles/me`                                           |          No |                 Self |                  Self |                 Self | Safe profile fields only                                                   |
| POST       | `/api/v1/profiles/me/image`                                     |          No |                 Self |                  Self |                 Self | Signature-validated image; server-side Cloudinary/ImgBB upload             |
| GET        | `/api/v1/categories`                                            |         Yes |                  Yes |                   Yes |                  Yes | Public callers see active categories; inactive filter is Admin-only        |
| GET        | `/api/v1/categories/:categoryId`                                |         Yes |                  Yes |                   Yes |                  Yes | Public callers see active category                                         |
| POST       | `/api/v1/categories`                                            |          No |                   No |                    No |                Admin | Admin only                                                                 |
| PATCH      | `/api/v1/categories/:categoryId`                                |          No |                   No |                    No |                Admin | Admin only; safe field allowlist                                           |
| DELETE     | `/api/v1/categories/:categoryId`                                |          No |                   No |                    No |                Admin | Admin only; soft-deactivates                                               |
| GET        | `/api/v1/packages`                                              |         Yes |                  Yes |                   Yes |                  Yes | Published with active category and manager                                 |
| GET        | `/api/v1/packages/featured`                                     |         Yes |                  Yes |                   Yes |                  Yes | Featured published packages with active references                         |
| GET        | `/api/v1/packages/:packageId`                                   |         Yes |                  Yes |                   Yes |                  Yes | Published with active category and manager                                 |
| POST       | `/api/v1/contact`                                               |         Yes |                  Yes |                   Yes |                  Yes | Strictly validated; rate limited; Admin review                             |
| POST       | `/api/v1/newsletter`                                            |         Yes |                  Yes |                   Yes |                  Yes | Explicit consent; rate limited; stores subscription only                   |
| GET        | `/api/v1/admin/contact-messages`                                |          No |                   No |                    No |                Admin | Paginated; message content is private                                      |
| PATCH      | `/api/v1/admin/contact-messages/:messageId/status`              |          No |                   No |                    No |                Admin | Admin review state only                                                    |
| GET        | `/api/v1/admin/newsletter-subscriptions`                        |          No |                   No |                    No |                Admin | Paginated subscriber information                                           |
| PATCH      | `/api/v1/admin/newsletter-subscriptions/:subscriptionId/status` |          No |                   No |                    No |                Admin | Admin may activate or mark a subscription unsubscribed                     |
| POST       | `/api/v1/manager/packages`                                      |          No |                   No |                   Own |                   No | Manager ID from auth                                                       |
| GET        | `/api/v1/manager/packages`                                      |          No |                   No |                   Own |                   No | Manager ID from auth                                                       |
| PATCH      | `/api/v1/manager/packages/:packageId`                           |          No |                   No |                   Own |                   No | Manager ownership                                                          |
| GET        | `/api/v1/manager/packages/:packageId`                           |          No |                   No |                   Own |                   No | Owner-filtered package detail                                              |
| PATCH      | `/api/v1/manager/packages/:packageId/status`                    |          No |                   No |                   Own |                   No | Publish/draft/archive lifecycle rules                                      |
| DELETE     | `/api/v1/manager/packages/:packageId`                           |          No |                   No |                   Own |                   No | Soft-archive only                                                          |
| POST       | `/api/v1/manager/packages/uploads`                              |          No |                   No |                   Own |                   No | Verified image signature; manager-scoped Cloudinary/ImgBB ownership record |
| DELETE     | `/api/v1/manager/packages/uploads`                              |          No |                   No |                   Own |                   No | Deletes only unreferenced assets uploaded by current manager               |
| GET        | `/api/v1/admin/packages`                                        |          No |                   No |                    No |                Admin | Paginated moderation list across managers                                  |
| PATCH      | `/api/v1/admin/packages/:packageId`                             |          No |                   No |                    No |                Admin | Edits content and Admin-only `isFeatured`; preserves snapshots/status      |
| PATCH      | `/api/v1/admin/packages/:packageId/status`                      |          No |                   No |                    No |                Admin | Separate moderation endpoint; publication completeness enforced            |
| POST       | `/api/v1/admin/packages/:packageId/uploads`                     |          No |                   No |                    No |                Admin | Upload image under the package owner's asset scope                         |
| DELETE     | `/api/v1/admin/packages/:packageId/uploads`                     |          No |                   No |                    No |                Admin | Removes only unreferenced assets under the package owner's scope           |
| POST       | `/api/v1/bookings`                                              |          No |             Customer |                    No |                   No | Customer from auth; package price and manager from DB                      |
| GET        | `/api/v1/bookings/my`                                           |          No |                  Own |                    No |                   No | Customer ID from auth; paginated                                           |
| GET        | `/api/v1/bookings/:id`                                          |          No |                  Own |                    No |                   No | Customer owner only; other owners receive not found                        |
| PATCH      | `/api/v1/bookings/:id/cancel`                                   |          No |     Own Pending only |                    No |                   No | Atomic Pending-only cancellation                                           |
| POST       | `/api/v1/bookings/:id/issues`                                   |          No |              Own only |                    No |                   No | Reports an issue; one Open report per booking; notifies Admins             |
| GET        | `/api/v1/manager/bookings`                                      |          No |                   No |                   Own |                   No | Manager ID from auth; paginated                                            |
| GET        | `/api/v1/manager/bookings/:id`                                  |          No |                   No |                   Own |                   No | Assigned Manager only; includes customer event details                     |
| POST       | `/api/v1/manager/bookings/:id/issues`                           |          No |                   No |              Own only |                   No | Reports an issue; one Open report per booking; notifies Admins             |
| PATCH      | `/api/v1/manager/bookings/:id/decision`                         |          No |                   No |      Own Pending only |                   No | Atomic accept/reject and Customer notification                             |
| GET        | `/api/v1/manager/events`                                        |          No |                   No |                   Own |                   No | Confirmed, in-progress, or completed assigned events                       |
| GET        | `/api/v1/manager/payments`                                      |          No |                   No |                   Own |                   No | Read-only transactions joined to manager-owned bookings                    |
| GET        | `/api/v1/manager/business-profile`                              |          No |                   No |                   Own |                   No | Own business profile only                                                  |
| PATCH      | `/api/v1/manager/business-profile`                              |          No |                   No |                   Own |                   No | Strict business-field allowlist; role/status excluded                      |
| POST       | `/api/v1/manager/business-profile/image`                        |          No |                   No |                   Own |                   No | Server-validated image upload; manager profile only                        |
| PATCH      | `/api/v1/bookings/:id/status`                                   |          No |                   No |           Own booking |                   No | Next event transition only; completion remains Unpaid                      |
| GET        | `/api/v1/admin/bookings`                                        |          No |                   No |                    No |                Admin | Platform-wide search/filter incl. `issueStatus` and date range             |
| GET        | `/api/v1/admin/bookings/:id`                                    |          No |                   No |                    No |                Admin | Full booking, payment, and issue-report details                            |
| POST       | `/api/v1/admin/bookings/:id/investigations`                     |          No |                   No |                    No |                Admin | Audit note only; does not change booking/payment status                    |
| PATCH      | `/api/v1/admin/bookings/:id/issue`                              |          No |                   No |                    No |                Admin | Resolves/dismisses an Open issue report; notifies reporter                  |
| PATCH      | `/api/v1/admin/bookings/:id/cancel`                             |          No |                   No |                    No |                Admin | Cancels active unpaid bookings only; notifies customer and manager          |
| POST       | `/api/v1/bookings/:bookingId/payment-session`                   |          No | Own Completed/Unpaid |                    No |                   No | Full amount only                                                           |
| POST       | `/api/v1/payments/sslcommerz/callback`                          |     Gateway |              Gateway |               Gateway |              Gateway | Provider validation; idempotent                                            |
| GET        | `/api/v1/payments`                                              |          No |                  Own |                    No |                   No | Customer-owned payment history; sanitized records                          |
| GET        | `/api/v1/payments/:paymentId`                                   |          No |                  Own | Booking owner manager | Read-only authorized | Related booking ownership                                                  |
| GET        | `/api/v1/payments/:paymentId/verification`                      |          No |                  Own |           Status only |            Read-only | No mutation; restrict verification detail                                  |
| GET        | `/api/v1/notifications`                                         |          No |                  Own |                   Own |                  Own | User ID from auth                                                          |
| GET        | `/api/v1/notifications/unread-count`                            |          No |                  Own |                   Own |                  Own | Own unread count from auth                                                 |
| PATCH      | `/api/v1/notifications/:notificationId/read`                    |          No |                  Own |                   Own |                  Own | Notification owner                                                         |
| PATCH      | `/api/v1/notifications/read-all`                                |          No |                  Own |                   Own |                  Own | Only current user's unread notifications; POST is not supported            |
| DELETE     | `/api/v1/notifications/:notificationId`                         |          No |                  Own |                   Own |                  Own | Notification owner; missing/foreign returns 404                            |
| GET        | `/api/v1/analytics/customer`                                    |          No |                  Own |                    No |                   No | Customer scoped                                                            |
| GET        | `/api/v1/analytics/manager`                                     |          No |                   No |                   Own |                   No | Manager scoped                                                             |
| GET        | `/api/v1/analytics/admin`                                       |          No |                   No |                    No |                Admin | Aggregate read-only                                                        |
| POST       | `/api/v1/ai/recommendations`                                    |          No |                   No |                    No |             Customer | Customer-only; public published package data only; no mutation             |
| POST       | `/api/v1/admin/users`                                           |          No |                   No |                    No |                Admin | Creates an authorized Manager account; no public registration              |
| POST       | `/api/v1/admin/users/:userId/manager-approval`                  |          No |                   No |                    No |                Admin | Customer → Manager promotion requires Admin                                |
| PATCH      | `/api/v1/admin/users/:userId/status`                            |          No |                   No |                    No |                Admin | Admin activation/deactivation                                              |
| PATCH      | `/api/v1/admin/users/:userId/role`                              |          No |                   No |                    No |                Admin | May assign customer/manager/admin; last active Admin is protected          |
| GET        | `/api/v1/admin/users`                                           |          No |                   No |                    No |                Admin | Safe fields only                                                           |
| GET        | `/api/v1/admin/users/:userId`                                   |          No |                   No |                    No |                Admin | Safe fields only                                                           |
| POST       | `/api/v1/uploads/signature`                                     |          No |                   No |            Own folder |                Admin | Optional; resource/prefix allowlist                                        |

## Forbidden operations

No role may:

- set booking `paymentStatus` to Paid through a standard API;
- provide authoritative package price or total amount;
- provide another user's `customerId` or `managerId` to gain access;
- access another Customer's booking or notification;
- cause a browser redirect to mark a payment successful;
- perform refund operations until refund policy and authorization are approved.
