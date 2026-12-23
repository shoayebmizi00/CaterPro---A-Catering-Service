# CaterPro Requirements Specification

## Document status

- Primary source currently available: `PROMPT 00 - CaterPro Master Engineering Instructions`.
- The workspace contains no separate assignment specification.
- Requirements in this document are traceable to the master instructions unless marked as an open ambiguity.
- The assignment may contain additional functional details that cannot be extracted until the separate document is supplied.

## 1. Authentication

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| AUTH-01 | Support account registration for customers. | Functional | Master instructions / to be mapped against assignment |
| AUTH-02 | Support secure sign-in and sign-out. | Functional | Master instructions |
| AUTH-03 | Use BetterAuth with the MongoDB adapter. | Technical | Master instructions |
| AUTH-04 | Use the BetterAuth JWT plugin. | Technical | Master instructions |
| AUTH-05 | Cryptographically verify JWTs on protected backend APIs. | Security | Master instructions |
| AUTH-06 | Verify JWT expiration and applicable issuer/audience claims. | Security | Master instructions |
| AUTH-07 | Use secure cookies and appropriate CORS configuration. | Security | Master instructions |
| AUTH-08 | Protect sensitive endpoints with rate limiting. | Security | Master instructions |

## 2. Authorization

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| AUTHZ-01 | Support exactly the Admin, Catering Manager, and Customer roles. | Functional | Master instructions |
| AUTHZ-02 | Customers cannot assign themselves Admin or Manager roles. | Security | Master instructions |
| AUTHZ-03 | Manager creation or promotion requires Admin authorization. | Security | Master instructions |
| AUTHZ-04 | Protect every private API. | Security | Master instructions |
| AUTHZ-05 | Enforce resource ownership for customer and manager resources. | Security | Master instructions |
| AUTHZ-06 | Never trust role or user identifiers supplied by the client. | Security | Master instructions |
| AUTHZ-07 | Apply server-side authorization independently of frontend behavior. | Security | Master instructions |

## 3. User management

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| USER-01 | Allow Admin to manage users and role assignments. | Functional | Assignment detail missing |
| USER-02 | Allow Admin to activate and deactivate accounts. | Functional | Ambiguity resolved by proposed rule; final assignment needed |
| USER-03 | Allow Managers to manage their own profile and business details. | Functional | Assignment detail missing |
| USER-04 | Allow Customers to manage their own profile. | Functional | Assignment detail missing |
| USER-05 | When a manager is inactive, prevent new business actions and new bookings. | Functional | Ambiguity; final assignment needed |
| USER-06 | Never expose secrets or passwords in API responses or client storage. | Security | Master instructions |
| USER-07 | Preserve historical records when a user is deactivated. | Data integrity | Proposed rule; assignment detail missing |

## 4. Catering categories

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| CAT-01 | Admin must be able to create, update, archive, and list catering categories. | Functional | Assignment detail missing |
| CAT-02 | Categories must be available to package and public catalog workflows. | Functional | Master business objective |
| CAT-03 | An archived category must not create new published packages unless explicitly reactivated. | Functional | Proposed rule |

## 5. Package management

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| PKG-01 | Managers must be able to create and manage catering packages. | Functional | Master business objective |
| PKG-02 | Package price is fixed per person. | Functional | Master instructions |
| PKG-03 | Package publication must be controlled by an explicit status. | Functional | Proposed rule |
| PKG-04 | Only published packages may be booked by customers. | Functional | Proposed rule |
| PKG-05 | Backend must retrieve the authoritative package price from MongoDB. | Security / financial | Master instructions |
| PKG-06 | Never trust package price supplied by the client. | Security / financial | Master instructions |
| PKG-07 | Package changes must not alter existing booking amounts or snapshots. | Data integrity | Master instructions |
| PKG-08 | Archived packages must remain visible in historical bookings. | Data integrity | Master instructions |

## 6. Menu management

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| MENU-01 | Managers must be able to create and manage menu items or menu groups associated with packages. | Functional | Assignment detail missing |
| MENU-02 | Package booking must include an immutable menu snapshot. | Data integrity | Master instructions |
| MENU-03 | Menu changes after booking must not alter the historical booking. | Data integrity | Master instructions |
| MENU-04 | Validate menu and image input on the backend. | Security | Master instructions |

## 7. Booking management

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| BOOK-01 | Customers must be able to create bookings against published packages. | Functional | Master business rules |
| BOOK-02 | Total amount must be calculated by the backend as package price × guest count. | Financial | Master instructions |
| BOOK-03 | Guest count must be a validated positive integer. | Validation | Master instructions |
| BOOK-04 | Store package and menu snapshots in each booking. | Data integrity | Master instructions |
| BOOK-05 | Customer cannot supply or alter the authoritative price or payment status. | Security | Master instructions |
| BOOK-06 | Customer may cancel only Pending bookings. | Functional | Master instructions |
| BOOK-07 | Manager may accept or reject Pending bookings. | Functional | Master instructions |
| BOOK-08 | Accepted bookings become Confirmed. | Workflow | Master instructions |
| BOOK-09 | Rejected and cancelled bookings must be terminal. | Workflow | Proposed rule |
| BOOK-10 | Prevent conflicting or double bookings for unavailable/event-blocked dates. | Functional | Ambiguity; assignment detail missing |
| BOOK-11 | Keep the customer, manager, package, event date, guest count, snapshots, status, and payment state in a consistent record. | Data integrity | Master instructions |

## 8. Event management

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| EVT-01 | Event workflow is Confirmed → Preparation → In Progress → Completed. | Workflow | Master instructions |
| EVT-02 | Only the authorized manager may advance their booking through event statuses. | Authorization | Master instructions |
| EVT-03 | Status transitions must be forward-only and validated. | Reliability | Master instructions |
| EVT-04 | Admin may have read access and narrowly scoped operational access. | Authorization | Assignment detail missing |
| EVT-05 | Event date availability rules must be defined before implementation. | Open ambiguity | Assignment detail missing |

## 9. Payment management

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| PAY-01 | SSLCommerz Sandbox is the initial payment provider. | Integration | Master instructions |
| PAY-02 | Customers may pay only after the booking reaches Completed. | Functional | Master instructions |
| PAY-03 | Payment must be for the full booking amount only. | Financial | Master instructions |
| PAY-04 | No advance, partial, or negotiated payment is supported. | Financial | Master instructions |
| PAY-05 | A manager cannot manually mark a booking as Paid. | Authorization / financial | Master instructions |
| PAY-06 | Payment status changes only after verified gateway confirmation. | Security / financial | Master instructions |
| PAY-07 | Browser redirects must not establish payment success. | Security | Master instructions |
| PAY-08 | Payment callbacks/webhooks must be authenticated and protected. | Security | Master instructions |
| PAY-09 | Duplicate payments must be prevented. | Financial reliability | Master instructions |
| PAY-10 | Failed and abandoned sessions must not mark bookings paid. | Financial reliability | Ambiguity; assignment detail missing |
| PAY-11 | Refund eligibility and approval are open until the assignment is clarified. | Open ambiguity | Assignment detail missing |

## 10. Customer dashboard

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| CUST-01 | Customers must be able to browse/search public catering packages and categories. | Functional | Master business objective |
| CUST-02 | Customers must be able to create bookings. | Functional | Master instructions |
| CUST-03 | Customers must be able to view their own bookings and status history. | Functional | Master business objective |
| CUST-04 | Customers must be able to cancel eligible Pending bookings. | Functional | Master instructions |
| CUST-05 | Customers must be able to pay only eligible Completed bookings. | Functional | Master instructions |
| CUST-06 | Customer dashboard states must handle loading, empty, error, and success cases. | UI/UX | Master instructions |

## 11. Manager dashboard

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| MGR-01 | Managers must be able to manage their packages and menus. | Functional | Master instructions |
| MGR-02 | Managers must be able to view only their authorized bookings. | Authorization | Master instructions |
| MGR-03 | Managers must be able to accept or reject Pending bookings. | Functional | Master instructions |
| MGR-04 | Managers must be able to advance approved events through the workflow. | Functional | Master instructions |
| MGR-05 | Managers must not manually change payment status. | Security / financial | Master instructions |
| MGR-06 | Manager dashboard states must handle loading, empty, error, and success cases. | UI/UX | Master instructions |

## 12. Admin dashboard

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| ADM-01 | Admin must be able to manage catering categories. | Functional | Assignment detail missing |
| ADM-02 | Admin must be able to manage users and role assignments. | Functional | Assignment detail missing |
| ADM-03 | Admin must be able to activate/deactivate accounts. | Functional | Assignment detail missing |
| ADM-04 | Admin must have analytics and operational oversight appropriate to the role. | Functional | Master instructions |
| ADM-05 | Admin must not bypass business/payment rules without explicit authorization workflow. | Security | Master instructions |

## 13. Analytics

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| ANA-01 | Provide analytics using Recharts. | Technical | Master instructions |
| ANA-02 | Analytics must be role-scoped: customers see own data, managers see own business data, Admin has aggregate oversight. | Authorization | Master instructions |
| ANA-03 | Analytics must reflect verified persisted data rather than frontend calculations. | Data integrity | Master instructions |
| ANA-04 | Do not expose analytics for unauthorized tenants/managers. | Security | Master instructions |

## 14. AI assistant

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| AI-01 | Provide a Gemini API-powered AI assistant. | Integration | Master instructions |
| AI-02 | Keep Gemini credentials only on the server. | Security | Master instructions |
| AI-03 | Validate and sanitize AI requests. | Security | Master instructions |
| AI-04 | Apply authorization to AI responses and recommended actions. | Security | Master instructions |
| AI-05 | AI must not bypass booking, payment, role, or financial rules. | Security | Master instructions |

## 15. Notifications

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| NOT-01 | Keep notification logic in a separate module. | Architecture | Master instructions |
| NOT-02 | Notify users of relevant booking and status changes. | Functional | Master business objective |
| NOT-03 | Notification delivery must not expose unauthorized resource details. | Security | Master instructions |
| NOT-04 | Failed notification delivery must not reverse or duplicate booking state changes. | Reliability | Proposed rule |

Implemented in Phase 20 for persistent in-app notifications; see
`docs/notifications.md` for the event matrix, idempotency, ownership rules, and
the deferred email-delivery decision.

## 16. Public pages

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| PUB-01 | Provide public package/catalog pages. | Functional | Master business objective |
| PUB-02 | Public pages must not expose private booking or customer data. | Security | Master instructions |
| PUB-03 | Premium food photography and consistent typography must be used. | UI/UX | Master instructions |
| PUB-04 | Public pages must be responsive and accessible. | UI/UX / NFR | Master instructions |
| PUB-05 | Public pages must not contain fake buttons or placeholder production content. | UI/UX | Master instructions |

## 17. Deployment

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| DEP-01 | Deploy the frontend on Vercel. | Deployment | Master instructions |
| DEP-02 | Deploy the backend on Render or Railway. | Deployment | Master instructions |
| DEP-03 | Use MongoDB Atlas in production. | Deployment | Master instructions |
| DEP-04 | Store secrets in platform environment variables, never client code. | Security | Master instructions |
| DEP-05 | Provide environment-specific configuration for development, test, and production. | Maintainability | Master instructions |

## 18. Architecture and API requirements

| ID | Requirement | Type | Source / status |
|---|---|---|---|
| ARC-01 | Use monorepo directories `client/`, `server/`, and `docs/`. | Architecture | Master instructions |
| ARC-02 | Frontend must use Next.js App Router, TypeScript, and Tailwind CSS v4. | Technical | Master instructions |
| ARC-03 | Frontend must use shadcn/ui, Motion, Lucide, React Hook Form, Zod, and TanStack Query where appropriate. | Technical | Master instructions |
| ARC-04 | Backend must use Node.js, Express.js, ES Modules, MongoDB Native Driver, and Zod. | Technical | Master instructions |
| ARC-05 | Backend structure must follow routes → controllers → services → repositories → MongoDB. | Architecture | Master instructions |
| ARC-06 | Controllers must remain thin; business logic must live in services. | Architecture | Master instructions |
| ARC-07 | Authentication, authorization, payment, AI, analytics, and notification logic must be separate modules. | Architecture | Master instructions |
| ARC-08 | Use centralized error handling, API response formatting, validation, auth, authorization, logging, and environment configuration. | Architecture | Master instructions |
| ARC-09 | REST APIs must use consistent response structures. | API | Master instructions |

## 19. Non-functional requirements

| ID | Requirement | Type |
|---|---|---|
| NFR-SEC-01 | All external input must be validated on the backend. |
| NFR-SEC-02 | Prevent NoSQL injection. |
| NFR-SEC-03 | Validate image upload types and sizes. |
| NFR-SEC-04 | Use Cloudinary as the preferred image storage provider, with ImgBB only as a server-side fallback when Cloudinary is unconfigured. |
| NFR-SEC-05 | Apply least-privilege authorization. |
| NFR-PERF-01 | Public catalog and dashboard data requests should return usable results promptly under normal load. Concrete targets require assignment confirmation. |
| NFR-SCAL-01 | Modules and services must be stateless where practical so instances can scale horizontally. |
| NFR-ACC-01 | Use semantic HTML and keyboard navigation. |
| NFR-ACC-02 | Respect reduced-motion preferences. |
| NFR-ACC-03 | Provide accessible loading, error, empty, and success states. |
| NFR-RESP-01 | Every page must be responsive. |
| NFR-MAIN-01 | Keep code modular and maintainable, with reusable components and helpers. |
| NFR-REL-01 | Payment and booking state changes must be atomic or otherwise safely retryable. |
| NFR-DATA-01 | Package and menu snapshots must preserve historical booking facts. |
| NFR-DATA-02 | Concurrent transitions and payments must not create duplicate or contradictory state. |
| NFR-OBS-01 | Add centralized structured logging and explicit error reporting. |
| NFR-TEST-01 | Use Vitest or Jest and Supertest for server tests. |
| NFR-TEST-02 | Use Playwright for end-to-end UI tests. |

## Requirements coverage checklist

| Area | Accounted for | Remaining evidence required |
|---|---:|---|
| Authentication | Yes | Separate assignment acceptance details |
| Authorization | Yes | Separate assignment role matrix |
| User management | Partial | Missing assignment CRUD/list/detail rules |
| Catering categories | Partial | Missing fields and Admin-specific workflow |
| Package management | Partial | Missing fields, image limits, search/filter details |
| Menu management | Partial | Missing menu model and CRUD detail |
| Booking management | Partial | Missing date availability and exact customer/manager screens |
| Event management | Yes | Confirm status access and visibility |
| Payment management | Partial | Missing refund, failure, retry, and callback details |
| Customer dashboard | Partial | Missing assignment-specific widgets/actions |
| Manager dashboard | Partial | Missing assignment-specific widgets/actions |
| Admin dashboard | Partial | Missing assignment-specific widgets/actions |
| Analytics | Partial | Missing metrics and dashboard layout |
| AI assistant | Partial | Missing assistant scope and conversation behavior |
| Notifications | Yes | Email/push/SMS require an approved provider; in-app event matrix and dedupe are implemented |
| Public pages | Partial | Missing page/content requirements |
| Deployment | Yes | Deployment configuration and CI/CD details |
| Security | Yes | Confirm threat model and compliance needs |
| Testing | Yes | Confirm coverage targets |

