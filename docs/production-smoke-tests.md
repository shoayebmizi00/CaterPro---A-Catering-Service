# Production Smoke Tests

Run this checklist after every production deployment and after any change to
authentication, environment variables, networking, payments, or image storage.
It is a manual/API checklist; these checks are not run automatically against
production by the test suite.

Use a dedicated smoke-test Manager account and small test image you are
authorized to upload. Do not reuse personal passwords in commands or paste
secrets into tickets/logs.

## Recorded environments

```powershell
$Frontend = "https://cater-pro-a-catering-service-webser-teal.vercel.app"
$Api = "https://caterpro-a-catering-service.onrender.com/api/v1"
```

Replace these values if the deployment target changes.

## 1. Health and configuration probe

```powershell
Invoke-RestMethod "$Api/health/live"
Invoke-RestMethod "$Api/health/ready"
Invoke-RestMethod "$Api/health"
```

Pass criteria:

- `/health/live` returns `200` and `data.application.status = "ok"`.
- `/health/ready` returns `200` with `data.database.status = "connected"`.
- `/health/ready` returns `data.imageStorage.status = "configured"`.
- When production is intended to use Cloudinary,
  `data.imageStorage.provider = "cloudinary"`.
  - `provider = "imgbb"` means Cloudinary credentials are not all present on
    the running backend and the fallback is active.
  - `provider = null` with `status = "not_configured"` means no image provider
    is configured; uploads will fail with `IMAGE_STORAGE_UNAVAILABLE`.
- Responses must not contain MongoDB URIs, password values, API keys, JWTs, or
  secret names with values.

The health probe confirms configuration only, not that the Cloudinary account,
API key/secret pair, quota, or upload permissions work. Complete step 5 for an
end-to-end upload verification.

## 2. Public frontend and API availability

Open the frontend in a private browser window:

- Home page loads over HTTPS with no certificate warning.
- After at least 15 minutes without traffic, the header's session check
  resolves in a few seconds instead of remaining on “Checking session…”
  (confirms the Render keep-alive workflow or uptime monitor is active).
- Logo/favicon renders.
- Catalog sections load categories and published packages from the API rather
  than showing an offline/error state.
- A package detail page opens and its valid Cloudinary/ImgBB images render.
- Browser developer tools network/console show no mixed-content errors or
  failed `/api/auth/*` proxy requests.

Public read checks:

```powershell
Invoke-RestMethod "$Api/categories"
Invoke-RestMethod "$Api/packages"
```

Both must return `success = true`. Seeded development packages whose image URLs
point at `http://localhost:3000/uploads/...` are not valid production data;
replace them with uploaded Cloudinary/ImgBB assets.

## 3. Authentication, OAuth, and roles

Through the deployed frontend:

1. Register or sign in with email/password. Confirm the session cookie is
   present on the frontend origin and a protected dashboard route loads.
2. Sign out; confirm protected routes redirect to sign-in.
3. Sign in with Google and GitHub OAuth (if enabled in production). Confirm the
   callback ends on the frontend origin, not the Render origin, and no
   `redirect_uri_mismatch` appears.
4. Confirm API requests send `Authorization: Bearer <token>` and never rely on
   the session cookie for `/api/v1`.
5. Confirm an unauthenticated Manager upload is rejected with `401`:
   ```powershell
   curl.exe -i -X POST "$Api/manager/packages/uploads" -F "file=@C:\path\to\sample.jpg;type=image/jpeg"
   ```
   Expected: `401 UNAUTHENTICATED`.
6. Confirm a Customer account cannot upload manager package images (`403`).

## 4. Obtain a short-lived API token for the Manager smoke account

In the browser while signed in to the frontend as the smoke-test Manager, run
this in the frontend's developer console:

```js
const result = await fetch("/api/auth/token", { credentials: "include" }).then((r) => r.json());
copy(result.token);
```

The token expires in about 15 minutes. In PowerShell:

```powershell
$Token = Read-Host "Paste Manager JWT"
$Headers = @{ Authorization = "Bearer $Token" }
```

Do not save the JWT to a file or commit it.

## 5. Package image upload and delivery (Cloudinary verification)

Use a small valid JPEG, PNG, or WebP file under the configured upload limit
(default 5 MiB):

```powershell
$Sample = "C:\path\to\sample.jpg"
$Upload = curl.exe -s -X POST "$Api/manager/packages/uploads" `
  -H "Authorization: Bearer $Token" `
  -F "file=@$Sample;type=image/jpeg" | ConvertFrom-Json
$Upload | ConvertTo-Json -Depth 5
```

Pass criteria:

- HTTP status/body success; `data.publicId` matches
  `caterpro/packages/<your-manager-id>/<uuid>` when Cloudinary is active.
- `data.url` starts with `https://res.cloudinary.com/`.
- `data.width`, `data.height`, and `data.format` are populated.
- Open `data.url` in a browser: the uploaded image is served over HTTPS.
- In the manager package form, upload the same image from the UI, see the
  preview, save a Draft package, reopen it, and confirm the image persists.
- Publish or create a test package only if appropriate for the smoke account;
  confirm the image renders in the public catalog and Next.js image
  optimization does not report a host allowlist error.

If the response is `503 IMAGE_STORAGE_UNAVAILABLE` with "Image storage is not
configured.", follow the troubleshooting in
[Deployment](./deployment.md#5-fixing-image-storage-is-not-configured).

If the response is `502 IMAGE_UPLOAD_FAILED`, Render logs should contain a
sanitized provider upload error event without the API secret. Check the
Cloudinary cloud name/key/secret, account status, and provider availability;
do not log request bodies or credentials while debugging.

### Cleanup verification

If the uploaded image is not attached to a package, delete it through the API:

```powershell
$Body = @{ publicIds = @($Upload.data.publicId) } | ConvertTo-Json
curl.exe -s -X DELETE "$Api/manager/packages/uploads" `
  -H "Authorization: Bearer $Token" `
  -H "Content-Type: application/json" `
  -d $Body
```

Expected: `success = true` and `data.deleted = 1` (or `0` if it was already
removed). For Cloudinary assets, the server calls the destroy API. A just-created
CDN URL can remain cached briefly; confirm the asset is absent in the Cloudinary
console rather than relying only on an immediate browser check.

For ImgBB fallback assets, the database reference is removed but the remote
image is not programmatically deleted. Use the upload response's manual
`delete_url` if the test asset must be erased from ImgBB.

## 6. Profile and business image uploads

1. As the Manager, upload a profile image from the personal profile page.
   Confirm the response updates the profile and the image URL is HTTPS
   Cloudinary/ImgBB.
2. Upload a business profile image from the Manager business profile page.
   Confirm it saves and renders.
3. As a Customer, upload a profile image and confirm it renders after reload.
4. Replace an existing image and confirm the profile now points to the new
   asset. Cloudinary cleanup removes an unreferenced old asset when applicable;
   ImgBB old files may remain reachable by URL.

## 7. Negative upload validation

With the Manager token:

- Submit a text file renamed as `.jpg` or `Content-Type: image/jpeg`; expect
  `415 UNSUPPORTED_IMAGE_TYPE` or `IMAGE_TYPE_MISMATCH`.
- Submit a file above the configured limit; expect `413 IMAGE_TOO_LARGE`.
- Omit the file field; expect `400` validation/`IMAGE_REQUIRED`.
- Submit two files; expect a single-file validation error.
- Reuse another manager's `publicId` (if available in a test environment);
  expect `400 INVALID_IMAGE`.

## 8. ImgBB fallback check (only if intentionally used)

Run this only in an isolated staging service or when ImgBB is deliberately the
production provider. Do not remove Cloudinary settings from production merely
to exercise the fallback.

1. Temporarily remove `CLOUDINARY_URL` and all three explicit Cloudinary values on the staging service.
2. Set `IMGBB_API_KEY`.
3. Redeploy and confirm health reports
   `imageStorage.provider = "imgbb"`.
4. Upload a test image; confirm the returned URL uses an approved HTTPS ImgBB
   host (`i.ibb.co` / `i.ibb.co.com`) and renders in the UI.
5. Restore Cloudinary credentials, redeploy, and confirm health returns to
   `provider = "cloudinary"`.

## 9. Security and regression checks

- Confirm no secrets appear in Render/Vercel build logs, browser bundles, or
  health responses. In browser DevTools search loaded JS for `CLOUDINARY_`,
  `IMGBB_`, and `MONGODB_URI`; none should be present.
- Confirm `NEXT_PUBLIC_*` variables contain only public URLs/contact details.
- Confirm CORS allows the deployed frontend origin and rejects an arbitrary
  origin.
- Confirm HTTPS redirects/HSTS behavior on both hosts and no mixed-content
  warnings.
- Spot-check public catalog, sign-in, Manager package save, Customer profile,
  and an Admin page unaffected by the deployment.
- Record the deployment commit, timestamp, provider from health, and smoke-test
  results in the release notes or issue tracker.
