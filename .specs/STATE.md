# Project state

## Decisions

| ID | Decision | Rationale | Status | Date |
| --- | --- | --- | --- | --- |
| AD-001 | Use semantic Tailwind v4 `@theme inline` pressroom tokens (`--void: #0d0a09`, `--ink: #14100e`, `--dossier: #1f1915`, `--rule: #766758`, `--paper: #f0e7d5`, `--muted: #b5a894`, `--blood: #e55c4f`, `--blood-deep: #8f1d18`, `--blood-hover: #a82720`, `--hazard: #e5b023`, `--hazard-deep: #3a2a07`), `color-scheme: dark`, and zero-network local font stacks (`--font-display`, `--font-sans`, `--font-mono`), retaining `--background`/`--foreground` aliases | Verified WCAG AA contrast (`>= 4.5:1` for text, `>= 3.19:1` for borders/rules) on all dark surfaces with zero external font network requests; shared across Stages 1-7 | active | 2026-12-19 |
| AD-002 | Keep all 16 existing exports in `apps/web/app/components/app-ui.tsx` with backward-compatible signatures and add 4 decoupled tabloid primitives (`StampBadge`, `HazardBanner`, `EditorialMasthead`, `LicenseDisclaimerFooter`) without coupling `useTranslations` inside their props | Preserves existing consumers (`profile/page.tsx`, `crud-panel.tsx`) without edits and allows reuse in both RSC and client components with isolated unit tests across Stages 2-7 | active | 2026-12-19 |
| AD-003 | Render `LicenseDisclaimerFooter` across public (`/`) and protected (`(protected)/layout.tsx`) shells citing the Ordem Paranormal Community License v1.0 (`NOTICE`), and preserve `.clue-editor-content*`, `.clue-document*`, `.clue-document__stamp`, and `@media (max-width: 640px)` in `apps/web/app/globals.css` byte-for-byte | Enforces continuous compliance with Ordem Paranormal Community License v1.0 and prevents dark-theme regressions in `Clue Style` parchment and newspaper readers | active | 2026-12-19 |

## Handoff

**Feature**: tabloid-design-system
**Where**: build complete (`C1`-`C26` green, 26/26 proof selectors matched, 60/60 Vitest tests, typecheck exit 0, Next.js build exit 0, ESLint on touched files exit 0), ready for `code-judge`
**In progress**: `.specs/features/tabloid-design-system/checks.md` - uncommitted Stage 1 changes awaiting pre-commit review gate and independent Verifier
**Next step**: Run `the-judge` pre-commit review gate (note pre-existing repo-wide CRLF `format:check` and untouched-file `react-hooks/set-state-in-effect` ESLint errors), commit, then dispatch fresh independent Verifier over `<feature base>..HEAD`
**Blockers**: none for Stage 1 code (pre-existing baseline failures in untouched files documented in `checks.md` Handoff)
**Uncommitted**: `AGENTS.md`, `docs/spec.md`, `docs/roadmap.md`, `.specs/STATE.md`, `.specs/features/tabloid-design-system/plan.md`, `.specs/features/tabloid-design-system/checks.md`, `apps/web/app/globals.css`, `apps/web/app/layout.tsx`, `apps/web/app/page.tsx`, `apps/web/app/components/app-ui.tsx`, `apps/web/app/components/landing-hero.tsx`, `apps/web/app/(protected)/layout.tsx`, `apps/web/messages/pt-BR.json`, `apps/web/app/globals-tokens.test.ts`, `apps/web/app/components/app-ui.test.tsx`, `apps/web/app/components/landing-hero.test.tsx`, `apps/web/app/page.test.tsx`, `apps/web/app/(protected)/layout.test.tsx`, `apps/web/i18n/messages.test.ts`
**Branch**: develop
