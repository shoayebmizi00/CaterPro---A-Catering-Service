# CaterPro Performance Report

Assessment date: 2026-12-20

## Executive summary

The measured public homepage scored 99/100 for Lighthouse Performance and
100/100 for SEO on the local production build. Deferring the public assistant
chat until a signed-in customer opens it reduced measured first-load transfer by
6,145 bytes in a single Lighthouse run. The performance score and LCP did not
meaningfully change, so this is a small interaction-driven improvement rather
than evidence of a broad performance gain.

Production API, MongoDB, and populated catalog performance could not be measured:
no API or MongoDB service was listening locally, and the audit build used
reserved `.example` API/auth hosts. Requests to those hosts failed DNS
resolution. Production readiness still requires measurements against the
deployed services and representative data.

## Measurements

| Measurement                      | Before assistant deferral | After assistant deferral |
| -------------------------------- | ------------------------: | -----------------------: |
| Lighthouse Performance           |                    99/100 |                   99/100 |
| Lighthouse SEO                   |                   100/100 |                  100/100 |
| Largest Contentful Paint         |                  2,188 ms |                 2,192 ms |
| Cumulative Layout Shift          |                    0.0016 |                        0 |
| Total Blocking Time              |                   52.4 ms |                  63.5 ms |
| Lighthouse total transfer weight |             712,827 bytes |            706,682 bytes |

These are single local Lighthouse runs using Lighthouse 13.9.1 and Microsoft
Edge 159.0.4402.55 with default mobile emulation/throttling. The 6,145-byte
transfer difference is about 0.86%; the score, LCP, and TBT differences are
within run-to-run noise and do not demonstrate a Core Web Vitals improvement.
The host environment and unresolved API requests limit how representative the
scores are of production.

The production build completed successfully. Next.js generated 46 static or
partially prerendered routes and a dynamic sitemap. Build output inspection
counted 3,028,740 bytes of static chunk assets before the change and 3,034,165
bytes after it. This is the aggregate across all emitted application chunks,
not the homepage transfer size; code splitting can add small chunk overhead
while reducing what a particular route loads.

An in-process Supertest run made 60 sequential requests to
`GET /api/v1/health/live`: p50 2.46 ms, p95 4.91 ms, and max 35.07 ms. This
measures Express handler latency in the local test process only; it is not an
over-the-network API benchmark and does not include database or provider work.

## Implemented

- The public CaterPro Assistant component is dynamically imported only when a
  signed-in Customer opens the assistant. The existing session-storage
  conversation behavior is retained.
- Added distinct liveness and readiness probes. Liveness does not depend on
  MongoDB; readiness reports HTTP 503 when MongoDB is unavailable.
- Confirmed the frontend uses Next.js optimized images for remote assets,
  self-hosted `next/font` fonts, a shared TanStack Query client with a 30-second
  default stale time, and explicit skeleton/error states.
- Confirmed MongoDB repositories use projections, bounded pagination, batched
  related-user/category loads in the inspected paths, aggregation pipelines
  for analytics, and startup-registered compound indexes.
- Confirmed the MongoDB client is reused and Gemini requests use a configured
  timeout.
- Confirmed the Express request logger emits structured request/response
  timing fields.

## Unmeasured and follow-up work

1. **Production API and database latency:** run representative catalog, booking,
   analytics, and payment-read queries against the production-like API and a
   seeded replica-set database. Capture p50/p95/p99 and MongoDB `explain()`
   execution statistics before adding or removing indexes.
2. **Real user performance:** collect field Core Web Vitals (LCP, INP, CLS) on
   deployed pages and compare by device/network cohort.
3. **Dashboard bundle:** measure authenticated Manager/Admin route bundles and
   decide whether to defer chart modules based on their route transfer and
   interaction impact.
4. **Deep pagination:** several lists use capped offset pagination. Measure
   query plans and latency at realistic depths before migrating to cursor
   pagination.
5. **SEO coverage:** public metadata and canonical package URLs exist, but the
   sitemap currently lists only `/`, `/packages`, `/about`, and `/contact`.
   Include published package URLs when a production API-backed sitemap can be
   verified.
6. **Lighthouse repeatability:** repeat audits on the deployed frontend with
   functioning API dependencies and record multiple runs on both mobile and
   desktop profiles.

## Commands and method

- `client/npm run build` with valid HTTPS placeholder URLs to satisfy production
  URL checks.
- Lighthouse 13.9.1 against the local production server, categories
  `performance,seo`.
- Browser Resource Timing for the public homepage.
- 60 sequential Supertest requests to the liveness endpoint.
- Backend tests and source inspection for index registration/query shape.

No query-plan, live database, production network, or production workload
measurements were available. No such results are inferred here.
