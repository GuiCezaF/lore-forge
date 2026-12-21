# Project state

## Decisions

| ID | Decision | Rationale | Status | Date |
| --- | --- | --- | --- | --- |
| AD-001 | Use semantic Tailwind v4 `@theme inline` pressroom tokens (`--void: #0d0a09`, `--ink: #14100e`, `--dossier: #1f1915`, `--rule: #766758`, `--paper: #f0e7d5`, `--muted: #b5a894`, `--blood: #e55c4f`, `--blood-deep: #8f1d18`, `--blood-hover: #a82720`, `--hazard: #e5b023`, `--hazard-deep: #3a2a07`), `color-scheme: dark`, and zero-network local font stacks (`--font-display`, `--font-sans`, `--font-mono`), retaining `--background`/`--foreground` aliases | Verified WCAG AA contrast (`>= 4.5:1` for text, `>= 3.19:1` for borders/rules) on all dark surfaces with zero external font network requests; shared across Stages 1-7 | active | 2026-12-19 |
| AD-002 | Keep all 16 existing exports in `apps/web/app/components/app-ui.tsx` with backward-compatible signatures and add 4 decoupled tabloid primitives (`StampBadge`, `HazardBanner`, `EditorialMasthead`, `LicenseDisclaimerFooter`) without coupling `useTranslations` inside their props | Preserves existing consumers (`profile/page.tsx`, `crud-panel.tsx`) without edits and allows reuse in both RSC and client components with isolated unit tests across Stages 2-7 | active | 2026-12-19 |
| AD-003 | Render `LicenseDisclaimerFooter` across public (`/`) and protected (`(protected)/layout.tsx`) shells citing the Ordem Paranormal Community License v1.0 (`NOTICE`), and preserve `.clue-editor-content*`, `.clue-document*`, `.clue-document__stamp`, and `@media (max-width: 640px)` in `apps/web/app/globals.css` byte-for-byte | Enforces continuous compliance with Ordem Paranormal Community License v1.0 and prevents dark-theme regressions in `Clue Style` parchment and newspaper readers | active | 2026-12-19 |
| AD-004 | Store canonical `MonsterThreatData` inside existing `monsters.data` JSONB (zero table migration) with strict Zod write validation, `boundedDiceFormula` invariant (`1..10` additive/subtractive terms, `1..60` chars, `NdS` with `1 <= N <= 100` and `2 <= S <= 1000` or flat int `0..10000`), legacy read normalization (`{}` defaults, positive int `raw.hp: N` -> `{ max: N, bloodied: Math.floor(N / 2) }`), and GM-only visibility for `campaign`-scoped monsters (`campaign.ownerUserId === userId`; `404` anti-oracle for players/outsiders/missing IDs) | Eliminates raw JSON monster editing, blocks BOLA leaks of GM-private threat secrets (`fearEnigma`, vulnerabilities, exact HP, abilities), and freezes the validated snapshot shape relied on by Stage 5 (`encounters-and-clue-board-api`) | active | 2026-12-19 |

## Handoff

**Feature**: structured-monsters
**Where**: build complete — `api-builder` (`20/20` unit suites / `134/134` tests, `4/4` E2E suites / `33/33` tests, `typecheck`/`build`/`eslint`/`prettier` exit `0`) and `ui-builder` (`15/15` Vitest files / `68/68` tests, `typecheck`/`build`/`eslint`/`prettier` exit `0`), ready for `code-judge`
**In progress**: `.specs/features/structured-monsters/checks.md` - uncommitted Stage 2 changes awaiting pre-commit review gate and independent Verifier
**Next step**: Run `the-judge` pre-commit review gate over staged diff (`apps/api`, `apps/web`, `.specs`), commit locally on `APPROVE`, then dispatch fresh independent `spec-verifier` over `924c65e..HEAD`
**Blockers**: none
**Uncommitted**: `.specs/STATE.md`, `.specs/features/structured-monsters/*`, `apps/api/src/monsters/*`, `apps/api/test/monsters.e2e-spec.ts`, `apps/web/app/types/entities.ts`, `apps/web/messages/pt-BR.json`, `apps/web/i18n/messages.test.ts`, `apps/web/app/(protected)/monsters/*`
**Branch**: develop
