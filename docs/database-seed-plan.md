# CaterPro Database Seed Plan

## 1. Purpose

Seeds are limited to development and test environments. Production receives only required configuration/bootstrap records and never test identities or mock booking/payment results.

No seed may claim to be a real operational or payment outcome.

## 2. Seed principles

- use deterministic IDs for test isolation;
- never seed production credentials or passwords;
- never mark a payment Paid unless a test gateway callback is verified;
- never seed manager promotion outside an Admin-authorized test workflow;
- preserve test environment isolation;
- provide a rollback/cleanup command;
- encrypt or use test-only credential values for auth accounts.

## 3. Seed order

1. BetterAuth initializes its core collections.
2. Test/admin users are created.
3. Manager and customer users are created.
4. Application roles/status fields are set through server-owned logic.
5. Categories are inserted or updated.
6. Manager business profile data is configured.
7. Test packages and embedded menu items are inserted.
8. Test bookings are inserted in approved workflows.
9. Payment records remain `Unpaid` or use sandbox-verification fixtures.
10. Notifications are generated from domain events.
11. Contact messages and newsletter subscriptions are never seeded as real user data.

## 4. BetterAuth seed identities

Development/test identities:

| Role | Email | Status | Purpose |
|---|---|---|---|
| Admin | `admin@caterpro.test` | active | Admin dashboard and role tests |
| Manager | `manager@caterpro.test` | active | Package and booking tests |
| Customer | `customer@caterpro.test` | active | Public catalog and booking tests |

Passwords must be test-only environment values and must not be committed.

BetterAuth should create and hash credential accounts. The seed service must not write password hashes directly except through BetterAuth APIs.

## 5. Categories

Example development categories:

- Wedding
- Corporate
- Birthday
- Conference
- Social Gathering

Each category seed is idempotent by slug.
Development startup inserts these categories only when the category collection
is empty; existing or deactivated categories are not overwritten or restored.

## 6. Package seeds

Seed one package per representative publication state:

- Draft
- Published
- Archived
- Featured published package

Package seed documents must include:

- active test Manager owner;
- valid category;
- fixed positive `Decimal128` price;
- minimum guest count;
- embedded menu;
- Cloudinary/ImgBB placeholder or explicitly test asset URL;
- availability object.

Test assets must be development/test assets or curated valid assets. Placeholder production content is prohibited.

## 7. Booking seeds

Create representative development/test statuses:

- Pending
- Confirmed
- Preparation
- In Progress
- Completed
- Rejected
- Cancelled

Each booking seed must contain:

- test customer;
- test manager;
- package reference;
- package/menu snapshots;
- server-calculated total;
- price and currency;
- event date and location;
- guest count;
- status timestamps.

Seeded bookings must not be used as evidence of real payment.

## 8. Payment seeds

Do not seed Verified/Real payment success.

Allowed test states:

- no payment record;
- `Initiated`;
- `Failed`;
- `Cancelled`;
- `Expired`;
- sandbox `Paid` only through a test callback/verification fixture.

Each paid sandbox fixture must contain:

- test booking;
- test customer/manager;
- unique test transaction ID;
- sandbox provider;
- exact full Decimal128 amount;
- verified callback metadata;
- no card/CVV or sensitive data.

## 9. Notification seeds

Seed notifications from representative domain events:

- booking created;
- booking accepted/rejected;
- event status changed;
- payment paid;
- account inactive.

Each seed notification must reference the correct test user and resource.

## 10. Cleanup

Development/test cleanup must:

- delete only records carrying a test seed identifier or test database prefix;
- revoke test BetterAuth sessions;
- remove test Cloudinary/ImgBB assets if assignment-approved;
- leave production databases untouched.

The cleanup command must refuse to run unless the environment is `development` or `test`.

## 11. Post-seed validation

Validate:

- exactly one active test admin;
- exactly one active test manager;
- exactly one active test customer;
- all package manager references exist;
- all package category references exist;
- all booking snapshots are internally consistent;
- booking totals equal price × guest count;
- no booking in Paid state without a verified Paid sandbox payment;
- no package/booking orphan references;
- notification resource IDs exist;
- required indexes exist.
