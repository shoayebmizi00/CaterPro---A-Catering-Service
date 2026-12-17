# CaterPro Authentication and Authorization

## 1. Components and versions

- Better Auth `1.7.30` runs in the Express service.
- `@better-auth/mongo-adapter` `1.7.30` stores users, sessions, accounts,
  verifications, and JWT signing keys in MongoDB.
- The adapter receives the shared MongoClient so it can use MongoDB
  transactions on Atlas/replica-set deployments.
- The adapter's default ID generator uses BSON ObjectIds, exposing their
  hexadecimal string form as Better Auth IDs. Native user lookups convert valid
  24-character IDs back to ObjectIds.
- Next.js uses the Better Auth React client and JWT client plugin.
- Express business APIs verify JWTs with JOSE and Better Auth's public JWKS.

The Better Auth handler is mounted at `/api/auth/*splat` before Express body
parsing. Better Auth endpoints keep their documented response format; business
APIs use the CaterPro `/api/v1` response envelope.

## 2. Authentication flow

1. A customer registers by email/password or signs in with Google using the
   Next.js Better Auth client.
2. Express validates the trusted origin and issues an HttpOnly session cookie.
   The session is stored in MongoDB, lasts seven days, and refreshes after one
   day of use.
3. The client calls `authClient.token()` when it needs an Express API request.
   The JWT plugin endpoint requires the active Better Auth session.
4. The client sends the returned short-lived token in
   `Authorization: Bearer <token>` to `/api/v1` and does not persist it.
5. Express verifies the JWT cryptographically against
   `GET /api/auth/jwks`, validates its issuer, audience, expiry, subject, and
   API token-use claim, then loads the current role and account status from
   MongoDB.
6. Logout uses Better Auth `signOut`, which revokes the database session and
   clears the cookie.

The Better Auth session cookie is not treated as an Express API bearer token.
Business API calls omit cookies and require the verified Bearer token.

## 3. JWT verification details

- Algorithm: EdDSA using Ed25519 keys, the JWT plugin default and explicit
  configuration.
- Signing keys: generated and stored by Better Auth in MongoDB `jwks`; private
  key encryption remains enabled.
- Rotation: 30-day rotation with a 30-day grace period.
- Expiration: 15 minutes.
- Issuer: `BETTER_AUTH_URL` (overridable by `JWT_ISSUER`).
- Audience: `JWT_AUDIENCE`, default `caterpro-api`.
- JWKS URL: `JWT_JWKS_URL`, default
  `${BETTER_AUTH_URL}/api/auth/jwks`.
- Subject: the Better Auth user ID.
- Additional claim: `tokenUse: "caterpro-api"`.
- Role and status are deliberately omitted from the JWT and loaded from the
  database for every private API request.

Express accepts only Bearer transport, permits only EdDSA, and rejects absent,
invalid, modified, expired, wrong-issuer, wrong-audience, wrong-purpose, or
unknown-user tokens. JWKS key selection and refresh are handled by JOSE's
remote JWKS resolver.

## 4. Registration and role safeguards

- Email and password registration is enabled. Better Auth's default scrypt
  password hashing is used.
- Password length is 12–128 characters.
- Name and email are required; phone is optional and validated; profile image
  is optional and must be an HTTPS URL.
- Email/password sign-in, social sign-in, and registration are limited to 10
  requests per IP per 15-minute window by default, configurable with the
  `AUTH_RATE_LIMIT_*` environment variables.
- Better Auth's MongoDB adapter creates the unique email index.
- `role` and `status` are server-owned fields (`input: false`).
- The user creation hook forces `role: "customer"` and `status: "active"` for
  email and OAuth registration. Extra public registration fields cannot grant
  Admin or Manager access.
- The Admin role endpoint
  `PATCH /api/v1/admin/users/:userId/role` is protected by verified JWT and
  current database role. It permits only `customer` and `manager`; it cannot
  create another Admin.
- `requireOwnership` accepts a server-side resource loader and owner resolver;
  callers cannot supply the authorized resource owner as an override.

### First Admin

There is no public Admin registration endpoint. First register the intended
account as a normal customer, then run the server-only bootstrap command from
`server/`:

```powershell
$env:BOOTSTRAP_ADMIN_EMAIL = "admin@example.com"
npm.cmd run auth:bootstrap-admin
Remove-Item Env:BOOTSTRAP_ADMIN_EMAIL
```

The command requires the target to be an active customer, refuses to run if an
Admin already exists, and uses a one-time MongoDB state lock and transaction to
prevent concurrent bootstrap. It does not create an account or accept a role
from an HTTP request.

## 5. Google OAuth

Set server-only `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. In Google Cloud
Console, add the following authorized redirect URI:

```text
http://localhost:5000/api/auth/callback/google
```

For production, register the corresponding HTTPS Express origin:

```text
https://<api-host>/api/auth/callback/google
```

Also configure the frontend origin as an authorized JavaScript origin where
required by the Google OAuth client. The callback belongs to Express, not the
Next.js origin.

Better Auth account linking is enabled only for matching verified email
addresses; different emails cannot be linked. Google identities must report a
verified email before they can create or link an account. Existing verified
email/password accounts can be implicitly linked when the user signs in with
the same verified Google email. No provider is configured as trusted to bypass
email verification.

OAuth failures return to `/login?error=oauth`, where the user receives a
safe, actionable message. Google provider secrets must never use a
`NEXT_PUBLIC_*` variable.

## 6. Environment variables

Backend values belong in the ignored root `.env` or the deployment secret
store:

| Variable                    | Purpose                                                                    |
| --------------------------- | -------------------------------------------------------------------------- |
| `BETTER_AUTH_SECRET`        | High-entropy Better Auth encryption/signing secret; at least 32 characters |
| `BETTER_AUTH_URL`           | Public Express origin used as Better Auth base URL                         |
| `JWT_ISSUER`                | JWT issuer; defaults to `BETTER_AUTH_URL`                                  |
| `JWT_AUDIENCE`              | API audience; defaults to `caterpro-api`                                   |
| `JWT_JWKS_URL`              | Public Better Auth JWKS endpoint                                           |
| `CLIENT_ORIGINS`            | Comma-separated exact Next.js origins for CORS and trusted origins         |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Sensitive auth-route rate-limit window; default 900000 ms                  |
| `AUTH_RATE_LIMIT_MAX`       | Sensitive auth-route request limit per IP/window; default 10               |
| `GOOGLE_CLIENT_ID`          | Google OAuth client ID                                                     |
| `GOOGLE_CLIENT_SECRET`      | Google OAuth client secret; server-only                                    |
| `MONGODB_URI`               | MongoDB connection string                                                  |
| `MONGODB_DB_NAME`           | Application database                                                       |

Generate a local Better Auth secret with Node.js:

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(48).toString('base64url'))"
```

The frontend uses `NEXT_PUBLIC_API_BASE_URL`, which must include `/api/v1` (for
example `http://localhost:5000/api/v1`). This variable contains only a public
API URL, never a secret.

Production configuration requires HTTPS for the Better Auth URL, JWKS URL,
issuer, API URL, and all allowed client origins, plus the Better Auth secret
and Google OAuth credentials.

## 7. Cookies, CORS, and deployment

- Development: `HttpOnly; SameSite=Lax`; Secure is off for local HTTP.
- Production: `HttpOnly; Secure; SameSite=None` for cross-site Vercel-to-Express
  auth requests. Cookies remain host-only.
- Express CORS allows only the configured `CLIENT_ORIGINS` and enables
  credentials for Better Auth cookie requests.
- Better Auth `trustedOrigins` uses the same explicit frontend allowlist;
  built-in CSRF and origin checks remain enabled.
- Auth client calls use `credentials: "include"`. API client calls use
  `credentials: "omit"` and a Bearer token.
- Configure the production Express URL, Google callback, and Vercel
  `NEXT_PUBLIC_API_BASE_URL` consistently.

## 8. Verification

Backend unit tests cover valid and invalid JWT signatures, expiration,
tampering, role checks, inactive accounts, unauthorized calls, and
cross-user ownership. Admin role schema tests reject Admin role assignment and
mass-assigned fields.

Mongo-backed registration/token integration tests are opt-in. The test URI
must point to a dedicated non-production test database or a non-production
assignment database explicitly authorized for testing. Tests use random,
unique `example.invalid` addresses and remove only the corresponding user,
account, session, and verification records; they never drop a database:

```powershell
$env:AUTH_TEST_MONGODB_URI = "<dedicated test-cluster URI>"
Set-Location server
npm.cmd run test:auth
Remove-Item Env:AUTH_TEST_MONGODB_URI
```

The test database account must be allowed to create collections and indexes.
Never point this variable at a production cluster.
