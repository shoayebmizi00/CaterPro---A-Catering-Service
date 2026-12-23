# CaterPro Backend Architecture

## 1. Technology

- Node.js.
- Express.js.
- JavaScript ES Modules.
- MongoDB Native Driver.
- BetterAuth with MongoDB adapter.
- BetterAuth JWT plugin.
- Zod.
- JOSE for JWKS verification.
- Vitest or Jest and Supertest.

## 2. Backend directory structure

```text
server/
  src/
    auth/
      better-auth.js
      auth-handler.js
    config/
      env.js
      logger.js
    database/
      connection.js
      health.js
      indexes.js
    middlewares/
      authentication.js
      authorization.js
      validate-request.js
      rate-limit.js
      error-handler.js
      not-found.js
      request-id.js
      security.js
      request-logger.js
    modules/
      auth/
        auth.routes.js
        auth.controller.js
      admin/
        users.routes.js
        users.controller.js
        users.service.js
        users.repository.js
        users.validation.js
      packages/
        packages.routes.js
        packages.controller.js
        packages.service.js
        packages.repository.js
        packages.validation.js
        package-upload.middleware.js
      contact/
        contact.routes.js
        contact.controller.js
        contact.service.js
        contact.repository.js
        contact.validation.js
      <business-module>/
        <business-module>.routes.js
        <business-module>.controller.js
        <business-module>.service.js
        <business-module>.repository.js
        <business-module>.validation.js
    services/
      image-storage.js
      health.service.js
    routes/
      health.routes.js
      index.js
    validators/
    utils/
      app-error.js
      api-response.js
      object-id.js
      pagination.js
      query.js
    app.js
    server.js
  tests/
    *.test.js
  scripts/
    bootstrap-admin.js
```

Authentication, Admin role management, public catalog discovery, manager
package/menu management, Cloudinary-preferred image storage (with an optional
ImgBB fallback), and Admin package moderation
are implemented, as are Customer booking requests, Customer-owned booking reads,
Pending-only cancellation, Manager booking decisions, event progression, and
transactional in-app notification events, and persistent user-scoped notification
inbox APIs (list, unread count, mark read, read-all, delete). See
`docs/notifications.md` for the event matrix, deduplication, frontend behavior,
and the deferred email-delivery decision. Verified payment-gateway mutation and
customer issue-reporting workflows are not yet implemented; reusable
notification integration points exist for them.

## 3. Express application boundaries

The BetterAuth handler is mounted before body-parsing middleware at
`/api/auth/*splat`, following the official Express 5 integration. REST endpoints
are registered under `/api/v1`.

The Express app (`src/app.js`) composes:

- security headers, configured CORS, request IDs, and structured request logging;
- JSON parsing with a configured body-size limit;
- a configured API rate limiter, with health checks excluded;
- the BetterAuth handler, Mongo-backed auth configuration, and JWT plugin;
- centrally registered REST routes;
- centralized not-found and error handlers.

The server entry point (`src/server.js`) validates configuration at import,
connects to MongoDB once at startup, initializes registered indexes and
BetterAuth, and installs graceful shutdown handlers. MongoDB unavailability is
reported explicitly by the health endpoint; the API process may start in a
degraded state, while protected routes fail closed. The shared MongoClient and
database are reused, and requests do not create connections.

## 4. Route, controller, and service responsibilities

### Routes

- map HTTP methods to controllers;
- apply validators;
- apply authentication/authorization middleware;
- declare rate limits.

### Controllers

- parse already-validated request context;
- call one primary service;
- map service results to API response format;
- contain no financial or workflow decisions.

### Services

- enforce business rules;
- resolve authoritative records;
- invoke repositories and integrations;
- calculate totals;
- enforce state transitions;
- create audit and notification events.

### Repositories

- isolate MongoDB queries;
- use typed/validated input;
- enforce indexes and query predicates;
- avoid business logic.

### Validators

- Zod schemas for path, query, and body input;
- no assignment of role or authoritative price;
- strict unknown-field policy where practical;
- pagination, date, identifier, guest count, and upload validation.

## 5. Authentication and authorization modules

Authentication middleware:

1. extract only `Authorization: Bearer <JWT>` for business APIs;
2. verify the signature against the BetterAuth JWKS using JOSE and EdDSA;
3. verify issuer, audience, expiry, subject, and the API token-use claim;
4. load the current user from the `users` collection;
5. reject missing, inactive, or unknown-role accounts;
6. attach database-authoritative identity, role, and status to request context.

JWTs intentionally contain no role claim. MongoDB remains authoritative for role
and account status on every API request.

Authorization middleware:

- supports role requirements;
- supports resource ownership;
- supports manager ownership;
- returns 403 for authenticated users lacking permission;
- fails closed for unknown roles or missing resource context.

`requireRole` and the resolver-based `requireOwnership` middleware run only
after `requireAuth`. They fail closed when no server-populated identity or
resource owner is present.

BetterAuth uses the MongoDB adapter with the shared `MongoClient`, enables
transactions on replica-set MongoDB, and stores its core collections using the
configured plural names. New users receive `role: "customer"` and
`status: "active"` through server-side defaults and a user creation hook.
`role` and `status` are non-input fields. The public registration endpoint
cannot grant privileged roles.

`GET /api/v1/auth/me` returns the verified current identity. The Admin-only
`PATCH /api/v1/admin/users/:userId/role` operation can assign `customer`,
`manager`, or `admin`; it runs in a transaction that records an audit entry and
refuses to demote or deactivate the last active Administrator. Public
registration still cannot grant any privileged role, and the one-time
bootstrap script remains the supported path for creating the first Admin.

## 6. Database architecture

The Native MongoDB driver connection module (`src/database/connection.js`)
owns the singleton MongoClient lifecycle, connection state, and collection
access. It provides:

- connection pooling;
- startup and graceful shutdown lifecycle;
- safe connection-state reporting and health ping;
- registered index initialization (`src/database/indexes.js`);
- validated collection-name access;
- one shared database handle for repositories.

Business repositories own:

- query-specific reads/writes and indexes;
- transaction support when available;
- read/write concern configuration;
- atomic state updates.

Implemented collections:

- BetterAuth-managed users, sessions, accounts, verifications, and JWKS.
- `categories`.
- `packages`.
- `packageAssets`.
- embedded package menu documents.
- `contact_messages`.
- `newsletter_subscriptions`.

Planned collections:

- `bookings`.
- `payments`.
- `notifications`.
- `auditLogs`.

Field names and exact schema are defined in `docs/database-design.md`. Database
validation and business indexes are added with their corresponding modules.

## 7. Package lifecycle and image uploads

The package repository is shared by public catalog reads and manager/admin
package APIs, so package indexes are registered once. Manager reads, edits,
status updates, and archival include the authenticated manager ID in their
MongoDB filter. Editing a package writes only to `packages`; booking snapshots
are immutable and untouched.

Image uploads use route-local Multer memory storage with a configured byte
limit, JPEG/PNG/WebP MIME and file-signature checks, then a server-side upload
to the configured provider. Cloudinary is used whenever `CLOUDINARY_URL` or
all three explicit credentials are configured (the explicit triple takes
precedence); otherwise ImgBB is used when `IMGBB_API_KEY` is present.
Successful assets are registered in `packageAssets` with their owner, public
ID, URL, and dimensions. Package bodies reference those registered IDs rather
than submitting arbitrary URLs. Image cleanup checks that no package, menu, or
historical booking snapshot references the asset before removing its database
reference. Cloudinary assets are deleted through the Cloudinary destroy API.
ImgBB has no programmatic delete API, so remote ImgBB files remain until
removed manually via `delete_url`. Provider credentials are server-only;
without any provider in production the API returns
`IMAGE_STORAGE_UNAVAILABLE`.

## 8. Implemented API and authentication conventions

- API prefix: `/api/v1`.
- Success responses contain `success`, `message`, `data`, and `meta`.
- Error responses contain `success`, `message`, and `errors`.
- Public catalog endpoints expose only active categories and published
  packages; filtering, sorting, and pagination run in MongoDB.
- Public contact messages and explicitly consented newsletter subscriptions
  are validated, rate limited, and stored for Admin review. The API does not
  send email campaigns or imply an email response.
- Zod request schemas are applied by the shared validation middleware, which
  stores parsed values under `request.validated`.
- Shared helpers cover safe ObjectId conversion, pagination, and allowlisted
  sort parsing.
- BetterAuth email/password uses a 12–128 character password length policy and
  BetterAuth's default scrypt password hashing.
- Google OAuth requires verified provider email for account creation/linking.
  Implicit linking requires a verified Google email; different email addresses
  cannot be linked.
- The JWT plugin signs short-lived EdDSA/Ed25519 API tokens with encrypted
  MongoDB-backed private keys, rotating keys every 30 days with a 30-day grace
  period. Tokens expire after 15 minutes.
- The error handler maps validation, application, duplicate-key, MongoDB
  connectivity, malformed JSON, and oversized-body errors to safe responses.
  Unexpected failures are logged without returning stack traces or database
  details.
- Request IDs are added to responses and structured logs. Query strings are
  excluded from request logs.

## 9. State machines

Booking transitions:

- Pending -> Confirmed, Rejected, or Cancelled.
- Confirmed -> Preparation.
- Preparation -> In Progress.
- In Progress -> Completed.

Payment attempt transitions (in `payments`):

- Initiated -> PendingVerification -> Paid, Failed, Cancelled, or Expired.
- The booking-level payment status remains Unpaid for every attempt state other than verified Paid.
- Browser redirects do not mutate state.
- Verified callback updates the payment record and booking-level Paid state atomically and idempotently.

Manager package transitions: Draft <-> Published; Draft/Published -> Archived.
Archived packages are terminal for Managers. Admin moderation is separate and
may return an archived package to Draft or Published after validation.

## 10. External integrations

### BetterAuth

- MongoDB adapter.
- JWT plugin.
- secure cookie session configuration.
- JWKS key storage and rotation.
- custom JWT payload only for non-privilege identity fields.
- issuer/audience configured consistently.

### SSLCommerz

- server-only credentials.
- server-created session amount.
- callback verification.
- transaction lookup.
- idempotency records.
- sandbox/production environment separation.
- HTTPS callback URL.

### Gemini

- server-only API credential.
- bounded prompt and output limits.
- role-scoped context retrieval.
- no tool execution or booking mutation.
- safe fallback on provider failure.

### Image storage (Cloudinary preferred, ImgBB fallback)

- Server-proxied buffered upload only after authentication and validation.
- image type and size validation.
- Server-only Cloudinary configuration via standard `CLOUDINARY_URL`
  (`cloudinary://<key>:<secret>@<cloud>`) or explicit
  `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
  `CLOUDINARY_API_SECRET` values is selected automatically when valid; explicit
  values take precedence over the URL when both are present.
- ImgBB `IMGBB_API_KEY` is used only when Cloudinary is not configured.
- Public IDs are namespaced by provider (`caterpro/...` for Cloudinary,
  `imgbb/...` for ImgBB) and ownership handling; Cloudinary supports
  programmatic deletion while ImgBB provides no delete API.
- Existing assets from either provider remain valid in API validation and the
  frontend image-host allowlist.

## 11. Configuration

Central environment configuration validates:

- MongoDB URI.
- BetterAuth secret and base URL.
- JWT issuer/audience.
- Express allowed origins.
- frontend URL.
- SSLCommerz credentials and callback URLs.
- Gemini key and model.
- Cloudinary URL or explicit credential triple and upload limit, or ImgBB
  fallback key and limits.
- rate limits.
- log level.
- environment name.

Partial Cloudinary credentials, partial OAuth credentials, and partial
SSLCommerz credentials fail environment validation or startup explicitly
rather than silently falling back.

## 12. Observability

- structured JSON logs;
- request IDs;
- route and status metrics;
- payment and state-transition audit logs;
- provider error codes without secrets;
- centralized error reporting;
- no sensitive customer/payment data in ordinary logs.
