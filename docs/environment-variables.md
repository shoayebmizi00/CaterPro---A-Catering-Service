# Environment Variables

CaterPro loads server configuration from a root `.env` file locally and from
the hosting provider's secret store in deployment. Browser configuration belongs
in `client/.env.local` locally and in Vercel project settings in deployment.
Both environment files are ignored by Git; `.env.example` and
`client/.env.example` contain placeholders only.

**Never put server secrets in a `NEXT_PUBLIC_*` variable.** Next.js inlines
those values into the browser bundle. If a secret has been committed, pasted
into a log, or shared in chat, rotate it before redeploying.

## Server-only variables (root `.env` / Render)

The server validates these variables with Zod at startup in
`server/src/config/env.js`. Invalid configuration stops the process instead of
silently running with unsafe defaults.

### Runtime and network

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production`. Production enables stricter validation and disables local disk uploads. |
| `PORT` | No | `5000` | HTTP listener port. Render supplies `PORT` automatically. |
| `LOG_LEVEL` | No | `info` | `fatal`, `error`, `warn`, `info`, `debug`, `trace`, or `silent`. |
| `CLIENT_ORIGINS` | Production: yes | `http://localhost:3000` | Comma-separated allowed frontend origins. Every origin must use HTTPS in production. |
| `API_PUBLIC_URL` | Production: yes | `http://localhost:<PORT>` | Public API origin used to build payment callback URLs. Must be HTTPS in production. |
| `REQUEST_BODY_LIMIT_BYTES` | No | `1048576` | JSON and URL-encoded body limit, up to 10 MiB. |
| `API_RATE_LIMIT_WINDOW_MS` | No | `900000` | API rate-limit window in milliseconds. |
| `API_RATE_LIMIT_MAX` | No | `300` | API requests allowed per window, per process. |
| `AUTH_RATE_LIMIT_WINDOW_MS` | No | `900000` | Auth rate-limit window in milliseconds. |
| `AUTH_RATE_LIMIT_MAX` | No | `10` | Auth attempts allowed per window, per process. |

### Database

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `MONGODB_URI` | Production: yes | `mongodb://127.0.0.1:27017/caterpro` | Must be explicitly set in production. Use a MongoDB Atlas or replica-set URI so booking and moderation transactions work. |
| `MONGODB_DB_NAME` | No | `caterpro` | Database name. |
| `MONGODB_CONNECT_TIMEOUT_MS` | No | `3000` | Connection timeout, 250–30000 ms. |

### Authentication and OAuth

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `BETTER_AUTH_SECRET` | Production: yes | — | At least 32 characters. Generate a random value and never commit it. |
| `BETTER_AUTH_URL` | Production: yes | `http://localhost:5000` | Public frontend origin that serves `/api/auth/*` through the Next.js rewrite. Must be HTTPS in production. |
| `JWT_ISSUER` | Production: yes (directly or via `BETTER_AUTH_URL`) | `BETTER_AUTH_URL` | Must be HTTPS in production. Normally the frontend origin. |
| `JWT_AUDIENCE` | No | `caterpro-api` | JWT audience claim. |
| `JWT_JWKS_URL` | Production: yes (directly or via default) | `<BETTER_AUTH_URL>/api/auth/jwks` | Must be HTTPS in production. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Production: yes | — | Must be set together. Register `<BETTER_AUTH_URL>/api/auth/callback/google`. |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Production: yes | — | Must be set together. Register `<BETTER_AUTH_URL>/api/auth/callback/github`. |

Locally, `BETTER_AUTH_URL` is `http://localhost:3000` because the browser talks
to the Next.js origin and Next.js rewrites `/api/auth/*` to Express.

### Image storage

The server supports two server-side upload providers. **Cloudinary is selected
whenever `CLOUDINARY_URL` or all three explicit Cloudinary credentials are
configured.** ImgBB is used only
when Cloudinary is not configured and `IMGBB_API_KEY` is present. In
development, local disk storage under `server/uploads/` is used when neither
provider is configured. Production has no local-disk fallback: upload endpoints
return `503 IMAGE_STORAGE_UNAVAILABLE` with "Image storage is not configured."
until a provider is configured.

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `CLOUDINARY_URL` | For Cloudinary | — | Single-variable Cloudinary format: `cloudinary://<api_key>:<api_secret>@<cloud_name>`. Server-only. |
| `CLOUDINARY_CLOUD_NAME` | For explicit Cloudinary config | — | Cloud name from the Cloudinary console. |
| `CLOUDINARY_API_KEY` | For explicit Cloudinary config | — | Cloudinary API key. Server-only. |
| `CLOUDINARY_API_SECRET` | For explicit Cloudinary config | — | Cloudinary API secret. Server-only. |
| `CLOUDINARY_UPLOAD_MAX_BYTES` | No | `5242880` | Cloudinary upload limit, 1024 bytes–10 MiB. |
| `IMGBB_API_KEY` | For ImgBB fallback | — | Free key from <https://api.imgbb.com/>. Used only when Cloudinary is unconfigured. Server-only. |
| `IMGBB_TIMEOUT_MS` | No | `15000` | ImgBB request timeout, 1000–60000 ms. |
| `IMGBB_UPLOAD_MAX_BYTES` | No | `5242880` | ImgBB upload limit, 1024 bytes–32 MiB. |

Validation and behavior:

- Configure Cloudinary with either the single `CLOUDINARY_URL`
  (`cloudinary://<api_key>:<api_secret>@<cloud_name>`) or all three explicit
  variables. When both forms are supplied, the explicit triple takes
  precedence.
- Setting one or two explicit Cloudinary values without the other required
  values stops startup with an error, even if `CLOUDINARY_URL` is present.
  Configure all three explicit values together, use `CLOUDINARY_URL` alone, or
  remove the partial values.
- A malformed `CLOUDINARY_URL` stops startup with a configuration error that
  does not print the credential value.
- Blank provider variables are treated as unset.
- Cloudinary assets use public IDs under `caterpro/`; ImgBB assets use `imgbb/`.
  Deleting an unused Cloudinary asset calls the Cloudinary destroy API. ImgBB
  has no programmatic delete API, so deleting its database record leaves the
  remote file accessible by URL unless it is removed manually with the
  upload's `delete_url`.
- Existing Cloudinary and ImgBB URLs remain accepted by client and category
  URL allowlists, so switching providers does not break previously stored
  images.
- `GET /api/v1/health` and `/api/v1/health/ready` report
  `data.imageStorage.status` (`configured` or `not_configured`) and
  `data.imageStorage.provider` (`cloudinary`, `imgbb`, or `local`), without
  exposing credentials. A production deployment with both Cloudinary and
  ImgBB configured reports `cloudinary`.

### AI assistant

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | No | — | Enables the AI catering assistant. Server-only. |
| `GEMINI_MODEL` | No | `gemini-flash-lite-latest` | Provider model identifier. |
| `GEMINI_TIMEOUT_MS` | No | `15000` | Request timeout, 1000–60000 ms. |
| `GEMINI_MAX_REQUESTS_PER_WINDOW` | No | `10` | Per-account rate limit, 1–100. |
| `GEMINI_MAX_REQUESTS_PER_DAY` | No | `50` | Per-account daily limit, 1–1000. |

### Payments

`SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD` must be set together and
are required for production startup by the current production validator. Use
the official sandbox store (`testbox` / `qwerty`) only for sandbox testing and
configure your own credentials for a deployed sandbox or live store.
`SSLCOMMERZ_IS_LIVE` defaults to `false` and must be explicitly `true` only
after verifying a real merchant account; `SSLCOMMERZ_TIMEOUT_MS` defaults to
`15000`.

Stripe is optional: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and
`STRIPE_TIMEOUT_MS` (default `10000`) enable Stripe Checkout/webhook support
only when intentionally configured on both the server and frontend.

### Administrator bootstrap

`BOOTSTRAP_ADMIN_EMAIL` is not a runtime variable. Pass it only for the
one-time `npm run auth:bootstrap-admin` command for an existing active customer
account and remove it from the shell afterward, as described in
[Authentication](./authentication.md).

## Public browser variables (`client/.env.local` / Vercel)

These values are compiled into the frontend bundle. They must contain public
origins and contact details only.

| Variable | Required | Local example | Production notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Yes | `http://localhost:5000/api/v1` | Must end in `/api/v1`, without query or hash; HTTPS in production. |
| `NEXT_PUBLIC_AUTH_BASE_URL` | Recommended | `http://localhost:3000` | Frontend origin without a path. Production must be HTTPS. Falls back to `NEXT_PUBLIC_SITE_URL`, the Vercel production origin, then localhost. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | `http://localhost:3000` | Canonical public site origin used for metadata, sitemap, and auth fallback. |
| `NEXT_PUBLIC_INSTAGRAM_URL` | No | blank | Verified HTTPS social/profile link. |
| `NEXT_PUBLIC_FACEBOOK_URL` | No | blank | Verified HTTPS social/profile link. |
| `NEXT_PUBLIC_LINKEDIN_URL` | No | blank | Verified HTTPS social/profile link. |
| `NEXT_PUBLIC_X_URL` | No | blank | Verified HTTPS social/profile link. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | No | blank | Public footer contact email. |
| `NEXT_PUBLIC_CONTACT_PHONE` | No | blank | Public footer contact phone. |
| `NEXT_PUBLIC_CONTACT_ADDRESS` | No | blank | Public footer contact address. |

## Production rendering example

For the current deployment targets:

```dotenv
# Render backend (server-only)
NODE_ENV=production
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
MONGODB_DB_NAME=caterpro
BETTER_AUTH_SECRET=<random 32+ character secret>
BETTER_AUTH_URL=https://cater-pro-a-catering-service-webser-teal.vercel.app
JWT_ISSUER=https://cater-pro-a-catering-service-webser-teal.vercel.app
JWT_JWKS_URL=https://cater-pro-a-catering-service-webser-teal.vercel.app/api/auth/jwks
CLIENT_ORIGINS=https://cater-pro-a-catering-service-webser-teal.vercel.app
API_PUBLIC_URL=https://caterpro-a-catering-service.onrender.com
GOOGLE_CLIENT_ID=<google client id>
GOOGLE_CLIENT_SECRET=<google client secret>
GITHUB_CLIENT_ID=<github client id>
GITHUB_CLIENT_SECRET=<github client secret>
SSLCOMMERZ_STORE_ID=<sandbox or live store id>
SSLCOMMERZ_STORE_PASSWORD=<store password>
SSLCOMMERZ_IS_LIVE=false
CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
# Or, instead of CLOUDINARY_URL:
# CLOUDINARY_CLOUD_NAME=<cloud name>
# CLOUDINARY_API_KEY=<api key>
# CLOUDINARY_API_SECRET=<api secret>
# Optional fallback only when Cloudinary is removed:
# IMGBB_API_KEY=<imgbb key>
```

```dotenv
# Vercel frontend (public)
NEXT_PUBLIC_API_BASE_URL=https://caterpro-a-catering-service.onrender.com/api/v1
NEXT_PUBLIC_AUTH_BASE_URL=https://cater-pro-a-catering-service-webser-teal.vercel.app
NEXT_PUBLIC_SITE_URL=https://cater-pro-a-catering-service-webser-teal.vercel.app
```

Do not set server secrets in Vercel's frontend environment unless the backend
is deployed there as a separate project using the `server/vercel.json`
configuration.
