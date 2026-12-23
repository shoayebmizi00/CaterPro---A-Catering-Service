# CaterPro Security Architecture

## 1. Security model

CaterPro uses defense in depth:

- secure BetterAuth sessions;
- JWKS-verifiable JWT bearer authentication for private Express APIs;
- server-side role/status loading;
- resource ownership checks;
- Zod validation;
- no client-trusted financial or role fields;
- HTTPS and CORS controls;
- rate limits;
- isolated provider credentials;
- immutable booking snapshots;
- verified payment callbacks;
- audit logging.

## 2. BetterAuth session handling

The JWT plugin is not a replacement for the primary BetterAuth session. BetterAuth's official JWT documentation states that `/token` and the `set-auth-jwt` header produce JWKS-verifiable JWTs for external services, separate from the primary `session_token` cookie.

Implemented architecture:

- BetterAuth runs in Express and uses the MongoDB adapter with the application's
  shared native `MongoClient`.
- The primary browser session is a secure HttpOnly session cookie.
- Logout/revocation is performed through BetterAuth.
- Sessions last seven days and refresh after one day of use.
- Private Express APIs require a Bearer token from the JWT plugin; they never
  treat the BetterAuth session cookie as an API JWT.
- The JWT plugin's MongoDB-backed private key is encrypted by BetterAuth.
  EdDSA/Ed25519 keys rotate every 30 days with a 30-day verification grace.

Cookie attributes are HttpOnly. Development uses `SameSite=Lax` without the
Secure attribute. Production uses `SameSite=None; Secure` because the configured
Vercel frontend and Express backend may be cross-site. The cookie remains
host-only; CORS and BetterAuth trusted origins are restricted to
`CLIENT_ORIGINS`.

Official BetterAuth documentation was consulted at:

- `/docs/plugins/jwt`
- `/docs/plugins/bearer`
- `/docs/integrations/express`
- `/docs/concepts/session-management`
- `/docs/concepts/database`
- `/docs/concepts/users-accounts`
- `/docs/integrations/express`
- `/docs/integrations/next`
- `/docs/adapters/mongo`
- `/docs/reference/security`
- `/docs/concepts/typescript`

The installed packages are pinned to Better Auth `1.7.30` and
`@better-auth/mongo-adapter` `1.7.30`.

## 3. JWT generation and delivery

The frontend:

1. establishes a BetterAuth session;
2. uses the BetterAuth JWT client plugin;
3. obtains a token from `/token`;
4. sends the token as `Authorization: Bearer <token>` to `/api/v1`;
5. requests another token from the active BetterAuth session for subsequent
   API calls.

The BetterAuth JWT configuration must set:

- issuer: `BETTER_AUTH_URL` (overridable by `JWT_ISSUER`);
- audience: `JWT_AUDIENCE`, default `caterpro-api`;
- expiration: 15 minutes;
- payload: only `tokenUse: "caterpro-api"` beyond standard claims; `sub` is the
  BetterAuth user ID;
- JWKS key storage in MongoDB, encrypted private key, and rotation configuration.

No JWT secret is embedded in Next.js or browser code. JWT signing private keys remain on the auth server.

## 4. JWT verification in Express

Express verifies tokens using JOSE and the BetterAuth JWKS endpoint
(`JWT_JWKS_URL`, default `${BETTER_AUTH_URL}/api/auth/jwks`):

- retrieve/publicly cache JWKS;
- select by `kid`;
- verify signature;
- verify expiration;
- verify issuer;
- verify audience;
- verify subject is a non-empty user identifier;
- require `exp` and the API-specific `tokenUse` claim;
- reject malformed or unexpected algorithms;
- refetch JWKS when `kid` is unknown.

The configured issuer, audience, URL, and algorithm are identical on issuance
and verification. Only `EdDSA` tokens are accepted.

## 5. Current identity and role

JWT claims are not sufficient for authorization:

- Express loads the user by the verified subject from the BetterAuth `users`
  collection on every request;
- Express verifies account active status;
- Express loads current role from MongoDB and permits only `customer`,
  `manager`, or `admin`;
- Express rejects deactivated users;
- privileged operations require current database role.

This prevents stale JWT role claims from retaining access after promotion, demotion, or deactivation.

## 6. Role-based access control

Permissions:

| Operation                     | customer |             manager |         admin |
| ----------------------------- | -------: | ------------------: | ------------: |
| Public package browse         |      Yes |                 Yes |           Yes |
| Own profile                   |      Yes |                 Yes |           Yes |
| Own booking create/cancel     |      Yes |       No by default |            No |
| Own package/menu manage       |       No |                 Yes | No by default |
| Pending booking accept/reject |       No | Own manager booking |            No |
| Event status advance          |       No | Own manager booking |            No |
| Mark Paid manually            |       No |                  No |            No |
| User/role management          |       No |                  No |           Yes |
| Category management           |       No |                  No |           Yes |
| Aggregate analytics           | Own only |            Own only |           Yes |

Unknown or combined roles fail closed.

## 7. Resource ownership

Ownership middleware applies:

- Customer: `booking.customerId === verifiedUser.id`.
- Manager: `package.managerId === verifiedUser.id` or `booking.managerId === verifiedUser.id`.
- Profile: `profile.ownerId === verifiedUser.id`.
- Admin: authorized administrative scope, not unrestricted financial mutation.

Customer-supplied IDs cannot override resource ownership.

## 8. CORS

- exact frontend origins only;
- no wildcard origin with credentials;
- credentials allowed only for auth endpoints that require them;
- allowed methods restricted to required methods;
- authorization headers allowed;
- provider callback routes may use separate source validation rather than browser CORS;
- local development uses explicit localhost origins.

The browser sends cookies only to BetterAuth auth routes. Business API calls
send Bearer tokens and omit cookies. CORS permits credentials only for the
configured exact frontend origins.

## 9. Secure cookies

- HttpOnly.
- Secure in production.
- `SameSite=None` and HTTPS for cross-site frontend/backend cookie flows if cross-site is required; otherwise exact same-site/subdomain configuration is preferred.
- no secrets or bearer tokens in localStorage.
- short session and JWT lifetimes.

## 10. Rate limiting

Apply per-IP and/or identity limits to:

- sign-in;
- registration;
- password recovery;
- AI requests;
- payment initiation;
- booking creation;
- status transitions;
- callback abuse;
- search and public catalog endpoints only if bots require it.

Limit behavior must use a safe user-facing response and centralized logging.

## 11. Input validation

- Zod validation at every external boundary.
- strict schemas reject/strip unexpected fields.
- use MongoDB-safe identifier types.
- no regex/user input used for raw Mongo query operators.
- validate pagination bounds and sort fields.
- validate positive integer guest counts.
- validate future event dates and provider-expected formats.
- validate image MIME and size.
- reject signed/hex payload values containing unexpected objects or operators.

## 12. Image security

- Cloudinary/ImgBB credentials remain server-only.
- upload images only through the server; do not expose provider credentials to the browser.
- validate image file type and size before upload.
- store public IDs and URLs with ownership.
- reject scripts, executable, and mismatched MIME content.

## 13. Payment security

- SSLCommerz credentials and callbacks are server-only.
- payment amount and currency are resolved from server persisted data.
- no browser-supplied amount/status/transaction result is trusted.
- browser success/failure/cancel routes never mark Paid.
- callback authenticity and transaction verification are mandatory.
- verified amount, currency, booking ID, current state, and provider success are checked.
- `bookingId + transactionId` uniqueness prevents duplicate payment records.
- payment booking update uses the expected `Completed + Unpaid` state.
- callback handling is idempotent.
- no manual Manager/Admin Paid endpoint.

## 14. AI security

- Gemini key remains server-only and is sent in the `x-goog-api-key` header, never in a URL query string; provider HTTP bodies and keys are never returned or logged.
- `POST /api/v1/ai/recommendations` is restricted to active authenticated Customers (`requireAuth` + `requireRole("customer")`); anonymous callers receive 401 and Manager/Admin accounts receive 403.
- Requests are rate limited per authenticated account (not per shared IP) on a short burst window and a daily usage quota before any Gemini call.
- Message, context, and history use strict Zod schemas with bounded lengths/counts and allowlisted context fields; unexpected fields and role/ID overrides are rejected.
- Prompt-injection patterns in the message, context, or history are rejected with `PROMPT_INJECTION_REJECTED` before retrieval or provider calls.
- AI receives only sanitized, public published package data (published, active, active category, active Manager) plus the customer request, bounded safe history (last 6 entries, control characters stripped, length-capped), and server-computed request requirements. No credentials, payment data, emails, user IDs, or other customer records are sent.
- AI cannot call internal functions, access MongoDB, or mutate state; it has no tools and no booking/payment capability.
- Provider responses are advisory and revalidated: strict JSON schema, package IDs must exist in the retrieved shortlist (any fabricated or unretrieved ID rejects the response with 502 `AI_RESPONSE_REJECTED`), and suggested menu item names are filtered to exact menu names belonging to that package.
- Package names, prices, totals, guest ranges, categories, descriptions, images, and exclusion reasons returned to the client are reconstructed server-side from MongoDB records.
- Provider failures, timeouts, blocked prompts, and unusable responses map to a safe 502 `AI_PROVIDER_UNAVAILABLE` without leaking provider details.

## 15. Notification security

- recipients are derived from the authenticated user and server-side event ownership; clients never supply recipient IDs.
- every list, count, mark-read, read-all, and delete query includes `userId` from the verified session/JWT, so another user's notification cannot be read, mutated, or deleted (missing and foreign IDs both return `404 NOTIFICATION_NOT_FOUND`).
- payloads contain only resource-safe titles, messages, and `{ type, id }` references; no secrets, payment credentials, or unrelated customer data.
- notification queries and writes are scoped by active roles; admin broadcasts resolve only active Admin accounts.
- booking workflow notifications are inserted with the domain change in the same MongoDB transaction; administrative/audit notification failures are logged and never reverse committed state or expose failure details to clients.
- duplicate prevention uses deterministic `dedupeKey` values plus a partial unique index on `{ userId, dedupeKey }`; retries and concurrent inserts recover the existing record instead of creating duplicates.
- no email/SMS/push provider is configured; email delivery is intentionally deferred until an approved provider and secure sender credentials exist. No invented credentials are stored or used.

## 16. Data and logging security

- never log passwords, JWTs, session tokens, Cloudinary/ImgBB keys, Gemini keys, or full payment secrets.
- redact emails and addresses where event logs do not require them.
- audit privileged and financial actions.
- restrict MongoDB credentials by least privilege.
- use TLS for database and provider connections.

## 17. Deployment security

- separate environment variables for development/sandbox/prod.
- no secrets in the Next.js browser bundle.
- Vercel/Render/Railway production secrets use platform secret stores.
- rotate JWT signing keys and BetterAuth secrets according to policy.
- restrict MongoDB Atlas network access.
- enable HTTPS for frontend, backend, auth, and callbacks.

## 18. Registration and bootstrap safeguards

- Email/password registration is enabled with a 12–128 character password
  policy; BetterAuth uses its default scrypt password hashing.
- Public registration has no role/status inputs. `role` and `status` use
  BetterAuth `input: false`, server defaults, and a user creation hook that
  forces `customer` and `active`.
- Google account creation requires a verified provider email. Implicit linking
  is limited to verified provider emails and does not permit different email
  addresses.
- The first Admin is assigned by the private `auth:bootstrap-admin` CLI only.
  It requires an existing active customer, an empty Admin set, a one-time
  MongoDB state lock, and a transaction. No public Admin registration path
  exists.
- The Admin role API can assign `customer`, `manager`, or `admin`, but only to
  an existing account and only from an authenticated Admin session. The change
  is transactional, writes a `USER_ROLE_CHANGED` audit entry, and refuses to
  demote or deactivate the last active Administrator, so no public or
  self-service path can create an Admin.
