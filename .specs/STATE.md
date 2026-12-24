# Project state

## Decisions

| ID | Decision | Rationale | Status | Date |
| --- | --- | --- | --- | --- |
| AD-001 | Use semantic Tailwind v4 `@theme inline` pressroom tokens (`--void: #0d0a09`, `--ink: #14100e`, `--dossier: #1f1915`, `--rule: #766758`, `--paper: #f0e7d5`, `--muted: #b5a894`, `--blood: #e55c4f`, `--blood-deep: #8f1d18`, `--blood-hover: #a82720`, `--hazard: #e5b023`, `--hazard-deep: #3a2a07`), `color-scheme: dark`, and zero-network local font stacks (`--font-display`, `--font-sans`, `--font-mono`), retaining `--background`/`--foreground` aliases | Verified WCAG AA contrast (`>= 4.5:1` for text, `>= 3.19:1` for borders/rules) on all dark surfaces with zero external font network requests; shared across Stages 1-7 | active | 2026-12-19 |
| AD-002 | Keep all 16 existing exports in `apps/web/app/components/app-ui.tsx` with backward-compatible signatures and add 4 decoupled tabloid primitives (`StampBadge`, `HazardBanner`, `EditorialMasthead`, `LicenseDisclaimerFooter`) without coupling `useTranslations` inside their props | Preserves existing consumers (`profile/page.tsx`, `crud-panel.tsx`) without edits and allows reuse in both RSC and client components with isolated unit tests across Stages 2-7 | active | 2026-12-19 |
| AD-003 | Render `LicenseDisclaimerFooter` across public (`/`) and protected (`(protected)/layout.tsx`) shells citing the Ordem Paranormal Community License v1.0 (`NOTICE`), and preserve `.clue-editor-content*`, `.clue-document*`, `.clue-document__stamp`, and `@media (max-width: 640px)` in `apps/web/app/globals.css` byte-for-byte | Enforces continuous compliance with Ordem Paranormal Community License v1.0 and prevents dark-theme regressions in `Clue Style` parchment and newspaper readers | active | 2026-12-19 |
| AD-004 | Store canonical `MonsterThreatData` inside existing `monsters.data` JSONB (zero table migration) with strict Zod write validation, `boundedDiceFormula` invariant (`1..10` additive/subtractive terms, `1..60` chars, `NdS` with `1 <= N <= 100` and `2 <= S <= 1000` or flat int `0..10000`), legacy read normalization (`{}` defaults, positive int `raw.hp: N` -> `{ max: N, bloodied: Math.floor(N / 2) }`), and GM-only visibility for `campaign`-scoped monsters (`campaign.ownerUserId === userId`; `404` anti-oracle for players/outsiders/missing IDs) | Eliminates raw JSON monster editing, blocks BOLA leaks of GM-private threat secrets (`fearEnigma`, vulnerabilities, exact HP, abilities), and freezes the validated snapshot shape relied on by Stage 5 (`encounters-and-clue-board-api`) | active | 2026-12-19 |
| AD-005 | Enrich `GET /campaigns/:campaignId` with `viewerRole: 'gm' \| 'player'` and `playSession: { status: 'idle', activeSessionId: null }`, omitting GM-private `npcs` and `spectatorAccess` keys (`undefined`) whenever `viewerRole !== 'gm'`; validate `:campaignId` UUID (`400`) on `GET`/`PATCH`/`DELETE /campaigns/:campaignId` and `GET /campaigns/:campaignId/invitations`, return `204` on `DELETE /campaigns/:campaignId`, and return `404` before `403` on `GET /campaigns/:campaignId/invitations` | Establishes the Campaign Hub summary contract extended by Stage 4 (`play-session-and-dice-api`), blocks leakage of GM-only NPC sheets and spectator status to `Campaign Players`, aligns HTTP status codes with Swagger decorators, and removes the `403` existence oracle on missing/outsider campaigns | active | 2026-12-24 |

## Handoff

**Feature**: sheets-and-campaign-hub
**Where**: complete — `the-judge` Round 2 `APPROVE` (`0` blocker, `0` should-fix, `0` bypass hits; API `20/20` unit / `134/134`, `5/5` E2E / `43/43`; Web `20/20` Vitest / `86/86`; `typecheck`, `eslint`, `prettier`, `build` exit `0`)
**In progress**: none
**Next step**: Start Etapa 4 (`play-session-and-dice-api`) using `tlc-spec-lean` (`profile: light`: `plan.md` + `checks.md`) and `the-judge` as the sole testing & pre-commit review gate
**Blockers**: none
**Uncommitted**: none (committed cleanly)
**Branch**: develop
