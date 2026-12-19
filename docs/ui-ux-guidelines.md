# CaterPro UI and UX Guidelines

## Brand intent

CaterPro should feel warm, composed, and capable: the care of hospitality with
the clarity of a modern service. Use editorial emphasis sparingly, keep task
flows direct, and let food photography carry color rather than decorating the
interface with gradients.

### Visual principles

- Warm ivory is the default canvas; deep forest green carries primary actions
  and brand moments.
- Muted gold is a small accent for emphasis, not a second primary color.
- Burgundy is reserved for destructive actions and meaningful errors.
- Prefer one strong image with a clear crop to a collage of decorative imagery.
- Use open space and readable line lengths instead of oversized rounded cards.
- Every visible action should navigate, submit, disclose, or provide feedback.

## Design tokens

Tokens live in `client/src/app/globals.css` and are mapped through Tailwind CSS
v4's `@theme inline`; do not add a separate Tailwind config to restate them.

| Purpose              | Token                                                                        | Guidance                                     |
| -------------------- | ---------------------------------------------------------------------------- | -------------------------------------------- |
| Page canvas          | `--background`                                                               | Warm ivory in light theme                    |
| Primary text         | `--foreground`                                                               | Deep green-charcoal for comfortable contrast |
| Primary action       | `--primary`                                                                  | Forest green with an ivory foreground        |
| Secondary surface    | `--secondary`                                                                | Quiet leafy tint                             |
| Accent               | `--brand-gold`                                                               | Small, intentional highlights                |
| Destructive / error  | `--brand-burgundy`                                                           | Pair with text and a clear next step         |
| Borders and controls | `--border`, `--input`, `--ring`                                              | `--border` subtle; `--input` ≥3:1 control boundary; `--ring` on focus |
| Brand colors         | `--brand-forest`, `--brand-forest-soft`, `--brand-gold`, `--brand-burgundy`  | Use semantic Tailwind utilities              |
| Typography           | `--font-sans`, `--font-heading`, `--font-mono`                               | DM Sans, DM Serif Display, Geist Mono        |
| Bengali fallback     | `--font-noto-bengali`                                                        | Noto Sans Bengali for Bengali glyphs         |
| Layout widths        | `--container-content`, `--container-reading`                                 | Fluid viewport padding; centered content     |
| Section rhythm       | `--spacing-section`                                                          | Responsive `clamp()` spacing                 |
| Shape                | `--radius`, `--radius-card`                                                  | Consistent control and card rounding         |
| Elevation            | `--shadow-soft`, `--shadow-lifted`                                           | Use sparingly on focus surfaces              |
| Breakpoints          | Tailwind defaults plus `--breakpoint-3xl`                                    | Add a breakpoint only when a layout needs it |
| Motion               | `--motion-fast`, `--motion-standard`, `--motion-emphasis`, `--ease-out-soft` | Short, purposeful feedback                   |

Light and dark values share the same semantic names. The default application
theme is light; `.dark` is available for theme-aware surfaces and is
demonstrated on the design-system preview.

## Typography

- **Display:** DM Serif Display, for hero and selected section headings.
- **Body and interface:** DM Sans, for labels, navigation, descriptions, and
  dense content.
- **Bengali fallback:** Noto Sans Bengali, loaded through `next/font` with
  Bengali and Latin subsets. English text uses DM Sans; unsupported Bengali
  glyphs fall through to Noto Sans Bengali.
- Use sentence case. Keep headings concise and line lengths controlled.
- Avoid all-caps except for short, low-emphasis eyebrow labels.

## Layout and breakpoints

Use the shared `PageContainer`, `SectionContainer`, `DashboardContainer`,
`ResponsiveGrid`, and `SectionHeader` from
`client/src/components/layout/containers.tsx`.

- Mobile: single-column content, comfortable touch targets, and a sheet for
  navigation.
- `sm` (640px): introduce two-column groups when content is genuinely related.
- `md` (768px): show the full desktop navigation.
- `lg` (1024px): use editorial split layouts and three-column grids.
- `2xl` (1536px): allow wider content grids without stretching body copy.
- `3xl` (1920px): reserved for large display surfaces; do not increase text
  line lengths.

These are layout starting points, not device categories. Use fluid sizing and
allow content to wrap naturally.

## Components and states

The shared component primitives live in `client/src/components/ui/` and use
shadcn's Base UI-backed setup. Keep variants semantic and compose primitives
rather than restyling controls per page.

- Use `Button` variants for primary, secondary, quiet, and destructive intent.
- Use `Input`, `Textarea`, `Select`, `Checkbox`, and `FormField` for accessible
  forms. Associate labels, descriptions, and validation messages with controls.
- Use `Dialog` for focused decisions, `Sheet` for compact navigation or
  secondary tasks, and `ConfirmationDialog` for consequential actions.
- Use `DropdownMenu`, `Tabs`, `Tooltip`, `Badge`, and `Avatar` only where their
  interaction or information hierarchy is useful.
- Use `Table` for structured desktop data and allow horizontal scrolling on
  narrow viewports. Pair long lists with `Pagination`.
- Show a `Skeleton` while content is loading; show `EmptyState` when there is
  genuinely no content; show `ErrorState` when a request fails.
- Confirmation, error, and success states should use clear language and avoid
  implying that a server action succeeded before it has.

## Motion

Motion is implemented with `motion/react` in `client/src/components/motion/`.
Use reveal animations only for meaningful section entrances; keep them brief
and trigger once. Dialog content uses a restrained entrance transition.

- Respect `prefers-reduced-motion` through `useReducedMotion` and the global
  reduced-motion stylesheet rule.
- Use CSS transitions for simple hover, focus, and press feedback.
- Use the existing Motion library instead of adding GSAP for simple interface
  motion.
- Avoid parallax, looping decoration, and animation that delays interaction.

## Accessibility

- Use semantic headings in order, landmarks, and descriptive link text.
- Keep keyboard focus visible and retain native keyboard behavior in controls.
- Dialogs and sheets must be dismissible and announce their title and
  description to assistive technology.
- Use text labels in addition to color for statuses and errors.
- Preserve a minimum 44px target for primary touch controls where possible.
- Keep keyboard order aligned with visual order and test at 200% zoom.

## API and feedback

Use the shared typed API functions from `client/src/lib/api-client.ts`.
`apiRequest` acquires the session JWT for private routes; `publicApiRequest`
does not attach credentials for public catalog, contact, or newsletter routes.
Both pass through `AbortSignal`, parse CaterPro error envelopes, and surface
network or authentication failures as typed errors. Do not fetch business APIs
directly from feature components.

Use Sonner for transient action feedback. Keep persistent errors inline with
the affected content and provide a recovery path where possible.

## Preview

Open `/design-system` to inspect the brand palette, typography, responsive
containers, reusable controls, loading/empty/error states, data table, and
motion behavior at common viewport sizes.
