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
parsing. The browser uses the frontend origin for Better Auth. Next.js rewrites
`/api/auth/*` to Express, so the provider callback and session cookie stay on
the frontend host while Better Auth is still executed by the Express service.
Better Auth endpoints keep their documented response format; business APIs use
the CaterPro `/api/v1` response envelope.

## 2. Authentication flow

1. A customer registers by email/password or signs in with Google or GitHub
   using the Next.js Better Auth client.
2. The browser sends the auth request to the same-origin Next.js `/api/auth`
   route. Next.js proxies it to Express, which validates the trusted origin
   and issues an HttpOnly session cookie for the frontend host. The session is
   stored in MongoDB, lasts seven days, and refreshes after one day of use.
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
- The signup page's Manager choice submits a manager application with a
  business name and optional message. The account remains a Customer while
  pending or rejected; only an Admin review can promote it to Manager.
- Admins review pending applications from the manager-management page. Approval
  updates the account role, application status, and audit record in one
  transaction. Declining leaves the account as a Customer.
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

## 5. Google and GitHub OAuth

Set server-only provider credentials. For local development, set
`BETTER_AUTH_URL` and `JWT_ISSUER` to `http://localhost:3000`, set
`JWT_JWKS_URL` to `http://localhost:3000/api/auth/jwks`, and set the frontend
`NEXT_PUBLIC_AUTH_BASE_URL` to `http://localhost:3000`. Add these exact callback
URLs in the provider consoles:

- Google Cloud Console → OAuth client → **Authorized redirect URIs**:
  `http://localhost:3000/api/auth/callback/google`
- GitHub Developer Settings → OAuth App → **Authorization callback URL**:
  `http://localhost:3000/api/auth/callback/github`

For Google, also add `http://localhost:3000` as an authorized JavaScript
origin. The Express service still listens on port 5000; its API base remains
`NEXT_PUBLIC_API_BASE_URL=http://localhost:5000/api/v1`.

The browser and provider callback use the frontend host. Next.js proxies the
callback request to Express using its `/api/auth/:path*` rewrite. Do not
register the Express host (`localhost:5000`) as the callback while using this
setup. Better Auth derives the OAuth `redirect_uri` from `BETTER_AUTH_URL`;
leaving it set to `http://localhost:5000` causes the provider's
`redirect_uri_mismatch` even when its console has the `localhost:3000` URL.
Restart both the Express and Next.js development servers after changing these
environment values.

For production, set `NEXT_PUBLIC_AUTH_BASE_URL`, `NEXT_PUBLIC_SITE_URL`,
`BETTER_AUTH_URL`, and `JWT_ISSUER` to the same HTTPS frontend origin. Set
`JWT_JWKS_URL` to
`${NEXT_PUBLIC_AUTH_BASE_URL}/api/auth/jwks`, and confirm the frontend proxy
rewrites `/api/auth/*` to the Express API origin. Register the resulting
frontend callback URLs in both provider consoles.

Better Auth account linking is enabled only for matching verified email
addresses; different emails cannot be linked. Google identities must report a
verified email before they can create or link an account. The same verified
email requirement applies to GitHub. Existing verified email/password accounts
can be linked when a provider returns the same verified email. Provider
credentials remain server-only and must never use a `NEXT_PUBLIC_*` variable.

OAuth failures return to `/login?error=oauth&provider=<provider>`, where the
user receives a provider-specific message. Manager applications currently use
email registration so the business details can be submitted securely with the
registration request; social registration creates a Customer account.

## 6. Environment variables

Backend values belong in the ignored root `.env` or the deployment secret
store:

| Variable                    | Purpose                                                                    |
| --------------------------- | -------------------------------------------------------------------------- |
| `BETTER_AUTH_SECRET`        | High-entropy Better Auth encryption/signing secret; at least 32 characters |
| `BETTER_AUTH_URL`           | Public frontend origin used by Better Auth for OAuth callbacks and issuer  |
| `JWT_ISSUER`                | JWT issuer; defaults to `BETTER_AUTH_URL`                                  |
| `JWT_AUDIENCE`              | API audience; defaults to `caterpro-api`                                   |
| `JWT_JWKS_URL`              | Public Better Auth JWKS endpoint                                           |
| `CLIENT_ORIGINS`            | Comma-separated exact Next.js origins for CORS and trusted origins         |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Sensitive auth-route rate-limit window; default 900000 ms                  |
| `AUTH_RATE_LIMIT_MAX`       | Sensitive auth-route request limit per IP/window; default 10               |
| `GOOGLE_CLIENT_ID`          | Google OAuth client ID                                                     |
| `GOOGLE_CLIENT_SECRET`      | Google OAuth client secret; server-only                                    |
| `GITHUB_CLIENT_ID`          | GitHub OAuth client ID                                                     |
| `GITHUB_CLIENT_SECRET`      | GitHub OAuth client secret; server-only                                    |
| `MONGODB_URI`               | MongoDB connection string                                                  |
| `MONGODB_DB_NAME`           | Application database                                                       |

Generate a local Better Auth secret with Node.js:

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(48).toString('base64url'))"
```

The frontend uses `NEXT_PUBLIC_API_BASE_URL`, which must include `/api/v1` (for
example `http://localhost:5000/api/v1`), and `NEXT_PUBLIC_AUTH_BASE_URL`, the
frontend origin (for example `http://localhost:3000`). Next.js proxies
Better Auth and local image requests to the API origin. These are public URLs,
not secrets.

Production configuration requires HTTPS for the Better Auth URL, JWKS URL,
issuer, API URL, and all allowed client origins, plus the Better Auth secret
and Google and GitHub OAuth credentials.

## 7. Cookies, CORS, and deployment

- Development: `HttpOnly; SameSite=Lax`; Secure is off for local HTTP.
- Production: `HttpOnly; Secure; SameSite=Lax`. The frontend proxy makes browser
  auth calls same-origin; cookies remain host-only.
- Express CORS allows only the configured `CLIENT_ORIGINS` and enables
  credentials for Better Auth cookie requests.
- Better Auth `trustedOrigins` uses the same explicit frontend allowlist;
  built-in CSRF and origin checks remain enabled.
- Auth client calls use `credentials: "include"`. API client calls use
  `credentials: "omit"` and a Bearer token.
- Configure the production Express URL, frontend authentication origin,
  provider callbacks, Next.js proxy destination, and Vercel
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
