# CaterPro MongoDB Database Design

## 1. Design scope

This design uses the MongoDB Native Driver and MongoDB Atlas. It covers the BetterAuth-owned identity collections and CaterPro business collections.

BetterAuth collection names and fields must remain compatible with the installed BetterAuth and MongoDB adapter versions. MongoDB does not require SQL-style migrations; however, runtime schema/index setup must be validated during implementation.

## 2. Recommended collections

| Collection                 | Owner                               | Purpose                                                      |
| -------------------------- | ----------------------------------- | ------------------------------------------------------------ |
| `users`                    | BetterAuth plus CaterPro extensions | Accounts, core identity, role, status, and profile           |
| `sessions`                 | BetterAuth                          | Active login sessions                                        |
| `accounts`                 | BetterAuth                          | Credential and provider authentication methods               |
| `verifications`            | BetterAuth                          | Email, password, and other verification records              |
| `jwks`                     | BetterAuth JWT plugin               | JWT signing public/private key records                       |
| `categories`               | CaterPro                            | Public catering categories                                   |
| `packages`                 | CaterPro                            | Manager-owned fixed-price packages                           |
| `packageAssets`            | CaterPro                            | Manager-owned Cloudinary/ImgBB uploads pending or used by packages |
| `bookings`                 | CaterPro                            | Customer bookings and immutable snapshots                    |
| `payments`                 | CaterPro                            | Gateway payment attempts and verified outcomes               |
| `notifications`            | CaterPro                            | In-app notification records                                  |
| `contact_messages`         | CaterPro                            | Public enquiries for Admin review                            |
| `newsletter_subscriptions` | CaterPro                            | Explicitly consented newsletter email subscriptions          |

The proposed custom model names `users`, `sessions`, `accounts`, and `verifications` match the assignment and are supported by BetterAuth custom table names. These names must be configured in BetterAuth rather than changed by application repositories after auth initialization.

## 3. Identifier strategy

- BetterAuth's logical stable string `id` is represented by the MongoDB
  adapter's physical `_id`; with the configured default ID generator, `_id` is
  a BSON `ObjectId` and the adapter exposes it as its hexadecimal string.
  Repositories must convert 24-character hex IDs back to `ObjectId` for native
  driver queries.
- CaterPro application collections use MongoDB `ObjectId` for `_id`.
- String references to BetterAuth users are stored in `customerId`, `managerId`, `actorUserId`, or `userId`.
- ObjectId references are used for category, package, booking, and notification relations between CaterPro collections.
- Monetary values use BSON `Decimal128`.
- Dates use BSON `Date`.
- Counts use BSON `Int32`.
- Enums use BSON `string`.
- Boolean values use BSON `bool`.

MongoDB transactions require a replica set or MongoDB Atlas. The standalone MongoDB local topology does not support them.

## 4. BetterAuth `users`

### Core requirements

BetterAuth core `User` fields are expected to include:

| Field           | BSON type      | Requirement                                                            |
| --------------- | -------------- | ---------------------------------------------------------------------- |
| `_id`           | ObjectId       | BetterAuth stable user identifier (adapter maps logical `id` to `_id`) |
| `name`          | string         | Required                                                               |
| `email`         | string         | Required and unique                                                    |
| `emailVerified` | bool           | Required by BetterAuth                                                 |
| `image`         | string or null | Optional profile image                                                 |
| `createdAt`     | Date           | Required                                                               |
| `updatedAt`     | Date           | Required                                                               |

### CaterPro additions

| Field                         | BSON type               | Requirement                                                                          |
| ----------------------------- | ----------------------- | ------------------------------------------------------------------------------------ |
| `role`                        | string enum             | `customer`, `manager`, or `admin`; server-controlled                                 |
| `status`                      | string enum             | `active`, `inactive`, or `pending`                                                   |
| `phone`                       | string or null          | Assignment-dependent                                                                 |
| `profileImageUrl`             | string or null          | Optional application image                                                           |
| `businessProfile`             | embedded object or null | For a manager; or use an ObjectId reference if separate assignment fields require it |
| `businessProfile.name`        | string                  | Manager business name                                                                |
| `businessProfile.slug`        | string                  | Unique stable public slug                                                            |
| `businessProfile.description` | string                  | Optional business description                                                        |
| `businessProfile.imageUrl`    | string or null          | Optional business image                                                              |
| `createdAt`                   | Date                    | Set once                                                                             |
| `updatedAt`                   | Date                    | Updated by app/auth                                                                  |

BetterAuth custom fields must configure `input: false` for `role`, `status`, and all role/ownership-sensitive fields.

### Example document

```javascript
{
  _id: ObjectId("66f000000000000000000010"),
  name: "Amina Rahman",
  email: "amina@example.com",
  emailVerified: true,
  image: null,
  role: "customer",
  status: "active",
  phone: "+8801700000000",
  profileImageUrl: "https://i.ibb.co/demo/customer-avatar.jpg",
  businessProfile: null,
  createdAt: ISODate("2026-01-10T09:00:00Z"),
  updatedAt: ISODate("2026-01-10T09:00:00Z")
}
```

## 5. BetterAuth `sessions`

BetterAuth core session fields:

| Field       | BSON type      | Requirement                                                    |
| ----------- | -------------- | -------------------------------------------------------------- |
| `_id`       | ObjectId       | BetterAuth session identifier (logical `id` is adapter-mapped) |
| `token`     | string         | Unique, never exposed in application APIs                      |
| `userId`    | ObjectId       | BetterAuth user reference (logical string exposed by adapter)  |
| `expiresAt` | Date           | Required                                                       |
| `createdAt` | Date           | Required                                                       |
| `updatedAt` | Date           | Required                                                       |
| `ipAddress` | string or null | Optional                                                       |
| `userAgent` | string or null | Optional                                                       |

Custom model name: `sessions`.

Index:

- unique index on `token`;
- index on `userId`;
- TTL index on `expiresAt` if not already managed by BetterAuth.

Do not store JWT private data or authorization role snapshots as the source of truth.

Example session document:

```javascript
{
  _id: ObjectId("66f000000000000000000011"),
  token: "SESSION_TOKEN_MANAGED_BY_BETTER_AUTH",
  userId: ObjectId("66f000000000000000000010"),
  expiresAt: ISODate("2026-01-17T09:00:00Z"),
  createdAt: ISODate("2026-01-10T09:00:00Z"),
  updatedAt: ISODate("2026-01-10T09:00:00Z"),
  ipAddress: "203.0.113.10",
  userAgent: "Example Browser"
}
```

## 6. BetterAuth `accounts`

BetterAuth core account fields:

| Field                   | BSON type      | Requirement                                                    |
| ----------------------- | -------------- | -------------------------------------------------------------- |
| `_id`                   | ObjectId       | BetterAuth account identifier (logical `id` is adapter-mapped) |
| `accountId`             | string         | Provider account identifier                                    |
| `providerId`            | string         | `credential` or provider name                                  |
| `userId`                | ObjectId       | BetterAuth user reference (logical string exposed by adapter)  |
| `accessToken`           | string or null | Only provider-required                                         |
| `refreshToken`          | string or null | Encrypted/secure handling if stored                            |
| `idToken`               | string or null | Optional                                                       |
| `accessTokenExpiresAt`  | Date or null   | Optional                                                       |
| `refreshTokenExpiresAt` | Date or null   | Optional                                                       |
| `scope`                 | string or null | Optional                                                       |
| `password`              | string or null | Credential hash only                                           |
| `createdAt`             | Date           | Required                                                       |
| `updatedAt`             | Date           | Required                                                       |

Custom model name: `accounts`.

Indexes:

- unique compound index on `providerId, accountId`;
- index on `userId`.

Never expose account tokens or password hashes in application APIs.

Example credential account document:

```javascript
{
  _id: ObjectId("66f000000000000000000012"),
  accountId: "usr_ba_01",
  providerId: "credential",
  userId: ObjectId("66f000000000000000000010"),
  accessToken: null,
  refreshToken: null,
  idToken: null,
  accessTokenExpiresAt: null,
  refreshTokenExpiresAt: null,
  scope: null,
  password: "BETTER_AUTH_PASSWORD_HASH",
  createdAt: ISODate("2026-01-10T09:00:00Z"),
  updatedAt: ISODate("2026-01-10T09:00:00Z")
}
```

## 7. BetterAuth `verifications`

| Field        | BSON type | Requirement                                                         |
| ------------ | --------- | ------------------------------------------------------------------- |
| `_id`        | ObjectId  | BetterAuth verification identifier (logical `id` is adapter-mapped) |
| `identifier` | string    | Email or verification key                                           |
| `value`      | string    | Verification secret/value                                           |
| `expiresAt`  | Date      | Required                                                            |
| `createdAt`  | Date      | Optional/core supported                                             |
| `updatedAt`  | Date      | Optional/core supported                                             |

Custom model name: `verifications`.

Use an index on `identifier` and a TTL index on `expiresAt`.

Example verification document:

```javascript
{
  id: "verify_ba_01",
  identifier: "amina@example.com",
  value: "ONE_TIME_VERIFICATION_VALUE",
  expiresAt: ISODate("2026-01-10T10:00:00Z"),
  createdAt: ISODate("2026-01-10T09:00:00Z"),
  updatedAt: ISODate("2026-01-10T09:00:00Z")
}
```

## 8. BetterAuth JWT `jwks`

The JWT plugin may add a `jwks` collection. It must be created through BetterAuth's MongoDB adapter/plugin configuration. The application must not manually replace or write private keys.

Fields and key storage details are BetterAuth/JWT-plugin-owned and may vary by installed version.

## 9. `categories`

| Field            | BSON type      | Requirement                    |
| ---------------- | -------------- | ------------------------------ |
| `_id`            | ObjectId       | Generated on insert            |
| `name`           | string         | 2–100 characters               |
| `slug`           | string         | Lowercase unique URL key       |
| `description`    | string         | Required or validated optional |
| `image`          | object or null | Public image metadata          |
| `image.url`      | string         | Cloudinary/ImgBB/CDN URL       |
| `image.publicId` | string         | Provider-scoped asset public ID |
| `icon`           | string or null | Optional icon identifier       |
| `isActive`       | bool           | Controls category use          |
| `createdAt`      | Date           | Set once                       |
| `updatedAt`      | Date           | Updated on changes             |

Example:

```javascript
{
  _id: ObjectId("66f000000000000000000001"),
  name: "Wedding",
  slug: "wedding",
  description: "Complete catering packages for weddings and receptions.",
  image: {
    url: "https://i.ibb.co/demo/wedding.jpg",
    publicId: "caterpro/categories/wedding"
  },
  icon: "heart",
  isActive: true,
  createdAt: ISODate("2026-01-10T10:00:00Z"),
  updatedAt: ISODate("2026-01-10T10:00:00Z")
}
```

Validation prohibits unknown enum or unsafe fields at write boundaries and is described in `data-integrity.md`.

## 10. `packages`

| Field                   | BSON type                 | Requirement                            |
| ----------------------- | ------------------------- | -------------------------------------- |
| `_id`                   | ObjectId                  | Package ID                             |
| `managerId`             | string                    | BetterAuth/Users ID                    |
| `categoryId`            | ObjectId                  | Category reference                     |
| `name`                  | string                    | 2–100 characters                       |
| `slug`                  | string                    | Unique public package slug             |
| `description`           | string                    | Required                               |
| `images`                | array of objects          | Cloudinary/ImgBB image metadata        |
| `pricePerPerson`        | Decimal128                | Greater than zero                      |
| `currency`              | string                    | e.g. `BDT`                             |
| `minGuestCount`         | Int32                     | Greater than zero                      |
| `maxGuestCount`         | Int32 or null             | Optional if limits are supported       |
| `menuItems`             | array of embedded objects | Menu snapshot source                   |
| `additionalInformation` | string                    | Optional manager-provided details      |
| `publicationStatus`     | string enum               | `draft`, `published`, `archived`       |
| `isFeatured`            | bool                      | Admin-controlled featured state        |
| `isActive`              | bool                      | False for drafts and archived packages |
| `bookingRequestVersion` | Int32                     | Internal write-conflict counter for booking/archive transactions |
| `createdAt`             | Date                      | Set once                               |
| `updatedAt`             | Date                      | Updated on change                      |

Embedded menu item:

| Field         | BSON type   | Requirement                                                |
| ------------- | ----------- | ---------------------------------------------------------- |
| `name`        | string      | Menu item name                                             |
| `description` | string      | Optional                                                   |
| `category`    | string      | `Appetizer`, `Main Course`, `Dessert`, `Beverage`, `Other` |
| `image`       | object/null | Manager-owned uploaded image metadata                      |
| `sortOrder`   | Int32       | Display order                                              |

`packageAssets` records each upload before it can be referenced by a package.
The `publicId` uses the manager-scoped
`caterpro/packages/<manager-id>/<uuid>` path. Package writes accept asset IDs,
not arbitrary URLs; the repository resolves URLs and dimensions from the
registered asset record. Assets referenced by a current package or historical
package/menu booking snapshot are retained. Other unreferenced assets can be removed after
package edits or with the manager upload-cleanup endpoint.

Example:

```javascript
{
  _id: ObjectId("66f000000000000000000101"),
  managerId: "66f000000000000000000010",
  categoryId: ObjectId("66f000000000000000000001"),
  name: "Royal Wedding Feast",
  slug: "royal-wedding-feast",
  description: "A complete wedding menu for formal receptions.",
  images: [
    {
      url: "https://i.ibb.co/demo/8d4edb36-5d6e-4e16-a3df-2ca68f193856.png",
      publicId: "caterpro/packages/66f000000000000000000010/8d4edb36-5d6e-4e16-a3df-2ca68f193856",
      width: 1600,
      height: 1000,
      sortOrder: 0
    }
  ],
  pricePerPerson: Decimal128("1850.00"),
  currency: "BDT",
  minGuestCount: Int32(50),
  maxGuestCount: Int32(500),
  menuItems: [
    {
      name: "Chicken Roast",
      description: "Traditional roast with house sauce",
      category: "Main Course",
      image: null,
      sortOrder: 0
    },
    {
      name: "Fruit Custard",
      description: "Seasonal fruit custard",
      category: "Dessert",
      image: null,
      sortOrder: 1
    }
  ],
  additionalInformation: "Seasonal ingredients and service details.",
  publicationStatus: "published",
  isFeatured: false,
  isActive: true,
  createdAt: ISODate("2026-01-12T08:30:00Z"),
  updatedAt: ISODate("2026-01-12T08:30:00Z")
}
```

Menus are embedded because their access pattern is package-centric and booking snapshots must be self-contained. Only package/menu descriptions and items are copied at booking creation.

## 11. `bookings`

| Field                    | BSON type               | Requirement                                                                                |
| ------------------------ | ----------------------- | ------------------------------------------------------------------------------------------ |
| `_id`                    | ObjectId                | Booking ID                                                                                 |
| `customerId`             | string                  | BetterAuth user ID                                                                         |
| `managerId`              | string                  | BetterAuth user ID                                                                         |
| `packageId`              | ObjectId                | Historical package reference                                                               |
| `packageSnapshot`        | embedded object         | Immutable package facts                                                                    |
| `menuSnapshot`           | embedded array          | Immutable menu items captured independently of the package document                         |
| `eventType`              | string                  | Wedding, corporate, birthday, or assignment-defined                                        |
| `eventDate`              | Date                    | Event date/time                                                                            |
| `eventLocation`          | embedded object         | Address/location fields                                                                    |
| `guestCount`             | Int32                   | Positive                                                                                   |
| `specialInstructions`   | string                  | Customer optional text                                                                     |
| `pricePerPersonSnapshot` | Decimal128              | Price at booking creation                                                                  |
| `totalAmount`            | Decimal128              | Server-calculated price × guests                                                           |
| `currency`               | string                  | Matches package snapshot                                                                   |
| `bookingStatus`          | string enum             | `Pending`, `Confirmed`, `Preparation`, `In Progress`, `Completed`, `Rejected`, `Cancelled` |
| `paymentStatus`          | string enum             | `Unpaid`, `Paid`                                                                           |
| `eventProgress`          | embedded object         | Status timestamps                                                                          |
| `decision`               | embedded object or null | Manager decision, reason, actor, and timestamp                                             |
| `statusHistory`          | embedded array          | Append-only status transition audit entries                                                |
| `paymentEligibleAt`      | Date or null            | Set on Completed; does not mark the booking Paid                                           |
| `cancellation`           | embedded object or null | Cancellation details (`reason`, `cancelledByRole`, `cancelledByUserId`, `cancelledAt`)     |
| `issueReport`            | embedded object or null | Latest booking issue report (`reason`, `reportedByRole`, `reportedByUserId`, `reportedAt`, `status`, `resolutionNote`, `resolvedAt`, `resolvedByUserId`) |
| `createdAt`              | Date                    | Set once                                                                                   |
| `updatedAt`              | Date                    | Updated on transitions                                                                     |

Package snapshot:

| Field                   | BSON type |
| ----------------------- | --------- |
| `name`                  | string    |
| `slug`                  | string    |
| `description`           | string    |
| `categoryName`          | string    |
| `images`                | array     |
| `additionalInformation` | string    |

`menuSnapshot` holds copied menu entries (name, description, food category,
image reference, included/optional flag, vegetarian flag, and order). Package
price and currency are captured in `pricePerPersonSnapshot` and `currency` on
the booking document.

Example:

```javascript
{
  _id: ObjectId("66f000000000000000000201"),
  customerId: "usr_ba_01",
  managerId: "usr_ba_manager_01",
  packageId: ObjectId("66f000000000000000000101"),
  packageSnapshot: {
    name: "Royal Wedding Feast",
    description: "A complete wedding menu for formal receptions.",
    categoryName: "Wedding",
    images: [
      {
        url: "https://i.ibb.co/demo/royal-feast.jpg",
        publicId: "caterpro/packages/royal-feast",
        sortOrder: 1
      }
    ],
    additionalInformation: "Seasonal ingredients and service details."
  },
  eventType: "Wedding",
  eventDate: ISODate("2026-12-20T18:00:00Z"),
  eventLocation: {
    venueName: "Green Garden Hall",
    addressLine: "12 Lake Road",
    city: "Dhaka",
    postalCode: "1207",
    country: "Bangladesh"
  },
  guestCount: Int32(250),
  specialInstructions: "Provide vegetarian meal for 20 guests.",
  menuSnapshot: [
    {
      name: "Chicken Roast",
      description: "Traditional roast with house sauce",
      category: "Main Course",
      image: null,
      isVegetarian: false,
      isIncluded: true,
      sortOrder: 1
    }
  ],
  pricePerPersonSnapshot: Decimal128("1850.00"),
  totalAmount: Decimal128("462500.00"),
  currency: "BDT",
  bookingStatus: "Pending",
  paymentStatus: "Unpaid",
  decision: null,
  statusHistory: [
    {
      from: null,
      to: "Pending",
      actorRole: "customer",
      changedByUserId: "usr_ba_01",
      reason: null,
      changedAt: ISODate("2026-11-15T09:15:00Z")
    }
  ],
  paymentEligibleAt: null,
  eventProgress: {
    confirmedAt: null,
    preparationAt: null,
    inProgressAt: null,
    completedAt: null,
    rejectedAt: null
  },
  cancellation: null,
  createdAt: ISODate("2026-11-15T09:15:00Z"),
  updatedAt: ISODate("2026-11-15T09:15:00Z")
}
```

Booking creation uses a MongoDB transaction and updates an internal
`bookingRequestVersion` counter on the package in the same transaction. This
serializes booking submission with concurrent package archival, but does not
implement event-date availability or reserve capacity. MongoDB must run as a
replica set (or Atlas) for this workflow.

Manager acceptance/rejection records a `decision` object and appends a
`statusHistory` entry. Event progression appends another history entry and
sets the corresponding timestamp in `eventProgress`. The completed transition
sets `paymentEligibleAt`; it never changes `paymentStatus` from `Unpaid`.

The booking-level `paymentStatus` remains `Unpaid` during session initiation, failure, cancellation, and expiry. Attempt lifecycle belongs to the `payments` collection; only verified full payment changes booking-level state to `Paid`.

Cancellation document:

```javascript
cancellation: {
  cancelledByUserId: "usr_ba_01",
  reason: "Customer changed event plans.",
  cancelledAt: ISODate("2026-11-16T11:00:00Z")
}
```

## 12. `payments`

| Field                         | BSON type               | Requirement                                                                  |
| ----------------------------- | ----------------------- | ---------------------------------------------------------------------------- |
| `_id`                         | ObjectId                | Payment record ID                                                            |
| `bookingId`                   | ObjectId                | Unique for successful/active constraints as documented                       |
| `customerId`                  | string                  | BetterAuth user ID                                                           |
| `managerId`                   | string                  | BetterAuth user ID                                                           |
| `transactionId`               | string                  | Server-generated unique ID                                                   |
| `provider`                    | string                  | `sslcommerz-sandbox` or `sslcommerz`                                         |
| `gatewayTransactionReference` | string or null          | Verified gateway reference                                                   |
| `amount`                      | Decimal128              | Full booking amount                                                          |
| `currency`                    | string                  | Matches booking                                                              |
| `paymentStatus`               | string enum             | `Initiated`, `PendingVerification`, `Paid`, `Failed`, `Cancelled`, `Expired` |
| `verification`                | embedded object         | Server verification result                                                   |
| `gatewayResponseMetadata`     | embedded object or null | Safely allowlisted provider metadata                                         |
| `failure`                     | embedded object or null | Safe failure code/message                                                    |
| `refund`                      | embedded object or null | Deferred until refund requirement is approved                                |
| `createdAt`                   | Date                    | Set once                                                                     |
| `updatedAt`                   | Date                    | Updated by callback                                                          |
| `verifiedAt`                  | Date or null            | Verified successful payment time                                             |

Verification:

| Field                          | BSON type    |
| ------------------------------ | ------------ |
| `verified`                     | bool         |
| `verifiedBy`                   | string       |
| `bookingStatusAtVerification`  | string       |
| `amountMatched`                | bool         |
| `currencyMatched`              | bool         |
| `callbackSignatureValid`       | bool or null |
| `providerTransactionValidated` | bool         |

Never store card numbers, CVVs, bank credentials, or raw tokenized secrets.

Example:

```javascript
{
  _id: ObjectId("66f000000000000000000301"),
  bookingId: ObjectId("66f000000000000000000201"),
  customerId: "usr_ba_01",
  managerId: "usr_ba_manager_01",
  transactionId: "CP-20261115-000201",
  provider: "sslcommerz-sandbox",
  gatewayTransactionReference: "SSLCZ_TEST_123456",
  amount: Decimal128("462500.00"),
  currency: "BDT",
  paymentStatus: "Paid",
  verification: {
    verified: true,
    verifiedBy: "sslcommerz-server-validation",
    bookingStatusAtVerification: "Completed",
    amountMatched: true,
    currencyMatched: true,
    callbackSignatureValid: true,
    providerTransactionValidated: true
  },
  gatewayResponseMetadata: {
    riskLevel: "low",
    cardType: "visa",
    paymentMethod: "card"
  },
  failure: null,
  refund: null,
  createdAt: ISODate("2026-12-21T10:00:00Z"),
  updatedAt: ISODate("2026-12-21T10:02:00Z"),
  verifiedAt: ISODate("2026-12-21T10:02:00Z")
}
```

## 13. `notifications`

| Field             | BSON type       | Requirement           |
| ----------------- | --------------- | --------------------- |
| `_id`             | ObjectId        | Notification ID       |
| `userId`          | string          | BetterAuth user ID    |
| `type`            | string          | Notification event type (server allowlist) |
| `title`           | string          | Notification title    |
| `message`         | string          | Resource-safe message |
| `relatedResource` | embedded object | `{ type, id }` where type is `booking`, `payment`, `package`, `category`, or `user`; ObjectId for booking/payment/package/category resources |
| `dedupeKey`       | string          | Deterministic idempotency key (`TYPE:resourceType:resourceId` by default); unique per `userId` via partial index |
| `isRead`          | bool            | Default false         |
| `readAt`          | Date or null    | Set on read           |
| `createdAt`       | Date            | Set once              |
| `updatedAt`       | Date            | Updated on read       |

Example:

```javascript
{
  _id: ObjectId("66f000000000000000000401"),
  userId: "usr_ba_01",
  type: "BOOKING_ACCEPTED",
  title: "Booking accepted",
  message: "Your Royal Wedding Feast booking has been accepted.",
  relatedResource: {
    type: "booking",
    id: ObjectId("66f000000000000000000201")
  },
  dedupeKey: "BOOKING_ACCEPTED:booking:66f000000000000000000201",
  isRead: false,
  readAt: null,
  createdAt: ISODate("2026-11-16T12:00:00Z"),
  updatedAt: ISODate("2026-11-16T12:00:00Z")
}
```

The implemented notification types are `BOOKING_SUBMITTED`,
`BOOKING_REQUEST_RECEIVED`, `BOOKING_ACCEPTED`, `BOOKING_REJECTED`,
`BOOKING_CANCELLED`, `EVENT_PREPARATION`, `EVENT_IN_PROGRESS`,
`EVENT_COMPLETED`, `PAYMENT_SUCCESSFUL`, `PAYMENT_FAILED`, `PAYMENT_RECEIVED`,
`BOOKING_ISSUE_REPORTED`, `PAYMENT_ISSUE_REPORTED`, `ACCOUNT_CREATED`,
`ACCOUNT_ROLE_CHANGED`, `ACCOUNT_STATUS_CHANGED`, and `PACKAGE_MODERATION`.
Booking workflow notifications are inserted transactionally with the
corresponding booking transition; other triggers and deduplication behavior are
listed in `docs/notifications.md`.

## 14. `contact_messages`

Public contact form submissions are stored as plain text and are readable only
through Admin-authorized endpoints. Message content must never be copied into
logs or public API responses.

| Field       | BSON type | Requirement                                         |
| ----------- | --------- | --------------------------------------------------- |
| `_id`       | ObjectId  | Generated on insert                                 |
| `name`      | string    | 2–100 characters                                    |
| `email`     | string    | Trimmed and lowercase                               |
| `subject`   | string    | 3–120 characters                                    |
| `message`   | string    | 20–3000 characters; plain text                      |
| `status`    | string    | `new`, `reviewed`, or `resolved`; defaults to `new` |
| `createdAt` | Date      | Set on insert                                       |
| `updatedAt` | Date      | Updated on Admin status change                      |

No IP address, user-agent, payment data, or HTML is stored. No TTL is applied;
retention/deletion requires an approved policy.

Example:

```javascript
{
  _id: ObjectId("66f000000000000000000501"),
  name: "Amina Rahman",
  email: "amina@example.test",
  subject: "Package question",
  message: "Could you share more details about this catering package?",
  status: "new",
  createdAt: ISODate("2026-12-17T10:00:00Z"),
  updatedAt: ISODate("2026-12-17T10:00:00Z")
}
```

## 15. `newsletter_subscriptions`

Newsletter records are created only after explicit consent. The current API
stores and exposes subscriptions to Admins; it does not send email campaigns.
An Admin may mark a record `unsubscribed`; the public endpoint reactivates a
subscription only after another explicit consent submission.

| Field            | BSON type | Requirement                     |
| ---------------- | --------- | ------------------------------- |
| `_id`            | ObjectId  | Generated on insert             |
| `email`          | string    | Trimmed, lowercase, unique      |
| `status`         | string    | `active` or `unsubscribed`      |
| `consentAt`      | Date      | Timestamp of explicit consent   |
| `consentVersion` | string    | Version of the consent wording  |
| `createdAt`      | Date      | Set on first subscription       |
| `updatedAt`      | Date      | Updated on subscription changes |

Example:

```javascript
{
  _id: ObjectId("66f000000000000000000502"),
  email: "reader@example.test",
  status: "active",
  consentAt: ISODate("2026-12-17T10:05:00Z"),
  consentVersion: "v1",
  createdAt: ISODate("2026-12-17T10:05:00Z"),
  updatedAt: ISODate("2026-12-17T10:05:00Z")
}
```

## 16. Embedded versus referenced decisions

### Embedded

- Package menu items.
- Package snapshot and menu snapshot in bookings.
- Booking event location and progress timestamps.
- Category image and payment verification summaries.
- Notification related resource.

Embeds are used when data belongs only to the parent and must remain historically stable or is read with the parent.

### Referenced

- BetterAuth user ID in packages, bookings, payments, and notifications.
- Category ID in packages.
- Package ID in bookings.
- Booking ID in payments.

References are used for independently queried or owned resources and to avoid duplicating mutable identity data.

## 17. Collection validation summary

Apply `$jsonSchema` validators with `validationLevel: "strict"` for application collections where feasible. Use `validationAction: "error"` for new writes and migrations.

Critical constraints:

- package `pricePerPerson >= 0.01`;
- positive `minGuestCount` and optional `maxGuestCount`;
- booking guest count greater than zero;
- booking `totalAmount == priceSnapshot × guestCount` in service validation;
- status values in approved enum lists;
- payment amount equals booking persisted amount;
- no success payment state set outside service callback verification;
- notification resource user relationship validated in service.
