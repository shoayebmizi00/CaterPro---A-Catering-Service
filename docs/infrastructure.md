# CaterPro Infrastructure

## 1. Local development

Recommended local topology:

```text
Browser
  -> Next.js http://localhost:3000
  -> Express http://localhost:5000
  -> MongoDB local Docker or MongoDB Atlas dev cluster

Express
  -> BetterAuth auth handlers
  -> SSLCommerz sandbox
  -> Gemini development API
  -> Cloudinary upload API (preferred)
  -> ImgBB development API key (optional fallback)
```

Alternative: Next.js rewrites/proxy to Express for same-origin routing during development, while preserving explicit CORS configuration. Production remains separate origins.

## 2. Environment profiles

### Development

- local MongoDB or dedicated Atlas development cluster;
- sandbox SSLCommerz;
- Cloudinary credentials, or ImgBB API key fallback, or local development upload storage;
- Gemini development key;
- HTTP allowed only on loopback;
- verbose server logs;
- test-friendly seed data only in development/test databases.

### Test

- isolated MongoDB database;
- mocked or sandbox external services;
- deterministic secrets;
- no production credentials;
- Supertest for API integration;
- Playwright for browser flows.

### Production

- MongoDB Atlas;
- SSLCommerz sandbox initially, then production credentials only after verification;
- Vercel frontend;
- Render or Railway backend;
- production Cloudinary credentials (ImgBB fallback only when intentionally configured);
- production Gemini key;
- centralized structured logging;
- HTTPS only.

## 3. Production topology

```text
Internet
  -> Vercel / Next.js
  -> Render or Railway / Express
  -> MongoDB Atlas

Render/Railway -> SSLCommerz
Render/Railway -> Gemini
Render/Railway -> Cloudinary (preferred) or ImgBB fallback
SSLCommerz -> Render/Railway callback endpoint
```

- Frontend and backend scale independently.
- Express instances remain stateless except for database-backed provider records.
- MongoDB sessions and application data provide shared state.
- JWT JWKS is database-backed and public.
- Callback and payment operations are safe across multiple instances.

## 4. MongoDB Atlas

- dedicated cluster per environment;
- least-privilege database users;
- TLS;
- IP/network allowlists;
- backup policy enabled;
- read/write access isolated by environment;
- indexes managed through startup migrations/index configuration;
- transactions enabled where supported for multi-document state changes.

## 5. Deployment configuration

### Vercel

- Next.js build.
- public environment variables only.
- server-only auth configuration not exposed in client bundles.
- frontend callback/redirect URLs configured.
- preview deployments use preview-specific allowed origins if applicable.

### Render or Railway

- Node ESM backend build/start command.
- health endpoint.
- environment variables set in platform secret store.
- minimum instance policy appropriate to expected traffic.
- Graceful shutdown:
  - stop accepting new work;
  - close HTTP server;
  - close MongoDB client;
  - flush logs.

## 6. Health and readiness

The Express API exposes:

- `GET /api/v1/health/live`: process liveness; does not depend on MongoDB.
- `GET /api/v1/health/ready`: readiness; pings MongoDB and returns HTTP 503
  when it is unavailable.
- `GET /api/v1/health`: legacy diagnostic response containing application,
  database, and image-storage provider status. Use `/live` and `/ready` for
  orchestrator probes.

The readiness probe's HTTP status currently depends on MongoDB only. Health
responses also include `imageStorage.status` and `imageStorage.provider` so a
deployment can be checked for missing provider credentials without
authenticating or revealing secret values. Provider credentials are never
reported by health responses.

## 7. Environment variables

Required server configuration:

- `NODE_ENV`
- `PORT`
- `MONGODB_URI`
- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL`
- `JWT_ISSUER`
- `JWT_AUDIENCE`
- `JWT_JWKS_URL`
- `CLIENT_ORIGINS`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GITHUB_CLIENT_ID`
- `GITHUB_CLIENT_SECRET`
- `AUTH_RATE_LIMIT_WINDOW_MS`
- `AUTH_RATE_LIMIT_MAX`
- `GEMINI_API_KEY`
- `GEMINI_MODEL`

Production must set `MONGODB_URI` explicitly. The server does not use its
development localhost default in production and will not start if MongoDB
initialization fails. Online payment initiation and callback verification use
the SSLCommerz server-side API with `SSLCOMMERZ_STORE_ID`,
`SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_IS_LIVE`, and `API_PUBLIC_URL`.
`API_PUBLIC_URL` must be a public HTTPS origin in production because SSLCommerz
posts both browser returns and IPN callbacks to it; localhost credentials and
callbacks should be verified against a tunnel or deployed sandbox environment
before enabling live mode. Browser return callbacks can reach a local Express
server, but IPN delivery requires a publicly reachable HTTPS `API_PUBLIC_URL`.
Customer/shipping fields sent to SSLCommerz are sanitized to ASCII because the
gateway rejects non-ASCII values in those fields.

Google and GitHub OAuth credentials must remain server-side. The Better Auth
base URL is the frontend origin; Next.js proxies `/api/auth/*` to Express.
Locally set `BETTER_AUTH_URL=http://localhost:3000` and register:

- `http://localhost:3000/api/auth/callback/google`
- `http://localhost:3000/api/auth/callback/github`

In production, set `BETTER_AUTH_URL`, `JWT_ISSUER`,
`NEXT_PUBLIC_AUTH_BASE_URL`, and `NEXT_PUBLIC_SITE_URL` to the same HTTPS
frontend origin, and register `${BETTER_AUTH_URL}/api/auth/callback/google`
and `${BETTER_AUTH_URL}/api/auth/callback/github` with the providers. Ensure
the frontend rewrites forward `/api/auth/:path*` to
`${NEXT_PUBLIC_API_BASE_URL}`'s Express origin.

Both providers are required in production. For local development, set each
provider's ID and secret together; an unconfigured provider returns an
authentication error instead of being silently enabled.

Cloudinary is preferred for image storage. Configure either the standard
`CLOUDINARY_URL` (`cloudinary://<api_key>:<api_secret>@<cloud_name>`) or all
three explicit values (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
`CLOUDINARY_API_SECRET`); when both are present, the explicit triple takes
precedence. Production uploads then use Cloudinary and deleting an unused asset
removes it through the Cloudinary API. Setting a partial explicit set stops the
server at startup:

- `CLOUDINARY_URL`, or `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
  `CLOUDINARY_API_SECRET`
- `CLOUDINARY_UPLOAD_MAX_BYTES` (optional; default 5 MiB, maximum 10 MiB)

If Cloudinary is not configured, ImgBB can be used as a fallback with
`IMGBB_API_KEY` (from <https://api.imgbb.com/>), `IMGBB_TIMEOUT_MS` (optional;
default 15 seconds), and `IMGBB_UPLOAD_MAX_BYTES` (optional; default 5 MiB,
maximum 32 MiB). ImgBB has no programmatic deletion endpoint, so removing an
image from a package or replacing a profile image updates MongoDB immediately
while the old ImgBB file remains publicly reachable unless it is removed
manually through the upload response's `delete_url`.

In development, if neither provider is configured, uploads are stored under
`server/uploads/`, served by the API; this directory is ignored by Git and
should be backed up only if local persistence is needed. Production has no
local-disk fallback: without a configured provider, upload endpoints return
`503 IMAGE_STORAGE_UNAVAILABLE` ("Image storage is not configured.").

Public Next.js variables must contain only safe values. Secrets must never use a `NEXT_PUBLIC_` prefix.

The public website also uses:

- `NEXT_PUBLIC_API_BASE_URL`: the Express `/api/v1` base URL.
- `NEXT_PUBLIC_AUTH_BASE_URL`: the frontend origin used for Better Auth. The
  Next.js rewrites proxy auth requests to Express, so OAuth callback URLs and
  session cookies use this origin.
- `NEXT_PUBLIC_SITE_URL`: the canonical HTTPS origin used for metadata and the
  sitemap in production. Sitemap entries are omitted if it is not configured.
- `NEXT_PUBLIC_INSTAGRAM_URL`, `NEXT_PUBLIC_FACEBOOK_URL`, and
  `NEXT_PUBLIC_LINKEDIN_URL`: optional verified HTTPS links; unset links are not
  rendered.

Contact submissions and explicit newsletter subscriptions are stored in
MongoDB for Admin review. These endpoints do not send email or newsletter
campaigns; connect a delivery provider and define retention/unsubscribe policy
before enabling outbound messaging.

## 8. CI/CD

Minimum pipeline:

1. install dependencies;
2. lint;
3. format check;
4. server unit tests;
5. Supertest integration tests;
6. Playwright smoke/E2E tests;
7. production build;
8. deploy backend;
9. deploy frontend;
10. run post-deployment health checks.

Payment callback tests must use sandbox/test provider behavior and never production money.

## 9. Database migrations and indexes

- BetterAuth migrations generate required auth/JWKS schema.
- CaterPro indexes are version-controlled and reviewed.
- Additive migrations run before feature release.
- Destructive migrations require a separate rollback plan.
- Package, booking, and payment indexes support ownership and workflow queries.

## 10. Scalability

- public catalog queries use MongoDB indexes and optional CDN/caching.
- Express remains stateless.
- TanStack Query reduces unnecessary frontend requests.
- MongoDB indexes support role-owned and time-based queries.
- AI and provider requests use limits and retries.
- notification delivery can move to a queue later if volume requires it.
- the current rate limiter is process-local; use shared rate-limit state before
  running multiple production instances.
