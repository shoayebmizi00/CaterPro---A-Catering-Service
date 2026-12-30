# Deployment

CaterPro runs as two independently deployed applications:

- **Frontend:** Next.js App Router on Vercel (`client/`).
- **Backend:** Express API on Render (`server/`). A Vercel serverless entry is
  also present in `server/api/index.js` with `server/vercel.json`, but the
  recorded public API is hosted on Render.

The repository does not contain hosting credentials. Configure production
secrets directly in Render and Vercel; never commit `.env`, `.env.local`, or
provider tokens. See [Environment variables](./environment-variables.md) for
every variable, default, and validation rule.

## Recorded deployment targets

| Component | Platform | URL / root |
| --- | --- | --- |
| Frontend | Vercel | `https://cater-pro-a-catering-service-webser-teal.vercel.app`, project root `client/` |
| Backend | Render | `https://caterpro-a-catering-service.onrender.com`, service root `server/` |
| Database | MongoDB Atlas or replica set | Connection provided only through Render's `MONGODB_URI` |

Both platforms can deploy automatically from the `main` branch. Pushing a
commit is therefore a production action: verify lint, tests, and the production
build locally before pushing.

## 1. Prepare external services

1. **MongoDB:** Create a dedicated production database user with least
   privilege, TLS enabled, network access limited to the API host, and backups
   enabled. Use a replica set/Atlas cluster because booking, moderation, and
   bootstrap workflows use transactions. Application indexes are created by
   the API at startup.
2. **BetterAuth/OAuth:** Create Google and GitHub OAuth applications with the
   production callback URLs:
   - `https://<frontend-origin>/api/auth/callback/google`
   - `https://<frontend-origin>/api/auth/callback/github`
   The frontend proxies `/api/auth/*` to the Express API, so the callback origin
   is the frontend origin, not the Render hostname.
3. **Image storage:** In Cloudinary's console, create or select the project and
   copy its environment variable / API credentials. Add **either** the standard
   single `CLOUDINARY_URL` (`cloudinary://<api_key>:<api_secret>@<cloud_name>`)
   **or** all three explicit values `CLOUDINARY_CLOUD_NAME`,
   `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` to Render as server-only
   secrets. When both forms are present, the explicit triple takes precedence.
   Cloudinary is selected automatically whenever either form is valid.
   - The Cloudinary cloud must allow uploads from the API (unsigned uploads are
     not used; the server signs/uploads with the API secret).
   - `res.cloudinary.com` is already allowed in the frontend's
     `next.config.ts` image remote patterns.
   - Never add Cloudinary credentials to Vercel's frontend environment; only
     the Render backend needs them.
4. **Payments/SSLCommerz:** Configure `SSLCOMMERZ_STORE_ID`,
   `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_IS_LIVE=false`, and the public HTTPS
   `API_PUBLIC_URL` as required by the production environment validator. Verify
   sandbox callbacks before enabling live mode.
5. **Gemini (optional):** Add `GEMINI_API_KEY` to enable the AI assistant.

## 2. Deploy the Render backend

1. Create a **Web Service** connected to the repository.
2. Set:
   - Root directory: `server`
   - Runtime: Node 22 LTS (or a compatible current LTS)
   - Build command: `npm ci`
   - Start command: `npm start`
   - Health check path: `/api/v1/health/ready`
3. Add the server environment variables in Render's secret/environment settings.
   At minimum production startup requires:
   - `NODE_ENV=production`
   - `MONGODB_URI`, `MONGODB_DB_NAME`
   - `BETTER_AUTH_SECRET` (32+ characters)
   - `BETTER_AUTH_URL`, `JWT_ISSUER`, `JWT_JWKS_URL`, `CLIENT_ORIGINS`
   - `API_PUBLIC_URL`
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
   - `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`
   - `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`
   - `CLOUDINARY_URL` or the explicit triple `CLOUDINARY_CLOUD_NAME`,
     `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - Optional: `GEMINI_API_KEY`, provider timeout/limit overrides.
4. Use Render's provided `PORT`; do not hard-code a conflicting value.
5. Deploy `main` and wait for the health check to pass.
6. Verify:
   ```powershell
   Invoke-RestMethod https://caterpro-a-catering-service.onrender.com/api/v1/health/live
   Invoke-RestMethod https://caterpro-a-catering-service.onrender.com/api/v1/health/ready
   ```
   The readiness response must include:
   - `data.database.status = "connected"`
   - `data.imageStorage.status = "configured"`
   - `data.imageStorage.provider = "cloudinary"` when Cloudinary credentials
     are active (`imgbb` only if intentionally falling back)

### Keep the Render backend awake (required for fast session checks)

Render free Web Service instances spin down after roughly 15 minutes without
traffic. Because the Vercel frontend checks the session through
`/api/auth/get-session` on every page load, a sleeping backend leaves the
navbar on “Checking session…” for the whole cold boot (often 30–60 seconds).

This repository keeps the backend warm with
`.github/workflows/keep-render-awake.yml`, a scheduled GitHub Actions job that
requests `GET https://caterpro-a-catering-service.onrender.com/api/v1/health/ready`
every five minutes (and can also be run manually from the Actions tab).
Scheduled workflows run only from the default branch, so keep the workflow on
`main`. Scheduled Actions minutes are free for public repositories. If the
repository becomes private, Actions are disabled, or Render still sleeps, point
a free external uptime monitor (UptimeRobot, cron-job.org) at the same
readiness URL every 5–10 minutes, or use a Render instance that does not spin
down. Keeping a free instance awake uses nearly all of Render's 750 free
instance hours per month per workspace.

The frontend also caps auth requests at 15 seconds and disables session refetch
on window focus (`client/src/lib/auth-client.ts`), so a sleeping or unreachable
backend cannot leave a tab stuck on “Checking session…” indefinitely.

## 3. Deploy the Vercel frontend

1. Import the repository into Vercel.
2. Set:
   - Root directory: `client`
   - Framework preset: Next.js
   - Install command: `npm ci`
   - Build command: `npm run build`
3. Add the trailing-`/api/v1` API URL and public origins in Vercel's
   environment settings (Production and Preview as appropriate):
   ```dotenv
   NEXT_PUBLIC_API_BASE_URL=https://caterpro-a-catering-service.onrender.com/api/v1
   NEXT_PUBLIC_AUTH_BASE_URL=https://cater-pro-a-catering-service-webser-teal.vercel.app
   NEXT_PUBLIC_SITE_URL=https://cater-pro-a-catering-service-webser-teal.vercel.app
   ```
   `NEXT_PUBLIC_API_BASE_URL` is mandatory for production builds and must be an
   HTTPS `/api/v1` URL. Do not add any server secrets to Vercel's frontend
   variables.
4. Deploy. The frontend rewrites `/api/auth/*` and `/uploads/*` to the configured
   API origin.

### Optional: backend on Vercel serverless

If the backend is intentionally moved to Vercel instead of Render:

- Create a separate Vercel project with root directory `server`.
- Its server-only environment variables must be configured on that backend
  project, separate from the frontend project.
- `server/vercel.json` routes all requests to `server/api/index.js`, which
  initializes MongoDB indexes and BetterAuth before invoking the Express app.
- Update `NEXT_PUBLIC_API_BASE_URL` on the frontend and `CLIENT_ORIGINS` /
  `BETTER_AUTH_URL` / OAuth callbacks accordingly.
- Re-verify cold-start behavior, database connection reuse, and timeouts.

## 4. Verify the live deployment

Run the manual checklist in
[Production smoke tests](./production-smoke-tests.md). At minimum confirm:

1. Backend `/api/v1/health/ready` is `200` with database connected and image
   storage configured.
2. Frontend loads over HTTPS and its catalog requests reach the Render API.
3. Browser login/registration works through the frontend `/api/auth/*` proxy.
4. A Manager can upload a package image, receives `201`, the returned URL uses
   `https://res.cloudinary.com/...`, and the image renders in the editor and
   catalog.
5. A profile/business image upload succeeds and renders.
6. Logs do not contain credentials, tokens, or connection strings.

The health endpoint reports only the provider name and configured state. It
does not prove that the provider account accepts uploads; an authenticated
upload is the authoritative end-to-end test.

## 5. Fixing "Image storage is not configured"

This message maps to `503 IMAGE_STORAGE_UNAVAILABLE` and occurs when the server
running in production has no active image storage provider.

1. Open Render's environment settings for the backend service.
2. Add either:
   - `CLOUDINARY_URL` with value
     `cloudinary://<api_key>:<api_secret>@<cloud_name>`, **or**
   - all three values: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
     `CLOUDINARY_API_SECRET`.
   The explicit triple must be complete to be valid; partial values stop the
   server at startup. Do not add these to the Vercel frontend project.
3. Ensure the deployed code includes Cloudinary support (the code in `main`
   selects Cloudinary when either credential form is present).
4. Save and redeploy the Render service so the new environment variables are
   loaded. Render environment changes do not affect an already-running instance
   until it restarts.
5. Call `/api/v1/health/ready` and confirm `data.imageStorage.provider` is
   `cloudinary`.
6. Sign in as an active Manager and upload a real image through the deployed
   frontend. A successful upload returns a `res.cloudinary.com` URL.

If the provider still reports `not_configured` after redeploy, check for
whitespace/blank values, confirm the variables are on the correct Render
service, and confirm the deployment commit contains
`server/src/services/image-storage.js` with Cloudinary support. If it reports
`imgbb`, remove the leftover ImgBB-only configuration or confirm the
Cloudinary credential is actually present—Cloudinary takes precedence over
ImgBB.

For ImgBB fallback, set `IMGBB_API_KEY` from <https://api.imgbb.com/> on Render
and redeploy; the provider then reports `imgbb`. ImgBB is not required when
Cloudinary is configured.

## 6. Deployment order and rollback

- Deploy backend changes before or together with frontend changes that depend
  on new API fields. For image storage, ensure both frontend and backend allow
  `res.cloudinary.com` before switching production uploads.
- Keep the previous Render and Vercel deployment available for instant rollback.
- If an image provider causes failures, roll back the backend and frontend
  together only if the older code no longer accepts existing image URLs.
  Current code accepts both Cloudinary and ImgBB URLs.
- Never roll back by committing `.env` files or pasting secrets into a build
  command.

## 7. Operational notes

- Local disk uploads are disabled in production and are not durable across
  Render restarts or multiple instances. Use Cloudinary or ImgBB in production.
- Production databases should not be seeded with development sample packages
  whose image URLs point at `http://localhost:3000/uploads/...`; those URLs are
  unreachable from remote browsers.
- The process-local rate limiter is suitable for a single API instance. Use a
  shared store before scaling Render to multiple instances.
- If a secret is ever exposed in logs, chat, or a commit, rotate it in the
  provider console and update Render/Vercel before redeploying.
