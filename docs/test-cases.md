# CaterPro Test Cases

This is the execution-oriented test inventory for
[test-strategy.md](./test-strategy.md). “Verified” means an automated test
covering that assertion ran in the reported local suite. “Partial” means the
test covers only a mocked or narrower boundary. “Not run” means no reliable
automated coverage was executed. “Blocked” means the product capability needed
to exercise the case is not implemented.

## Backend: domain and API

| ID | Scenario and expected result | Current coverage/status |
| --- | --- | --- |
| DOM-001 | Price multiplication uses exact BDT decimal/minor-unit arithmetic for whole, fractional, and multi-guest totals | Verified: `qa-domain-unit.test.js` |
| DOM-002 | Zero, negative, malformed, unsupported-currency, and unsafe monetary totals are rejected | Verified: `qa-domain-unit.test.js` |
| DOM-003 | Guest count enforces minimum/maximum; past dates and unpublished packages, inactive categories, or inactive managers cannot be booked | Verified: `qa-domain-unit.test.js` |
| DOM-004 | Package and menu snapshots are sorted, copied, and remain independent of later package changes | Verified: `qa-domain-unit.test.js`; repository transaction behavior remains partial |
| DOM-005 | Booking creation starts Pending/Unpaid and a failed atomic bookable-package lock aborts creation | Verified: service-level test with mocked repository |
| DOM-006 | Manager accepts/rejects only Pending bookings; repeated/stale decisions fail without state corruption | Verified: service and API security tests with mocked repository |
| DOM-007 | Event transitions follow Confirmed → Preparation → In Progress → Completed; skipped/backward transitions fail | Verified: service and API security tests with mocked repository |
| DOM-008 | Completing an event leaves payment Unpaid and emits payment-eligible notification | Verified: service-level test with mocked repository |
| DOM-009 | Customer cancellation is limited to the owning customer's Pending booking; accepted bookings cannot be cancelled | Verified: service and API security tests with mocked repository |
| DOM-010 | Revenue requires both Paid and verified status; pending, failed, or unverified records are excluded; refunds reduce net revenue once | Verified: payment metric and analytics aggregation tests |
| DOM-011 | Payment outcome notification recipients differ correctly by outcome; intermediate/unverified outcomes produce none | Verified: service-level test with mocked notification service |
| API-001 | Public category reads and Admin category create/update/deactivate routes return the expected envelope | Partial: Supertest route tests; category repository uses mocks |
| API-002 | Admin user listing/approval and administrative investigation are Admin-only and audit calls are recorded | Partial: Supertest route tests; repositories are mocked |
| API-003 | Customer, Manager, and Admin analytics routes are role-scoped | Partial: Supertest harness plus in-memory aggregation tests |
| API-004 | Payment-history date ranges reject reversed bounds; Customer/Manager/Admin list routes scope to the authenticated user | Partial: Supertest route tests with mocked repositories |
| API-005 | Profile and Manager business-profile reads/updates enforce roles and safe fields | Partial: mocked Supertest route coverage |
| API-006 | AI recommendation route is Customer-only and validates empty/malformed input | Partial: route tests; Gemini behavior/provider errors have separate mocked tests |
| API-007 | Error handler and health endpoint return expected safe envelopes/statuses | Verified: existing focused tests |
| API-008 | BetterAuth registration forces Customer role; Mongo-backed JWT can be verified by Express | Skipped: six tests require `AUTH_TEST_MONGODB_URI` |
| API-009 | Native Mongo booking transaction/locking and snapshot immutability survive concurrent writes | Not run end-to-end: default API tests mock repositories; add dedicated isolated replica-set integration coverage |

## Security and authorization

| ID | Scenario and expected result | Current coverage/status |
| --- | --- | --- |
| SEC-001 | Reject missing, malformed, tampered, `alg:none`, expired, wrong issuer/audience, and wrong token-use JWTs | Verified: `qa-security.test.js` uses generated signed tokens |
| SEC-002 | Customer cannot read/cancel another customer's booking or mutate their notification | Verified: Supertest security tests with scoped repository mocks |
| SEC-003 | Manager cannot view/decide/progress another manager's booking or read another manager's package | Verified: Supertest security tests with scoped repository mocks |
| SEC-004 | Booking rejects caller-supplied total, unit price, role, customer/manager IDs, booking state, or payment state | Verified: Supertest security tests |
| SEC-005 | Profile and business-profile updates reject role/status mass assignment | Verified: Supertest security tests |
| SEC-006 | Unauthorized roles cannot call booking, Manager, Admin, or Customer-only AI/payment views | Verified: route-level role matrix assertions |
| SEC-007 | Reject JSON/query NoSQL operator injection and malformed ObjectIds | Verified: Supertest security tests |
| SEC-008 | Replayed manager decisions and invalid event transitions return conflict/validation errors | Verified: Supertest security tests |
| SEC-009 | Cross-role API access against persistent database records, including deactivated accounts | Partial: middleware/service tests exist; no live BetterAuth Mongo integration ran |
| SEC-010 | Payment callback signature/replay/amount/currency verification and duplicate transaction prevention | Verified: SSLCommerz/Stripe provider, settlement, route, and payment-service tests cover verification and duplicate prevention; live sandbox credentials remain an environment verification step |

## Frontend component and browser coverage

| ID | Scenario and expected result | Current coverage/status |
| --- | --- | --- |
| UI-001 | Login/register validation, safe internal callback redirect, role-aware post-auth landing (Customer to public home), and no privileged role/status fields in registration | Verified: React Testing Library and mocked Playwright browser coverage |
| UI-002 | Booking form blocks non-Customers, invalid package IDs, and below-minimum guests; valid form submits server request | Partial: component tests mock the booking API |
| UI-003 | Catalog package display, invalid price range, empty state, and API error/retry | Verified: component tests mock catalog API |
| UI-004 | Booking details, status badges, Pay Now eligibility (Completed/Unpaid only), issue reporting, payment history, notifications, and empty/error states | Partial: component tests use fixtures and mock payment API calls; live gateway redirect is verified separately |
| UI-005 | Customer/Manager/Admin dashboard read views render with role fixtures on desktop and mobile | Partial: Playwright API calls are intercepted; no persistent writes |
| UI-006 | Unauthenticated direct private-route navigation redirects to login | Partial: browser test mocks BetterAuth session endpoints |
| UI-007 | Public page layout has no horizontal overflow at configured mobile and desktop viewports | Verified for tested public routes only |
| UI-008 | Customer search/filter URL synchronization and combined pagination behavior across real API results | Partial: component coverage checks filter validation/rendering, not full browser synchronization or server query composition |
| UI-009 | Manager creates/edits/publishes packages, accepts/rejects bookings, and progresses an event end-to-end | Not run: current browser suite only reads Manager views |
| UI-010 | Admin creates/promotes users, moderates packages, changes categories, and investigates a transaction end-to-end | Not run: current browser suite only reads selected Admin views |

## Payments, providers, and journeys

| ID | Scenario and expected result | Current coverage/status |
| --- | --- | --- |
| PAY-001 | Customer initiates payment only for own Completed/Unpaid booking, for exact full amount | Verified: `sslcommerz-payment-routes.test.js`, `sslcommerz-payments.service.test.js`, `stripe-payment-routes.test.js` and service tests; live gateway credentials are verified separately |
| PAY-002 | Browser redirect cannot mark a booking Paid; provider-confirmed callback is authoritative | Verified: callback/IPN verification and settlement tests for SSLCommerz and Stripe with mocked provider responses |
| PAY-003 | Duplicate/replayed callback does not create duplicate payment or mark Paid twice | Verified: settlement/service duplicate-payment and replay tests; real provider sandbox callback remains a deployment check |
| PAY-004 | Manager cannot manually mark a booking Paid; completed unpaid amount is not revenue | Verified for analytics/service invariants; no live gateway flow |
| AI-001 | Matching/no-match/insufficient-budget recommendations use actual public package records; fabricated package IDs/menu entries are rejected | Verified at service/provider boundary with controlled fixtures; no live Gemini request is part of the suite |
| AI-002 | Gemini timeout, invalid response, rate/length limit, and prompt-injection rejection are safe | Verified in focused unit/provider tests, not against external Gemini |
| IMG-001 | Upload MIME/size validation, provider failure, and ownership cleanup are tested without production credentials | Partial: unit tests cover Cloudinary and ImgBB providers with mocks; live provider upload must be verified separately in staging/production |
| E2E-001 | Customer catalog, booking detail/progress, payment-disabled notice, payment-history screen navigation, and return to the public home page from the dashboard | Partial: mocked route/UI smoke only; it does not create a booking or payment |
| E2E-002 | Manager package/booking/payment read screens | Partial: mocked route/UI smoke only |
| E2E-003 | Admin category/manager/transaction read screens | Partial: mocked route/UI smoke only |
| E2E-004 | Browser session refresh, direct route guard, API error/retry, and public-page responsive layout | Partial/verified by mocked browser tests |
| E2E-005 | Full Customer journey through actual payment callback and persisted payment history | Not run in the mocked browser suite: requires configured gateway sandbox credentials and a public HTTPS callback URL; settlement and history are covered by backend tests |
| E2E-006 | Customer review submission | Verified in component tests, strict API route tests, and mocked desktop/mobile Playwright flow; live persisted review against a disposable replica set remains a follow-up |

## Security scenarios that must be added to a live integration tier

These are mandatory when the corresponding integration exists; a mocked test is
not sufficient evidence:

- Mongo transaction rollback, concurrent booking creation, and duplicate
  callback races using an isolated replica set.
- BetterAuth registration, login/session refresh, JWT issuance/verification,
  revocation, and deactivation using a dedicated test database.
- Gateway callback success/failure/cancel, amount/currency mismatch, forged
  callback, duplicate transaction, and replay with provider sandbox fixtures.
- Persisted cross-customer and cross-manager access checks against real
  repository queries.
- Large result sets and pagination/sort whitelist behavior using seeded
  isolated data.
