# CaterPro REST API Contract

## 1. Contract status and scope

This is the approved API contract for the currently approved requirements.
Authentication, public category/package discovery, manager package/menu
management, Cloudinary-preferred package image uploads (with optional ImgBB
fallback), Admin package moderation, and
contact/newsletter intake, Customer booking workflows, profiles, reviews and
featured testimonials, notifications, payment-history reads, role-scoped
dashboard analytics, and the AI catering assistant are implemented. Provider
checkout/callback contracts that do not yet have implemented endpoints are
marked as contracts only on their individual entries; the payment gateway is
not connected.
Assignment-specific fields not established by Phase 01 are marked as
provisional and must be confirmed before implementation.

## 2. Base URL and versioning

- Business API base path: `/api/v1`
- Authentication handler: `/api/auth/*` (BetterAuth-managed, outside the business API envelope)
- Production transport: HTTPS only.
- Content type: `application/json; charset=utf-8`, except gateway callback body requirements and multipart upload workflows.
- IDs: MongoDB ObjectIds are 24-character hex strings; BetterAuth user IDs are opaque strings.
- Dates: ISO-8601 UTC strings.
- Money: decimal strings in API JSON, e.g. `"462500.00"`; never JSON floating point.

## 3. Response envelope

Every `/api/v1` success response uses:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {},
  "meta": {}
}
```

Paginated `meta`:

```json
{
  "success": true,
  "message": "Packages retrieved",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3,
    "hasNextPage": true,
    "hasPreviousPage": false
  }
}
```

Every `/api/v1` error response uses:

```json
{
  "success": false,
  "message": "The request contains invalid fields.",
  "errors": [
    {
      "code": "VALIDATION_ERROR",
      "field": "guestCount",
      "message": "Guest count must be a positive integer."
    }
  ]
}
```

`errors` is always an array. It may be empty for an error without field details. Internal exceptions, stack traces, credentials, gateway secrets, and database query details are never returned.

BetterAuth endpoints retain BetterAuth's own documented response semantics; they are not rewritten to the CaterPro envelope.

## 4. Authentication integration

BetterAuth owns sign-up, sign-in, sign-out, session, password reset, and token issuance under `/api/auth/*`.

- Browser session: secure HttpOnly BetterAuth cookie.
- Express business APIs: `Authorization: Bearer <BetterAuth JWT plugin token>`.
- Express verifies JWT signature via the BetterAuth JWKS, expiry, issuer, audience, and subject.
- Express loads current role and account status from MongoDB.
- Auth routes must be rate-limited according to BetterAuth/Express configuration.
- Customers cannot set role or account status at sign-up.

### BetterAuth operations (owned by BetterAuth; not `/api/v1`)

| Method / URL                            | Auth                 | Request body                                                                                               | Response                                                    | Validation / errors                                                                                                                        |
| --------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| POST `/api/auth/sign-up/email`          | Public               | `{ "name": "...", "email": "...", "password": "...", "phone": "optional", "image": "optional HTTPS URL" }` | BetterAuth-native user/session response and secure cookies  | Name/email required; password 12–128 chars; role/status are server-owned; duplicate email and invalid profile use BetterAuth-native errors |
| POST `/api/auth/sign-in/email`          | Public               | `{ "email": "...", "password": "..." }`                                                                    | BetterAuth-native user/session response and secure cookies  | BetterAuth credential validation; rate-limited; failure uses BetterAuth-native errors                                                      |
| POST `/api/auth/sign-in/social`         | Public               | `{ "provider": "google", "callbackURL": "..." }`                                                           | OAuth redirect and BetterAuth session cookie                | Google verified email required; exact callback/trusted origins; failures redirect to the provided safe error callback                      |
| POST `/api/auth/sign-out`               | Valid session        | None                                                                                                       | BetterAuth-native success response and cookie clearing      | Invalid/expired session handled by BetterAuth                                                                                              |
| GET `/api/auth/get-session`             | Valid session cookie | None                                                                                                       | BetterAuth-native session/user response                     | Invalid/missing session handled by BetterAuth                                                                                              |
| GET `/api/auth/token`                   | Valid session        | None                                                                                                       | `{ "token": "ey..." }` and BetterAuth headers as configured | JWT plugin errors; token expiry configured by BetterAuth                                                                                   |
| GET `/api/auth/jwks`                    | Public               | None                                                                                                       | `{ "keys": [...] }`                                         | BetterAuth/JWT plugin errors                                                                                                               |
| POST `/api/auth/request-password-reset` | Public               | `{ "email": "..." }` plus configured redirect URL if required                                              | BetterAuth-native response                                  | Optional; rate limited; endpoint availability depends on configured email workflow                                                         |
| POST `/api/auth/reset-password`         | Valid reset token    | BetterAuth-configured token/new-password body                                                              | BetterAuth-native response                                  | Optional; token expiry and password policy enforced by BetterAuth                                                                          |

BetterAuth is pinned to version `1.7.30`; these operation names follow that
version's official client and plugin APIs.
These routes intentionally do not use the CaterPro `/api/v1` envelope.

## 5. Shared query conventions

For list endpoints:

- `page`: positive integer, default `1`, max `100000`.
- `limit`: positive integer, default `20`, maximum `100`.
- `cursor`: optional opaque cursor; cursor pagination is preferred for large/volatile lists.
- `sort`: allowlisted field/direction only.
- Filtering and pagination execute in MongoDB/backend; clients never fetch all data to filter locally.
- Metadata includes `total` for package search and endpoints where an exact count is requested.
- Date ranges use ISO-8601 `from` and `to`; reject `from > to`.

All unknown query keys are rejected or ignored according to the final validator convention; clients must not rely on arbitrary MongoDB operators.

## 6. Public packages and categories

### GET `/api/v1/categories`

- **Roles/auth:** Public for active categories; Admin may authenticate to include inactive categories.
- **Ownership:** None.
- **Query:** `activeOnly` boolean (default true; `false` requires Admin), `page`, `limit`, `sort` (`name|createdAt`).
- **Body:** None.
- **Validation:** bounded pagination; sort allowlist.
- **Success data:** array of `{ id, name, slug, description, image, icon }`; inactive categories omitted unless Admin.
- **Possible errors:** `VALIDATION_ERROR`, `INTERNAL_ERROR`.

### GET `/api/v1/categories/:categoryId`

- **Roles/auth:** Public for active categories; Admin may inspect inactive categories.
- **Ownership:** None.
- **Query:** `includeInactive` boolean (default false; `true` requires Admin).
- **Body:** None.
- **Validation:** `categoryId` must be a valid ObjectId; public callers can read only active categories.
- **Success data:** `{ id, name, slug, description, image, icon, isActive }`.
- **Possible errors:** `VALIDATION_ERROR`, `CATEGORY_NOT_FOUND`, `INTERNAL_ERROR`.

### POST `/api/v1/categories`

- **Roles/auth:** Admin; authentication required.
- **Ownership:** Admin authority.
- **Query:** None.
- **Body:**

```json
{
  "name": "Wedding",
  "slug": "wedding",
  "description": "Catering for weddings and receptions.",
  "image": {
    "url": "https://i.ibb.co/demo/wedding.jpg",
    "publicId": "caterpro/categories/wedding"
  },
  "icon": "heart"
}
```

- **Validation:** name length 2–100; slug normalized and unique; description length bounded; image URL/public ID validated; `isActive` is server-defaulted true and cannot be set by client.
- **Success data:** created category.
- **Possible errors:** `VALIDATION_ERROR`, `DUPLICATE_CATEGORY_SLUG`, `FORBIDDEN`, `INTERNAL_ERROR`.

### PATCH `/api/v1/categories/:categoryId`

- **Roles/auth:** Admin; authentication required.
- **Ownership:** Admin authority.
- **Query:** None.
- **Body:** any subset of `name`, `slug`, `description`, `image`, `icon`, `isActive`.
- **Validation:** valid ObjectId, strict allowlist, unique slug.
- **Success data:** updated category.
- **Possible errors:** `VALIDATION_ERROR`, `CATEGORY_NOT_FOUND`, `DUPLICATE_CATEGORY_SLUG`, `FORBIDDEN`, `CONFLICT`.

### DELETE `/api/v1/categories/:categoryId`

- **Roles/auth:** Admin; authentication required.
- **Behavior:** soft-deactivates the category (`isActive: false`). Categories are
  never physically deleted, preserving package references and historical data.
- **Possible errors:** `CATEGORY_NOT_FOUND`, `FORBIDDEN`.

### GET `/api/v1/packages`

- **Roles/auth:** Public; no authentication required.
- **Ownership:** Published packages with an active category and active Manager only.
- **Query:**
  - `q`: package name search, 1–100 chars.
  - `categoryId`: valid ObjectId.
  - `minPrice`, `maxPrice`: non-negative decimal strings.
  - `sort`: `price_asc`, `price_desc`, `newest`, `featured`.
  - `page`, `limit` (default 1/20, max 100).
- **Body:** None.
- **Validation:** `minPrice <= maxPrice`; only allowlisted filters/sorts; MongoDB query and pagination are backend-side.
- **Success data:** package summaries.
- **Success meta:** `{ page, limit, total, totalPages, hasNextPage, hasPreviousPage }`.
- **Possible errors:** `VALIDATION_ERROR`, `INTERNAL_ERROR`.

Example:

```http
GET /api/v1/packages?q=wedding&categoryId=66f000000000000000000001&minPrice=1000&maxPrice=3000&sort=price_asc&page=1&limit=20
```

### GET `/api/v1/packages/featured`

- **Roles/auth:** Public; no authentication required.
- **Ownership:** Featured published packages with an active category and active
  Manager.
- **Query:** Same validated filters, sorting, and pagination as
  `GET /api/v1/packages`.
- **Success data/meta:** Same shape as the package list endpoint.
- **Possible errors:** `VALIDATION_ERROR`, `INTERNAL_ERROR`.

### GET `/api/v1/packages/:packageId`

- **Roles/auth:** Public.
- **Ownership:** Published packages with an active category and active Manager.
- **Query/body:** None.
- **Validation:** valid ObjectId.
- **Success data:** package detail including embedded menu items and the
  manager's public business profile.
- **Possible errors:** `VALIDATION_ERROR`, `PACKAGE_NOT_FOUND`.

## 6.1 Manager package and menu management

All manager endpoints require a valid Bearer JWT and an active `manager`
account. The manager ID is taken only from the verified identity. Package
queries and writes include that manager ID in MongoDB filters; a package owned
by another manager is reported as `PACKAGE_NOT_FOUND`. Package and menu edits
never update booking snapshots.

### POST `/api/v1/manager/packages`

- **Query:** None.
- **Body:**

```json
{
  "name": "Garden Feast",
  "description": "Seasonal dishes for private events and celebrations.",
  "categoryId": "66f000000000000000000001",
  "pricePerPerson": "1250.00",
  "minGuestCount": 20,
  "images": [],
  "menuItems": [],
  "additionalInformation": "",
  "publicationStatus": "draft"
}
```

- **Validation:** Strict field allowlist; name 2–100 chars; description
  10–5000 chars; active category; positive decimal-string price; minimum guest
  count 1–100000; up to 10 images and 50 embedded menu items. `managerId`,
  package URLs, publication flags such as `isFeatured`, and unknown fields are
  rejected. Drafts may have no images/menu items. Publishing requires at least
  one package image and one menu item.
- **Success:** `201`; the created manager package.
- **Response example:**

```json
{
  "success": true,
  "message": "Package created.",
  "data": {
    "id": "66f000000000000000000101",
    "name": "Garden Feast",
    "pricePerPerson": "1250.00",
    "publicationStatus": "draft",
    "isActive": false,
    "images": [],
    "menuItems": []
  },
  "meta": {}
}
```

- **Possible errors:** `VALIDATION_ERROR`, `INVALID_CATEGORY`,
  `IMAGE_NOT_FOUND`, `PACKAGE_INCOMPLETE`, `DUPLICATE_RESOURCE`.

### GET `/api/v1/manager/packages`

- **Query:** `q` (name search, max 100 chars), `status` (`draft|published|archived`),
  `page` (default 1), and `limit` (default 20, max 100).
- **Ownership:** Results are restricted to the authenticated manager in MongoDB.
- **Success:** Package summaries and pagination metadata, including total count.
- **Possible errors:** `VALIDATION_ERROR`, `DATABASE_UNAVAILABLE`.

### GET `/api/v1/manager/packages/:packageId`

- **Query/body:** None.
- **Ownership:** The package must belong to the authenticated manager. Archived
  packages may be read but not edited.
- **Success:** Manager package including image asset IDs, embedded menu items,
  category, and lifecycle status.
- **Possible errors:** `VALIDATION_ERROR`, `PACKAGE_NOT_FOUND`.

### PATCH `/api/v1/manager/packages/:packageId`

- **Body:** The same complete package fields as the create example. Images are
  supplied as `{ "publicId": "…", "sortOrder": 0 }`; menu items are
  `{ "name": "…", "description": "…", "category": "Main Course",
"imagePublicId": null, "sortOrder": 0 }`.
- **Validation:** Same field and ownership rules as creation. Each image ID
  must be an asset uploaded by this manager. Lifecycle changes use the separate
  status endpoint; the saved package retains its existing status.
- **Success:** Updated package. If an image is no longer referenced by any
  package or historical booking snapshot, the server attempts to clean up its
  asset record after the package update; a cleanup failure is returned
  explicitly. Cloudinary assets are deleted through the Cloudinary API. ImgBB
  has no programmatic delete API, so an ImgBB remote file may remain reachable
  until removed manually via `delete_url`.
- **Possible errors:** `VALIDATION_ERROR`, `PACKAGE_NOT_FOUND`,
  `PACKAGE_ARCHIVED`, `INVALID_CATEGORY`, `INVALID_IMAGE`, `IMAGE_NOT_FOUND`,
  `PACKAGE_SAVED_IMAGE_CLEANUP_FAILED`.

### PATCH `/api/v1/manager/packages/:packageId/status`

- **Body:** `{ "status": "draft" | "published" | "archived" }`.
- **Validation:** Published status requires a valid active category, package
  details, at least one package image, and at least one menu item. Archived is
  terminal for managers.
- **Ownership:** Own package only.
- **Success:** Updated package status. Archival sets the package inactive and
  preserves the document and all bookings.
- **Possible errors:** `VALIDATION_ERROR`, `PACKAGE_NOT_FOUND`,
  `PACKAGE_ARCHIVED`, `PACKAGE_INCOMPLETE`, `INVALID_CATEGORY`.

### DELETE `/api/v1/manager/packages/:packageId`

- **Behavior:** Soft-archives the manager-owned package; never physically
  deletes package data or changes booking snapshots.
- **Success:** `200` and the archived package.
- **Possible errors:** `PACKAGE_NOT_FOUND`, `PACKAGE_ARCHIVED`.

### POST `/api/v1/manager/packages/uploads`

- **Content type:** `multipart/form-data`, one `file` field.
- **Validation:** JPEG, PNG, or WebP content verified using the file signature;
  maximum size is `CLOUDINARY_UPLOAD_MAX_BYTES` when Cloudinary is configured
  (5 MiB default, configurable up to 10 MiB) or `IMGBB_UPLOAD_MAX_BYTES` for
  the ImgBB fallback (5 MiB default, up to 32 MiB). Files are held in memory
  only for the request.
- **Ownership:** provider-namespaced manager ownership record; uploaded IDs are
  registered to the manager before they can be attached to packages.
- **Success:** `201`; the standard response envelope with this `data`:

```json
{
  "publicId": "caterpro/packages/66f000000000000000000010/<uuid>",
  "url": "https://res.cloudinary.com/example/image/upload/…",
  "width": 1600,
  "height": 1000,
  "format": "webp"
}
```

When the ImgBB fallback is active, `publicId` starts with `imgbb/packages/...`
and `url` uses an approved ImgBB host.

- **Possible errors:** `UNAUTHENTICATED`, `FORBIDDEN`,
  `IMAGE_STORAGE_UNAVAILABLE`, `IMAGE_REQUIRED`, `IMAGE_TOO_LARGE`,
  `UNSUPPORTED_IMAGE_TYPE`, `IMAGE_TYPE_MISMATCH`, `IMAGE_UPLOAD_FAILED`,
  `DATABASE_UNAVAILABLE`.

### DELETE `/api/v1/manager/packages/uploads`

- **Body:** `{ "publicIds": ["caterpro/packages/<manager-id>/<uuid>"] }`.
- **Validation/ownership:** 1–20 unique image IDs; every ID must belong to the
  authenticated manager. Only assets not referenced by any of that manager's
  package/menu documents or booking snapshots are removed. Cleanup is
  idempotent; already removed or still-referenced IDs are safe no-ops.
- **Success:** `{ "deleted": 1 }`; referenced assets remain intact.
- **Possible errors:** `VALIDATION_ERROR`, `INVALID_IMAGE`,
  `IMAGE_STORAGE_UNAVAILABLE`, `IMAGE_DELETE_FAILED`, `DATABASE_UNAVAILABLE`.

## 6.2 Admin package moderation

Admin moderation and package-content editing are separate from the manager-owned
package APIs and require an active Admin identity. Admin content edits preserve
the current publication status; visibility changes must use the dedicated
moderation endpoint. Existing bookings retain their stored package/menu
snapshots.

### GET `/api/v1/admin/packages`

- **Query:** `q`, `status`, `page`, and `limit` use the manager list conventions.
- **Success:** Paginated package list across managers for moderation.
- **Possible errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`.

### PATCH `/api/v1/admin/packages/:packageId`

- **Body:** Same package-content fields as manager package updates: `name`,
  `description`, `categoryId`, `pricePerPerson`, `minGuestCount`, `images`,
  `menuItems`, and `additionalInformation`, plus optional Admin-only
  `isFeatured` boolean for home-page curation. Manager ownership, publication
  status, and payment/booking fields are not accepted.
- **Behavior:** Updates package content across manager accounts. The category
  must be active; published packages must remain complete. Removed images are
  cleaned up only when no package or booking snapshot references them.
  `isFeatured` is only curated by Admins; demoting a published package to
  draft/archived via the status endpoint clears its featured flag.
- **Audit/notification:** Records `PACKAGE_UPDATED` with the Admin actor and
  notifies the owning manager.
- **Success:** Updated package.
- **Possible errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`,
  `PACKAGE_NOT_FOUND`, `INVALID_CATEGORY`, `PACKAGE_INCOMPLETE`.

### PATCH `/api/v1/admin/packages/:packageId/status`

- **Body:** `{ "status": "draft" | "published" | "archived" }`.
- **Ownership:** Admin authority; the package owner is not changed.
- **Validation:** Publishing still requires complete package data and an active
  category. Admin may restore an archived package to draft or published status.
- **Success:** Moderated package.
- **Possible errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`,
  `PACKAGE_NOT_FOUND`, `PACKAGE_INCOMPLETE`, `INVALID_CATEGORY`.

### POST `/api/v1/admin/packages/:packageId/uploads`

- **Body:** Multipart form with a `file` field (JPEG, PNG, or WebP within the
  configured image size limit).
- **Behavior:** Uploads an image under the package owner's asset scope.
- **Possible errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `PACKAGE_NOT_FOUND`,
  `IMAGE_REQUIRED`, `UNSUPPORTED_IMAGE_TYPE`, `IMAGE_TOO_LARGE`.

### DELETE `/api/v1/admin/packages/:packageId/uploads`

- **Body:** `{ "publicIds": ["caterpro/packages/<manager-id>/<uuid>"] }`.
- **Behavior:** Removes only unreferenced assets under the owning manager's
  scope; package and booking snapshots remain intact.
- **Possible errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`,
  `PACKAGE_NOT_FOUND`, `INVALID_IMAGE`.

## 6.3 Public contact and newsletter

### POST `/api/v1/contact`

- **Roles/auth:** Public; no authentication required.
- **Rate limit:** 5 submissions per client IP per 15 minutes.
- **Body:**

```json
{
  "name": "Amina Rahman",
  "email": "amina@example.test",
  "subject": "Package question",
  "message": "Could you share more details about this catering package?"
}
```

- **Validation:** strict allowlist; name 2–100 characters, valid email, subject 3–120 characters, message 20–3000 characters. The API trims text and lowercases email.
- **Behavior:** stores a new contact message for Admin review. It does not send email or promise a response time.
- **Success data:** `{ "id": "..." }`.
- **Possible errors:** `VALIDATION_ERROR`, `RATE_LIMITED`, `DATABASE_UNAVAILABLE`, `INTERNAL_ERROR`.

### GET `/api/v1/admin/contact-messages`

- **Roles/auth:** Admin; authentication required.
- **Query:** `page`, `limit` (maximum 100), optional `status` (`new|reviewed|resolved`).
- **Success data:** safe contact fields and message text, paginated in `meta`.
- **Possible errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`, `DATABASE_UNAVAILABLE`.

### PATCH `/api/v1/admin/contact-messages/:messageId/status`

- **Roles/auth:** Admin; authentication required.
- **Body:** `{ "status": "reviewed" }` (allowed values: `new|reviewed|resolved`).
- **Validation:** strict body allowlist and valid ObjectId.
- **Possible errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`, `CONTACT_MESSAGE_NOT_FOUND`.

### POST `/api/v1/newsletter`

- **Roles/auth:** Public; no authentication required.
- **Rate limit:** 5 submissions per client IP per 15 minutes.
- **Body:** `{ "email": "reader@example.test", "consent": true }`.
- **Validation:** valid email and explicit `consent: true`; unknown fields rejected.
- **Behavior:** records or reactivates the email subscription. No newsletter email is sent by this endpoint.
- **Success data:** `{ "subscribed": true }`.
- **Possible errors:** `VALIDATION_ERROR`, `RATE_LIMITED`, `DATABASE_UNAVAILABLE`.

### GET `/api/v1/admin/newsletter-subscriptions`

- **Roles/auth:** Admin; authentication required.
- **Query:** `page`, `limit` (maximum 100), optional `status` (`active|unsubscribed`).
- **Success data:** subscription email, status, and timestamps; paginated in `meta`.
- **Possible errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`, `DATABASE_UNAVAILABLE`.

### PATCH `/api/v1/admin/newsletter-subscriptions/:subscriptionId/status`

- **Roles/auth:** Admin; authentication required.
- **Body:** `{ "status": "unsubscribed" }` (allowed values: `active|unsubscribed`).
- **Validation:** strict body allowlist and valid ObjectId.
- **Possible errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`, `NEWSLETTER_SUBSCRIPTION_NOT_FOUND`.

## 7. Current user and profiles

### GET `/api/v1/auth/me`

- **Roles/auth:** Customer, Manager, Admin; authentication required.
- **Ownership:** Authenticated user only.
- **Query/body:** None.
- **Validation:** verified JWT; active account.
- **Success data:** `{ id, name, email, role, status, image, phone, businessProfile }`; omit private auth fields.
- **Possible errors:** `UNAUTHENTICATED`, `ACCOUNT_INACTIVE`, `INTERNAL_ERROR`.

### GET `/api/v1/profiles/me`

- **Roles/auth:** Customer, Manager, Admin; authentication required.
- **Ownership:** Authenticated user's own profile.
- **Query/body:** None.
- **Success data:** safe profile fields.
- **Possible errors:** `UNAUTHENTICATED`, `ACCOUNT_INACTIVE`, `USER_NOT_FOUND`.

### PATCH `/api/v1/profiles/me`

- **Roles/auth:** Customer, Manager, Admin; authentication required.
- **Ownership:** Authenticated user's own profile only.
- **Body:** `{ "name": "Amina Rahman", "phone": "+8801700000000", "profileImageUrl": "https://..." }`.
- **Validation:** allowlisted profile fields, length/phone/URL validation; reject `id`, `email`, `role`, `status`, `managerId`, and business ownership fields unless separately approved.
- **Success data:** updated safe profile.
- **Possible errors:** `VALIDATION_ERROR`, `UNAUTHENTICATED`, `ACCOUNT_INACTIVE`, `USER_NOT_FOUND`.

### POST `/api/v1/profiles/me/image`

- **Roles/auth:** Any authenticated active user.
- **Ownership:** Updates only the authenticated user's profile image.
- **Body:** Multipart form with a single `file` field.
- **Validation:** JPEG, PNG, or WebP content signature; configured upload size limit; uploaded through server-side configured storage provider credentials (Cloudinary preferred, ImgBB fallback).
- **Success data:** updated safe profile; provider credentials and asset identifiers are not returned.
- **Possible errors:** `IMAGE_REQUIRED`, `INVALID_IMAGE`, `IMAGE_TOO_LARGE`, `IMAGE_STORAGE_UNAVAILABLE`, `IMAGE_UPLOAD_FAILED`.

## 8. Admin user management and Manager approval

### POST `/api/v1/admin/users`

- **Roles/auth:** Admin; authentication required.
- **Ownership:** Admin authority. This is the supported way to authorize a new
  Catering Manager; there is no public or self-service Manager registration.
- **Body:**

```json
{
  "name": "Rahim Uddin",
  "email": "rahim@example.com",
  "password": "a-strong-password-123",
  "phone": "+8801700000000"
}
```

- **Validation:** `name` 2-100 characters; `email` normalized to lowercase and
  required to be unique; `password` 12-128 characters; `phone` optional and
  must match the platform phone pattern. Extra fields (including `role` and
  `status`) are rejected.
- **Behavior:** creates an active `manager` account together with its
  credential record in one flow (the user record is rolled back if the
  credential write fails), then writes a `MANAGER_ACCOUNT_CREATED` audit entry.
  The owner completes the business profile and publishes packages after signing
  in. The initial password is never returned.
- **Success data:** the safe user object for the new Manager
  (`id`, `name`, `email`, `role`, `status`, `businessProfile`, `createdAt`,
  `updatedAt`).
- **Possible errors:** `VALIDATION_ERROR`, `FORBIDDEN`, `DUPLICATE_EMAIL`
  (409), `INTERNAL_ERROR`.

### GET `/api/v1/admin/users`

- **Roles/auth:** Admin; authentication required.
- **Ownership:** Admin scope.
- **Query:** `q`, `role`, `status`, `page`, `limit`, `sort` (`createdAt|name`).
- **Body:** None.
- **Validation:** allowlisted role/status/sort and bounded pagination.
- **Success data:** safe user summaries; never include password hash, sessions, provider tokens, or verification secrets.
- **Success meta:** pagination with exact `total`.
- **Possible errors:** `VALIDATION_ERROR`, `FORBIDDEN`, `INTERNAL_ERROR`.

### GET `/api/v1/admin/users/:userId`

- **Roles/auth:** Admin.
- **Ownership:** Admin scope.
- **Validation:** valid BetterAuth user ID.
- **Success data:** safe user details, role/status, creation date, business profile reference.
- **Possible errors:** `USER_NOT_FOUND`, `FORBIDDEN`, `VALIDATION_ERROR`.

### POST `/api/v1/admin/users/:userId/manager-approval`

- **Roles/auth:** Admin; authentication required.
- **Ownership:** Admin authority.
- **Body:** None (an empty object is accepted).
- **Validation:** valid BetterAuth user ID only; no body fields are read.
- **Behavior:** promotes an existing **Customer** account to `manager` inside a
  transaction, records a `MANAGER_ACCOUNT_APPROVED` audit entry, and serializes
  concurrent administrative role changes. It refuses targets that are not
  currently Customers (`USER_ROLE_CHANGED`, 409), so Admin accounts cannot be
  downgraded through this route. Account status is not changed; use
  `PATCH /api/v1/admin/users/:userId/status` to activate or deactivate.
- **Success data:** the updated safe user object (`id`, `name`, `email`,
  `role`, `status`, `businessProfile`, `createdAt`, `updatedAt`).
- **Possible errors:** `VALIDATION_ERROR`, `USER_NOT_FOUND`, `FORBIDDEN`,
  `CONFLICT` (`USER_ROLE_CHANGED`, `USER_CHANGED`, `LAST_ACTIVE_ADMIN`).
- **Note:** to authorize a Manager who does not have an account yet, use
  `POST /api/v1/admin/users` instead.

### PATCH `/api/v1/admin/users/:userId/status`

- **Roles/auth:** Admin; authentication required.
- **Ownership:** Admin authority.
- **Body:** `{ "status": "active" }` or `{ "status": "inactive" }`.
- **Validation:** status enum only; no role or user ID body fields; protect last active Admin from deactivation (recommended safeguard).
- **Behavior:** status changes do not delete records, cancel bookings, or reassign Manager events.
- **Success data:** `{ userId, status, updatedAt }`.
- **Possible errors:** `VALIDATION_ERROR`, `USER_NOT_FOUND`, `FORBIDDEN`, `CONFLICT`.

### PATCH `/api/v1/admin/users/:userId/role`

- **Roles/auth:** Admin; authentication required.
- **Ownership:** Admin authority.
- **Body:** `{ "role": "customer" }`, `{ "role": "manager" }`, or `{ "role": "admin" }`.
- **Validation:** strict role allowlist; reject extra fields.
- **Behavior:** An Admin may promote an authorized account to Customer, Manager, or Admin. The change runs inside a MongoDB transaction that serializes concurrent administrative role changes, records a `USER_ROLE_CHANGED` audit entry, and refuses to demote or deactivate the last active administrator (`LAST_ACTIVE_ADMIN`). Promoting an existing Customer to Manager may also use `POST /api/v1/admin/users/:userId/manager-approval`, which requires the target to still be a Customer. The operation does not change account status, and inactive accounts remain unable to authenticate. The private `auth:bootstrap-admin` CLI remains the supported path for creating the very first Admin.
- **Success data:** the updated user object (`id`, `name`, `email`, `role`, `status`, `businessProfile`, `createdAt`, `updatedAt`).
- **Possible errors:** `VALIDATION_ERROR`, `USER_NOT_FOUND`, `FORBIDDEN`, `CONFLICT` (`USER_ROLE_CHANGED`, `USER_CHANGED`, `LAST_ACTIVE_ADMIN`), `ADMIN_TRANSACTIONS_REQUIRED`.

## 9. Manager package implementation note

The manager APIs are implemented with owner-filtered MongoDB reads and writes,
Cloudinary-preferred uploads (ImgBB fallback) tied to the authenticated manager,
draft/published/archived lifecycle enforcement, and soft archival. The full request/response contract
and Admin moderation endpoints are documented in sections 6.1 and 6.2 above.

## 10. Customer bookings

These endpoints require an authenticated, active Customer. Booking identity,
manager ownership, price, totals, and status are derived server-side.

### POST `/api/v1/bookings`

- **Roles/auth:** Active Customer.
- **Ownership:** `customerId` from JWT/current user; `managerId` and price from selected package.
- **Body:**

```json
{
  "packageId": "66f000000000000000000101",
  "eventType": "Wedding",
  "eventDate": "2026-12-20T18:00:00.000Z",
  "eventLocation": {
    "venueName": "Green Garden Hall",
    "addressLine": "12 Lake Road",
    "city": "Dhaka",
    "postalCode": "1207",
    "country": "Bangladesh"
  },
  "guestCount": 250,
  "specialInstructions": "Provide vegetarian meals for 20 guests."
}
```

- **Validation:** strict allowlist; published and active package, category, and Manager; guest count meets package limits; valid future event date; bounded event details/instructions. Client-supplied identity, manager, amount, and status fields are rejected.
- **Behavior:** server calculates price in BDT minor units using integer arithmetic, stores immutable package/menu snapshots, and creates a Pending/Unpaid request. Creation uses a MongoDB transaction and requires a replica set (MongoDB Atlas in production). There is no availability/capacity model; submission does not reserve a date or guarantee acceptance.
- **Success data:** booking detail with server-confirmed `pricePerPerson` and `totalAmount` decimal strings.
- **Possible errors:** `VALIDATION_ERROR`, `PACKAGE_NOT_FOUND`, `PACKAGE_NOT_BOOKABLE`, `MANAGER_INACTIVE`, `INVALID_EVENT_DATE`, `GUEST_COUNT_OUT_OF_RANGE`, `BOOKING_AMOUNT_OUT_OF_RANGE`, `BOOKING_TRANSACTIONS_REQUIRED`, `UNAUTHENTICATED`, `FORBIDDEN`.

### GET `/api/v1/bookings/my`

- **Roles/auth:** Active Customer.
- **Ownership:** Results are always filtered by the authenticated Customer ID.
- **Query:** Optional `bookingStatus`, `q` (escaped package-name search), `page` (default 1), and `limit` (default 20, maximum 100).
- **Body:** None.
- **Success data:** own booking summaries and pagination metadata.
- **Possible errors:** `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `DATABASE_UNAVAILABLE`.

### GET `/api/v1/bookings/:id`

- **Roles/auth:** Active Customer.
- **Ownership:** The booking must belong to the authenticated Customer. Other customers receive `BOOKING_NOT_FOUND`.
- **Query/body:** None.
- **Validation:** valid ObjectId.
- **Success data:** booking detail and immutable package/menu snapshot; payment summary may be included without gateway secrets.
- **Possible errors:** `VALIDATION_ERROR`, `BOOKING_NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`.

### PATCH `/api/v1/bookings/:id/cancel`

- **Roles/auth:** Customer only.
- **Ownership:** booking `customerId` must equal authenticated Customer.
- **Body:** `{ "reason": "Plans changed." }` (optional, bounded); an empty object is valid.
- **Validation:** current booking status must be Pending.
- **Behavior:** atomically changes only Pending bookings to Cancelled; no refund or package/menu snapshot changes.
- **Success data:** updated booking status and cancellation timestamp.
- **Possible errors:** `BOOKING_NOT_FOUND`, `BOOKING_NOT_CANCELLABLE`, `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`.

### POST `/api/v1/bookings/:id/issues`

- **Roles/auth:** Customer only.
- **Ownership:** booking `customerId` must equal authenticated Customer.
- **Body:** `{ "reason": "Venue address was wrong in the confirmation." }` (10–1000 characters, strict).
- **Validation:** the booking must not already have an Open issue report.
- **Behavior:** stores the issue report on the booking without changing booking status or payment status, and notifies active Admins (`BOOKING_ISSUE_REPORTED`) for platform review.
- **Success data:** updated booking including `issueReport`.
- **Possible errors:** `BOOKING_NOT_FOUND`, `BOOKING_ISSUE_ALREADY_OPEN`, `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`.

## 11. Manager booking decisions and event progress

### GET `/api/v1/manager/bookings`

- **Roles/auth:** Active Manager.
- **Ownership:** only bookings whose `managerId` equals authenticated Manager.
- **Query:** optional `bookingStatus`, `page`, and `limit` (maximum 100).
- **Body:** None.
- **Validation:** allowlisted status and pagination bounds.
- **Success data:** booking summaries and pagination meta.
- **Possible errors:** `VALIDATION_ERROR`, `FORBIDDEN`, `ACCOUNT_INACTIVE`.

### GET `/api/v1/manager/bookings/:id`

- **Roles/auth:** Active Manager.
- **Ownership:** only the assigned Manager can read the booking. Other managers receive `BOOKING_NOT_FOUND`.
- **Success data:** booking, customer contact details, immutable snapshots, and status history.
- **Possible errors:** `BOOKING_NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`.

### POST `/api/v1/manager/bookings/:id/issues`

- **Roles/auth:** Active Manager.
- **Ownership:** booking `managerId` must equal authenticated Manager.
- **Body:** `{ "reason": "Customer requested a menu item that is not included." }` (10–1000 characters, strict).
- **Validation:** the booking must not already have an Open issue report.
- **Behavior:** stores the issue report on the booking without changing booking, event, or payment status, and notifies active Admins (`BOOKING_ISSUE_REPORTED`).
- **Success data:** updated booking including `issueReport`.
- **Possible errors:** `BOOKING_NOT_FOUND`, `BOOKING_ISSUE_ALREADY_OPEN`, `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`.

### PATCH `/api/v1/manager/bookings/:id/decision`

- **Roles/auth:** Active Manager.
- **Ownership:** booking manager must equal authenticated Manager.
- **Body:** `{ "decision": "accept" }` or `{ "decision": "reject", "reason": "Unavailable capacity." }` (reason optional and bounded).
- **Validation:** only Pending bookings can be decided; unknown fields including price/payment fields are rejected.
- **Behavior:** accept sets Confirmed; reject sets Rejected. Both store the decision, timestamp, actor, and status-history entry, and create an in-app Customer notification in the same MongoDB transaction. Neither operation changes package snapshots, price, total, or payment status.
- **Possible errors:** `BOOKING_NOT_FOUND`, `INVALID_BOOKING_TRANSITION`, `BOOKING_TRANSACTIONS_REQUIRED`, `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`.

### GET `/api/v1/manager/events`

- **Roles/auth:** Active Manager.
- **Ownership:** results include only bookings assigned to the authenticated Manager.
- **Query:** optional event `bookingStatus` (`Confirmed|Preparation|In Progress|Completed`), `page`, and `limit`.
- **Success data:** event summaries with customer details and pagination metadata, ordered by event date.

### PATCH `/api/v1/bookings/:id/status`

- **Roles/auth:** Active Manager.
- **Ownership:** only the assigned Manager can progress the booking.
- **Body:** `{ "status": "Preparation" }`, `{ "status": "In Progress" }`, or `{ "status": "Completed" }`.
- **Validation:** only the next allowed transition is accepted: Confirmed -> Preparation -> In Progress -> Completed. Pending, Rejected, Cancelled, skipped, repeated, and backward transitions are rejected.
- **Behavior:** stores a timestamp and manager audit entry, then creates the corresponding in-app Customer notification in the same transaction. Completion sets `paymentEligibleAt`; `paymentStatus` remains `Unpaid`.
- **Possible errors:** `BOOKING_NOT_FOUND`, `INVALID_EVENT_TRANSITION`, `BOOKING_TRANSACTIONS_REQUIRED`, `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`.

## 11.1 Admin booking oversight and moderation

These endpoints require an active Admin and cover all bookings on the platform
for investigation of reported issues and moderation of fraudulent or
inappropriate bookings.

### GET `/api/v1/admin/bookings`

- **Query:** `page`, `limit` (maximum 100), `q` (customer name/email or package
  search), `managerId`, `bookingStatus`, `paymentStatus` (`Unpaid|Paid`),
  `issueStatus` (`Open|Resolved|Dismissed`), `eventDateFrom`, and `eventDateTo`
  (ISO datetimes, `from <= to`). Strict allowlist.
- **Success data:** paginated booking summaries with customer, manager, payment
  status, issue report status, and `payments`.
- **Possible errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`.

### GET `/api/v1/admin/bookings/:id`

- **Success data:** full booking detail with customer/manager contact details,
  immutable snapshots, status history, issue report, and payment records.
- **Possible errors:** `BOOKING_NOT_FOUND`, `VALIDATION_ERROR`.

### POST `/api/v1/admin/bookings/:id/investigations`

- **Body:** `{ "reason": "..." }` (10–1000 characters).
- **Behavior:** records a `BOOKING_INVESTIGATION_RECORDED` audit entry and
  notifies Admins. Does not change booking or payment status.
- **Possible errors:** `BOOKING_NOT_FOUND`, `VALIDATION_ERROR`.

### PATCH `/api/v1/admin/bookings/:id/issue`

- **Body:** `{ "status": "Resolved" | "Dismissed", "resolutionNote": "..." }`
  (`resolutionNote` 5–1000 characters).
- **Validation:** the booking must have an Open issue report.
- **Behavior:** atomically closes the Open issue report with the resolution
  note, records `BOOKING_ISSUE_RESOLVED` or `BOOKING_ISSUE_DISMISSED` audit
  entries, and notifies the reporter (`BOOKING_ISSUE_RESOLVED`). Booking and
  payment status are unchanged.
- **Success data:** updated booking detail.
- **Possible errors:** `BOOKING_NOT_FOUND`, `BOOKING_ISSUE_NOT_OPEN`,
  `BOOKING_ISSUE_ALREADY_RESOLVED`, `VALIDATION_ERROR`.

### PATCH `/api/v1/admin/bookings/:id/cancel`

- **Body:** `{ "reason": "..." }` (10–1000 characters).
- **Validation:** only `Pending`, `Confirmed`, `Preparation`, or `In Progress`
  bookings with `paymentStatus` `Unpaid` can be cancelled. Paid, Completed,
  Rejected, and already Cancelled bookings are rejected.
- **Behavior:** atomically changes the booking to `Cancelled`, records
  cancellation details and a status-history entry, writes a
  `BOOKING_CANCELLED_BY_ADMIN` audit entry, and notifies the Customer and
  assigned Manager (`BOOKING_CANCELLED`).
- **Success data:** updated booking detail.
- **Possible errors:** `BOOKING_NOT_FOUND`, `BOOKING_ALREADY_PAID`,
  `BOOKING_NOT_CANCELLABLE`, `BOOKING_CHANGED`, `VALIDATION_ERROR`.

## 12. Payments

**Implementation status:** SSLCommerz Sandbox payment collection is connected.
Customers can start a hosted session from a Completed/Unpaid booking, and
server-side callbacks/IPN verification settle the payment idempotently.
Browser return endpoints (`/api/v1/payments/sslcommerz/success`, `/fail`, and
`/cancel`) verify provider state before redirecting to the booking detail page;
`/api/v1/payments/sslcommerz/verify` lets the owning Customer re-check a
transaction. Customer and Manager payment-history reads are implemented; payment
detail reads remain contract only. No endpoint allows a Manager to mark a
booking Paid or perform a refund.

### POST `/api/v1/bookings/:bookingId/payment-session`

- **Roles/auth:** Customer; authentication required.
- **Ownership:** booking belongs to authenticated Customer.
- **Body:** `{ "provider": "sslcommerz" }`; no amount or currency accepted.
- **Validation:** booking is Completed and Unpaid; exact persisted amount/currency resolved server-side; one active session; idempotency key may be supplied in `Idempotency-Key`.
- **Behavior:** server creates or reuses one active full-payment SSLCommerz session using the persisted booking total and returns the hosted gateway URL. No advance/partial payment.
- **Success data:** `{ paymentId, transactionId, provider, amount, currency, redirectUrl, expiresAt }`.
- **Possible errors:** `BOOKING_NOT_FOUND`, `FORBIDDEN`, `PAYMENT_ALREADY_PAID`, `PAYMENT_NOT_ELIGIBLE`, `PAYMENT_CURRENCY_MISMATCH`, `DUPLICATE_PAYMENT_SESSION`, `GATEWAY_UNAVAILABLE`, `GATEWAY_CONFIGURATION_REQUIRED`, `VALIDATION_ERROR`.

### POST `/api/v1/payments/sslcommerz/callback`

- **Roles/auth:** No browser/user JWT; gateway-to-server callback endpoint. Provider authenticity/transaction validation is mandatory.
- **Ownership:** Resolve booking/payment only from server-generated transaction reference and verified provider response.
- **Body:** SSLCommerz callback fields, parsed per provider specification and allowlisted.
- **Validation:** always validates `val_id` through the SSLCommerz server-side `validate` API and checks transaction ID, amount, currency, gateway status, and current booking Completed/Unpaid. Never trusts browser redirect or arbitrary callback `status` to establish Paid.
- **Behavior:** atomically marks both payment and booking Paid only after successful validation; repeats are idempotent. Failed/cancelled callbacks leave the booking Unpaid and permit a new session.
- **Success data:** standardized acknowledgment `{ accepted: true }` after idempotent processing; never reveals customer details.
- **Possible errors:** `INVALID_GATEWAY_CALLBACK`, `PAYMENT_VERIFICATION_FAILED`, `PAYMENT_AMOUNT_MISMATCH`, `PAYMENT_CURRENCY_MISMATCH`, `INTERNAL_ERROR`; invalid callbacks do not change Paid state.
- **Response:** use the CaterPro JSON envelope on this API endpoint unless SSLCommerz's pinned integration specification requires a different acknowledgment. `POST /api/v1/payments/sslcommerz/ipn` also uses the JSON envelope; browser return endpoints redirect with `303` to the Customer booking page.

### GET `/api/v1/payments`

- **Implementation status:** Customer history reads are implemented; other roles and payment mutations remain contract only.
- **Roles/auth:** Active Customer.
- **Ownership:** Customer sees only payment records whose `customerId` is the authenticated user.
- **Query:** `paymentStatus`, `from`, `to`, `page`, `limit`.
- **Body:** None.
- **Validation:** status/date/pagination allowlists.
- **Success data:** safe payment summaries with booking reference, amount, currency, provider, status, transaction ID, and timestamps; no raw gateway payload.
- **Possible errors:** `VALIDATION_ERROR`, `FORBIDDEN`.

### GET `/api/v1/payments/:paymentId`

- **Roles/auth:** Customer owner, Manager of booking, authorized Admin read.
- **Ownership:** derive through payment booking/customer/manager references.
- **Query/body:** None.
- **Validation:** valid ObjectId.
- **Success data:** safe payment record and sanitized verification summary.
- **Possible errors:** `PAYMENT_NOT_FOUND`, `FORBIDDEN`, `VALIDATION_ERROR`.

### GET `/api/v1/payments/:paymentId/verification`

- **Roles/auth:** Customer owner or authorized Admin; Manager may see status only, not gateway verification internals.
- **Ownership:** validated against persisted related booking.
- **Body/query:** None.
- **Success data:** `{ paymentStatus, verified, verifiedAt, amountMatched, currencyMatched }`.
- **Possible errors:** `PAYMENT_NOT_FOUND`, `FORBIDDEN`.
- **Important:** This is a read operation. It does not allow the caller to set or force verification.

## 13. Notifications

Phase 20 implements persistent, database-backed in-app notifications generated
from real backend business events. All endpoints require an active
authenticated account, scope every query/write/delete by the caller's verified
`userId`, and return `404 NOTIFICATION_NOT_FOUND` for a missing or unowned
notification (existence is not leaked). Event types, triggers, deduplication,
frontend behavior, and the email decision are documented in
`docs/notifications.md`.

### GET `/api/v1/notifications`

- **Roles/auth:** Any authenticated active role (Customer, Manager, or Admin).
- **Ownership:** `userId` always comes from authentication; callers cannot pass another user ID.
- **Query:** `page` (default 1), `limit` (1–100, default 20), `isRead` (`true|false`), `type` (supported notification event types), `resourceType` (`booking|payment|user|package|category`).
- **Body:** None.
- **Validation:** strict query schema; unsupported event types or resource types reject with `400 VALIDATION_ERROR`.
- **Success data:** own notifications sorted `createdAt desc, _id desc`, each `{ id, type, title, message, relatedResource, isRead, readAt, createdAt }`; `meta` contains `page`, `limit`, `total`, `totalPages`, `hasNextPage`, `hasPreviousPage`, and `unreadCount` (all unread notifications for the caller, independent of filters).
- **Possible errors:** `VALIDATION_ERROR`, `UNAUTHENTICATED`, `ACCOUNT_INACTIVE`.

### GET `/api/v1/notifications/unread-count`

- **Roles/auth:** Any authenticated active role.
- **Ownership:** current user's unread notifications only.
- **Body/query:** None.
- **Success data:** `{ unreadCount }`.
- **Possible errors:** `UNAUTHENTICATED`, `ACCOUNT_INACTIVE`.

### PATCH `/api/v1/notifications/read-all`

- **Roles/auth:** Any authenticated active role.
- **Ownership:** updates only the current user's unread notifications; other users' notifications are untouched.
- **Body/query:** None.
- **Success data:** `{ modifiedCount }`.
- **Possible errors:** `UNAUTHENTICATED`, `ACCOUNT_INACTIVE`.
- **Note:** `POST /api/v1/notifications/read-all` is not part of the implemented contract.

### PATCH `/api/v1/notifications/:notificationId/read`

- **Roles/auth:** Any authenticated active role.
- **Ownership:** notification `userId` must equal the authenticated user; missing or foreign IDs both return `NOTIFICATION_NOT_FOUND`.
- **Body/query:** None.
- **Validation:** 24-hex ObjectId path parameter.
- **Success data:** updated `{ id, type, title, message, relatedResource, isRead: true, readAt, createdAt }`.
- **Possible errors:** `NOTIFICATION_NOT_FOUND`, `VALIDATION_ERROR`.

### DELETE `/api/v1/notifications/:notificationId`

- **Roles/auth:** Any authenticated active role.
- **Ownership:** only the authenticated user's notification can be deleted; missing or foreign IDs return `NOTIFICATION_NOT_FOUND`.
- **Validation:** 24-hex ObjectId path parameter.
- **Success data:** `{ id, deleted: true }`.
- **Possible errors:** `NOTIFICATION_NOT_FOUND`, `VALIDATION_ERROR`.

### Notification delivery and deduplication notes

- Notifications are created server-side from actual business events only: booking submission/cancellation/decision/event progress, customer/manager booking issue reports and Admin issue resolution, package moderation/updates, account moderation, admin investigation notes, and verified payment outcomes via the shared `createPaymentOutcomeNotifications` integration point.
- Each notification has a deterministic `dedupeKey` (default `TYPE:resourceType:resourceId`, explicit override supported) and a partial unique index on `{ userId, dedupeKey }`; retried/concurrent inserts return the existing record instead of duplicating.
- Booking workflow notifications are persisted in the same MongoDB transaction as the booking state change. Audit-related notifications are best-effort and cannot reverse domain writes.
- No notification email provider is configured; email delivery is intentionally deferred and documented in `docs/notifications.md`.

## 14. Analytics

All analytics endpoints enforce server-side role scoping and aggregate persisted records in MongoDB. Client-supplied user or manager IDs are not accepted. See `docs/analytics.md` for metric definitions, payment buckets, formulas, time windows, and indexes.

### Shared analytics rules

- **Roles/auth:** each endpoint requires `requireAuth` plus `requireRole(...)` for the matching role; anonymous callers receive `401 UNAUTHENTICATED`, other roles receive `403 FORBIDDEN`, and inactive accounts are rejected.
- **Money:** decimal strings, never JSON floating point.
- **Payment buckets:** `received` = `Paid` with `verification.verified: true`; `refunded` = `Refunded`; `pending` = `Initiated` or `PendingVerification`; `failed` = `Failed`, `Cancelled`, or `Expired`.
- **Revenue:** `grossCollected = received + refunded`; `netRevenue = grossCollected − refunded = received`. Refunds are subtracted exactly once and unverified Paid records never count as revenue.
- **Monthly series:** inclusive 12-month UTC window grouped by `verifiedAt` for revenue and `createdAt` for bookings; all-time totals are not windowed.
- **Empty data:** returns zero counts/amounts and empty arrays rather than failing.

### GET `/api/v1/analytics/customer`

- **Implementation status:** Implemented.
- **Roles/auth:** Active Customer.
- **Ownership:** authenticated Customer only; both pipelines match `customerId` from the verified token.
- **Query:** None.
- **Success data:** `{ totalBookings, pendingRequests, confirmedBookings, completedEvents, cancelledBookings, completedBookingAmount, totalAmountPaid, grossAmountCollected, totalAmountRefunded, paymentBreakdown, recentBookings }`.
  - `confirmedBookings` counts `Confirmed`, `Preparation`, and `In Progress`; `pendingRequests` counts `Pending`; `completedEvents` counts `Completed`; `cancelledBookings` counts `Cancelled`.
  - `completedBookingAmount` is the contracted total of Completed bookings (not received cash).
  - `totalAmountPaid` is net received (`grossAmountCollected − totalAmountRefunded`).
  - `paymentBreakdown` is `{ received, refunded, pending, failed, total }` where the four buckets are `{ count, amount }` and `total` is the payment count.
  - `recentBookings` is the newest 5 bookings serialized for the authenticated Customer.
- **Errors:** `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `ACCOUNT_INACTIVE`, `DATABASE_UNAVAILABLE`.

### GET `/api/v1/analytics/manager`

- **Implementation status:** Implemented.
- **Roles/auth:** Active Manager.
- **Ownership:** authenticated Manager only. Booking pipelines match `managerId`. Payment pipelines match `managerId` **and** `$lookup` the referenced booking to confirm it is also owned by the same Manager.
- **Query:** None.
- **Success data:** `{ totalPackages, totalBookingRequests, confirmedBookings, completedEvents, completedEventsAwaitingPayment, completedBookingAmount, totalRevenueReceived, netRevenueReceived, grossCollected, refundedTransactions, successfulTransactions, pendingPayments, failedTransactions, monthlyRevenue, bookingTrends, bookingStatusDistribution, popularPackages }`.
  - `totalPackages` excludes `archived` and inactive packages.
  - Transaction groups are `{ count, amount }`; `totalRevenueReceived` and `netRevenueReceived` are both `grossCollected − refundedTransactions.amount`.
  - `monthlyRevenue` is `[{ month: "YYYY-MM", amount }]` for verified Paid payments by `verifiedAt`.
  - `bookingTrends` is `[{ month: "YYYY-MM", count }]` by `createdAt`; `bookingStatusDistribution` is `[{ status, count }]`; `popularPackages` is the top 5 `[{ name, bookings }]` by `packageSnapshot.name`.
- **Errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `ACCOUNT_INACTIVE`, `DATABASE_UNAVAILABLE`.

### Manager payment history

#### GET `/api/v1/manager/payments`

- **Roles/auth:** Active Manager.
- **Ownership:** only payments joined to bookings assigned to the authenticated Manager; customer identity is included only for those records.
- **Query:** optional `page`, `limit`, `paymentStatus`, `from`, and `to`.
- **Success data:** sanitized, paginated transaction IDs, booking references, customer names, amounts, providers, payment methods, statuses, and timestamps.
- **Mutation:** None. Managers cannot mark a payment as paid.
- **Errors:** `VALIDATION_ERROR`, `FORBIDDEN`, `ACCOUNT_INACTIVE`.

### Manager business profile

- **Roles/auth:** Active Manager.
- `GET /api/v1/manager/business-profile` returns only the authenticated Manager's profile (or `null` before setup).
- `PATCH /api/v1/manager/business-profile` accepts an allowlisted business name, description, contact number, and address. Role, status, image URL, and other fields are rejected.
- `POST /api/v1/manager/business-profile/image` accepts a server-validated JPEG, PNG, or WebP image up to the configured upload limit and stores it through the configured storage provider (Cloudinary preferred, ImgBB fallback) for the current Manager.
- Personal name, phone, and profile image use the authenticated user's `/api/v1/profiles/me` endpoints.
- **Errors:** `VALIDATION_ERROR`, `INVALID_IMAGE`, `FORBIDDEN`, `ACCOUNT_INACTIVE`.

### GET `/api/v1/analytics/admin`

- **Implementation status:** Implemented.
- **Roles/auth:** Admin.
- **Ownership:** platform aggregate scope; aggregate outputs contain no per-customer identity. `recentActivity` returns up to 10 sanitized audit entries.
- **Query:** none.
- **Success data:** `{ totalCustomers, totalManagers, totalPackages, totalBookings, completedEvents, completedBookingAmount, totalRevenueReceived, netRevenueReceived, grossCollected, refundedTransactions, pendingPayments, failedTransactions, successfulTransactions, paymentStatusDistribution, monthlyRevenue, bookingTrends, bookingStatusDistribution, popularPackages, recentActivity }`.
  - `paymentStatusDistribution` is `[{ status, count, amount }]` for every stored status (raw status view; unverified Paid records appear here but are excluded from revenue totals).
  - The remaining breakdown arrays follow the Manager definitions above and cover the whole platform.
- **Errors:** `UNAUTHENTICATED`, `FORBIDDEN`, `ACCOUNT_INACTIVE`, `DATABASE_UNAVAILABLE`.

## 15. AI assistant

### POST `/api/v1/ai/recommendations`

- **Roles/auth:** active authenticated **Customer only** (`requireAuth` then `requireRole("customer")`). Manager and Admin accounts receive `403 FORBIDDEN`. The client UI at `/dashboard/customer/assistant` calls this endpoint through the authenticated API client.
- **Ownership:** all package data is retrieved server-side from public, published records; callers cannot supply user, manager, or package IDs.
- **Rate and usage limits:** enforced per authenticated account (not per IP) before validation/Gemini: a short burst window (`GEMINI_MAX_REQUESTS_PER_WINDOW`, default 10 requests per 15 minutes) and a daily quota (`GEMINI_MAX_REQUESTS_PER_DAY`, default 50 per 24 hours). Exceeding either returns `429 RATE_LIMITED` with code `RATE_LIMITED`.
- **Body:**

```json
{
  "message": "I need a birthday party for 80 guests. My budget is 40,000 BDT.",
  "context": {
    "eventType": "birthday",
    "guestCount": 80,
    "budget": "40000",
    "preferences": ["halal"],
    "menuPreferences": ["main course"]
  },
  "history": [
    { "role": "user", "content": "I am planning a birthday party." },
    { "role": "assistant", "content": "How many guests and what budget?" }
  ]
}
```

- **Validation (strict Zod schemas):**
  - `message`: trimmed string, 3–2000 characters.
  - `context`: strict allowlist of `eventType` (≤80 chars), `guestCount` (integer 1–100000), `budget` / `budgetPerPerson` (decimal strings `^\d{1,12}(?:\.\d{1,2})?$`), `preferences` / `menuPreferences` (≤20 strings each, ≤100 chars). Unknown keys (e.g. `role`, IDs) are rejected with `400 VALIDATION_ERROR`.
  - `history`: up to 8 entries `{ role: "user" | "assistant", content: 1–1000 chars }`, strict.
- **Requirement extraction (deterministic, before Gemini):** event type, guest count, preferences, menu preferences, and budget are parsed from the current message, merged with remembered `context` and recent `history` (newer statements override older ones). A per-person budget (e.g. `"1,500 BDT per-person budget"`) is converted to a total budget using the guest count. If event type, guest count, or total/per-person budget is still missing, the API returns a clarification `answer`, `missingRequirements`, and empty `recommendations` **without** calling Gemini.
- **Prompt-injection protection:** common injection/manipulation patterns in `message`, `context`, or `history` are rejected with `400 PROMPT_INJECTION_REJECTED` before retrieval or provider calls. Gemini receives conversation text only as untrusted data inside a JSON prompt with hard system rules; it has no database, tool, or mutation access.
- **Retrieval and filtering:** only packages with `publicationStatus: "published"`, `isActive !== false`, an active category, and an active Manager account are loaded. Prices are read from stored `pricePerPerson` (Decimal128-safe decimal parsing), currency other than BDT or unparseable prices are excluded, and `estimatedTotal = pricePerPerson × guestCount` is computed server-side. Packages are split into matches (within budget, above minimum guests, within maximum guests when set) and non-matches.
- **Grounding:** Gemini receives only sanitized verified package data for the shortlisted matching packages (top 8 most affordable), non-fitting summaries with server-computed reasons, the customer request, and safe bounded history (last 6 entries, control characters stripped, 1000-char truncation). Package names, prices, totals, guest ranges, categories, and images returned to the client always come from MongoDB records, never from model output.
- **Missing requirements:** as above, the API returns a clear clarification response (no recommendations, no Gemini call).
- **No match:** when no retrieved package fits, the API returns no recommendations, does not call Gemini, states that no published package matches the guest count/budget limits, includes up to 3 closest non-fitting packages with their server-computed reasons (`excludedPackages`), and explicitly notes that no date availability was checked and no booking/payment was created.
- **Gemini call:** server-only `x-goog-api-key` header (never a query parameter or logged), configurable model `GEMINI_MODEL`, timeout `GEMINI_TIMEOUT_MS`, JSON response mode. Provider HTTP errors, timeouts, blocked prompts, or unusable responses map to `502 AI_PROVIDER_UNAVAILABLE`.
- **Response validation:** Gemini output must be strict JSON `{ answer, recommendations: [{ packageId, reason, suggestedMenuItems }] }`. Malformed JSON, schema failures, empty recommendations, or **any fabricated/unretrieved package ID** (including a mix of verified and fabricated IDs) cause `502 AI_RESPONSE_REJECTED`; fabricated IDs are never silently returned. `suggestedMenuItems` are filtered to exact canonical menu names belonging to that package. Duplicate package IDs are returned once.
- **Success data:** `{ answer, recommendations: [{ packageId, name, description, categoryName, currency, pricePerPerson, minimumGuestCount, maxGuestCount, estimatedTotal, fitsGuestMinimum, fitsGuestMaximum, fitsBudget, menuItems, images, reason, suggestedMenuItems }], excludedPackages: [{ packageId, name, categoryName, pricePerPerson, minimumGuestCount, maxGuestCount, estimatedTotal, fitsBudget, fitsGuestMinimum, fitsGuestMaximum, reason }], requirements: { eventType, guestCount, budget, budgetPerPerson, preferences, menuPreferences }, missingRequirements }`.
  - `excludedPackages` contains up to 4 non-fitting packages with server-computed reasons (budget overage, minimum/maximum guest count) for display even when recommendations are returned.
  - `requirements` is returned on every response so the client can remember context for follow-up turns.
  - `maxGuestCount` is `null` when the package has no upper limit; `estimatedTotal` is `null` when no guest count applies (missing-requirement responses).
- **Side effects:** None. No booking, payment, or database write is performed. No date availability is checked or promised.
- **Possible errors:** `VALIDATION_ERROR` (400), `PROMPT_INJECTION_REJECTED` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` / `ACCOUNT_INACTIVE` (403), `RATE_LIMITED` (429), `AI_PROVIDER_UNAVAILABLE` (502), `AI_RESPONSE_REJECTED` (502). See `docs/api-error-codes.md`.

## 15.1 Reviews and testimonials

Reviews are stored in the `reviews` collection with a unique index on `bookingId`
(one review per booking).

### GET `/api/v1/reviews/featured`

- **Roles/auth:** Public, no authentication.
- **Query:** `limit` integer 1–12 (default 6, strict schema).
- **Behavior:** returns reviews with `rating >= 4`, newest first, projected to public display fields only (`id`, `bookingId`, `rating`, `comment`, `customerDisplayName`, `packageName`, `eventType`, `createdAt`). The home page hides the testimonials section when the list is empty or unavailable.
- **Success status:** `200`. **Errors:** `VALIDATION_ERROR` (400).

### GET `/api/v1/reviews/booking/:bookingId`

- **Roles/auth:** Active Customer; authentication required.
- **Ownership:** booking must belong to the authenticated Customer, otherwise `404 BOOKING_NOT_FOUND`.
- **Behavior:** returns the existing review for that booking, or `data: null` if not yet reviewed. **Success status:** `200`. **Errors:** `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `BOOKING_NOT_FOUND` (404).

### POST `/api/v1/reviews`

- **Roles/auth:** Active Customer; authentication required.
- **Body (strict):** `{ "bookingId": "<ObjectId>", "rating": 1..5 integer, "comment": "10..600 trimmed characters" }`.
- **Eligibility:** booking must belong to the Customer and have `bookingStatus: "Completed"`; otherwise `404 BOOKING_NOT_FOUND` or `422 REVIEW_NOT_ELIGIBLE`. A second review for the same booking returns `409 REVIEW_ALREADY_SUBMITTED`.
- **Behavior:** stores rating, comment, public display name derived from the Customer name, package snapshot name, event type and booking/manager/package references; returns `201` with the serialized review. Reviews with rating 4–5 may appear in featured testimonials.
- **Errors:** `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `BOOKING_NOT_FOUND` (404), `REVIEW_ALREADY_SUBMITTED` (409), `REVIEW_NOT_ELIGIBLE` (422).

## 16. Optional image upload signature

Package/category image workflows require an upload mechanism. If direct browser upload is selected, implement:

### POST `/api/v1/uploads/signature`

- **Roles/auth:** Active Manager or Admin.
- **Ownership:** upload folder/prefix derived from authenticated user; cannot select another owner.
- **Body:** `{ "resourceType": "package" }` or `{ "resourceType": "category" }`.
- **Validation:** allowlisted resource type, rate limited. Server applies size/type rules.
- **Success data:** short-lived provider upload signature and required parameters. Not implemented; uploads are server-proxied through the configured Cloudinary or ImgBB provider.
- **Possible errors:** `VALIDATION_ERROR`, `FORBIDDEN`, `ACCOUNT_INACTIVE`, `RATE_LIMITED`.

This endpoint is optional; server-proxied uploads are an alternative. The assignment has not specified upload transport.

## 17. Request headers

Private endpoints:

```http
Authorization: Bearer <BetterAuth-JWT>
Content-Type: application/json
X-Request-Id: <optional client correlation id>
Idempotency-Key: <required for retry-sensitive creation where configured>
```

Do not accept authorization from a request-body token or a user-supplied role.

## 18. Example booking success

```http
HTTP/1.1 201 Created
Content-Type: application/json
```

```json
{
  "success": true,
  "message": "Booking created",
  "data": {
    "id": "66f000000000000000000201",
    "bookingStatus": "Pending",
    "paymentStatus": "Unpaid",
    "guestCount": 250,
    "pricePerPerson": "1850.00",
    "totalAmount": "462500.00",
    "currency": "BDT",
    "packageSnapshot": {
      "name": "Royal Wedding Feast"
    },
    "menuSnapshot": [
      {
        "name": "Chicken Roast",
        "category": "Main Course"
      }
    ]
  },
  "meta": {}
}
```

## 19. Example validation error

```http
HTTP/1.1 400 Bad Request
```

```json
{
  "success": false,
  "message": "The request contains invalid fields.",
  "errors": [
    {
      "code": "VALIDATION_ERROR",
      "field": "guestCount",
      "message": "Guest count must be a positive integer."
    }
  ]
}
```

## 20. Contract-wide rules

- Never accept `role`, `customerId`, `managerId`, `totalAmount`, or
  `paymentStatus` as authoritative client values. A Manager may set a validated
  `pricePerPerson` only on their own package; booking/payment amounts are
  always derived from the package record.
- A caller's ownership scope is derived from verified JWT subject plus current MongoDB user state.
- No hard-delete API is exposed for categories or packages.
- No endpoint allows manual Paid state, refunds, post-confirmation customer cancellation, event-date rescheduling, or date-capacity guarantees; these require approved requirements.
- Use `409 Conflict` for races and stale transitions.
- Use `404 Not Found` for missing or unauthorized-to-discover resources where disclosure is unsafe.
- This contract will need revision when the complete assignment specification resolves open questions.

## 21. Endpoint coverage matrix

| Required capability                         | Endpoint(s)                                                                                                                                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Authentication integration and current user | BetterAuth `/api/auth/*`; `GET /api/v1/auth/me`                                                                                                                                                                   |
| User profiles                               | `GET/PATCH /api/v1/profiles/me`, `POST /api/v1/profiles/me/image`                                                                                                                                                 |
| Admin user management                       | `GET /api/v1/admin/users`, `GET /api/v1/admin/users/:userId`, `PATCH /api/v1/admin/users/:userId/role`, `PATCH /api/v1/admin/users/:userId/status`                                                                |
| Manager approval and activation             | `POST /api/v1/admin/users/:userId/manager-approval`; `PATCH /api/v1/admin/users/:userId/status`                                                                                                                   |
| Categories                                  | `GET/POST /api/v1/categories`, `GET/PATCH/DELETE /api/v1/categories/:categoryId`                                                                                                                                  |
| Package CRUD                                | Public `GET /api/v1/packages`, `/api/v1/packages/featured`, `/api/v1/packages/:packageId`; Manager `POST/GET/PATCH/DELETE /api/v1/manager/packages`, owner-only item `GET/PATCH`, status `PATCH`                  |
| Package search/filter                       | `GET /api/v1/packages`, `GET /api/v1/packages/featured`                                                                                                                                                           |
| Package images                              | Manager `POST/DELETE /api/v1/manager/packages/uploads`; server-validated Cloudinary (preferred) or ImgBB assets                                                                                                   |
| Admin package moderation                    | `GET /api/v1/admin/packages`, `PATCH /api/v1/admin/packages/:packageId/status`                                                                                                                                    |
| Customer bookings                           | `POST /api/v1/bookings`, `GET /api/v1/bookings/my`, `GET /api/v1/bookings/:id`, `PATCH /api/v1/bookings/:id/cancel`, `POST /api/v1/bookings/:id/issues`                                                            |
| Manager booking decisions                   | `GET /api/v1/manager/bookings`, `GET /api/v1/manager/bookings/:id`, `PATCH /api/v1/manager/bookings/:id/decision`, `POST /api/v1/manager/bookings/:id/issues`                                                     |
| Admin booking moderation                    | `GET /api/v1/admin/bookings`, `GET /api/v1/admin/bookings/:id`, `POST /api/v1/admin/bookings/:id/investigations`, `PATCH /api/v1/admin/bookings/:id/issue`, `PATCH /api/v1/admin/bookings/:id/cancel`              |
| Event progress                              | `GET /api/v1/manager/events`, `PATCH /api/v1/bookings/:id/status`                                                                                                                                                 |
| Payment initiation                          | `POST /api/v1/bookings/:bookingId/payment-session` implemented with SSLCommerz Sandbox hosted checkout                                                                                                            |
| Payment verification                        | `POST /api/v1/payments/sslcommerz/callback` plus `/ipn` and browser return endpoints implemented; read-only `GET /api/v1/payments/:paymentId/verification` remains contract only                                  |
| Payment history                             | Customer-owned `GET /api/v1/payments` and read-only Manager-owned `GET /api/v1/manager/payments` implemented; payment detail reads remain contract only                                                           |
| Notifications                               | `GET /api/v1/notifications`, `GET /api/v1/notifications/unread-count`, `PATCH /api/v1/notifications/:notificationId/read`, `PATCH /api/v1/notifications/read-all`, `DELETE /api/v1/notifications/:notificationId` |
| Customer analytics                          | Customer-scoped MongoDB aggregation at `GET /api/v1/analytics/customer`                                                                                                                                           |
| Manager dashboard                           | MongoDB analytics at `GET /api/v1/analytics/manager`; business/personal profile UI at `/dashboard/manager/profile` and `/dashboard/manager/business-profile`, backed by `GET/PATCH /api/v1/manager/business-profile`, `POST /api/v1/manager/business-profile/image`, and `/api/v1/profiles/me` endpoints |
| Manager analytics                           | `GET /api/v1/analytics/manager`                                                                                                                                                                                   |
| Admin analytics                             | `GET /api/v1/analytics/admin`                                                                                                                                                                                     |
| AI assistant                                | `POST /api/v1/ai/recommendations`                                                                                                                                                                                 |
| Reviews and testimonials                    | `GET /api/v1/reviews/featured` (public), `GET /api/v1/reviews/booking/:bookingId` (Customer), `POST /api/v1/reviews` (Customer, Completed booking only)                                                           |
