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

Architecture:

- BetterAuth manages identity and database-backed session state.
- The primary browser session is a secure HttpOnly session cookie.
- Logout/revocation is performed through BetterAuth.
- Session expiration and refresh follow configured BetterAuth session rules.
- Private Express APIs use the JWT plugin token flow rather than trusting browser cookie state at Express.
- The JWT plugin private key is encrypted by BetterAuth by default and key rotation may be enabled.

Official BetterAuth documentation was consulted at:

- `/docs/plugins/jwt`
- `/docs/plugins/bearer`
- `/docs/integrations/express`
- `/docs/concepts/session-management`

## 3. JWT generation and delivery

The frontend:

1. establishes a BetterAuth session;
2. uses the BetterAuth JWT client plugin;
3. obtains a token from `/token`;
4. sends the token as `Authorization: Bearer <token>`;
5. obtains a fresh token when expiry requires it.

The BetterAuth JWT configuration must set:

- `baseURL` or explicit issuer/audience values;
- a short expiration appropriate for API use;
- a payload definition containing user identity and optional non-authoritative role hint;
- JWKS key storage and rotation configuration.

The JWT plugin default expiration is 15 minutes in the documented behavior. The configured value must be consistent with Express verification and token refresh behavior.

No JWT secret is embedded in Next.js or browser code. JWT signing private keys remain on the auth server.

## 4. JWT verification in Express

Express verifies tokens using JOSE and the BetterAuth JWKS endpoint:

- retrieve/publicly cache JWKS;
- select by `kid`;
- verify signature;
- verify expiration;
- verify issuer;
- verify audience;
- verify subject is a non-empty user identifier;
- reject malformed or unexpected algorithms;
- refetch JWKS when `kid` is unknown.

The auth server and Express must use identical issuer/audience values. The documented default is the BetterAuth `BASE_URL` when neither is configured.

## 5. Current identity and role

JWT claims are not sufficient for authorization:

- Express loads the user by the verified subject/identity;
- Express verifies account active status;
- Express loads current role from MongoDB;
- Express verifies that role is one of Customer, Catering Manager, or Admin;
- Express rejects deactivated users;
- privileged operations require current database role.

This prevents stale JWT role claims from retaining access after promotion, demotion, or deactivation.

## 6. Role-based access control

Permissions:

| Operation | Customer | Catering Manager | Admin |
|---|---:|---:|---:|
| Public package browse | Yes | Yes | Yes |
| Own profile | Yes | Yes | Yes |
| Own booking create/cancel | Yes | No by default | No |
| Own package/menu manage | No | Yes | No by default |
| Pending booking accept/reject | No | Own manager booking | No |
| Event status advance | No | Own manager booking | No |
| Mark Paid manually | No | No | No |
| User/role management | No | No | Yes |
| Category management | No | No | Yes |
| Aggregate analytics | Own only | Own only | Yes |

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

- Cloudinary credentials remain server-only.
- use server-side signed upload or unsigned Cloudinary preset only if no unsafe action is exposed.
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

- Gemini key remains server-only.
- authenticated private prompts require authorization.
- public prompts are prompt-length-limited and rate-limited.
- user input is escaped/constrained.
- AI receives only public or authorized context.
- AI cannot call internal functions or mutate state.
- provider responses are advisory and revalidated.

## 15. Notification security

- recipients derive from persisted ownership.
- payloads contain no secrets or unrelated customer data.
- delivery failures do not mutate domain state.
- retry jobs use unique notification IDs.

## 16. Data and logging security

- never log passwords, JWTs, session tokens, Cloudinary secrets, Gemini keys, or full payment secrets.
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

