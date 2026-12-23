# CaterPro API Error Codes

## 1. Error response format

All `/api/v1` errors use:

```json
{
  "success": false,
  "message": "A safe, meaningful error message.",
  "errors": [
    {
      "code": "ERROR_CODE",
      "field": "optionalFieldName",
      "message": "Optional field-specific detail."
    }
  ]
}
```

`errors` is always an array. Do not return stack traces, raw MongoDB errors, BetterAuth secrets, JWTs, provider secrets, or raw gateway payloads.

## 2. HTTP mapping

| HTTP status | Meaning                                               |
| ----------: | ----------------------------------------------------- |
|         400 | Malformed request or validation failure               |
|         401 | Missing/invalid/expired authentication                |
|         403 | Authenticated but not authorized or account inactive  |
|         404 | Resource absent or intentionally undisclosed          |
|         409 | Duplicate, stale state, or concurrency conflict       |
|         413 | Request/upload exceeds configured limit               |
|         415 | Unsupported content type                              |
|         422 | Valid structure but business rule disallows operation |
|         429 | Rate limit exceeded                                   |
|         502 | External provider rejected/unavailable                |
|         503 | Required service temporarily unavailable              |
|         500 | Unexpected internal failure                           |

## 3. Common errors

| Code                         | HTTP | Meaning                                                                 |
| ---------------------------- | ---: | ----------------------------------------------------------------------- |
| `VALIDATION_ERROR`           |  400 | Request failed schema or field validation                               |
| `MALFORMED_JSON`             |  400 | Request body is invalid JSON                                            |
| `UNAUTHENTICATED`            |  401 | Bearer token/session missing or invalid                                 |
| `INVALID_TOKEN`              |  401 | JWT signature, issuer, audience, expiration, or required claims invalid |
| `TOKEN_EXPIRED`              |  401 | JWT expired                                                             |
| `TOKEN_INVALID`              |  401 | JWT signature, issuer, audience, or claims invalid                      |
| `ACCOUNT_INACTIVE`           |  403 | Current user account is inactive                                        |
| `FORBIDDEN`                  |  403 | Caller lacks role or ownership permission                               |
| `NOT_FOUND`                  |  404 | Resource not found                                                      |
| `CONFLICT`                   |  409 | State or uniqueness conflict                                            |
| `RATE_LIMITED`               |  429 | Rate limit exceeded                                                     |
| `PAYLOAD_TOO_LARGE`          |  413 | Request or upload exceeds limit                                         |
| `UNSUPPORTED_MEDIA_TYPE`     |  415 | Unsupported media type                                                  |
| `INTERNAL_ERROR`             |  500 | Unexpected internal error                                               |
| `SERVICE_UNAVAILABLE`        |  503 | Required internal service unavailable                                   |
| `AUTHENTICATION_UNAVAILABLE` |  503 | Better Auth or its required database configuration is unavailable       |
| `DATABASE_UNAVAILABLE`       |  503 | MongoDB is temporarily unavailable                                      |

## 4. User and role errors

| Code                         | HTTP | Meaning                                                                                                 |
| ---------------------------- | ---: | ------------------------------------------------------------------------------------------------------- |
| `USER_NOT_FOUND`             |  404 | User record not found                                                                                   |
| `DUPLICATE_EMAIL`            |  409 | Email already registered                                                                                |
| `ROLE_ASSIGNMENT_FORBIDDEN`  |  403 | User attempted unauthorized role change                                                                 |
| `ADMIN_ALREADY_BOOTSTRAPPED` |  409 | First Admin bootstrap has already been completed                                                        |
| `MANAGER_APPROVAL_REQUIRED`  |  422 | Manager promotion requires Admin approval; the current implementation uses the Admin-only role endpoint |
| `LAST_ADMIN_PROTECTED`       |  409 | Operation would deactivate/demote the final active Admin                                                |
| `DUPLICATE_BUSINESS_SLUG`    |  409 | Business profile slug already in use                                                                    |

## 5. Category and package errors

| Code                                 | HTTP | Meaning                                               |
| ------------------------------------ | ---: | ----------------------------------------------------- |
| `CATEGORY_NOT_FOUND`                 |  404 | Category missing                                      |
| `CATEGORY_INACTIVE`                  |  422 | Inactive category cannot be used for publication      |
| `DUPLICATE_CATEGORY_SLUG`            |  409 | Category slug already exists                          |
| `PACKAGE_NOT_FOUND`                  |  404 | Package missing or unavailable to caller              |
| `PACKAGE_NOT_BOOKABLE`               |  422 | Package is Draft, Archived, or otherwise unavailable  |
| `DUPLICATE_PACKAGE_SLUG`             |  409 | Package slug conflicts under unique scope             |
| `INVALID_CATEGORY`                   |  400 | Category is missing or inactive                       |
| `PACKAGE_INCOMPLETE`                 |  400 | Required publication details are missing              |
| `PACKAGE_ARCHIVED`                   |  409 | Archived manager package is immutable                 |
| `INVALID_IMAGE`                      |  400 | Image ID does not belong to the authenticated manager |
| `IMAGE_NOT_FOUND`                    |  400 | Image ID is not a recorded manager-owned upload       |
| `IMAGE_STORAGE_UNAVAILABLE`          |  503 | Cloudinary/ImgBB image storage is not configured       |
| `IMAGE_REQUIRED`                     |  400 | Upload request omitted its `file` field               |
| `IMAGE_TOO_LARGE`                    |  413 | Image exceeds configured upload size                  |
| `UNSUPPORTED_IMAGE_TYPE`             |  415 | Only JPEG, PNG, and WebP image signatures are allowed |
| `IMAGE_TYPE_MISMATCH`                |  415 | File signature and declared MIME type differ          |
| `INVALID_IMAGE_UPLOAD`               |  400 | Multipart request does not contain one `file`         |
| `IMAGE_UPLOAD_FAILED`                |  502 | Configured image provider rejected or failed the upload |
| `IMAGE_UPLOAD_ROLLBACK_FAILED`       |  502 | Upload record failed and image rollback failed        |
| `IMAGE_DELETE_FAILED`                |  502 | Image cleanup failed                                  |
| `PACKAGE_SAVED_IMAGE_CLEANUP_FAILED` |  502 | Package saved but stale image cleanup failed          |
| `CONTACT_MESSAGE_NOT_FOUND`          |  404 | Contact submission does not exist                     |
| `NEWSLETTER_SUBSCRIPTION_NOT_FOUND`  |  404 | Newsletter subscription does not exist                |

## 6. Booking and event errors

| Code                            | HTTP | Meaning                                                                                                      |
| ------------------------------- | ---: | ------------------------------------------------------------------------------------------------------------ |
| `BOOKING_NOT_FOUND`             |  404 | Booking missing or not owned by the authenticated Customer/Manager                                           |
| `BOOKING_OWNERSHIP_REQUIRED`    |  403 | Reserved for ownership checks that explicitly reveal an authorization failure                               |
| `INVALID_BOOKING_TRANSITION`    |  409 | Current booking status does not permit accept/reject                                                         |
| `INVALID_EVENT_TRANSITION`      |  409 | Event status skipped, reversed, repeated, or otherwise invalid                                               |
| `BOOKING_NOT_CANCELLABLE`       |  409 | Only the Customer's Pending booking can be cancelled                                                         |
| `GUEST_COUNT_OUT_OF_RANGE`      |  422 | Guest count violates package limits                                                                          |
| `INVALID_EVENT_DATE`            |  400 | Event date is invalid or is not in the future                                                                |
| `BOOKING_AMOUNT_OUT_OF_RANGE`   |  422 | Calculated total exceeds the supported BDT minor-unit limit                                                  |
| `BOOKING_TRANSACTIONS_REQUIRED` |  503 | Booking workflow operations require a replica-set or Atlas MongoDB deployment                                |
| `DATE_UNAVAILABLE`              |  409 | Reserved for a future approved availability policy; not emitted by current booking APIs                      |
| `DATE_POLICY_UNDEFINED`         |  503 | Reserved for future availability configuration; no date-availability model is implemented                    |
| `CONCURRENT_UPDATE`             |  409 | Another request changed the resource state                                                                   |

## 7. Payment errors

| Code                          | HTTP | Meaning                                                     |
| ----------------------------- | ---: | ----------------------------------------------------------- |
| `PAYMENT_NOT_ELIGIBLE`        |  422 | Booking is not Completed and Unpaid                         |
| `PAYMENT_NOT_FOUND`           |  404 | Payment record missing or unavailable                       |
| `DUPLICATE_PAYMENT_SESSION`   |  409 | Active or successful payment already exists                 |
| `PAYMENT_AMOUNT_MISMATCH`     |  422 | Provider amount differs from persisted booking total        |
| `PAYMENT_CURRENCY_MISMATCH`   |  422 | Provider currency differs from booking currency             |
| `PAYMENT_VERIFICATION_FAILED` |  422 | Provider transaction could not be verified                  |
| `PAYMENT_ALREADY_PAID`        |  409 | Booking has already been paid                               |
| `INVALID_GATEWAY_CALLBACK`    |  400 | Callback malformed or invalid                               |
| `GATEWAY_UNAVAILABLE`         |  502 | SSLCommerz initiation/validation unavailable                |
| `GATEWAY_RESPONSE_INVALID`    |  502 | Provider response is incomplete or invalid                  |
| `REFUND_NOT_SUPPORTED`        |  422 | Refund API is not defined/available in current requirements |

## 8. AI and notification errors

| Code                              | HTTP | Meaning                                                                                   |
| --------------------------------- | ---: | ----------------------------------------------------------------------------------------- |
| `AI_REQUEST_TOO_LARGE`            |  413 | Prompt/context exceeds configured bounds (see note below)                                 |
| `PROMPT_INJECTION_REJECTED`       |  400 | Message, context, or history contains instructions attempting to override assistant rules |
| `AI_PROVIDER_UNAVAILABLE`         |  502 | Gemini HTTP failure, timeout, blocked prompt, or unusable provider response                 |
| `AI_RESPONSE_REJECTED`            |  502 | Gemini JSON malformed, failed schema validation, empty recommendations, or unverified/fabricated package ID |
| `RATE_LIMITED`                    |  429 | Per-account AI burst window or daily quota exceeded (body code also `RATE_LIMITED`)        |
| `NOTIFICATION_NOT_FOUND`          |  404 | Notification missing or not owned by caller (ownership is not leaked)                      |
| `NOTIFICATION_OWNERSHIP_REQUIRED` |  403 | Reserved for explicit ownership middleware; notification routes currently return 404 instead |

AI endpoint notes:

- Oversized or malformed AI payloads are currently rejected by strict Zod
  validation with `400 VALIDATION_ERROR` (`message` max 2000 characters, max 8
  history entries of 1000 characters, allowlisted `context` fields). Oversized
  raw JSON bodies are handled by the shared body-size middleware; a distinct
  `AI_REQUEST_TOO_LARGE` response is reserved if a separate AI payload limit is
  introduced.
- `AI_PROVIDER_UNAVAILABLE` never includes the provider HTTP body, API key, URL
  query credentials, or stack trace.
- Fabricated or unretrieved package IDs returned by Gemini are never silently
  dropped; any such ID rejects the whole provider response with
  `AI_RESPONSE_REJECTED`.
- Anonymous callers receive `401 UNAUTHENTICATED`; Manager/Admin callers receive
  `403 FORBIDDEN` (the endpoint is Customer-only).

## 9. Safe error examples

### Validation

```json
{
  "success": false,
  "message": "The request contains invalid fields.",
  "errors": [
    {
      "code": "VALIDATION_ERROR",
      "field": "pricePerPerson",
      "message": "Price must be a positive decimal amount."
    }
  ]
}
```

### Forbidden ownership

```json
{
  "success": false,
  "message": "You do not have permission to access this resource.",
  "errors": [
    {
      "code": "FORBIDDEN",
      "message": "The requested resource is not available to this account."
    }
  ]
}
```

### Stale workflow transition

```json
{
  "success": false,
  "message": "This booking can no longer be changed in its current state.",
  "errors": [
    {
      "code": "INVALID_BOOKING_TRANSITION",
      "message": "Only Pending bookings can be accepted or rejected."
    }
  ]
}
```
