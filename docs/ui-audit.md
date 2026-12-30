# CaterPro UI Audit and Polish (Phase 21)

Phase 21 audited the existing CaterPro frontend for visual consistency,
responsiveness, motion, WCAG 2.2 AA accessibility, and performance, then applied
targeted fixes without rebuilding working pages. All prior Phase 18, 19, and 20
work remains intact and uncommitted.

## 1. Scope and method

- **Code-level audit** of the public site, authentication screens, dashboard
  shells, shared UI primitives, forms, catalog/booking flows, notification
  center/bell, AI assistant, analytics views, and error/loading boundaries.
- **Contrast verification** by converting the OKLCH design tokens in
  `client/src/app/globals.css` to sRGB and computing WCAG relative-luminance
  contrast ratios.
- **Static verification** with Prettier, TypeScript, ESLint, and a production
  Next.js build.
- **Not performed:** live browser/device screenshots, manual screen-reader
  walkthrough, Lighthouse/axe runtime scoring, or visual regression snapshots
  (no browser automation run in this environment). These remain follow-up
  verification items listed in Section 6.

## 2. Route coverage

All major routes were reviewed. Public pages now live in the `(public)` route
group (`client/src/app/(public)/`) so their header/footer are scoped away from
the dashboard. Route URLs are unchanged.

| Area | Routes / boundaries reviewed | Shell and navigation |
| --- | --- | --- |
| Public | `/`, `/about`, `/contact`, `/design-system`, `/login`, `/register`, `/packages`, `/packages/[id]`, `/unauthorized` | `AuthNavbar` + `SiteFooter` via `(public)/layout.tsx` |
| Public booking | `/bookings/new` | `AuthNavbar` + `SiteFooter`; `PageContainer` provides `<main id="main-content">` |
| System boundaries | `error.tsx`, `global-error.tsx`, `loading.tsx`, `not-found.tsx`, `robots.ts`, `sitemap.ts` | Standalone recovery UI; all include an `id="main-content"` main landmark |
| Customer dashboard | `/dashboard/customer`, `/bookings`, `/bookings/[id]`, `/packages`, `/payments`, `/notifications`, `/profile`, `/assistant` | `CustomerDashboardShell` with sidebar + mobile Sheet nav |
| Manager dashboard | `/dashboard/manager`, `/bookings`, `/bookings/[id]`, `/events`, `/packages`, `/packages/new`, `/packages/[id]/edit`, `/payments`, `/profile` (legacy `/business-profile` still renders), `/notifications` | `ManagerDashboardShell` with sidebar + mobile Sheet nav |
| Admin dashboard | `/dashboard/admin`, `/bookings`, `/bookings/[id]`, `/packages`, `/packages/[id]`, `/categories`, `/customers`, `/customers/[id]`, `/managers`, `/managers/[id]`, `/transactions`, `/transactions/[id]`, `/settings`, `/notifications` | `AdminDashboardShell` with sidebar + mobile Sheet nav |
| Dashboard guard | `/dashboard/layout.tsx` session verification, role checks, shared `AccessDenied` state | `DashboardContainer` (`<main id="main-content">`) for loading/error/access states |

Production build output: 50 route entries generated successfully, including all
public, customer, manager, admin, manager profile, and unauthorized pages.

## 3. Problems identified

| ID | Area | Finding |
| --- | --- | --- |
| UI-01 | Navigation / layout | `AuthNavbar` (in `Providers`) and `SiteFooter` (in root layout) rendered on dashboard routes, duplicating dashboard shell navigation and footer content. |
| UI-02 | Landmarks | No skip link existed, and `<main>` landmarks had no consistent `id` target. All three dashboard shells rendered a plain `<div className="min-w-0">` instead of `<main>`. |
| UI-03 | Forms | `FormField` rendered description/error text but did not link it to the control with `aria-describedby`; the register form duplicated manual error paragraphs. |
| UI-04 | Forms / consistency | 24 native `<select>` elements used ad hoc classes with inconsistent height, radius, border, focus ring, and background treatment (including compact inline variants). |
| UI-05 | Tables | Horizontally scrollable table wrappers were not keyboard-focusable or named, so keyboard users could not scroll wide tables reliably. |
| UI-06 | Contrast | Light and dark `--input` tokens were identical to `--border`, giving control borders only about 1.3–1.6:1 contrast against card/background surfaces (below WCAG 2.2 1.4.11 non-text 3:1). |
| UI-07 | Performance / LCP | Home hero used an inline CSS `backgroundImage` pointing at Unsplash, so it bypassed `next/image` optimization/preload and had no semantic image alternative. |
| UI-08 | Accessibility | Package detail image gallery used `aria-label` on a generic `<div>` without an ARIA role. |
| UI-09 | Resilience | `global-error.tsx` used Tailwind utility classes and design-system tokens/fonts that may be unavailable when the root layout fails. |
| UI-10 | SEO / consistency | `/login` and `/register` had no route-level metadata. |
| UI-11 | Performance | Remaining `<img>` elements in admin booking detail, admin package detail, and the AI assistant recommendation lacked explicit lazy loading/async decoding. |
| UI-12 | Semantics | `SectionHeader` always rendered `<h2>`, so the catalog landing page relied on a lower-level heading instead of an `<h1>`. |
| UI-13 | Mobile navigation | The mobile public menu had no direct dashboard shortcut when signed in; dashboard URL computation was duplicated across menu items. |
| UI-14 | Navigation | In-page anchor targets (for example `#featured-packages`) had no scroll offset for the top navigation. |
| UI-15 | Responsive | Admin bookings/packages/transactions tables use wide minimum widths (960px/880px/1000px) and rely on horizontal scroll on phones; no mobile card fallback exists for these three tables. |
| UI-16 | Accessibility | Recharts analytics charts have headings and surrounding KPI text but no explicit accessible name/summary or data-table alternative for chart trends. |
| UI-17 | Consistency | Root `error.tsx`, `loading.tsx`, and `not-found.tsx` sit outside the `(public)` layout, so they render without the public header/footer. |
| UI-18 | Verification gap | No automated accessibility/visual test suite or manual screen-reader pass exists yet. |
| UI-19 | Code quality | Nine client files from earlier phases did not match Prettier formatting checks. |
| UI-20 | Responsive navigation | The customer dashboard shell linked "Explore Packages" to the public `/packages` route instead of a dedicated customer dashboard catalog route. |
| UI-21 | Accessibility | `register-form.tsx` duplicated `aria-describedby` values that `FormField` already merged automatically. |

## 4. Problems fixed

| ID | Fix | Files |
| --- | --- | --- |
| UI-01 | Moved public routes into the `(public)` route group and created `(public)/layout.tsx` that renders `AuthNavbar` inside `Suspense` (with an accessible loading header) plus `SiteFooter`. Simplified root `layout.tsx` and `Providers` so dashboard routes only render their own shell chrome. This also avoided a Cache Components prerender failure caused by calling `usePathname()` in a root client provider outside `Suspense`. | `client/src/app/(public)/layout.tsx` (new), `client/src/app/(public)/**` (moved), `client/src/app/layout.tsx`, `client/src/app/providers.tsx` |
| UI-02 | Added a visually hidden "Skip to main content" link as the first focusable element in the root layout. Added `id="main-content"` and `<main>` to all three dashboard shells and `DashboardContainer`; added `id="main-content"` to public, auth, system, and design-system `<main>` landmarks. | `client/src/app/layout.tsx`, `client/src/components/layout/containers.tsx`, `customer-dashboard-shell.tsx`, `manager-dashboard-shell.tsx`, `admin-dashboard-shell.tsx`, public/system route pages |
| UI-03 | `FormField` now derives `${id}-description` and `${id}-error`, auto-merges them (deduplicated) into the matching child control's existing `aria-describedby`, and renders errors with `role="alert"`. The register form now uses `error` props instead of duplicate inline error markup. | `client/src/components/ui/form-field.tsx`, `client/src/components/auth/register-form.tsx` |
| UI-04 | Added a shared server-safe `NativeSelect` primitive with token border (`border-input`), card background, `h-11` default height, `rounded-xl`, focus-visible ring, invalid/disabled states, and compact overrides where needed. Replaced all 24 ad hoc native selects. Only the primitive itself contains a raw `<select>`. | `client/src/components/ui/native-select.tsx` (new), plus catalog, notification, booking, payment, package, admin, and manager components |
| UI-05 | Shared `Table` now renders a labeled, focusable `role="region"` wrapper (`tabIndex={0}`, inset focus-visible ring) around the horizontal scroll area, with optional `containerLabel`/`containerClassName`. Five raw min-width tables (admin bookings/packages/transactions/users, manager payments) received labeled focusable scroll wrappers. | `client/src/components/ui/table.tsx`, `admin-bookings.tsx`, `admin-packages.tsx`, `admin-transactions.tsx`, `admin-users.tsx`, `manager-payments.tsx` |
| UI-06 | Strengthened control borders while keeping `--border` subtle: light `--input: oklch(0.62 0.022 88)`, dark `--input: oklch(0.54 0.022 151)`. Measured ratios are in Section 5. | `client/src/app/globals.css` |
| UI-07 | Replaced the hero background URL with `next/image` (`fill`, `preload`, explicit `sizes`, descriptive `alt`, `object-cover`) over a separate `aria-hidden` gradient overlay. Added `images.unsplash.com` to `images.remotePatterns`. | `client/src/app/(public)/page.tsx`, `client/next.config.ts` |
| UI-08 | Added `role="group"` to the package image gallery wrapper. | `client/src/features/public-catalog/package-detail.tsx` |
| UI-09 | Rewrote the global error fallback with self-contained inline styles, an inline brand palette, system fonts, and a `<main id="main-content">` landmark so it renders without global CSS or font variables. | `client/src/app/global-error.tsx` |
| UI-10 | Added `Metadata` exports (title and description) to login and register pages; the root title template applies. | `client/src/app/(public)/login/page.tsx`, `client/src/app/(public)/register/page.tsx` |
| UI-11 | Added `loading="lazy"` and `decoding="async"` to remaining remote `<img>` elements. | `admin-booking-detail.tsx`, `admin-package-detail.tsx`, `client/src/features/ai-assistant/caterpro-assistant.tsx` |
| UI-12 | Added `titleAs?: "h1" \| "h2"` to `SectionHeader` (default `h2`) and set `titleAs="h1"` on the catalog landing page. | `client/src/components/layout/containers.tsx`, `client/src/features/public-catalog/package-catalog.tsx` |
| UI-13 | Centralized dashboard URL resolution from the active session, made links null-safe, and added an "Open dashboard" link to the mobile menu for signed-in users. | `client/src/components/auth/auth-navbar.tsx` |
| UI-14 | Added `scroll-padding-top: 6rem` on `html` so anchor targets clear the top navigation. | `client/src/app/globals.css` |
| UI-04 (cont.) | Catalog and dashboard filter forms now use consistent `NativeSelect` controls with associated labels/`aria-label`s; the catalog filter form has `aria-label="Filter catering packages"`, search hint wiring, and price-range error wiring. | `package-catalog.tsx`, filter bars across admin/manager/customer/notifications |
| UI-19 | Formatted remaining earlier-phase client files so Prettier checks pass across the workspace. | 9 client files (formatting only) |
| UI-15 | Added `md:hidden` stacked card fallbacks to admin bookings, packages and transactions, keeping desktop tables in labeled focusable scroll regions from `md` upward. Admin package cards retain moderation controls. | `admin-bookings.tsx`, `admin-packages.tsx`, `admin-transactions.tsx` |
| UI-16 | Added accessible `role="img"` chart containers with computed text summaries to admin and manager analytics `ChartPanel` components (monthly revenue, booking trends, booking/payment status distributions, popular packages). | `admin-overview.tsx`, `manager-overview.tsx` |
| UI-20 | Added a dedicated customer catalog route at `/dashboard/customer/packages`, reusing the public `PackageCatalog` in embedded mode (no nested `<main>` or duplicate `main-content` id) and updated customer shell and overview links. | `(public)/packages` catalog reuse, `src/app/dashboard/customer/packages/page.tsx` (new), `package-catalog.tsx`, `customer-dashboard-shell.tsx`, `customer-overview.tsx` |
| UI-21 | Removed redundant manual `aria-describedby` attributes from register form controls while retaining the password description wiring through `FormField`. | `register-form.tsx` |

### Contrast verification

Ratios computed from the OKLCH tokens in `client/src/app/globals.css`:

| Token pair | Light | Dark | Requirement |
| --- | --- | --- | --- |
| Foreground text on card | 15.85:1 | 15.14:1 | AA 4.5:1 |
| Muted foreground text on card | 6.11:1 | 7.11:1 | AA 4.5:1 |
| Muted foreground text on background | 5.76:1 | 7.69:1 | AA 4.5:1 |
| Primary button text on primary | 12.10:1 | 7.45:1 | AA 4.5:1 |
| Destructive text on card | 7.21:1 | 5.78:1 | AA 4.5:1 |
| Brand forest text on background | 11.75:1 | 7.62:1 | AA 4.5:1 |
| Focus ring on card | 6.22:1 | 7.04:1 | AA 3:1 UI |
| Input border on card | 3.59:1 | 3.40:1 | AA 3:1 UI |
| Input border on background | 3.39:1 | 3.67:1 | AA 3:1 UI |
| Decorative border on card (unchanged) | 1.37:1 | 1.46:1 | Non-essential decoration |

Control heights are `h-11` (44px) for standard inputs/selects and `h-9` (36px)
for compact inline selects, both above the WCAG 2.2 24px minimum target size.
Buttons and icon controls use `min-h-11` / `size` tokens as appropriate.

## 5. Visual consistency and design quality

- **Tokens and surfaces:** Existing warm ivory, forest green, muted gold, and
  burgundy palette retained. Control borders now use the stronger `--input`
  token while dividers/cards keep the quiet `--border` token.
- **Typography:** DM Sans body, DM Serif Display headings, Geist Mono code, and
  Noto Sans Bengali fallback remain loaded through `next/font` with
  `display: "swap"`. Page-level headings are now `h1` on the catalog landing
  page via `SectionHeader titleAs="h1"`.
- **Buttons, cards, alerts, badges:** Audited shared primitives (`button.tsx`,
  `badge.tsx`, `alert.tsx`, `empty-state.tsx`, `error-state.tsx`) and dashboard
  cards for consistent radii (`rounded-xl`/`rounded-2xl`/`rounded-card`),
  padding, and `focus-visible` rings. No wholesale restyle was needed; the
  previously inconsistent surface was native form controls, now unified.
- **Forms:** All multi-field forms use `FormField` with label association plus
  merged description/error ARIA wiring. Errors render with `role="alert"` and
  invalid controls use `aria-invalid`.
- **Tables:** Shared typography/border styling already consistent; the missing
  accessibility layer on scroll containers is now added.
- **Navigation:** Public header/footer are scoped to public routes. Dashboard
  shells provide sidebar navigation on desktop and a Sheet drawer on mobile,
  with `aria-current="page"` on active links and labeled nav landmarks.

## 6. Remaining accessibility issues

These items were identified but not changed in this pass, or require runtime
verification outside this environment:

1. **Automated and assistive-technology testing (UI-18):** No axe-core/Lighthouse
   run, Playwright accessibility assertions, or manual NVDA/VoiceOver keyboard
   pass has been executed. The current audit is code inspection plus contrast
   math. Recommended next step: add `@axe-core/playwright` checks for `/`,
   `/packages`, `/packages/[id]`, `/login`, `/register`, `/bookings/new`, and
   representative dashboard routes, plus a keyboard-only walkthrough of the
   Sheet, Dropdown, Dialog, Popover, and notification bell.
2. **Base UI overlays and toasts:** Dialog/Sheet/Dropdown/Popover focus trap,
   Escape handling, and `aria-*` wiring are inherited from `@base-ui/react`;
   Sonner toasts use its built-in live region. These should be confirmed with
   real screen readers, especially the notification bell popover and assistant
   dialog flow.
3. **Root-level boundaries (UI-17):** `error.tsx`, `loading.tsx`, and
   `not-found.tsx` render outside `(public)/layout.tsx`, so those states have no
   site header/footer. They remain keyboard accessible with a skip target and
   recovery links (`Back to CaterPro`, `Try again`, `Go home`). If brand chrome
   is desired on errors, render it explicitly in those boundaries.
4. **Color contrast beyond audited tokens:** Token-level math passes for the
   semantic pairs used across the app. Inline opacity utilities (for example
   `text-muted-foreground/70` or decorative overlays) were not exhaustively
   enumerated; verify with a browser contrast scanner on rendered pages.

## 7. Remaining responsive issues

1. **Device verification:** Breakpoint behavior was reviewed from Tailwind
   classes across small mobile, large mobile, tablet, laptop, desktop, and large
   desktop containers (`max-w-content`, dashboard `max-w-[90rem]`,
   `lg:grid-cols-[15rem_minmax(0,1fr)]`, `sm:/md:/lg:/xl:/2xl:` grids). Wide
   admin tables now switch to stacked cards below `md`. No live viewport sweep
   was run, so newly added pages should be spot-checked at 320–375px, 768px,
   1024px, 1440px, and 1920px widths.
2. **Long-content overflow:** Many name/description cells use `truncate` or
   `min-w-0`; desktop admin tables intentionally scroll rather than truncate.
   Verify long Bengali or accented names in the mobile Sheet headers and card
   fallbacks during device QA.

## 8. Performance improvements

Implemented in this pass:

- **Hero LCP image:** Replaced an unoptimized CSS background image with
  `next/image` (`fill`, `preload`, `sizes="(max-width: 1024px) 100vw, 56vw"`),
  so Next.js serves responsive optimized formats and preloads the LCP asset.
  The gradient is a separate `aria-hidden` layer. `images.unsplash.com` was
  added to `next.config.ts` `remotePatterns` as an explicit allowlist entry.
- **Image loading:** Added `loading="lazy"` and `decoding="async"` to the three
  remaining remote `<img>` elements (admin booking detail, admin package detail,
  assistant recommendation). Existing image cards keep fixed aspect ratios.
- **Client boundary hygiene:** Public layout keeps `AuthNavbar` in a
  `Suspense` boundary; `Providers` no longer imports navigation hooks or the
  navbar, reducing the root client boundary and enabling Cache Components
  prerendering. Public pages remain Server Components with client islands only
  where interactivity is required (catalog filters, `Reveal`, auth controls).
- **Form controls:** `NativeSelect` has no `"use client"` directive and adds no
  runtime dependency; `FormField` merging runs during render with no effects.
- **Fonts:** Verified all Google fonts use `next/font/google` with
  `display: "swap"` and CSS variables, avoiding render-blocking font CSS and
  layout shift.
- **Data polling:** Notification queries use `refetchInterval: 30_000` with
  `refetchIntervalInBackground: false`; the bell preview polls at 15s only while
  open. React Query uses `staleTime: 30_000` and `retry: 1`.

Remaining performance opportunities:

1. Run a bundle analyzer (`@next/bundle-analyzer`) to measure the Recharts
   dashboard route payload; consider lazy-loading analytics chart sections with
   `next/dynamic` if first-load JS is heavy on dashboard overview pages.
2. Migrate the remaining lazy `<img>` tags to `next/image` once image dimensions
   are available (admin detail galleries currently use runtime URLs and
   `aspect-*` sizing; native lazy loading is the safe fallback).
3. Add real-user performance monitoring (Core Web Vitals/LCP/CLS/INP) after
   deployment; current verification is build-time only.

## 9. Motion audit

- **Existing and retained:** `Reveal` uses Motion with `IntersectionObserver`,
  animates once, and sets duration to `0` when `useReducedMotion()` is true.
  Dialog content uses a short Motion entrance (opacity/translate/scale) and
  skips initial animation under reduced motion. The AI assistant uses Motion
  with a reduced-motion guard. Sheet/Dropdown/Popover transitions rely on
  short CSS transitions.
- **Reduced-motion coverage:** `globals.css` includes a
  `@media (prefers-reduced-motion: reduce)` block that disables smooth scrolling
  and collapses animation/transition durations, and forces
  `[data-motion-reveal]` elements visible with no transform.
- **Deliberately avoided:** No looping decorative animation, parallax, page
  transition framework, or hover-only affordances were added. Notifications and
  tables do not animate on every update; state changes rely on clear layout and
  live-region/status feedback.
- **Follow-up:** If scroll-reveal usage expands, ensure each reveal has a
  non-motion visible fallback and keep durations short; no further motion work
  is required for the current routes.

## 10. Verification

Run from `client/`:

| Check | Command | Result |
| --- | --- | --- |
| Formatting | `npm run format:check` | Pass (all matched files use Prettier style) |
| TypeScript | `npm run typecheck` | Pass |
| Lint | `npm run lint` | Pass |
| Production build | `NEXT_PUBLIC_API_BASE_URL="https://api.caterpro.test/api/v1" npm run build` | Pass; 48 routes generated |
| Tests | `npm test` | Pass; 40 tests |
| Browser tests | `npx playwright test` | Pass; 16 tests across desktop and mobile (review flow no longer skipped; customer sign-in landing and dashboard public link covered) |

Server verification after follow-up: lint passed and the full suite passed (285
tests passed, 7 skipped). The follow-up also added the reviews module, customer
catalog route, shared unauthorized page, dynamic testimonials, footer
contact/social configuration, a customer dashboard link to the public site, and
role-aware customer landing on the public home page after authentication.
