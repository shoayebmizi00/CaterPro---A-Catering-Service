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

## 2. Proposed directory structure

```text
server/
  src/
    app.js
    server.js
    config/
      env.js
      database.js
      logger.js
      better-auth.js
    auth/
      auth.module.js
      jwt.middleware.js
      session.middleware.js
    authorization/
      rbac.js
      ownership.js
      permissions.js
    middleware/
      authenticate.js
      authorize.js
      validate.js
      rate-limit.js
      error-handler.js
      not-found.js
      response.js
      request-id.js
    routes/
      auth.routes.js
      public.routes.js
      category.routes.js
      package.routes.js
      menu.routes.js
      booking.routes.js
      event.routes.js
      payment.routes.js
      analytics.routes.js
      ai.routes.js
      notification.routes.js
      upload.routes.js
    controllers/
    services/
    repositories/
    validators/
    integrations/
      sslcommerz/
      gemini/
      cloudinary/
    utils/
  tests/
    unit/
    integration/
```

## 3. Express application boundaries

The BetterAuth handler must be mounted before body-parsing middleware, according to the official Express integration. The BetterAuth mount may be `/api/auth/*` and application routes may be under `/api/v1`.

The Express app contains:

- security middleware;
- CORS;
- request ID and logging;
- BetterAuth route handling;
- JSON parsing;
- public REST routes;
- private REST routes;
- payment callback routes;
- centralized not-found handling;
- centralized error handling.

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

1. extract Bearer JWT;
2. verify using JWKS;
3. verify issuer and audience;
4. verify expiry and required subject;
5. load the current user from MongoDB;
6. reject inactive/deleted accounts;
7. attach authenticated identity and current role to request context.

The JWT role claim may be used only as a hint. MongoDB role/status remains authoritative.

Authorization middleware:

- supports role requirements;
- supports resource ownership;
- supports manager ownership;
- returns 403 for authenticated users lacking permission;
- fails closed for unknown roles or missing resource context.

## 6. Database architecture

The Native MongoDB driver repository layer owns:

- connection pooling;
- startup/shutdown lifecycle;
- index creation;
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

Field names and exact schema are finalized during implementation.

## 7. State machines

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

## 8. External integrations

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

## 9. Configuration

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

## 10. Observability

- structured JSON logs;
- request IDs;
- route and status metrics;
- payment and state-transition audit logs;
- provider error codes without secrets;
- centralized error reporting;
- no sensitive customer/payment data in ordinary logs.

