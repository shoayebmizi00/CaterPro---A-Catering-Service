# CaterPro MongoDB Indexes

## 1. BetterAuth-owned indexes

The BetterAuth MongoDB adapter creates field and unique indexes according to core/plugin schema. The application must not remove or rename these indexes accidentally.

### `users`

| Index        | Keys                     | Options        |
| ------------ | ------------------------ | -------------- |
| unique email | `{ email: 1 }`           | `unique: true` |
| role/status  | `{ role: 1, status: 1 }` | non-unique     |

The adapter may use a separate name for the email index. Equivalent indexes are acceptable.

### `sessions`

| Index                | Keys                           | Options        |
| -------------------- | ------------------------------ | -------------- |
| unique session token | `{ token: 1 }`                 | `unique: true` |
| user sessions        | `{ userId: 1, expiresAt: -1 }` | non-unique     |
| session expiry       | `{ expiresAt: 1 }`             | TTL            |

TTL behavior must not be assumed for sessions unless explicitly verified for the selected BetterAuth version.

### `accounts`

| Index                    | Keys                              | Options        |
| ------------------------ | --------------------------------- | -------------- |
| unique provider identity | `{ providerId: 1, accountId: 1 }` | `unique: true` |
| user accounts            | `{ userId: 1 }`                   | non-unique     |

### `verifications`

| Index               | Keys                | Options    |
| ------------------- | ------------------- | ---------- |
| identifier lookup   | `{ identifier: 1 }` | non-unique |
| verification expiry | `{ expiresAt: 1 }`  | TTL        |

## 2. `categories` indexes

| Index           | Keys                             | Options        | Query support           |
| --------------- | -------------------------------- | -------------- | ----------------------- |
| unique slug     | `{ slug: 1 }`                    | `unique: true` | Public lookup           |
| active sort     | `{ isActive: 1, name: 1 }`       | non-unique     | Active category listing |
| active creation | `{ isActive: 1, createdAt: -1 }` | non-unique     | Admin category listing  |

## 3. `packages` indexes

| Index                     | Keys                                                              | Options        | Query support                                |
| ------------------------- | ----------------------------------------------------------------- | -------------- | -------------------------------------------- |
| category/publication      | `{ publicationStatus: 1, categoryId: 1, createdAt: -1 }`          | non-unique     | Public catalog category                      |
| public newest             | `{ publicationStatus: 1, createdAt: -1, _id: -1 }`                | non-unique     | Public package newest sort                   |
| manager package dashboard | `{ managerId: 1, publicationStatus: 1, updatedAt: -1 }`           | non-unique     | Manager package dashboard                    |
| Admin moderation          | `{ publicationStatus: 1, updatedAt: -1, _id: -1 }`                | non-unique     | Admin moderation list                        |
| unique package slug       | `{ slug: 1 }`                                                     | `unique: true` | Public package lookup                        |
| price range               | `{ publicationStatus: 1, pricePerPerson: 1 }`                     | non-unique     | Public price filtering                       |
| featured/public catalog   | `{ publicationStatus: 1, isFeatured: -1, createdAt: -1 }`         | non-unique     | Featured packages                            |
| active public references  | `{ publicationStatus: 1, managerId: 1, categoryId: 1 }`           | non-unique     | Public packages with active Manager/category |
| text search               | `{ name: "text", description: "text", "menuItems.name": "text" }` | non-unique     | Package text search                          |

Package read/write operations always include the authenticated owner where a
Manager is acting.

## 3.1 `packageAssets` indexes

| Index                  | Keys                              | Options        | Query support                              |
| ---------------------- | --------------------------------- | -------------- | ------------------------------------------ |
| unique asset public ID | `{ publicId: 1 }`                 | `unique: true` | Prevent duplicate ImgBB asset records      |
| Manager asset history  | `{ managerId: 1, createdAt: -1 }` | non-unique     | Owner checks and image cleanup             |

The text index is optional if search requirements require Atlas Search or language-token support. It should not be assumed to replace advanced search requirements.

## 4. `bookings` indexes

| Index                  | Keys                                         | Options    | Query support                                  |
| ---------------------- | -------------------------------------------- | ---------- | ---------------------------------------------- |
| customer history       | `{ customerId: 1, createdAt: -1, _id: -1 }` | non-unique | Customer booking history and stable paging     |
| customer status        | `{ customerId: 1, bookingStatus: 1, createdAt: -1 }` | non-unique | Customer status filtering                 |
| manager events         | `{ managerId: 1, eventDate: -1 }`            | non-unique | Future Manager booking workflows               |
| manager status         | `{ managerId: 1, bookingStatus: 1, createdAt: -1 }` | non-unique | Manager booking queue and status filtering |
| manager event workflow | `{ managerId: 1, bookingStatus: 1, eventDate: 1, _id: 1 }` | non-unique | Manager event list and progression |
| package history        | `{ packageId: 1, createdAt: -1 }`            | non-unique | Package history and snapshot asset retention  |

Customer, Manager, and package indexes are initialized by the booking module.
Customer booking search currently filters within the owner's history and
escapes regular-expression metacharacters; it does not accept MongoDB query
operators.

Candidate date blocking can later add a compound availability index such as:

```javascript
{ managerId: 1, eventDate: 1, bookingStatus: 1 }
```

This should only enforce availability if the date-blocking rule is approved.

## 5. `payments` indexes

| Index                        | Keys                                                 | Options                                                                                     | Query support                                  |
| ---------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| unique active payment        | `{ bookingId: 1 }`                                   | partial unique on `paymentStatus: { $in: ["Initiated", "PendingVerification"] }`             | Prevent concurrent open payment attempts       |
| unique server transaction ID | `{ transactionId: 1 }`                               | partial unique on `transactionId: { $type: "string" }`                                      | Session and reconciliation lookup              |
| unique Stripe session        | `{ stripeSessionId: 1 }`                             | partial unique on `stripeSessionId: { $type: "string" }`                                    | Stripe callback lookup                         |
| unique gateway reference     | `{ gatewayTransactionReference: 1 }`                 | partial unique on `gatewayTransactionReference: { $type: "string" }`                        | Provider transaction lookup                    |
| unique SSLCommerz session    | `{ gatewaySessionKey: 1 }`                           | partial unique on `gatewaySessionKey: { $type: "string" }`                                  | Idempotent SSLCommerz session lookup           |
| booking lookup               | `{ bookingId: 1, createdAt: -1 }`                    | non-unique                                                                                  | Booking payment history                        |
| customer/payment             | `{ customerId: 1, paymentStatus: 1, createdAt: -1 }` | non-unique                                                                                  | Customer payment history                       |
| provider/status              | `{ provider: 1, paymentStatus: 1, createdAt: -1 }`   | non-unique                                                                                  | Reconciliation                                 |

The customer payment history index `{ customerId: 1, createdAt: -1, _id: -1 }`
is initialized by the customer payment module. The partial unique active
payment index excludes terminal statuses (`Failed`, `Cancelled`, `Expired`)
and historical `Paid` records so retries and analytics fixtures do not conflict;
booking-level `Paid` state and transactional settlement prevent duplicate
payments. `initializeIndexes` replaces an existing index when its name matches
but its definition changed, which migrates older deployments on startup.

## 6. `notifications` indexes

| Index            | Keys                                                     | Options    | Query support                |
| ---------------- | -------------------------------------------------------- | ---------- | ---------------------------- |
| user unread      | `{ userId: 1, isRead: 1, createdAt: -1 }`                | non-unique | Inbox/unread count           |
| user creation    | `{ userId: 1, createdAt: -1 }`                           | non-unique | Notification pagination      |
| related resource | `{ "relatedResource.type": 1, "relatedResource.id": 1 }` | non-unique | Resource notification lookup |
| user dedupe      | `{ userId: 1, dedupeKey: 1 }`                            | `unique: true`, `partialFilterExpression: { dedupeKey: { $type: "string" } }` | Retry/concurrency duplicate prevention |

Notification documents include a string `dedupeKey` (default
`TYPE:resourceType:resourceId`). The partial unique index prevents duplicate
notifications for the same user and event key even under concurrent retries.
All notification routes add `userId` from the authenticated account to their
MongoDB filters.

Optional TTL should not delete notifications unless retention policy is approved.

## 7. Contact and newsletter indexes

| Collection                 | Index                   | Keys                           | Options        | Query support                  |
| -------------------------- | ----------------------- | ------------------------------ | -------------- | ------------------------------ |
| `contact_messages`         | Admin review queue      | `{ status: 1, createdAt: -1 }` | non-unique     | Paginated status filtering     |
| `newsletter_subscriptions` | unique subscriber email | `{ email: 1 }`                 | `unique: true` | Idempotent subscription upsert |
| `newsletter_subscriptions` | Admin subscriber list   | `{ status: 1, createdAt: -1 }` | non-unique     | Paginated status filtering     |

Contact message and subscription email data must be accessible only to Admin
queries. Do not add a TTL index until a retention policy is approved.

## 8. Pagination strategy

### Cursor pagination

Use cursor pagination for package, booking, payment, and notification lists.

Recommended cursor fields:

- sort key;
- `_id`;
- opaque base64-encoded compound cursor.

Example sort:

```javascript
{ createdAt: -1, _id: -1 }
```

Query pattern:

```javascript
{
  createdAt: { $lt: cursorCreatedAt },
  $or: [
    { createdAt: { $lt: cursorCreatedAt } },
    { createdAt: cursorCreatedAt, _id: { $lt: cursorObjectId } }
  ]
}
```

For public package catalog, sort by `createdAt` or featured position. Avoid `skip/offset` for deep pagination.

### Offset pagination

Offset pagination may be used only for small Admin tables or export workflows. It must cap page size.

## 9. Search and filtering

- Exact category filter: `categoryId`.
- Exact publication filter: `publicationStatus`.
- Exact manager filter: `managerId`.
- Price range: `pricePerPerson`.
- Name/description search: text index or Atlas Search.
- Booking status/date: status and event date compound indexes.
- Payment status: booking/payment compound indexes.
- Notification unread: user/read/date compound index.

Atlas Search should be considered instead of MongoDB text index if search needs stemming, typo tolerance, highlights, or faceting.

## 10. Analytics indexes

Implemented analytics indexes are registered with `registerCollectionIndexes`
and created by `initializeIndexes()` at startup. See `docs/analytics.md` for
the pipelines they support.

| Collection | Name                        | Keys                                                   | Purpose                                      |
| ---------- | --------------------------- | ------------------------------------------------------ | -------------------------------------------- |
| `bookings` | `customer_booking_history`  | `{ customerId: 1, createdAt: -1, _id: -1 }`            | Customer history and recent bookings         |
| `bookings` | `customer_booking_status`   | `{ customerId: 1, bookingStatus: 1, createdAt: -1 }`   | Customer status counts/facets                |
| `bookings` | `manager_booking_events`    | `{ managerId: 1, eventDate: -1 }`                      | Manager event lists                          |
| `bookings` | `manager_booking_status`    | `{ managerId: 1, bookingStatus: 1, createdAt: -1 }`    | Manager booking facets/status distribution   |
| `bookings` | `admin_booking_trends`      | `{ createdAt: -1, _id: -1 }`                           | Platform booking trend and status aggregation |
| `payments` | `customer_payment_history`  | `{ customerId: 1, createdAt: -1, _id: -1 }`            | Customer payment history                     |
| `payments` | `manager_payment_history`   | `{ managerId: 1, createdAt: -1, _id: -1 }`             | Manager payment history                      |
| `payments` | `admin_payment_history`     | `{ paymentStatus: 1, createdAt: -1, _id: -1 }`         | Admin payment history/filtering              |
| `payments` | `customer_payment_revenue`  | `{ customerId: 1, paymentStatus: 1, verifiedAt: -1 }`  | Customer revenue summary and payment buckets |
| `payments` | `manager_payment_revenue`   | `{ managerId: 1, paymentStatus: 1, verifiedAt: -1 }`   | Manager revenue summary and monthly revenue  |
| `payments` | `admin_payment_revenue`     | `{ paymentStatus: 1, verifiedAt: -1, _id: -1 }`        | Admin revenue summary, status distribution, monthly revenue |
| `packages` | `manager_package_dashboard` | `{ managerId: 1, publicationStatus: 1, updatedAt: -1 }` | Manager package counts/dashboard             |
| `packages` | `admin_package_moderation`  | `{ publicationStatus: 1, updatedAt: -1, _id: -1 }`     | Admin package totals                         |
| `users`    | `admin_user_role_counts`    | `{ role: 1, createdAt: -1, _id: -1 }`                  | Admin customer/manager role counts           |

MongoDB aggregation pipelines must remain role-scoped before grouping: every
Customer/Manager pipeline starts with an equality `$match` on the authenticated
account ID so the indexes above can be used, and Admin pipelines aggregate only
after role authorization. A previous draft listed candidate analytics indexes
(`packages { managerId, publicationStatus, createdAt }`, `bookings { managerId,
bookingStatus, eventDate }`, `categories { isActive, createdAt }`); those are
not registered — use the names and keys in this table.
