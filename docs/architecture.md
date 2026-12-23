# CaterPro System Architecture

## 1. Scope

This document defines the implementable production architecture for the Next.js and Express monorepo. It is derived from the approved Phase 01 requirements and business rules. Missing assignment details are identified in `docs/assumptions-and-open-questions.md`.

## 2. Architecture principles

- Frontend and backend are separately deployed and communicate over HTTPS REST APIs.
- BetterAuth owns identity, sessions, and JWT/JWKS integration.
- Express owns CaterPro REST business APIs and external integrations.
- MongoDB owns persisted application and audit data.
- Authorization is enforced in Express and is never derived only from UI state.
- MongoDB is authoritative for role, account status, package price, booking state, and payment state.
- JWT claims may improve request routing but cannot grant privileges independently of current user data.
- Package and menu snapshots are immutable in each booking.
- Payment success is established only through server-side gateway verification.
- Services are modular and horizontally scalable where possible.

## 3. Component responsibilities

### Client: Next.js

- App Router pages and route groups.
- Server and client components.
- Public catalog and authentication flows.
- Customer, Manager, and Admin dashboards.
- React Hook Form and Zod forms.
- TanStack Query for server state.
- Recharts analytics.
- Motion and reduced-motion behavior.
- API calls and authentication state.

### Server: Express

- REST routes and centralized middleware.
- BetterAuth handler mount.
- JWT verification and RBAC.
- Booking and event state machines.
- Server-side price calculation.
- SSLCommerz session and callback handling.
- Gemini request coordination.
- Cloudinary/ImgBB image upload coordination.
- Analytics, notifications, audit records, logging, and validation.

### MongoDB

- BetterAuth collections.
- Users and roles/statuses.
- Business profiles and categories.
- Packages and menus.
- Bookings and snapshots.
- Event history.
- Payment sessions and gateway verification records.
- Notifications and audit logs.

### External services

- **BetterAuth:** sessions, identity, JWT issuance, JWKS.
- **SSLCommerz Sandbox:** initiation and verified callback confirmation.
- **Gemini:** server-side AI recommendations.
- **Cloudinary (preferred) / ImgBB (fallback):** image upload and delivery.
- **MongoDB Atlas:** production database.

## 4. Communication boundaries

```text
Browser
  -> Next.js application
  -> /api/auth/* BetterAuth through the Express auth handler
  -> Express private REST API using JWKS-verifiable Bearer JWT

Express
  -> MongoDB Native Driver
  -> SSLCommerz HTTPS API
  -> Gemini HTTPS API
  -> Cloudinary HTTPS API (preferred) / ImgBB HTTPS API (fallback)

SSLCommerz
  -> Express verified callback endpoint
```

- Browser authentication cookies remain managed for BetterAuth session endpoints.
- Private Express APIs use JWTs obtained from BetterAuth's JWT plugin in the Authorization header.
- Express never accepts package price, role, user ID, payment status, or manager ID as an authority-bearing client field.
- External provider secrets are server-only.

## 5. Backend module boundaries

```text
routes -> controllers -> services -> repositories -> MongoDB
```

Supporting modules:

- `auth`: BetterAuth configuration and JWT/JWKS integration.
- `authorization`: JWT claims verification and current role/status checks.
- `middleware`: auth, RBAC, ownership, validation, rate limiting, logging, errors.
- `categories`, `packages`, `menus`: catalog management.
- `bookings`: creation, snapshots, cancellation, and acceptance/rejection.
- `events`: confirmed event transitions.
- `payments`: sessions, callbacks, idempotency, and verification.
- `ai`: Gemini orchestration.
- `analytics`: role-scoped aggregation.
- `notifications`: in-app notification creation and delivery abstraction.
- `uploads`: Cloudinary/ImgBB validation and server-proxied upload.
- `audit`: immutable operational records.

## 6. Frontend module boundaries

Feature modules own UI, validators, API calls, and query keys. Shared modules own layout, navigation, design primitives, API transport, auth state, providers, and generic states.

## 7. Data consistency

- MongoDB indexes enforce uniqueness and lookup performance.
- State transitions use validated current-state checks and atomic updates.
- Payment and booking updates use idempotency keys and status predicates.
- Booking snapshots are separate, immutable embedded documents.
- Audit events record actor, action, resource, before/after state, and timestamps.
- Cross-service callbacks may retry; repeat handling must be idempotent.

## 8. API conventions

All REST responses use a centralized shape:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {},
  "meta": {}
}
```

Errors use:

```json
{
  "success": false,
  "message": "A safe user-readable message",
  "errors": []
}
```

Field details must not expose secrets or internal database errors.

## 9. Architecture Decision Records

### ADR-01: Separate Next.js and Express deployments

- **Decision:** Keep the frontend on Vercel and backend on Render or Railway.
- **Reason:** Matches mandatory deployment constraints and allows independent scaling.
- **Consequence:** CORS, cookies, JWT issuer/audience, and callback URLs must be explicitly configured.

### ADR-02: BetterAuth for identity

- **Decision:** Use BetterAuth with MongoDB adapter, JWT plugin, and secure session cookies.
- **Reason:** Matches the mandatory stack and reduces custom credential and session implementation.
- **Consequence:** The Express implementation must mount/authenticate BetterAuth without depending on browser JavaScript.

### ADR-03: JWKS-verifiable JWTs for private API calls

- **Decision:** Use BetterAuth JWT plugin output, obtained through the official client token flow, and verify in Express with JOSE and remote JWKS.
- **Reason:** The JWT plugin is specifically designed for external services and provides signature verification/JWKS.
- **Consequence:** JWT role/status is not authoritative; Express reloads current account state for authorization.

### ADR-04: MongoDB Native Driver

- **Decision:** Use the native driver directly through repositories.
- **Reason:** Matches the mandatory technology and avoids an additional ODM abstraction.
- **Consequence:** Repository validation, indexes, transactions, and schema conventions require explicit discipline.

### ADR-05: Server-authoritative financial values

- **Decision:** Package price and totals are always resolved and calculated in backend services.
- **Reason:** Prevents frontend and API financial tampering.
- **Consequence:** Package snapshot and booking total are immutable after creation.

### ADR-06: Server-verified payments

- **Decision:** Browser redirects are UI-only; callback/server verification controls Paid state.
- **Reason:** Mandatory security and financial integrity requirement.
- **Consequence:** Callback endpoints require provider validation, idempotency, replay protection, and reconciliation records.

