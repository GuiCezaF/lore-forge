# Tabloid Design System

## Problem

LoreForge currently presents a generic dark slate/zinc interface (`#020617` background, `zinc-*`, `red-*`) with decorative `blur-[100px]` overlays, a pulsing `Eye` icon, and default `richColors` Sonner toasts instead of the *Tabloide Oculto & Dossiê Sensacionalista* visual identity needed before building Stages 2 through 7. There are no shared tabloid UI primitives (`StampBadge`, `HazardBanner`, `EditorialMasthead`, `LicenseDisclaimerFooter`), `TabButton` omits `aria-pressed`, `ProtectedLayout` hides its `<nav>` on viewports below `640px` (`hidden sm:flex`), has no skip link or accessible loading `role="status"` container, and omits `aria-label` on the mobile icon-only logout button. The landing page displays only a single-line unofficial disclaimer instead of the full Ordem Paranormal Community License v1.0 notice documented in `NOTICE`. The source documents (`docs/spec.md`, `docs/roadmap.md`) provide no numeric usage or conversion metrics; they establish the visual, accessibility, and legal compliance gaps directly.

When this ships, both `/` and `(protected)/*` share a contrast-verified warm carbon-soot pressroom token system, zero-network editorial typography, decoupled tabloid primitives in `app-ui.tsx`, keyboard and mobile-reachable navigation, reduced-motion-safe loading feedback, and a consistent Ordem Paranormal Community License v1.0 footer, while keeping all existing `app-ui.tsx` consumers and `Clue Style` readers intact.

## Flow

Reuses the existing `next-intl` translation provider (`apps/web/messages/pt-BR.json`), `apiFetch` auth bootstrap, `getGoogleAuthUrl`/`getAuthBypassUrl` helpers, `lucide-react` icons, `sonner` `Toaster`, and all 16 existing exports of `apps/web/app/components/app-ui.tsx` consumed by `profile/page.tsx` and `crud-panel.tsx`.

1. Root document -> `apps/web/app/layout.tsx` (exists) - exports `viewport` with `colorScheme: "dark"` (door 1), imports `globals.css` (exists), and wraps children in `NextIntlClientProvider` with `pt-BR.json` (exists)
2. Global stylesheet -> `apps/web/app/globals.css` (exists) - defines `:root` `color-scheme: dark`, Tailwind v4 `@theme inline` pressroom tokens, zero-network font stacks, `:focus-visible`, `forced-colors`, `.visually-hidden`, and `.lf-spinner` (door 1), keeping `.clue-editor-content*`, `.clue-document*`, `.clue-document__stamp`, and `@media (max-width: 640px)` byte-for-byte unchanged
3. Shared UI primitives -> `apps/web/app/components/app-ui.tsx` (exists) - preserves all 16 existing exports with compatible signatures (adding `aria-pressed={active}` to `TabButton`) and adds `StampBadge`, `HazardBanner`, `EditorialMasthead`, and `LicenseDisclaimerFooter` (door 2)
4. Public entry `/` -> `apps/web/app/page.tsx` (exists) - resolves `authUrl`, `bypassUrl`, `isDev`, and `auth` error query param, renders `LandingHero` (`apps/web/app/components/landing-hero.tsx`, exists) and `LicenseDisclaimerFooter` (door 2) inside semantic `<main>`
5. Protected shell -> `apps/web/app/(protected)/layout.tsx` (exists) - renders skip link `<a href="#main-content">`, sticky header with mobile-reachable `<nav>`, `role="status"` loading spinner (`.lf-spinner`, door 1), pressroom-styled `Toaster` without `richColors`, `<main id="main-content">`, and `LicenseDisclaimerFooter` (door 2)
6. Existing consumers -> `apps/web/app/(protected)/profile/page.tsx` (exists) and `apps/web/app/components/crud-panel.tsx` (exists) - keep importing the 16 preserved `app-ui.tsx` exports with zero caller edits
7. out: rendered Brazilian Portuguese UI on `/` and `(protected)/*` with zero external font network requests and visible Ordem Paranormal Community License v1.0 footer linking to `https://ordemparanormal.com.br/licenca`

## Impact

| Front | What changes |
| --- | --- |
| domain | new term: `Tabloid Design Tokens` - semantic CSS custom properties and Tailwind v4 `@theme inline` mappings in `apps/web/app/globals.css` (`--void`, `--ink`, `--dossier`, `--rule`, `--paper`, `--muted`, `--blood`, `--blood-deep`, `--blood-hover`, `--hazard`, `--hazard-deep`, `--font-display`, `--font-sans`, `--font-mono`), preserving `--background` and `--foreground` aliases |
| domain | new term: `Tabloid UI Primitives` - four decoupled components (`StampBadge`, `HazardBanner`, `EditorialMasthead`, `LicenseDisclaimerFooter`) exported from `apps/web/app/components/app-ui.tsx` |
| existing exports | 16 existing exports in `apps/web/app/components/app-ui.tsx` keep exact names and compatible signatures, restyled to pressroom tokens; `profile/page.tsx` and `crud-panel.tsx` consume them without changes; `TabButton` adds `aria-pressed={active}` |
| existing styles | `.clue-editor-content*`, `.clue-document*`, `.clue-document__stamp`, and `@media (max-width: 640px)` in `apps/web/app/globals.css` remain byte-for-byte unchanged so `Clue Style` readers stay unaffected |
| existing copy | `apps/web/messages/pt-BR.json` adds `login.edition`, `layout.skipToContent`, `layout.primaryNav`, and `license.{unofficial,community,linkLabel,url,rights}`; existing `login.authError.{failed,missing,session,config}` and all other keys remain unchanged |
| stored data | nothing to migrate (frontend-only visual foundation; zero `apps/api` or database changes) |

## Relations

None - no stored-data shape change

## Surface

None - nothing consumed outside

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Door 1: Semantic Tailwind v4 `@theme inline` tokens, `color-scheme: dark`, accessibility utilities, and zero-network font stacks (`globals.css`, `layout.tsx`) | `:root { color-scheme: dark; --void: #0d0a09; --ink: #14100e; --dossier: #1f1915; --rule: #766758; --paper: #f0e7d5; --muted: #b5a894; --blood: #e55c4f; --blood-deep: #8f1d18; --blood-hover: #a82720; --hazard: #e5b023; --hazard-deep: #3a2a07; --background: var(--void); --foreground: var(--paper); }` mapped inside `@theme inline`; `--font-display: "Palatino Linotype", "Book Antiqua", Georgia, "Times New Roman", Times, serif`; `--font-sans: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`; `--font-mono: ui-monospace, "Cascadia Mono", SFMono-Regular, "SF Mono", Consolas, "Courier New", "Liberation Mono", monospace`; `export const viewport: Viewport = { colorScheme: "dark" }`; `:focus-visible { outline: 2px solid var(--hazard); outline-offset: 2px; }`; `@media (forced-colors: active)` `Highlight` outline; `.visually-hidden`; `.lf-spinner` (`1s` under `no-preference`, `6s` under `reduce`). Forbidden pairings: `paper` on `blood` (2.86:1), `blood` on `blood-deep` (2.54:1), `muted` on `blood-deep` (3.82:1), `hazard` on `blood-deep` (4.48:1), `blood-deep` as sole border on `ink` (2.12:1). | `next/font/google` webfonts and raw `#050507`/`#dc2626`/`#f59e0b` literals — external webfonts add network dependencies and build/offline failure risk; raw red/blood pairings fail WCAG AA contrast (`< 4.5:1` for text or `< 3:1` for borders on dark surfaces). Global `0.01ms` `prefers-reduced-motion` kill-switch rejected because it suppresses active loading spinner feedback. |
| Door 2: Shared UI primitive contract in `apps/web/app/components/app-ui.tsx` | Preserve 16 existing exports (`cx`, `pageClassName`, `surfaceClassName`, `sectionHeaderClassName`, `fieldLabelClassName`, `fieldCaptionClassName`, `inputClassName`, `textareaClassName`, `selectClassName`, `primaryButtonClassName`, `secondaryButtonClassName`, `subtleButtonClassName`, `dangerButtonClassName`, `PageBackLink`, `PageSection`, `TabButton` with `aria-pressed={active}`). Add 4 decoupled primitives with no internal `useTranslations`: `StampBadge({ variant?: "classified" \| "danger" \| "hazard" \| "archive", tilted?: boolean, icon?: ReactNode, className?: string, children: ReactNode })`, `HazardBanner({ title?: string, tone?: "error" \| "warning" \| "info", role?: "alert" \| "status", className?: string, children: ReactNode })` (`error` defaults to `role="alert"`, `warning`/`info` default to `role="status"`, auto-pairs `lucide-react` icon with `aria-hidden="true"`), `EditorialMasthead({ title: ReactNode, subtitle?: string, edition?: string, stamp?: ReactNode, align?: "left" \| "center", headingLevel?: "h1" \| "h2", className?: string })`, `LicenseDisclaimerFooter({ unofficialNotice: string, licenseNotice: string, licenseLinkLabel: string, licenseUrl: string, rightsNotice: string, className?: string })` (semantic `<footer>` link with `target="_blank" rel="noopener noreferrer"`). | Coupling `useTranslations` inside the 4 primitives or introducing a separate UI package — internal `useTranslations` prevents clean Server Component usage (`apps/web/app/page.tsx`) and complicates isolated unit tests; a new package violates the repository's zero-new-library and no-shared-code rules. |

- Nothing else in this change is hard to reverse

## Criteria

### S1: Pressroom Token Foundation & Contrast Safety (P1)

`apps/web` defines the warm carbon-soot pressroom tokens, dark color scheme, zero-network font stacks, accessible focus/motion utilities, and untouched `Clue Style` document styles.

**Acceptance Criteria**

1. The `apps/web/app/globals.css` stylesheet SHALL declare `color-scheme: dark` on `:root` and define `--void: #0d0a09`, `--ink: #14100e`, `--dossier: #1f1915`, `--rule: #766758`, `--paper: #f0e7d5`, `--muted: #b5a894`, `--blood: #e55c4f`, `--blood-deep: #8f1d18`, `--blood-hover: #a82720`, `--hazard: #e5b023`, and `--hazard-deep: #3a2a07` mapped in `@theme inline`, with `--background: var(--void)` and `--foreground: var(--paper)`.
2. The `apps/web/app/layout.tsx` module SHALL export `viewport: Viewport` with `colorScheme: "dark"`.
3. The `apps/web/app/globals.css` stylesheet SHALL declare `--font-display`, `--font-sans`, and `--font-mono` using only local system font stacks with zero external font URLs or `next/font/google` imports.
4. The `apps/web/app/globals.css` stylesheet SHALL define `:focus-visible` with `outline: 2px solid var(--hazard)` and `outline-offset: 2px`, plus a `@media (forced-colors: active)` rule using `Highlight` as the focus outline color.
5. The `apps/web/app/globals.css` stylesheet SHALL define `.visually-hidden` and `.lf-spinner`, where `.lf-spinner` rotates in `1s` under `@media (prefers-reduced-motion: no-preference)` and in `6s` under `@media (prefers-reduced-motion: reduce)` with no global `0.01ms` animation override.
6. The `apps/web/app/globals.css` stylesheet SHALL keep `.clue-editor-content*`, `.clue-document*`, `.clue-document__stamp`, and `@media (max-width: 640px)` byte-for-byte identical to their pre-change lines.
7. The styles authored across `globals.css`, `app-ui.tsx`, `landing-hero.tsx`, and `(protected)/layout.tsx` SHALL exclude all 5 forbidden pairings: `paper` on `blood`, `blood` on `blood-deep`, `muted` on `blood-deep`, `hazard` on `blood-deep`, and `blood-deep` as the sole border on `ink`.

**Independent test:** Inspect `globals.css` and `layout.tsx`, verify `Clue Style` rules match `HEAD` byte-for-byte, confirm zero `next/font/google` references, and run `apps/web` build.

### S2: Shared Tabloid Primitive Contract (P1)

`app-ui.tsx` preserves all 16 existing exports for current consumers while providing 4 decoupled pressroom primitives.

**Acceptance Criteria**

8. The `apps/web/app/components/app-ui.tsx` module SHALL export all 16 existing symbols (`cx`, `pageClassName`, `surfaceClassName`, `sectionHeaderClassName`, `fieldLabelClassName`, `fieldCaptionClassName`, `inputClassName`, `textareaClassName`, `selectClassName`, `primaryButtonClassName`, `secondaryButtonClassName`, `subtleButtonClassName`, `dangerButtonClassName`, `PageBackLink`, `PageSection`, `TabButton`) with compatible signatures so `profile/page.tsx` and `crud-panel.tsx` compile without edits.
9. WHEN `TabButton` renders with `active={true}` or `active={false}` THEN `TabButton` SHALL set `aria-pressed` to match `active`.
10. The `primaryButtonClassName` export SHALL pair `--paper` text with `--blood-deep` fill (`--blood-hover` on hover) and SHALL NOT pair `--paper` with `--blood`.
11. The `StampBadge` component SHALL accept `variant?: "classified" | "danger" | "hazard" | "archive"`, `tilted?: boolean`, `icon?: ReactNode`, `className?: string`, and `children: ReactNode` without calling `useTranslations`.
12. WHEN `HazardBanner` renders with `tone="error"` and no explicit `role` prop THEN `HazardBanner` SHALL render `role="alert"` and a `lucide-react` icon with `aria-hidden="true"`.
13. WHEN `HazardBanner` renders with `tone="warning"` or `tone="info"` and no explicit `role` prop THEN `HazardBanner` SHALL render `role="status"` and a `lucide-react` icon with `aria-hidden="true"`.
14. The `EditorialMasthead` component SHALL render a double-ruled header with its heading tag matching `headingLevel` (`"h1"` or `"h2"`), optional `edition`, `subtitle`, and `stamp` slots, and alignment matching `align` (`"left"` or `"center"`).
15. The `LicenseDisclaimerFooter` component SHALL render a semantic `<footer>` displaying `unofficialNotice`, `licenseNotice`, `rightsNotice`, and an `<a>` element with text `licenseLinkLabel`, `href={licenseUrl}`, `target="_blank"`, and `rel="noopener noreferrer"`.

**Independent test:** Mount each new primitive and `TabButton` in Vitest/RTL tests and run `tsc --noEmit` to confirm zero breaking changes for `profile/page.tsx` and `crud-panel.tsx`.

### S3: Public Landing, Protected Shell & License Compliance (P1)

Visitors on `/` and authenticated users under `(protected)/*` receive the *Tabloide Oculto* shell with accessible navigation, error/loading states, pressroom toasts, and the Ordem Paranormal Community License v1.0 footer.

**Acceptance Criteria**

16. The `apps/web/messages/pt-BR.json` file SHALL define `login.edition`, `layout.skipToContent`, `layout.primaryNav`, and `license.{unofficial,community,linkLabel,url,rights}` grounded in `NOTICE` (with `license.url` equal to `https://ordemparanormal.com.br/licenca`) while keeping `login.authError.{failed,missing,session,config}` unchanged.
17. The `/` route (`apps/web/app/page.tsx` and `apps/web/app/components/landing-hero.tsx`) SHALL render a semantic `<main>` with `EditorialMasthead` (`<h1>` matching `/Lore\s*Forge/i`), a `StampBadge`, the Google OAuth link (`login.signInGoogle`, `href={authUrl}`), zero `blur-[100px]` overlays, zero `animate-pulse` classes on `Eye`, and `LicenseDisclaimerFooter` showing the `pt-BR.json` license strings.
18. WHEN `LandingHero` receives `authError` equal to `"failed"`, `"missing"`, `"session"`, or `"config"` THEN `LandingHero` SHALL render `HazardBanner` with `tone="error"` (`role="alert"`) containing the matching `login.authError.*` text.
19. IF `LandingHero` receives no `authError` or a value outside `{"failed", "missing", "session", "config"}` THEN `LandingHero` SHALL render zero `HazardBanner` elements.
20. WHERE `isDev` is `true` the `LandingHero` component SHALL render the dev bypass link (`login.devBypass`, `href={bypassUrl}`) styled with `--hazard` border/text on `--hazard-deep`.
21. WHERE `isDev` is `false` the `LandingHero` component SHALL omit the dev bypass link.
22. WHILE `ProtectedLayout` (`apps/web/app/(protected)/layout.tsx`) is awaiting `/auth/me` the component SHALL render a status indicator with `role="status"`, `aria-live="polite"`, `.lf-spinner`, and `layout.loading`.
23. WHEN `ProtectedLayout` finishes loading the component SHALL render `<a href="#main-content">` using `.visually-hidden` with text `layout.skipToContent` as the first focusable element, a `<main id="main-content">` landmark, and `LicenseDisclaimerFooter` at the bottom of the shell.
24. WHEN `ProtectedLayout` renders after loading the header SHALL contain a sharp `rounded-sm` avatar frame and a logout button with `min-h-10` and `aria-label={t("logout")}`.
25. WHEN `ProtectedLayout` renders on viewports below `640px` the header `<nav aria-label={t("primaryNav")}>` SHALL remain visible as a compact horizontal strip with `min-h-10` links instead of `hidden sm:flex`.
26. The `ProtectedLayout` component SHALL render Sonner `<Toaster position="top-right" theme="dark" />` styled with pressroom `toastOptions.classNames` and without `richColors`.

**Independent test:** Run Vitest/RTL suites for `LandingHero` (default, dev bypass on/off, all 4 `authError` codes, unknown `authError`, license notice) and `ProtectedLayout` (loading `role="status"`, skip link to `#main-content`, mobile `<nav>`, `min-h-10` logout `aria-label`, `Toaster`, `LicenseDisclaimerFooter`), then pass `format:check`, `lint`, `typecheck`, and `build` in `apps/web`.

## Out of scope

| Excluded | Why |
| --- | --- |
| Restyling remaining existing routes (`/home`, `/campaigns`, `/characters/*`, `/items`, `/profile`, `/spectate/[token]`, `/not-found`, `/campaigns/[campaignId]/clues`) | Scheduled for Stage 7 (`full-restyling-and-e2e`) in `docs/roadmap.md` |
| Structured Monster editor (`/monsters`) and Campaign Hub (`/campaigns/[campaignId]`) | Scheduled for Stages 2 and 3 in `docs/roadmap.md` |
| Live `Play Session`, dice engine, encounter tracker, and `Clue Board` | Scheduled for Stages 4-6 in `docs/roadmap.md` |
| Modifying `Clue Style` parchment or newspaper reader CSS (`.clue-document*`) | Explicitly preserved byte-for-byte per AD-003 |
| Runtime UI languages other than Brazilian Portuguese (`pt-BR`) | Out of scope in `docs/spec.md` |
| Any `apps/api` or database schema changes | Stage 1 is a frontend visual foundation in `apps/web` only |
| External webfonts (`next/font/google`, CDN fonts) or new UI libraries | Violates zero-network font choice and repository dependency rules |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Palette hex divergence from illustrative examples in `docs/spec.md` and `docs/roadmap.md` (`#050507`, `#dc2626`, `#f59e0b`) | Use the WCAG-verified warm carbon-soot pressroom tokens (`--void: #0d0a09`, `--ink: #14100e`, `--dossier: #1f1915`, `--rule: #766758`, `--paper: #f0e7d5`, `--muted: #b5a894`, `--blood: #e55c4f`, `--blood-deep: #8f1d18`, `--blood-hover: #a82720`, `--hazard: #e5b023`, `--hazard-deep: #3a2a07`) | `design-lead` mathematically verified these tokens for `>= 4.5:1` text contrast and `>= 3.19:1` border/rule contrast across all dark surfaces (with the 5 forbidden pairings documented in Door 1); aligns the illustrative hexes in `docs/spec.md` and `docs/roadmap.md` before building Stages 1-7 | y |
| Display serif font stack without external font loading | `"Palatino Linotype", "Book Antiqua", Georgia, "Times New Roman", Times, serif` | Eliminates external network calls and build/offline font errors while delivering an editorial tabloid serif with zero new dependencies | y |
| Mobile navigation items inside `ProtectedLayout` | Keep the existing `home` link inside `<nav aria-label={t("primaryNav")}>` visible below `640px` without adding links to unbuilt Stage 2-6 routes | Removes the `hidden sm:flex` mobile reachability gap without introducing dead links | y |
| `LicenseDisclaimerFooter` scope across routes | Render on `/` and `(protected)/layout.tsx` in Stage 1; apply to `/spectate/[token]` and remaining routes in Stage 7 | Matches Stage 1 boundaries (`globals.css`, `layout.tsx`, `app-ui.tsx`, `/`, `(protected)/layout.tsx`) while Stage 7 covers all remaining routes | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| screen `/` | empty state | n/a - static login entry screen with no user-owned collection or query-backed list |
| screen `/` | loading state | n/a - server-rendered landing page with no asynchronous client data fetch |
| screen `/` | error state | AC 18, AC 19 |
| screen `/` | unauthorised state | AC 18 |
| screen `/` | density and ordering | AC 17 |
| screen `/` | destructive action confirms | n/a - no destructive actions exist on the landing page |
| layout `(protected)/layout.tsx` | empty state | n/a - wrapper shell renders route children with no collection of its own |
| layout `(protected)/layout.tsx` | loading state | AC 22 |
| layout `(protected)/layout.tsx` | error state | existing - failed `/auth/me` request clears user state and redirects to `/?auth=session` |
| layout `(protected)/layout.tsx` | unauthorised state | existing - non-ok `/auth/me` response clears user state and redirects to `/?auth=session` |
| layout `(protected)/layout.tsx` | density and ordering | AC 23, AC 24, AC 25, AC 26 |
| layout `(protected)/layout.tsx` | destructive action confirms | n/a - logout ends the current session without deleting data and can be undone by signing in again |
| component `app-ui.tsx` | API compatibility, accessibility, and token pairings | AC 7, AC 8, AC 9, AC 10, AC 11, AC 12, AC 13, AC 14, AC 15 |
| copy `pt-BR.json` and license footer | structure, tone, depth, and next action | AC 15, AC 16 |
| API or webhook | all decisions | n/a - no REST or WebSocket route is added or modified in Stage 1 |
| command or scheduled task | all decisions | n/a - no CLI command or scheduled job is added or modified in Stage 1 |
| collection | all decisions | n/a - no list grouping or ordering logic is introduced in Stage 1 |

## Sources

- `docs/spec.md` - establishes *Tabloide Oculto & Dossiê Sensacionalista* aesthetic direction, WCAG AA and `prefers-reduced-motion` expectations, and Brazilian Portuguese / Community License requirements
- `docs/roadmap.md` - scopes Stage 1 (`tabloid-design-system`) deliverables to `apps/web` tokens, `app-ui.tsx`, `/`, and `(protected)/layout.tsx`
- `CONTEXT.md` - defines canonical domain terminology (`Clue Style`, `Campaign Clue`)
- `NOTICE` - defines the authoritative Ordem Paranormal Community License v1.0 notice text and official URL (`https://ordemparanormal.com.br/licenca`)
