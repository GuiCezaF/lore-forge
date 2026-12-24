# Tabloid Design System verification

**Verdict**: PASS
**Profile**: standard
**Diff range**: dc5cd5a..30c4ee0
**Round**: 1 - full
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Claim | Proof run | Evidence | Result |
| --- | --- | --- | --- | --- |
| C1 | `globals.css` declares `color-scheme: dark`, 11 pressroom tokens, `@theme inline` mappings, and `--background`/`--foreground` aliases | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`declares pressroom palette tokens and theme mappings`) | `apps/web/app/globals-tokens.test.ts:106` (`expect(rootBlock).toMatch(/color-scheme\s*:\s*dark\s*;/)`), `:110`, `:118`, `:124-131` | PASS |
| C2 | `layout.tsx` exports `viewport: Viewport` with `colorScheme: "dark"` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`exports dark viewport colorScheme from RootLayout`) | `apps/web/app/globals-tokens.test.ts:136` (`expect(layoutModule.viewport).toEqual(expect.objectContaining({ colorScheme: "dark" }))`) | PASS |
| C3 | `globals.css` declares zero-network `--font-display`, `--font-sans`, `--font-mono` with no `next/font/google` or external font URLs | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`uses zero-network local font stacks`) | `apps/web/app/globals-tokens.test.ts:145-147` (local stack regexes), `:159-165` (`not.toContain("next/font/google")`, font URL regex) | PASS |
| C4 | `globals.css` keeps `a` underline reset in `@layer base`, defines `:focus-visible` hazard outline, and adds `forced-colors` `Highlight` outline | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`defines hazard focus-visible and forced-colors rules`) | `apps/web/app/globals-tokens.test.ts:173-175` (`baseLayerBlock`), `:177-179` (`:focus-visible`), `:185-186` (`forced-colors`) | PASS |
| C5 | `globals.css` defines `.visually-hidden` and `.lf-spinner` (`1s` normal / `6s` reduced, no `0.01ms` kill-switch) | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`defines visually-hidden and reduced-motion spinner rules`) | `apps/web/app/globals-tokens.test.ts:192-194`, `:205-211` (`1s`, `6s`, `not.toMatch(/0\.01ms/)`) | PASS |
| C6 | `globals.css` preserves 51-line `Clue Style` block byte-for-byte with SHA-256 `c1bf9108fbc55e9cf031338c6554df612ff1786dfc2b98a8af6aadbedd1d87d7` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`preserves Clue Style CSS block byte-for-byte`) | `apps/web/app/globals-tokens.test.ts:224-225` (`expect(lines).toHaveLength(51)`, `expect(sha256).toBe(EXPECTED_CLUE_STYLE_SHA256)`) | PASS |
| C7 | Static audit excludes all 5 forbidden WCAG pairings across `globals.css`, `app-ui.tsx`, `landing-hero.tsx`, and `(protected)/layout.tsx` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`excludes all five forbidden WCAG color pairings`) | `apps/web/app/globals-tokens.test.ts:245-261` (CSS rules), `:284-303` (TSX class literals) | PASS |
| C8 | `app-ui.tsx` exports all 16 existing symbols with compatible signatures | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`preserves all 16 existing app-ui exports`) | `apps/web/app/components/app-ui.test.tsx:28-58` (`typeof` / non-empty checks), `:69-75` (rendered `PageBackLink` & `PageSection`) | PASS |
| C9 | `TabButton` sets `aria-pressed` matching `active` (`true` and `false`) | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`TabButton reflects active state via aria-pressed`) | `apps/web/app/components/app-ui.test.tsx:87` (`toHaveAttribute("aria-pressed", "true")`), `:96-99` (`"false"`) | PASS |
| C10 | `primaryButtonClassName` pairs `bg-blood-deep` (`hover:bg-blood-hover`) with `text-paper` and excludes `bg-blood` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`primaryButtonClassName uses blood-deep with paper text`) | `apps/web/app/components/app-ui.test.tsx:103-108` (`bg-blood-deep`, `hover:bg-blood-hover`, `text-paper`, not `bg-blood`) | PASS |
| C11 | `StampBadge` renders all 4 variants, `tilted` rotation, and `icon` slot without `NextIntlClientProvider` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`StampBadge renders all variants without intl provider`) | `apps/web/app/components/app-ui.test.tsx:131-136` (all 4 variants + icons + `/-rotate-/`) | PASS |
| C12 | `HazardBanner` `tone="error"` defaults to `role="alert"` and `aria-hidden="true"` icon | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`HazardBanner defaults error tone to alert role`) | `apps/web/app/components/app-ui.test.tsx:146-151` (`getByRole("alert")`, `svg` `aria-hidden="true"`) | PASS |
| C13 | `HazardBanner` `warning`/`info` default to `role="status"` and `aria-hidden="true"` icon | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`HazardBanner defaults warning and info tones to status role`) | `apps/web/app/components/app-ui.test.tsx:159-166` (`getByRole("status")`, `svg` `aria-hidden="true"` for both tones) | PASS |
| C14 | `EditorialMasthead` renders double-ruled header, `headingLevel`, optional slots, and `align` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`EditorialMasthead renders heading levels slots and alignment`) | `apps/web/app/components/app-ui.test.tsx:181-198` (`h1`, `edition`, `subtitle`, `stamp`, `text-center`, `border-double`, `h2`, `text-left`) | PASS |
| C15 | `LicenseDisclaimerFooter` renders semantic `<footer>`, 3 notices, and external `target="_blank" rel="noopener noreferrer"` link | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`LicenseDisclaimerFooter renders semantic footer and external license link`) | `apps/web/app/components/app-ui.test.tsx:212-223` (`getByRole("contentinfo")`, notices, `href`, `target`, `rel`) | PASS |
| C16 | `pt-BR.json` defines 8 new keys (`license.url` matches `NOTICE`) and preserves 4 `login.authError.*` strings | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`defines tabloid shell and license messages`) | `apps/web/i18n/messages.test.ts:15-23` (8 new keys & `license.url`), `:25-36` (4 preserved `authError` strings) | PASS |
| C17 | `/` renders `<main>`, `EditorialMasthead` (`<h1>` `/Lore\s*Forge/i`), `StampBadge`, Google OAuth link, license footer, no `blur-[100px]`, no `animate-pulse` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`renders tabloid landing page with masthead and license footer`) | `apps/web/app/page.test.tsx:46-62` (`main`, `h1`, `badge`, `href`, `contentinfo` link, negative checks) | PASS |
| C18 | `LandingHero` renders `HazardBanner` (`role="alert"`) with matching copy for all 4 `authError` codes | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`renders alert banner for each known authError code`) | `apps/web/app/components/landing-hero.test.tsx:53-54` (`getByRole("alert")` + `toHaveTextContent(ptBRMessages.login.authError[code])`) | PASS |
| C19 | `LandingHero` omits `role="alert"` when `authError` is `undefined` or unknown | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`omits alert banner when authError is missing or unknown`) | `apps/web/app/components/landing-hero.test.tsx:67,77` (`expect(screen.queryByRole("alert")).not.toBeInTheDocument()`) | PASS |
| C20 | `LandingHero` renders hazard-styled dev bypass link when `isDev` is `true` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`renders hazard-styled dev bypass link when isDev is true`) | `apps/web/app/components/landing-hero.test.tsx:93-96` (`href`, `border-hazard`, `bg-hazard-deep`, `text-hazard`) | PASS |
| C21 | `LandingHero` omits dev bypass link when `isDev` is `false` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`omits dev bypass link when isDev is false`) | `apps/web/app/components/landing-hero.test.tsx:108-110` (`queryByRole("link", { name: ptBRMessages.login.devBypass })` absent) | PASS |
| C22 | `ProtectedLayout` renders `role="status"`, `aria-live="polite"`, `.lf-spinner`, and `layout.loading` while awaiting `/auth/me` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`renders accessible loading status while awaiting auth`) | `apps/web/app/(protected)/layout.test.tsx:76-79` (`getByRole("status")`, `aria-live="polite"`, `layout.loading`, `.lf-spinner`) | PASS |
| C23 | `ProtectedLayout` renders skip link `<a href="#main-content">` (`.visually-hidden`) first, `<main id="main-content">`, and license footer | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`renders skip link main landmark and license footer`) | `apps/web/app/(protected)/layout.test.tsx:91-108` (`main#main-content`, `skipLink`, `firstFocusable === skipLink`, footer link) | PASS |
| C24 | `ProtectedLayout` header renders `rounded-sm` avatar frame and `min-h-10` logout button with `aria-label={t("logout")}` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`renders sharp avatar frame and accessible logout button`) | `apps/web/app/(protected)/layout.test.tsx:122-133` (`rounded-sm`, not `rounded-full`, `aria-label`, `min-h-10`) | PASS |
| C25 | `ProtectedLayout` `<nav aria-label={t("primaryNav")}>` omits `hidden`/`hidden sm:flex` and keeps `min-h-10` links | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`keeps primary navigation reachable on mobile viewports`) | `apps/web/app/(protected)/layout.test.tsx:147-157` (no `hidden`/`hidden sm:flex`, contains `homeLink` with `min-h-10`) | PASS |
| C26 | `ProtectedLayout` configures Sonner `<Toaster position="top-right" theme="dark" />` with pressroom `classNames` and no `richColors` | `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` exit 0 (`configures pressroom Sonner Toaster without richColors`) | `apps/web/app/(protected)/layout.test.tsx:183-206` (`position`, `theme`, `richColors` undefined, `!` overrides on 6 keys) | PASS |

## Coverage

| Set (size) | Recomputed from | Member -> proof | Unproven |
| --- | --- | --- | --- |
| semantic pressroom color tokens (11) | `apps/web/app/globals.css:5-15` & `plan.md` Door 1 | `--void` C1 · `--ink` C1 · `--dossier` C1 · `--rule` C1 · `--paper` C1 · `--muted` C1 · `--blood` C1 · `--blood-deep` C1 · `--blood-hover` C1 · `--hazard` C1 · `--hazard-deep` C1 | - |
| background/foreground aliases (2) | `apps/web/app/globals.css:16-17,34-35` | `--background` C1 · `--foreground` C1 | - |
| zero-network font tokens (3) | `apps/web/app/globals.css:36-38` | `--font-display` C3 · `--font-sans` C3 · `--font-mono` C3 | - |
| forbidden WCAG pairings (5) | `plan.md` Door 1 & AC 7 | `paper on blood` C7 · `blood on blood-deep` C7 · `muted on blood-deep` C7 · `hazard on blood-deep` C7 · `blood-deep sole border on ink` C7 | - |
| Clue Style preserved selectors (4) | `dc5cd5a:apps/web/app/globals.css` (51 lines, SHA-256 `c1bf9108fbc55e9cf031338c6554df612ff1786dfc2b98a8af6aadbedd1d87d7`) | `.clue-editor-content*` C6 · `.clue-document*` C6 · `.clue-document__stamp` C6 · `@media (max-width: 640px)` C6 | - |
| preserved `app-ui.tsx` exports (16) | `dc5cd5a:apps/web/app/components/app-ui.tsx` | `cx` C8 · `pageClassName` C8 · `surfaceClassName` C8 · `sectionHeaderClassName` C8 · `fieldLabelClassName` C8 · `fieldCaptionClassName` C8 · `inputClassName` C8 · `textareaClassName` C8 · `selectClassName` C8 · `primaryButtonClassName` C8 · `secondaryButtonClassName` C8 · `subtleButtonClassName` C8 · `dangerButtonClassName` C8 · `PageBackLink` C8 · `PageSection` C8 · `TabButton` C8 | - |
| new tabloid primitives (4) | `apps/web/app/components/app-ui.tsx:120,171,215,278` | `StampBadge` C11 · `HazardBanner` C12 · `EditorialMasthead` C14 · `LicenseDisclaimerFooter` C15 | - |
| `StampBadge` variants (4) | `apps/web/app/components/app-ui.tsx:105-110` | `classified` C11 · `danger` C11 · `hazard` C11 · `archive` C11 | - |
| `HazardBanner` tones (3) | `apps/web/app/components/app-ui.tsx:142-161` | `error` C12 · `warning` C13 · `info` C13 | - |
| `EditorialMasthead` options (7) | `apps/web/app/components/app-ui.tsx:205-213` | `h1` C14 · `h2` C14 · `left` C14 · `center` C14 · `edition` C14 · `subtitle` C14 · `stamp` C14 | - |
| `LandingHero` `authError` cases (6) | `apps/web/app/components/landing-hero.tsx:20-29` | `failed` C18 · `missing` C18 · `session` C18 · `config` C18 · `undefined` C19 · `unknown` C19 | - |
| `LandingHero` `isDev` cases (2) | `apps/web/app/components/landing-hero.tsx:110-118` | `true` C20 · `false` C21 | - |
| new `pt-BR.json` keys (8) | `dc5cd5a..30c4ee0` diff of `apps/web/messages/pt-BR.json` & `NOTICE` | `login.edition` C16 · `layout.skipToContent` C16 · `layout.primaryNav` C16 · `license.unofficial` C16 · `license.community` C16 · `license.linkLabel` C16 · `license.url` C16 · `license.rights` C16 | - |
| preserved `login.authError` keys (4) | `dc5cd5a:apps/web/messages/pt-BR.json` | `failed` C16 · `missing` C16 · `session` C16 · `config` C16 | - |

### Swept `existing` re-read

- `authorization` (`existing` -> `ProtectedLayout` clears user state and redirects to `/?auth=session` on non-ok `/auth/me`): confirmed at `apps/web/app/(protected)/layout.tsx:44-48`.
- `dependency failure` (`existing` -> failed `/auth/me` redirects to `/?auth=session`): confirmed at `apps/web/app/(protected)/layout.tsx:52-55`.

### Non-blocking observations

- `apps/web/app/globals-tokens.test.ts:149-155` (`C3`) scans 5 Etapa 1 files and omits `apps/web/app/page.tsx`; direct inspection of `apps/web/app/page.tsx:1-36` confirms zero font imports or external font URLs (and `plan.md` AC 3 scopes the check to `globals.css`).
- `apps/web/app/(protected)/layout.test.tsx:190-206` (`C26`) asserts `!` important overrides on 6 of 9 `toastOptions.classNames` keys (`toast`, `title`, `description`, `error`, `warning`, `success`); direct inspection of `apps/web/app/(protected)/layout.tsx:189-202` confirms all 9 keys use `!` overrides.

## Test policy rows

| Row | Files it classifies | Required proof | Expectation met |
| --- | --- | --- | --- |
| Decides, reached across a UI boundary | `apps/web/app/components/landing-hero.tsx`, `apps/web/app/(protected)/layout.tsx`, `apps/web/app/page.tsx` | Vitest + RTL component tests mocking only transport/navigation boundaries (C17–C26) | yes |
| Decides, shared UI primitives | `apps/web/app/components/app-ui.tsx` | Vitest + RTL tests rendering each primitive directly (C9–C15) | yes |
| Static token & contract invariants | `apps/web/app/globals.css`, `apps/web/app/layout.tsx`, `apps/web/messages/pt-BR.json` | Vitest source/data assertions (C1–C7, C16) | yes |
| Instrumentation / pass-through constants | `apps/web/app/components/app-ui.tsx` (`cx`, `*ClassName` strings) | Exported presence check (C8) + consumer compatibility | yes |

## Faults injected

Executed inside isolated worktree (`C:\Users\guice\.gemini\antigravity\brain\993dbbc3-385c-4be5-a6ab-cc21e1e69d6e\scratch\wt-etapa1-verify`) with a temporary `apps/web/node_modules` directory junction; each mutant was reverted before the next, junction removed before `git worktree remove --force`, and main checkout `git status --porcelain` confirmed clean (empty, matching baseline).

| Mutation | Location | Killed |
| --- | --- | --- |
| `--blood: #e55c4f;` -> `--blood: #dc2626;` (caught by `globals-tokens.test.ts`, C1) | `apps/web/app/globals.css:11` | yes |
| `aria-pressed={active}` -> `aria-pressed={!active}` (caught by `app-ui.test.tsx`, C9) | `apps/web/app/components/app-ui.tsx:91` | yes |
| omit `value === "config"` from `isAuthErrorCode` (caught by `landing-hero.test.tsx`, C18) | `apps/web/app/components/landing-hero.tsx:26` | yes |
| remove `aria-label={t("logout")}` (caught by `layout.test.tsx`, C24; executed via `node vitest.mjs` after `corepack.cmd` shell parens exit 255) | `apps/web/app/(protected)/layout.tsx:160` | yes |
| `"url": "https://ordemparanormal.com.br/licenca"` -> `"url": "https://example.com"` (caught by `messages.test.ts`, C16) | `apps/web/messages/pt-BR.json:35` | yes |

## Gate

`rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run --reporter=verbose` - 60 passed, 0 failed (13 test files)
