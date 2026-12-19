# Project state

## Decisions

| ID | Decision | Rationale | Status | Date |
| --- | --- | --- | --- | --- |
| AD-001 | Use semantic Tailwind v4 `@theme inline` pressroom tokens (`--void: #0d0a09`, `--ink: #14100e`, `--dossier: #1f1915`, `--rule: #766758`, `--paper: #f0e7d5`, `--muted: #b5a894`, `--blood: #e55c4f`, `--blood-deep: #8f1d18`, `--blood-hover: #a82720`, `--hazard: #e5b023`, `--hazard-deep: #3a2a07`), `color-scheme: dark`, and zero-network local font stacks (`--font-display`, `--font-sans`, `--font-mono`), retaining `--background`/`--foreground` aliases | Verified WCAG AA contrast (`>= 4.5:1` for text, `>= 3.19:1` for borders/rules) on all dark surfaces with zero external font network requests; shared across Stages 1-7 | active | 2026-12-19 |
| AD-002 | Keep all 16 existing exports in `apps/web/app/components/app-ui.tsx` with backward-compatible signatures and add 4 decoupled tabloid primitives (`StampBadge`, `HazardBanner`, `EditorialMasthead`, `LicenseDisclaimerFooter`) without coupling `useTranslations` inside their props | Preserves existing consumers (`profile/page.tsx`, `crud-panel.tsx`) without edits and allows reuse in both RSC and client components with isolated unit tests across Stages 2-7 | active | 2026-12-19 |
| AD-003 | Render `LicenseDisclaimerFooter` across public (`/`) and protected (`(protected)/layout.tsx`) shells citing the Ordem Paranormal Community License v1.0 (`NOTICE`), and preserve `.clue-editor-content*`, `.clue-document*`, `.clue-document__stamp`, and `@media (max-width: 640px)` in `apps/web/app/globals.css` byte-for-byte | Enforces continuous compliance with Ordem Paranormal Community License v1.0 and prevents dark-theme regressions in `Clue Style` parchment and newspaper readers | active | 2026-12-19 |

## Handoff

**Feature**: tabloid-design-system
**Where**: complete — implementation committed at `30c4ee0`, `code-judge` Round 2 `APPROVE` (0 blocker, 0 should-fix), independent `spec-verifier` `PASS` (26/26 checks proven, 14/14 coverage sets recomputed, 5/5 mutants killed, `validate_verification.py --strict` exit 0)
**In progress**: none
**Next step**: Start Etapa 2 (`structured-monsters`) via `tlc-spec-lean` (`plan.md` -> `checks.md` -> build -> `code-judge` -> commit -> independent `spec-verifier`)
**Blockers**: none
**Uncommitted**: `.specs/features/tabloid-design-system/verification.md`, `.specs/features/tabloid-design-system/checks.md`, `.specs/STATE.md`, `docs/roadmap.md` (awaiting docs closeout commit)
**Branch**: develop
