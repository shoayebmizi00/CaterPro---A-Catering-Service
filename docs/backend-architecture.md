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
      <business-module>/
        <business-module>.routes.js
        <business-module>.controller.js
        <business-module>.service.js
        <business-module>.repository.js
        <business-module>.validation.js
    services/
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
```

The directory shape is established. Health is the only registered module-level
capability at this stage; business modules and their integration code are not
implemented yet.

## 3. Express application boundaries

The BetterAuth handler must be mounted before body-parsing middleware, according
to the official Express integration. Its planned mount may be `/api/auth/*`;
REST endpoints are registered under `/api/v1`.

The Express app (`src/app.js`) composes:

- security headers, configured CORS, request IDs, and structured request logging;
- JSON parsing with a configured body-size limit;
- a configured API rate limiter, with health checks excluded;
- centrally registered REST routes;
- centralized not-found and error handlers.

The server entry point (`src/server.js`) validates configuration at import,
connects to MongoDB once at startup, initializes registered indexes, and installs
graceful shutdown handlers. MongoDB unavailability is reported explicitly by
the health endpoint; the API process may start in a degraded state. The shared
MongoClient and database are reused, and requests do not create connections.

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

Planned authentication middleware:

1. extract Bearer JWT;
2. verify using JWKS;
3. verify issuer and audience;
4. verify expiry and required subject;
5. load the current user from MongoDB;
6. reject inactive/deleted accounts;
7. attach authenticated identity and current role to request context.

The JWT role claim may be used only as a hint. MongoDB role/status remains authoritative.

Planned authorization middleware:

- supports role requirements;
- supports resource ownership;
- supports manager ownership;
- returns 403 for authenticated users lacking permission;
- fails closed for unknown roles or missing resource context.

The current authentication middleware is an intentionally fail-closed
interface: protected routes return `503 AUTHENTICATION_NOT_CONFIGURED` until
BetterAuth/JWT verification is implemented. No caller-supplied identity or role
is accepted. Role authorization likewise requires server-populated identity
and is not an authentication substitute.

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

Business repositories will own:

- query-specific reads/writes and indexes;
- transaction support when available;
- read/write concern configuration;
- atomic state updates.

Likely collections:

- BetterAuth-managed users, sessions, accounts, verifications, and JWKS.
- `roles` or role fields only through authorized logic.
- `cateringProfiles`.
- `categories`.
- `packages`.
- `menus` or embedded menu documents.
- `bookings`.
- `bookingStatusHistory`.
- `paymentSessions`.
- `paymentTransactions`.
- `notifications`.
- `auditLogs`.

Field names and exact schema are defined in `docs/database-design.md`. Database
validation and business indexes are added with their corresponding modules;
the foundation has no business indexes registered yet.

## 7. Implemented foundation conventions

- API prefix: `/api/v1`.
- Success responses contain `success`, `message`, `data`, and `meta`.
- Error responses contain `success`, `message`, and `errors`.
- Zod request schemas are applied by the shared validation middleware, which
  stores parsed values under `request.validated`.
- Shared helpers cover safe ObjectId conversion, pagination, and allowlisted
  sort parsing.
- The error handler maps validation, application, duplicate-key, MongoDB
  connectivity, malformed JSON, and oversized-body errors to safe responses.
  Unexpected failures are logged without returning stack traces or database
  details.
- Request IDs are added to responses and structured logs. Query strings are
  excluded from request logs.

## 8. State machines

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

Package transitions:

- Draft -> Published.
- Published -> Archived.
- Draft may be Archived if assignment rules permit.

## 9. External integrations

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

### Cloudinary

- signed upload from server.
- image type and size validation.
- server-only API credentials.
- deletion and public ID ownership handling.

## 10. Configuration

Central environment configuration validates:

- MongoDB URI.
- BetterAuth secret and base URL.
- JWT issuer/audience.
- Express allowed origins.
- frontend URL.
- SSLCommerz credentials and callback URLs.
- Gemini key and model.
- Cloudinary credentials.
- rate limits.
- log level.
- environment name.

Unknown or missing required variables fail startup rather than silently fall back.

## 11. Observability

- structured JSON logs;
- request IDs;
- route and status metrics;
- payment and state-transition audit logs;
- provider error codes without secrets;
- centralized error reporting;
- no sensitive customer/payment data in ordinary logs.
