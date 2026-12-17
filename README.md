# CaterPro

CaterPro is a catering service management platform. The repository is organized as a monorepo with an independent Next.js frontend, Express API, and project documentation.

## Requirements

- Node.js 22 LTS (Node.js 20.9 or later is required by the current Next.js release)
- npm
- MongoDB local instance or MongoDB Atlas development database for connected health status

## Repository structure

```text
client/   Next.js App Router frontend
server/   Express API and MongoDB connection
docs/     Requirements, architecture, database, and API specifications
```

## Install

From the repository root in PowerShell:

```powershell
Copy-Item .env.example .env
Copy-Item client\.env.example client\.env.local
Set-Location client
npm install
Set-Location ..\server
npm install
```

The root `.env` contains backend settings and is ignored by Git. Update `MONGODB_URI` for a local MongoDB or development Atlas cluster. The client environment file contains only a public API base URL.

Manager package image uploads require `CLOUDINARY_CLOUD_NAME`,
`CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the root `.env`. The API
can start without these optional integration values, but image upload requests
will return an explicit unavailable response until configured. Never put these
credentials in the client environment.

## Run the applications

Run each app in its own terminal from the repository root.

Backend:

```powershell
Set-Location server
npm run dev
```

Frontend:

```powershell
Set-Location client
npm run dev
```

The frontend is served at `http://localhost:3000`; Express listens on `http://localhost:5000`.

## Health check

```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health
```

The health endpoint reports the application process and current MongoDB connectivity without returning connection strings or credentials. The process-level health response remains available while MongoDB is disconnected; inspect `data.database.status` for `connected` or `disconnected`.

## Checks

Frontend:

```powershell
Set-Location client
npm run lint
npm run typecheck
```

Backend:

```powershell
Set-Location server
npm run lint
npm test
```

## Current scope

The current implementation includes BetterAuth authentication, public
category/package discovery, manager-owned package and menu management,
Cloudinary image uploads, Admin package moderation, and contact/newsletter
submission storage. Customer booking requests, ownership-scoped history,
immutable package/menu snapshots, and Pending-only cancellation are also
implemented, along with Manager booking decisions, event progression, and
transactional in-app notification events. Payment, notification inbox APIs,
analytics, and AI business modules remain unimplemented. Booking workflows
require a MongoDB replica set or Atlas because transitions and notifications
use transactions. See the [docs](./docs/) folder for current API, architecture,
and data contracts.
