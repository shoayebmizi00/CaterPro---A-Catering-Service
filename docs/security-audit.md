# CaterPro Security Audit

## Executive summary

The repository review found no known exploitable critical or high-severity
application-code vulnerability remaining after the fixes in this phase. A
critical advisory affecting the frontend test-tool dependency tree was
remediated and the updated dependency tree reports no known advisories.

Production launch still has high-priority actions: rotate the provider
credentials previously shared in conversation, and do not enable payments until
a verified provider-backed payment workflow exists. Payment initiation and
callback endpoints are currently absent, so the current API fails closed rather
than accepting unverified payments. Production infrastructure controls also
require operator verification. This review is not a security certification.

## Scope and method

Reviewed authentication and authorization, API middleware, database and
environment configuration, uploads, AI integration, payment routes, admin audit
logging, and dependency advisories. Reviewed repository configuration and
existing QA reports; production cloud settings, secret stores, network rules,
and backup status cannot be verified from this checkout.

## Findings

| #   | Severity    | File                                                                                                                                                                                                                                                                                                            | Lines                   | Vulnerability                                                                                                                                                                                                                                                                                                                           | Confidence |
| --- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | 🔴 CRITICAL | [client/package.json](../client/package.json)                                                                                                                                                                                                                                                                   | 54                      | **Resolved:** initial dependency audit reported critical advisories in the frontend Vitest toolchain. Upgraded Vitest to 5.1.2 and Node typings to 22.19.11; subsequent frontend and backend dependency audits reported zero vulnerabilities.                                                                                           | 10/10      |
| 2   | 🟠 HIGH     | Conversation-provided credentials; not stored in this report                                                                                                                                                                                                                                                    | N/A                     | **Operator action required:** Gemini and Stripe credentials were shared in conversation. Treat secret credentials as exposed; revoke/rotate them and update the deployment secret store. The publishable Stripe key is not secret, but verify its associated secret key is rotated. This audit did not use or reproduce the values.     | 10/10      |
| 3   | 🟠 HIGH     | [server/src/modules/payments/payments.routes.js](../server/src/modules/payments/payments.routes.js)                                                                                                                                                                                                             | 7–13                    | **Launch blocker, not an exposed payment exploit:** only authenticated customer payment-history reads are implemented. Payment initiation, provider callback/IPN verification, idempotency, and atomic payment-state updates are absent. Do not enable Pay Now or accept real payments until these controls are implemented and tested. | 10/10      |
| 4   | 🟡 MEDIUM   | [server/src/auth/better-auth.js](../server/src/auth/better-auth.js)                                                                                                                                                                                                                                             | 146–152                 | API JWTs expire after 15 minutes but are not immediately revoked by logout. A stolen token can remain usable until expiry, subject to current database account-status and role checks. Add session/JWT revocation if immediate logout invalidation is required.                                                                         | 9/10       |
| 5   | 🟡 MEDIUM   | [server/src/middlewares/rate-limit.js](../server/src/middlewares/rate-limit.js)                                                                                                                                                                                                                                 | 1–55                    | Rate limits use the default process-local store. Limits and AI usage controls are not shared across instances or restarts, so horizontal scaling weakens enforcement. Use a shared store and provider-level usage limits before multi-instance production operation.                                                                    | 9/10       |
| 6   | 🟡 MEDIUM   | [server/src/config/env.js](../server/src/config/env.js); [server/src/server.js](../server/src/server.js)                                                                                                                                                                                                        | 53–57, 76–87, 139; 39   | **Resolved:** the development/test localhost fallback remains, but production now requires an explicitly provided MongoDB URI and fails startup if database initialization fails.                                                                                                                                                       | 9/10       |
| 7   | 🟡 MEDIUM   | [server/src/modules/categories/categories.service.js](../server/src/modules/categories/categories.service.js); [server/src/modules/packages/packages.service.js](../server/src/modules/packages/packages.service.js); [server/src/modules/admin/users.service.js](../server/src/modules/admin/users.service.js) | 42–93; 283–292; 125–132 | Some administrative mutations are persisted before their audit record is inserted, without a shared database transaction. An audit-store failure can therefore leave a completed change without its corresponding audit record. Use transactions where supported or an outbox/reconciliation strategy.                                  | 8/10       |
| 8   | 🟡 MEDIUM   | Deployment configuration not present in this checkout                                                                                                                                                                                                                                                           | N/A                     | Production TLS, secret-store access, MongoDB network restrictions, backup/restore, and deployment pipeline controls could not be verified. The infrastructure document describes recommendations, not evidence that they are configured. Verify these settings before launch.                                                           | 8/10       |

## Hardening completed

- Updated the frontend Vitest toolchain to address the dependency advisories.
- Added recursive sanitization at the admin audit persistence boundary for
  sensitive detail keys, bearer/JWT/API-key patterns, and Luhn-valid payment
  card numbers.
- Removed manager email from manager-account creation audit details.
- Added regression tests for redaction and for ensuring manager-account audit
  metadata excludes email and password.
- Required an explicit MongoDB URI in production and made production startup
  fail closed when database initialization fails.

## Positive controls observed

- API JWTs are signature-verified using EdDSA and validated for issuer,
  audience, expiry, token purpose, and current database user status/role in
  [server/src/middlewares/authentication.js](../server/src/middlewares/authentication.js).
- BetterAuth prevents client assignment of role/status fields and configures
  secure, HttpOnly cookies in production in
  [server/src/auth/better-auth.js](../server/src/auth/better-auth.js).
- Production configuration requires HTTPS auth URLs and HTTPS client origins
  in [server/src/config/env.js](../server/src/config/env.js); API requests have a bounded JSON body size and
  security/CORS middleware in [server/src/app.js](../server/src/app.js).
- Uploads have a configured size limit and validate both declared and
  signature-detected image types in
  [server/src/modules/packages/package-upload.middleware.js](../server/src/modules/packages/package-upload.middleware.js) and
  [server/src/modules/packages/packages.service.js](../server/src/modules/packages/packages.service.js); Cloudinary/ImgBB uploads use
  secure URLs.
- Gemini access stays server-side; the AI flow applies request limits,
  timeouts, response validation, and matches recommendations to retrieved
  package records in [server/src/modules/ai/ai.service.js](../server/src/modules/ai/ai.service.js).
- Request logs omit query strings and do not serialize headers or bodies in
  [server/src/middlewares/request-logger.js](../server/src/middlewares/request-logger.js).
- Payment mutation routes are absent; there is no current API path that marks
  a booking paid based on a browser redirect.

## Verification

- Backend: **269 passed, 6 skipped**. The skipped tests require a dedicated
  `AUTH_TEST_MONGODB_URI`; no production database was used.
- Frontend unit/component tests: **18 passed**.
- Frontend typecheck, lint, formatting check, and production build: **passed**;
  build generated 46 routes.
- Dependency audit: **zero reported vulnerabilities** in both frontend and
  backend after dependency updates.
- Playwright: the prior QA run reported **12 passed, 2 skipped** using mocked
  APIs. It was not rerun during this security-hardening phase and does not
  demonstrate persistent end-to-end payment or database workflows.

## Residual risk and launch actions

1. Revoke and rotate the exposed Gemini and Stripe secret credentials; confirm
   the old credentials no longer work. Do not put secret values in source
   control or this report.
2. Keep payment initiation disabled until server-side amount calculation,
   provider verification, callback authenticity, idempotency, replay handling,
   and atomic payment updates are implemented and tested in sandbox.
3. Keep the explicit production MongoDB URI configured, add a shared rate-limit
   store before multi-instance deployment, and decide whether logout must
   revoke API JWTs immediately.
4. Verify production TLS, secret-store permissions, database network access,
   backups/restoration, and CI/CD protections in the hosting providers.
5. Make sensitive administrative changes and their audit records atomic where
   possible, and alert on audit persistence failures.

No security certification or assurance about uninspected production
infrastructure is claimed.
