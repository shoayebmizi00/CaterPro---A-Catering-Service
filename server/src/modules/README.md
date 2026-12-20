# Business modules

Business modules own their routes, controllers, services, repositories, and
validation schemas where applicable. Shared infrastructure such as
authentication, database access, response formatting, and notification event
creation remains in the corresponding shared modules.

Implemented modules include authentication, packages, categories, bookings,
profiles (including Manager business profile), reviews (completed-booking
customer reviews and public featured testimonials), notifications,
customer/manager/admin dashboard analytics (`analytics/`), customer/manager/admin
payment-history reads and admin transaction operations, admin user management,
contact and newsletter intake, and the grounded Gemini catering assistant
(`ai/`).

The `analytics/` module exposes read-only role-scoped aggregation endpoints
backed by shared payment-metric builders (`payment-metrics.js`); metric
definitions and index usage are documented in `docs/analytics.md`.

The `ai/` module contains route authorization and per-account rate limits
(`ai.routes.js`), strict request validation (`ai.validation.js`), deterministic
requirement extraction / grounding / response validation (`ai.service.js`),
public package retrieval (`package-retrieval.service.js`), and the server-only
Gemini client (`gemini.provider.js`, API key sent via `x-goog-api-key` header).
Provider-specific payment initiation/callback endpoints that are not wired into
`src/routes/index.js` remain outside the implemented API surface.
