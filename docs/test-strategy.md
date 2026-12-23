# CaterPro Test Strategy

## Purpose and scope

This strategy defines how CaterPro changes are verified without using
production data or weakening business rules to satisfy tests. It covers the
Customer, Catering Manager, and Admin domains; API authorization and ownership;
financial integrity; responsive UI; and provider boundaries.

The acceptance baseline is [acceptance-criteria.md](./acceptance-criteria.md),
with authorization details in
[api-permission-matrix.md](./api-permission-matrix.md) and security controls in
[security-architecture.md](./security-architecture.md).

## Test levels

| Level | Tooling | Purpose | Current scope |
| --- | --- | --- | --- |
| Backend unit/service | Vitest | Price arithmetic, workflow transitions, ownership, notification decisions, revenue calculations | Service and helper tests; repository calls are mocked except analytics aggregation tests using an in-memory MongoDB |
| Backend API | Supertest + Vitest | HTTP envelopes, validation, role checks, ownership, route behavior | API harnesses use signed test JWTs and mocked repositories; they do not prove MongoDB transaction behavior |
| Frontend component | Vitest, jsdom, React Testing Library | Forms, catalog filters, booking inputs, payment/history and notification states | API/auth clients are mocked |
| Browser | Playwright | Desktop/mobile page navigation, role-specific read views, login redirect, API error UI, overflow | Browser calls are intercepted and answered with fixtures; these are UI smoke tests, not live service integration |
| Provider/database integration | Dedicated isolated services | BetterAuth + MongoDB, real repository transactions, payment callback verification, Gemini/Cloudinary/ImgBB boundaries | Run only against explicit test services; not part of the verified default run unless noted in the report |

## Required invariants

Tests must protect these invariants regardless of implementation details:

1. Identity and role come from verified authentication and current server-side
   user state. Customers cannot grant themselves elevated roles.
2. Customers and Managers only access their own resources; Admin-only
   operations reject other roles.
3. Package price, booking amount, manager/customer identity, and payment state
   are server-derived. Existing booking snapshots do not change when packages
   change.
4. Booking state transitions are atomic, valid, and replay-safe. Completing an
   event does not imply payment.
5. Revenue includes only verified successful payment records and accounts for
   refunds without double counting.
6. AI recommendations reference only retrieved public package data; AI has no
   booking or payment mutation capability.
7. Error, empty, loading, and success states remain accessible and usable on
   mobile and desktop.

## Test data and isolation

- Use generated IDs, synthetic users, and `example.test`/`example.invalid`
  addresses. Never use real customer records.
- Backend unit and API tests must not connect to Atlas or production. The API
  harness uses mocked repositories; aggregation tests use
  `mongodb-memory-server`.
- `AUTH_TEST_MONGODB_URI` is an opt-in for BetterAuth's MongoDB integration
  tests. It must identify a dedicated disposable test deployment/database with
  no production credentials or data. Confirm the database name and cleanup
  policy before setting it. The tests use `MONGODB_DB_NAME`; do not point that
  setting at production.
- Browser tests intercept API requests and use synthetic fixtures. They do not
  create persisted data or contact payment/AI/image providers.
- Never run destructive or callback-replay tests against production or shared
  sandbox accounts. Use provider test-mode credentials held outside source
  control only after a payment integration exists.
- Test logs and reports must not contain credentials, bearer tokens, raw
  payment secrets, or customer personal data.

## Local commands

Run from the repository root in PowerShell:

```powershell
Set-Location .\server
npm.cmd test
npm.cmd run lint
```

```powershell
Set-Location .\client
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
$env:NEXT_PUBLIC_API_BASE_URL = "https://localhost:5000/api/v1"
npm.cmd run build
Remove-Item Env:\NEXT_PUBLIC_API_BASE_URL
```

For browser tests, use a built local frontend on a free port, then run the
Playwright suite in another terminal. No live backend is required because API
responses are intercepted:

```powershell
Set-Location .\client
npm.cmd run start -- --port 3010
```

```powershell
Set-Location .\client
$env:E2E_BASE_URL = "http://127.0.0.1:3010"
npm.cmd run test:e2e -- --workers=2
Remove-Item Env:\E2E_BASE_URL
```

To run BetterAuth integration tests, configure `AUTH_TEST_MONGODB_URI` only
after confirming it points to an isolated test database. Without it, that
integration suite is skipped by design.

## Coverage and release gates

- A change is not complete because a test suite passes if the test does not
  exercise the relevant boundary. Mocked route tests cannot certify database
  transactionality, gateway verification, or end-to-end persistence.
- Business-rule, authorization, and financial-integrity tests are required
  gates for changes in those areas.
- Any newly skipped or quarantined high-risk test requires a tracked reason,
  owner, and remediation target. Existing blocked coverage is listed in the
  test cases and report.
- Run backend and frontend lint/type checks for code changes. Run production
  build for frontend routing/configuration changes.
- Before production release, require a dedicated database-backed integration
  run for authentication and booking transactions, and a complete verified
  payment-provider flow. The current repository state does not meet those two
  release gates; see [test-report.md](./test-report.md).
