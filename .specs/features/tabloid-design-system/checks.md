# Tabloid Design System checks

Profile: standard
Plan: `.specs/features/tabloid-design-system/plan.md`

26 checks in 3 slices · 2 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Pressroom Token Foundation & Contrast Safety · 2 files · 4.2 KB · ~1.1k

**C1** - `apps/web/app/globals.css` declares `color-scheme: dark` on `:root`, defines all 11 semantic pressroom tokens (`--void: #0d0a09`, `--ink: #14100e`, `--dossier: #1f1915`, `--rule: #766758`, `--paper: #f0e7d5`, `--muted: #b5a894`, `--blood: #e55c4f`, `--blood-deep: #8f1d18`, `--blood-hover: #a82720`, `--hazard: #e5b023`, `--hazard-deep: #3a2a07`), maps them inside `@theme inline`, and retains `--background: var(--void)` and `--foreground: var(--paper)` (AC 1, Door 1)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/globals-tokens.test.ts -t "declares pressroom palette tokens and theme mappings"`

**C2** - `apps/web/app/layout.tsx` exports `viewport: Viewport` with `colorScheme: "dark"` (AC 2, Door 1)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/globals-tokens.test.ts -t "exports dark viewport colorScheme from RootLayout"`

**C3** - `apps/web/app/globals.css` declares `--font-display`, `--font-sans`, and `--font-mono` using only local system font stacks with zero `next/font/google` imports and zero external font URLs across Etapa 1 files (AC 3, Door 1)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/globals-tokens.test.ts -t "uses zero-network local font stacks"`

**C4** - `apps/web/app/globals.css` defines `:focus-visible` with `outline: 2px solid var(--hazard)` and `outline-offset: 2px`, plus a `@media (forced-colors: active)` rule setting outline color to `Highlight` (AC 4, Door 1)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/globals-tokens.test.ts -t "defines hazard focus-visible and forced-colors rules"`

**C5** - `apps/web/app/globals.css` defines `.visually-hidden` and `.lf-spinner` rotating in `1s` under `prefers-reduced-motion: no-preference` and `6s` under `prefers-reduced-motion: reduce`, with no global `0.01ms` animation override (AC 5, Door 1)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/globals-tokens.test.ts -t "defines visually-hidden and reduced-motion spinner rules"`

**C6** - `apps/web/app/globals.css` preserves the 51-line `Clue Style` block (`.clue-editor-content*`, `.clue-document*`, `.clue-document__stamp`, and `@media (max-width: 640px)`) byte-for-byte with SHA-256 `c1bf9108fbc55e9cf031338c6554df612ff1786dfc2b98a8af6aadbedd1d87d7` (AC 6, AD-003)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/globals-tokens.test.ts -t "preserves Clue Style CSS block byte-for-byte"`

**C7** - Static contrast audit across `globals.css`, `app-ui.tsx`, `landing-hero.tsx`, and `(protected)/layout.tsx` confirms zero occurrences of the 5 forbidden WCAG pairings (`paper` on `blood`, `blood` on `blood-deep`, `muted` on `blood-deep`, `hazard` on `blood-deep`, `blood-deep` as sole border on `ink`) (AC 7, Door 1)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/globals-tokens.test.ts -t "excludes all five forbidden WCAG color pairings"`

### S2 - Shared Tabloid Primitive Contract · 1 file · 3.3 KB · ~0.8k

**C8** - `apps/web/app/components/app-ui.tsx` exports all 16 existing symbols (`cx`, `pageClassName`, `surfaceClassName`, `sectionHeaderClassName`, `fieldLabelClassName`, `fieldCaptionClassName`, `inputClassName`, `textareaClassName`, `selectClassName`, `primaryButtonClassName`, `secondaryButtonClassName`, `subtleButtonClassName`, `dangerButtonClassName`, `PageBackLink`, `PageSection`, `TabButton`) with backward-compatible types and values (AC 8, Door 2)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/app-ui.test.tsx -t "preserves all 16 existing app-ui exports"`

**C9** - `TabButton` sets `aria-pressed="true"` when `active={true}` and `aria-pressed="false"` when `active={false}` (AC 9, Door 2)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/app-ui.test.tsx -t "TabButton reflects active state via aria-pressed"`

**C10** - `primaryButtonClassName` pairs `bg-blood-deep` (`hover:bg-blood-hover`) with `text-paper` and never pairs `bg-blood` with `text-paper` (AC 10, Door 2)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/app-ui.test.tsx -t "primaryButtonClassName uses blood-deep with paper text"`

**C11** - `StampBadge` renders all 4 variants (`classified`, `danger`, `hazard`, `archive`), `tilted` rotation, and optional `icon` slot without requiring `NextIntlClientProvider` (AC 11, Door 2)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/app-ui.test.tsx -t "StampBadge renders all variants without intl provider"`

**C12** - `HazardBanner` with `tone="error"` and no explicit `role` renders `role="alert"` and a `lucide-react` icon carrying `aria-hidden="true"` (AC 12, Door 2)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/app-ui.test.tsx -t "HazardBanner defaults error tone to alert role"`

**C13** - `HazardBanner` with `tone="warning"` or `tone="info"` and no explicit `role` renders `role="status"` and a `lucide-react` icon carrying `aria-hidden="true"` (AC 13, Door 2)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/app-ui.test.tsx -t "HazardBanner defaults warning and info tones to status role"`

**C14** - `EditorialMasthead` renders a double-ruled header with heading tag matching `headingLevel` (`h1` or `h2`), optional `edition`, `subtitle`, and `stamp` slots, and alignment matching `align` (`left` or `center`) (AC 14, Door 2)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/app-ui.test.tsx -t "EditorialMasthead renders heading levels slots and alignment"`

**C15** - `LicenseDisclaimerFooter` renders a semantic `<footer>` containing `unofficialNotice`, `licenseNotice`, `rightsNotice`, and an `<a>` element with `licenseLinkLabel`, `href={licenseUrl}`, `target="_blank"`, and `rel="noopener noreferrer"` (AC 15, Door 2, AD-003)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/app-ui.test.tsx -t "LicenseDisclaimerFooter renders semantic footer and external license link"`

### S3 - Public Landing, Protected Shell & License Compliance · 4 files · 22.4 KB · ~5.6k

**C16** - `apps/web/messages/pt-BR.json` defines all 8 new keys (`login.edition`, `layout.skipToContent`, `layout.primaryNav`, `license.unofficial`, `license.community`, `license.linkLabel`, `license.url`, `license.rights`) with `license.url` equal to `https://ordemparanormal.com.br/licenca`, and preserves all 4 `login.authError.{failed,missing,session,config}` strings (AC 16, AD-003)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run i18n/messages.test.ts -t "defines tabloid shell and license messages"`

**C17** - The `/` page renders semantic `<main>`, `EditorialMasthead` with `<h1>` matching `/Lore\s*Forge/i`, `StampBadge`, Google OAuth link (`href={authUrl}`), `LicenseDisclaimerFooter` with `https://ordemparanormal.com.br/licenca`, zero `blur-[100px]` overlays, and zero `animate-pulse` classes (AC 17, AD-003)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/page.test.tsx -t "renders tabloid landing page with masthead and license footer"`

**C18** - `LandingHero` renders a `HazardBanner` with `role="alert"` and the matching `login.authError.*` message for each of `failed`, `missing`, `session`, and `config` (AC 18)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/landing-hero.test.tsx -t "renders alert banner for each known authError code"`

**C19** - `LandingHero` renders zero `role="alert"` banners when `authError` is `undefined` or an unknown code such as `"unexpected"` (AC 19)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/landing-hero.test.tsx -t "omits alert banner when authError is missing or unknown"`

**C20** - When `isDev` is `true`, `LandingHero` renders the dev bypass link (`login.devBypass`, `href={bypassUrl}`) styled with `hazard` border and text on `hazard-deep` (AC 20)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/landing-hero.test.tsx -t "renders hazard-styled dev bypass link when isDev is true"`

**C21** - When `isDev` is `false`, `LandingHero` omits the dev bypass link (AC 21)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/landing-hero.test.tsx -t "omits dev bypass link when isDev is false"`

**C22** - While `ProtectedLayout` is awaiting `/auth/me`, it renders a loading container with `role="status"`, `aria-live="polite"`, `.lf-spinner`, and `layout.loading` (AC 22)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/layout.test.tsx -t "renders accessible loading status while awaiting auth"`

**C23** - When `ProtectedLayout` finishes loading, it renders `<a href="#main-content">` with `.visually-hidden` and `layout.skipToContent` as the first focusable element, a `<main id="main-content">` landmark, and `LicenseDisclaimerFooter` (AC 23, AD-003)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/layout.test.tsx -t "renders skip link main landmark and license footer"`

**C24** - Loaded `ProtectedLayout` header renders a sharp `rounded-sm` avatar frame and a logout button with `min-h-10` and `aria-label={t("logout")}` (AC 24)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/layout.test.tsx -t "renders sharp avatar frame and accessible logout button"`

**C25** - Loaded `ProtectedLayout` header `<nav aria-label={t("primaryNav")}>` omits `hidden sm:flex` and keeps `min-h-10` navigation links reachable on narrow viewports (AC 25)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/layout.test.tsx -t "keeps primary navigation reachable on mobile viewports"`

**C26** - `ProtectedLayout` renders Sonner `<Toaster>` with `position="top-right"`, `theme="dark"`, pressroom `toastOptions.classNames`, and without `richColors` (AC 26)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/layout.test.tsx -t "configures pressroom Sonner Toaster without richColors"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| semantic pressroom color tokens (11) | `--void` C1 · `--ink` C1 · `--dossier` C1 · `--rule` C1 · `--paper` C1 · `--muted` C1 · `--blood` C1 · `--blood-deep` C1 · `--blood-hover` C1 · `--hazard` C1 · `--hazard-deep` C1 | - |
| zero-network font tokens (3) | `--font-display` C3 · `--font-sans` C3 · `--font-mono` C3 | - |
| forbidden WCAG pairings (5) | `paper on blood` C7 · `blood on blood-deep` C7 · `muted on blood-deep` C7 · `hazard on blood-deep` C7 · `blood-deep border on ink` C7 | - |
| Clue Style preserved selectors (4) | `.clue-editor-content*` C6 · `.clue-document*` C6 · `.clue-document__stamp` C6 · `@media (max-width: 640px)` C6 | - |
| preserved app-ui.tsx exports (16) | `cx` C8 · `pageClassName` C8 · `surfaceClassName` C8 · `sectionHeaderClassName` C8 · `fieldLabelClassName` C8 · `fieldCaptionClassName` C8 · `inputClassName` C8 · `textareaClassName` C8 · `selectClassName` C8 · `primaryButtonClassName` C8 · `secondaryButtonClassName` C8 · `subtleButtonClassName` C8 · `dangerButtonClassName` C8 · `PageBackLink` C8 · `PageSection` C8 · `TabButton` C8 | - |
| new tabloid primitives (4) | `StampBadge` C11 · `HazardBanner` C12 · `EditorialMasthead` C14 · `LicenseDisclaimerFooter` C15 | - |
| StampBadge variants (4) | `classified` C11 · `danger` C11 · `hazard` C11 · `archive` C11 | - |
| HazardBanner tones (3) | `error` C12 · `warning` C13 · `info` C13 | - |
| LandingHero authError cases (6) | `failed` C18 · `missing` C18 · `session` C18 · `config` C18 · `undefined` C19 · `unknown` C19 | - |
| LandingHero isDev cases (2) | `true` C20 · `false` C21 | - |
| new pt-BR.json keys (8) | `login.edition` C16 · `layout.skipToContent` C16 · `layout.primaryNav` C16 · `license.unofficial` C16 · `license.community` C16 · `license.linkLabel` C16 · `license.url` C16 · `license.rights` C16 | - |
| preserved login.authError keys (4) | `failed` C16 · `missing` C16 · `session` C16 · `config` C16 | - |

- `plan.md` declares `Surface: None - nothing consumed outside` and `Relations: None - no stored-data shape change`.
- Every check cites a targeted Vitest selector (`-t "..."`); no check substitutes a whole-suite run for an individual claim.

## Test policy

| Code | Required proofs | Coverage expectation |
| --- | --- | --- |
| Decides, reached across a UI boundary (`LandingHero`, `ProtectedLayout`, `app/page.tsx`) | Vitest + RTL component tests mocking only transport/navigation boundaries | every `authError` branch, both `isDev` values, loading vs loaded shell, skip link, mobile `<nav>`, Toaster config |
| Decides, shared UI primitives (`app-ui.tsx`) | Vitest + RTL tests rendering each primitive directly | every `StampBadge` variant, every `HazardBanner` tone/role default, `TabButton` `aria-pressed` both states, `EditorialMasthead` heading/align/slots, `LicenseDisclaimerFooter` attributes |
| Static token & contract invariants (`globals.css`, `layout.tsx`, `pt-BR.json`) | Vitest source/data assertions | all 11 color tokens, 3 font tokens, 5 forbidden WCAG pairings, SHA-256 of preserved `Clue Style` block, all 8 new + 4 preserved i18n keys |
| Instrumentation / pass-through constants (`cx`, className strings) | exported presence check + consumer `tsc --noEmit` | verified via C8 and repository typecheck ladder |

Evidence:

- `apps/web/app/components/landing-hero.tsx`: dispatches over 4 `authError` codes + fallback and 1 `isDev` flag (6 branch points) -> decides
- `apps/web/app/components/app-ui.tsx`: `TabButton` (1 branch), `StampBadge` (4 variants + `tilted` + `icon`), `HazardBanner` (3 tones + explicit `role`), `EditorialMasthead` (2 heading levels + 2 alignments + 3 optional slots) -> decides
- `apps/web/app/(protected)/layout.tsx`: auth bootstrap loading/loaded/error redirect + optional `user.picture` (4 branch points) -> decides
- `apps/web/app/page.tsx`: passes env URLs, `isDev`, and awaited `searchParams.auth` -> boundary composition
- closest analogues in the repo: `apps/web/app/components/landing-hero.test.tsx` (uses `renderWithIntl`), `apps/web/i18n/messages.test.ts` (imports `pt-BR.json` directly), and `apps/web/app/components/clues/clue-workspace.test.tsx` (mocks `@/lib/api-client`, `@/lib/api-url`, `@/i18n/navigation`)

Cost: 26 targeted Vitest proofs across 6 test files (`globals-tokens.test.ts`, `app-ui.test.tsx`, `messages.test.ts`, `page.test.tsx`, `landing-hero.test.tsx`, `layout.test.tsx`, including the 2 existing suites). Without these rows, token regressions, `Clue Style` drift, or silent `role`/mobile-nav omissions would pass unflagged.

## Swept

- validation: C7, C18, C19
- failure modes: C12, C18, C22
- idempotency: n/a - static CSS tokens, presentational UI primitives, and existing read-only `/auth/me` bootstrap perform no mutating operations
- authorization: C20, C21, existing - `ProtectedLayout` clears user state and redirects to `/?auth=session` on non-ok `/auth/me`, while the backend enforces authentication and RBAC
- concurrency: n/a - stateless styles and synchronous component rendering introduce no shared mutable state or concurrent writes
- data lifecycle: n/a - zero database tables, persisted records, caches, or retention rules change in Stage 1
- dependency failure: C3, existing - zero external font network calls by design, and failed `/auth/me` requests redirect to `/?auth=session`
- state transitions: C9, C22, C23
- observability: C12, C13, C22

## Handoff

Size arithmetic from `os.path.getsize` on the 7 touched files (divided by 4 for approximate tokens):

- S1: `globals.css` (3,401 B) + `layout.tsx` (849 B) = 4,250 B (~1.1k tokens)
- S2: `app-ui.tsx` (3,299 B) = 3,299 B (~0.8k tokens)
- S3: `pt-BR.json` (11,721 B) + `page.tsx` (874 B) + `landing-hero.tsx` (4,447 B) + `(protected)/layout.tsx` (5,370 B) = 22,412 B (~5.6k tokens)
- Total: 29,961 B (~7.5k tokens), well under the 150k budget -> **one builder**

**Boundary:** C1-C26 implemented (uncommitted pending code-judge)
**Settled mid-build:** Kept touched-file Prettier formatting clean with `--end-of-line auto` (pre-existing Windows CRLF across 45 untouched files causes repo-wide `format:check` failures outside Stage 1 scope); pre-existing ESLint `react-hooks/set-state-in-effect` errors remain only in 5 untouched files (`characters/new/page.tsx`, `characters/page.tsx`, `mestre/npcs/page.tsx`, `crud-panel.tsx`, `npc-template-editor.tsx`) while all Stage 1 files pass ESLint with 0 errors and 0 warnings; tightened `globals-tokens.test.ts` regexes to avoid ES2018 `/s` flag under `ES2017` tsconfig and typed `page.test.tsx`/`layout.test.tsx` message lookups directly against `ptBRMessages`
**Abandoned:** Running global `pnpm format` across `apps/web` (would rewrite 40+ untouched files including `profile/page.tsx` and `crud-panel.tsx` forbidden by task scope)
