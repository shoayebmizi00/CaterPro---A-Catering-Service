# CaterPro Frontend Architecture

## 1. Technology

- Next.js App Router.
- TypeScript.
- Tailwind CSS v4.
- shadcn/ui.
- Motion from `motion/react`.
- Lucide React.
- React Hook Form.
- Zod.
- TanStack Query.
- Recharts.

## 2. Proposed App Router structure

```text
client/
  app/
    layout.tsx
    globals.css
    (public)/
      layout.tsx
      page.tsx
      categories/
        [slug]/page.tsx
      packages/
        [id]/page.tsx
    (auth)/
      layout.tsx
      sign-in/page.tsx
      sign-up/page.tsx
      forgot-password/page.tsx
    (customer)/
      layout.tsx
      dashboard/page.tsx
      bookings/page.tsx
      bookings/[id]/page.tsx
      profile/page.tsx
    (manager)/
      layout.tsx
      dashboard/page.tsx
      packages/page.tsx
      packages/[id]/edit/page.tsx
      bookings/page.tsx
      bookings/[id]/page.tsx
      analytics/page.tsx
      profile/page.tsx
    (admin)/
      layout.tsx
      dashboard/page.tsx
      users/page.tsx
      categories/page.tsx
      analytics/page.tsx
    api/
      auth/[...all]/route.ts
  src/
    components/
      ui/
      layouts/
      states/
      forms/
    features/
      auth/
      catalog/
      bookings/
      events/
      packages/
      menus/
      payments/
      analytics/
      notifications/
      ai/
    lib/
      api/
      auth/
      query/
      validation/
      config/
      utils/
```

The exact route names may be refined after the assignment supplies page requirements.

Authentication requests use the BetterAuth client directly against the
configured Express origin (`NEXT_PUBLIC_API_BASE_URL` without its `/api/v1`
suffix). Credentialed auth requests rely on the Express CORS allowlist and
BetterAuth's trusted origins. A Next.js auth proxy is not used.

## 3. Route groups

### Public route group

- Home/catalog.
- Category listing.
- Published package detail.
- Public login/registration entry points.

### Authentication route group

- Sign-in.
- Customer sign-up.
- Password recovery where supported by BetterAuth.
- Session and email verification screens if enabled.

### Dashboard route groups

- Customer: own bookings, profile, payment, AI, and notifications.
- Manager: own packages, menus, bookings, event status, and analytics.
- Admin: users, roles, categories, aggregate analytics, and operational oversight.

## 4. Shared layouts

- Root layout: fonts, metadata, providers, global error UI.
- Public layout: responsive public navigation and footer.
- Auth layout: centered, reduced-focus authentication shell.
- Dashboard layouts: role-aware navigation, header, breadcrumbs, and mobile menu.

## 5. Feature modules

Each feature module should contain:

- route composition;
- components;
- React Hook Form schemas;
- Zod schemas;
- API functions;
- TanStack Query keys and hooks;
- loading, empty, error, and success UI.

## 6. API service layer

- Central base URL and server-origin configuration.
- Credential and JWT Bearer transport for private APIs; credential-free
  requests for public APIs.
- Standard success/error parsing.
- Request IDs.
- Typed endpoints.
- 401 handling and sign-out coordination.
- 403 handling without exposing unauthorized resource details.
- Retry only for safe/idempotent operations.
- Public catalog/category queries use the public package/category routes.
- Contact and newsletter submissions use validated public endpoints; forms
  report persistence success only after the backend confirms it.

The API layer must not calculate authoritative package totals or payment amounts.

## 7. Query management

TanStack Query owns server state and cache invalidation.

- Public catalog queries may be cached with a short to medium stale time.
- Own-user dashboards use authenticated, role-scoped queries.
- Booking and payment mutations invalidate relevant booking and dashboard queries.
- Status transitions invalidate booking detail and event history.
- Payment callbacks are reconciled by server-confirmed result, not browser redirect alone.

## 8. Form management

- React Hook Form for field state.
- Zod for client validation and matching server validation intent.
- Server validation is always authoritative.
- Financial fields, roles, IDs of ownership, and payment status are not editable.
- Forms disable duplicate submission and show server error codes safely.

## 9. Authentication state

- BetterAuth client uses credentialed requests for the HttpOnly session cookie.
- The session is retrieved by BetterAuth after page refresh; logout revokes the
  server-side session.
- The BetterAuth JWT client plugin obtains a 15-minute API token when an
  Express request is made. The token is sent in an Authorization header and is
  not persisted in localStorage or cookies.
- Express loads current role and account status from MongoDB; client route
  protection is only a UX layer and never replaces API authorization.

## 10. Global providers

- QueryClient provider.
- BetterAuth/session provider.
- Theme/provider if used.
- Toast/notification provider.
- Motion configuration.

## 11. Error boundaries

- Root error boundary for catastrophic application failures.
- Route segment loading boundaries.
- Feature-level error states for API failures.
- Empty states for zero data.
- Retry controls only where safe.
- No sensitive internal stack traces or provider payloads in the UI.

## 12. UI quality rules

- Use one design token system for color, typography, spacing, radius, and motion.
- Keep table density appropriate for dashboards.
- Use responsive navigation and accessible dialogs/dropdowns.
- Use semantic HTML and visible focus states.
- Respect `prefers-reduced-motion`.
- Avoid placeholder content and fake controls.
