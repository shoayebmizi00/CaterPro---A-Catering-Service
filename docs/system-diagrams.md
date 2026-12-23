# CaterPro System Diagrams

## 1. Overall system architecture

```mermaid
flowchart LR
    U[Customer / Manager / Admin]
    NX[Next.js App Router<br/>Vercel]
    EX[Express REST API<br/>Render or Railway]
    BA[BetterAuth<br/>MongoDB adapter]
    DB[(MongoDB / MongoDB Atlas)]
    SC[SSLCommerz]
    GM[Gemini API]
    CL[Cloudinary / ImgBB]

    U --> NX
    NX -->|Auth cookies and public requests| BA
    NX -->|JWT Bearer REST calls| EX
    EX --> BA
    BA --> DB
    EX --> DB
    EX --> SC
    EX --> GM
    EX --> CL
    SC -->|Verified callback| EX
```

## 2. Authentication workflow

```mermaid
sequenceDiagram
    participant Browser
    participant Next
    participant Express
    participant BetterAuth
    participant MongoDB

    Browser->>Next: Open auth flow
    Next->>Express: POST /api/auth/sign-in
    Express->>BetterAuth: Authenticate credentials
    BetterAuth->>MongoDB: Verify user and create session
    MongoDB-->>BetterAuth: User and session
    BetterAuth-->>Browser: Secure HttpOnly session cookie
    Browser->>Express: GET /api/auth/token
    Express->>BetterAuth: Issue JWT
    BetterAuth-->>Browser: Signed JWKS-verifiable JWT
    Browser->>Express: REST request with Authorization Bearer JWT
    Express->>Express: Verify signature, issuer, audience, and expiry
    Express->>MongoDB: Load current user role and active status
    Express-->>Browser: Authorized result or 401/403
```

## 3. Authorization workflow

```mermaid
flowchart TD
    A[Incoming JWT] --> B{Signature valid?}
    B -->|No| X[401 Unauthorized]
    B -->|Yes| C{Issuer, audience, expiry valid?}
    C -->|No| X
    C -->|Yes| D[Load current user]
    D --> E{User exists and active?}
    E -->|No| X
    E -->|Yes| F{Required role?}
    F -->|No| Y[403 Forbidden]
    F -->|Yes| G{Owns or is authorized for resource?}
    G -->|No| Y
    G -->|Yes| H[Execute service]
```

## 4. Package creation workflow

```mermaid
sequenceDiagram
    participant Manager
    participant Next
    participant Express
    participant PackageService
    participant Storage as Cloudinary / ImgBB
    participant MongoDB

    Manager->>Next: Submit package draft
    Next->>Express: POST /manager/packages
    Express->>Express: Verify JWT, current role, active status
    Express->>Express: Validate Zod payload
    alt Image upload
        Express->>Express: Validate image type and size
        Express->>Storage: Server-proxied upload
        Storage-->>Express: Secure image result
    end
    Express->>PackageService: Create or update package
    PackageService->>MongoDB: Resolve category and manager ownership
    MongoDB-->>PackageService: Authoritative records
    PackageService->>MongoDB: Persist Draft or Published package
    MongoDB-->>Manager: Package result
```

## 5. Booking workflow

```mermaid
stateDiagram-v2
    state "In Progress" as InProgress
    [*] --> Pending: Customer creates booking
    Pending --> Confirmed: Manager accepts
    Pending --> Rejected: Manager rejects
    Pending --> Cancelled: Customer cancels
    Confirmed --> Preparation
    Preparation --> InProgress: In Progress
    InProgress --> Completed
    Rejected --> [*]
    Cancelled --> [*]
    Completed --> Paid: Verified full payment
    Paid --> [*]
```

```mermaid
sequenceDiagram
    participant Customer
    participant Express
    participant BookingService
    participant MongoDB

    Customer->>Express: POST booking packageId and guestCount
    Express->>Express: Verify customer and validate payload
    Express->>MongoDB: Load published package and active manager
    Express->>BookingService: Build server-authoritative booking
    BookingService->>BookingService: Calculate price*guestCount
    BookingService->>MongoDB: Save package/menu snapshots and Pending state
    MongoDB-->>Customer: Booking confirmation
```

## 6. Event workflow

```mermaid
flowchart LR
    C[Confirmed] --> P[Preparation]
    P --> I[In Progress]
    I --> W[Completed]
    W -->|Customer, if unpaid| PAY[Full payment eligibility]
```

```mermaid
sequenceDiagram
    participant Manager
    participant Express
    participant EventService
    participant MongoDB

    Manager->>Express: POST event transition
    Express->>MongoDB: Load booking and current status
    Express->>Express: Verify manager ownership and active status
    Express->>EventService: Validate allowed transition
    EventService->>MongoDB: Atomically update status and append history
    MongoDB-->>Manager: Updated event
```

## 7. Payment workflow

```mermaid
sequenceDiagram
    participant Customer
    participant Next
    participant Express
    participant MongoDB
    participant SSL as SSLCommerz

    Customer->>Next: Pay Completed booking
    Next->>Express: POST /payments/session
    Express->>MongoDB: Load Completed, Unpaid booking
    Express->>Express: Recalculate exact stored total
    Express->>MongoDB: Create or reuse unique payment session
    Express->>SSL: Initiate full-payment session
    SSL-->>Express: Gateway session and redirect URL
    Express-->>Customer: Redirect or session response
    Customer->>SSL: Complete payment
    SSL-->>Next: Browser redirect (informational only)
    SSL->>Express: Server callback
    Express->>SSL: Verify callback/transaction
    Express->>MongoDB: Idempotent Paid update if valid
    Express-->>Next: Verified redirect/result endpoint
```

## 8. AI recommendation workflow

```mermaid
sequenceDiagram
    participant User
    participant Next
    participant Express
    participant Gemini
    participant MongoDB

    User->>Next: Submit AI request
    Next->>Express: POST /ai/recommendations
    Express->>Express: Verify JWT and role
    Express->>Express: Validate prompt and request scope
    Express->>MongoDB: Load only authorized/public context
    Express->>Gemini: Send constrained server-side prompt
    Gemini-->>Express: Generated response
    Express->>Express: Filter sensitive data and disclaim as advisory
    Express-->>User: AI recommendation
```

## 9. Notification workflow

```mermaid
sequenceDiagram
    participant DomainService
    participant NotificationService
    participant MongoDB
    participant DeliveryAdapter
    participant Recipient

    DomainService->>NotificationService: Emit notification event
    NotificationService->>MongoDB: Persist recipient and resource-safe payload
    NotificationService->>DeliveryAdapter: Attempt configured delivery
    DeliveryAdapter-->>NotificationService: Success or retryable failure
    NotificationService->>MongoDB: Update delivery status
    Recipient->>MongoDB: Read authorized in-app notification
```

