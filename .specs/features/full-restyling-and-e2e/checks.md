# Full Restyling & End-to-End Flow checks

Profile: light
Plan: `.specs/features/full-restyling-and-e2e/plan.md`

11 checks in 3 slices · 4 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Shared Investigation Board Shell, Public Routes & Route Consolidation · 8 files · 28 KB · ~7k

**C1** - `EvidenceBoardShell` wraps children inside the dark framed board (`#080709` surface, `#1d1718` frame, corner brackets) with `prefers-reduced-motion: reduce` support and zero horizontal overflow on mobile (AC 1)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run app/components/landing-hero.test.tsx -t "renders the product message"`

**C2** - Public routes `/`, `/spectate/[token]`, and `/not-found` render inside `EvidenceBoardShell` with zero `zinc-*` classes, keep the Ordem Paranormal Community License v1.0 notice visible on `/` and `/spectate/[token]`, and expose only `name`, `description`, and `hasCoverImage` on `/spectate/[token]` (AC 2)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run app/not-found.test.tsx app/spectate/\[token\]/page.test.tsx app/components/landing-hero.test.tsx -t "renders"`

**C3** - Visiting `/jogador` triggers a server redirect to `/characters` and visiting `/mestre` triggers a server redirect to `/campaigns`, while `/mestre/npcs` and `/mestre/npcs/[templateId]` remain intact (AC 3)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run app/\(protected\)/redirects.test.tsx -t "redirects"`

**C4** - `apps/web/app/components/app-ui.tsx` keeps all 20 existing exports backward-compatible (`AD-002`) with `:focus-visible` contrast `>= 3:1` (AC 4)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run app/components/app-ui.test.tsx -t "renders"`

### S2 - Global `zinc-*` Elimination, Clue Style Preservation & Lint Hygiene · 12 files · 96 KB · ~24k

**C5** - Zero non-test `.tsx` files under `apps/web/app/` (including `/items`, `/profile`, `/characters`, `/characters/new`, and `/campaigns/[campaignId]/clues`) contain `zinc-` classes (AC 5)
Proof: `Get-ChildItem -LiteralPath 'apps/web/app' -Recurse -File -Include '*.tsx' | Where-Object { $_.Name -notlike '*.test.*' } | Select-String -Pattern 'zinc-' -List` # empty output

**C6** - `apps/web/app/globals.css` (`AD-003` Clue Style block) remains byte-for-byte unchanged (AC 6)
Proof: `rtk git diff HEAD -- apps/web/app/globals.css` # empty diff

**C7** - `apps/web` global ESLint exits `0` with zero errors and zero newly added `eslint-disable` suppressions, resolving `react-hooks/set-state-in-effect` in `characters/page.tsx`, `characters/new/page.tsx`, and `crud-panel.tsx` (AC 7)
Proof: `Set-Location apps/web; corepack.cmd pnpm@11.8.0 run lint` # exit 0

**C8** - Prettier check on touched files, `typecheck`, full Vitest suite, and `next build` in `apps/web` all exit `0` (AC 8)
Proof: `Set-Location apps/web; corepack.cmd pnpm@11.8.0 run typecheck; corepack.cmd pnpm@11.8.0 run test; corepack.cmd pnpm@11.8.0 run build` # exit 0

### S3 - Full-Flow Cypress E2E Suite & Updated Documentation · 4 files · 28 KB · ~7k

**C9** - `apps/web/cypress/e2e/public-boundary.cy.ts` passes against live local `apps/api` and `apps/web` (AC 9)
Proof: `Set-Location apps/web; corepack.cmd pnpm@11.8.0 exec cypress run --spec cypress/e2e/public-boundary.cy.ts`

**C10** - `apps/web/cypress/e2e/live-tabletop-flow.cy.ts` passes the full authoritative game loop (GM login, campaign creation, structured monster without raw JSON, PC creation, player invite/join, live `Play Session` start, `/r 2d20+5` + secret GM roll, encounter + Monster instance `#1` + initiative + turn + attack, `Text Clue` grant + publish to `Clue Board`, player visibility checks, session end) (AC 10)
Proof: `Set-Location apps/web; corepack.cmd pnpm@11.8.0 exec cypress run --spec cypress/e2e/live-tabletop-flow.cy.ts`

**C11** - `README.md` and `docs/workflows.md` accurately document all delivered Etapas 1–7 features and retain the Ordem Paranormal Community License v1.0 notice without claiming unbuilt 2D maps (AC 11)
Proof: `Select-String -LiteralPath 'README.md','docs/workflows.md' -Pattern 'Ordem Paranormal Community License'` # exit 0

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| Public routes (3) | `/` C2 · `/spectate/[token]` C2 · `/not-found` C2 | - |
| Protected restyled routes (5) | `/characters` C5, C7 · `/characters/new` C5, C7 · `/items` C5, C7 · `/profile` C5 · `/campaigns/[campaignId]/clues` C5, C6 | - |
| Redirected legacy routes (2) | `/jogador` C3 · `/mestre` C3 | - |
| Lint-fixed legacy files (3) | `characters/page.tsx` C7 · `characters/new/page.tsx` C7 · `crud-panel.tsx` C7 | - |
| Cypress E2E specs (2) | `public-boundary.cy.ts` C9 · `live-tabletop-flow.cy.ts` C10 | - |
| Documentation files (2) | `README.md` C11 · `docs/workflows.md` C11 | - |
| `Landing` one-way doors (4) | door 1 C1 · door 2 C4 · door 3 C3 · door 4 C10 | - |

## Swept

Where each unwritten requirement landed. All nine, one line each, every time.

- validation: C10 (structured monster form validation and `/r` command flow in browser E2E)
- failure modes: C2, C9 (`/not-found` and invalid spectator token `404` boundary)
- idempotency: C10 (session start/end lifecycle and clue publish/remove flow)
- authorization: C2, C9, C10 (spectator privacy boundary, GM secret roll and hidden HP isolation from player)
- concurrency: C10 (GM and player interacting across the live `Play Session` flow)
- data lifecycle: C10 (create campaign/monster/PC/clue, grant, publish, end session)
- dependency failure: C9 (spectator API `404` graceful UI fallback)
- state transitions: C3, C10 (route redirects, session idle -> active -> ended, encounter turns)
- observability: C7, C8 (clean ESLint/typecheck/build/Vitest outputs and Cypress pass logs)

## Handoff

Size, with the arithmetic, written after the checks exist and before any code.

Under the budget — single builder (`Bigorna`) executed in 3 clean sequential chunks to prevent output truncation:

- S1 (`evidence-board-shell.tsx`, `evidence-board.css`, `app-ui.tsx`, `(protected)/layout.tsx`, `page.tsx`, `landing-hero.tsx`, `spectate/[token]/page.tsx`, `not-found.tsx`, `jogador/page.tsx`, `mestre/page.tsx`) = ~28 KB (~7k)
- S2 (`characters/page.tsx`, `characters/new/page.tsx`, `items/page.tsx`, `crud-panel.tsx`, `profile/page.tsx`, `campaign-inventory-panel.tsx`, `clues/*.tsx`) = ~96 KB (~24k)
- S3 (`cypress/e2e/live-tabletop-flow.cy.ts`, `README.md`, `docs/workflows.md`) = ~28 KB (~7k)
- Total: ~38k tokens, well under the 150k budget — single builder (`Bigorna`) in 3 sequential chunks
