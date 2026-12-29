# Full Restyling & End-to-End Flow

## Problem

LoreForge already ships the authoritative backend and the live `/campaigns/[campaignId]/play` workspace, yet visual consistency and end-to-end verification remain incomplete:

- Thirteen `apps/web/app/**` files still use legacy generic `zinc-*` classes (`/not-found`, `/spectate/[token]`, `/jogador`, `/mestre`, `/characters`, `/characters/new`, `/items`, `/profile`, `crud-panel.tsx`, `campaign-inventory-panel.tsx`, and `clues/{clue-editor,clue-image-preview,clue-workspace,granted-clue-reader}.tsx`) instead of the approved **Quadro de Investigação (Mesa de Evidências)** design system (`AD-007`).
- Legacy routes `/jogador` and `/mestre` duplicate navigation already served by `/home`, `/characters`, and `/campaigns`, confusing users about the canonical entry points.
- Three legacy files (`characters/page.tsx`, `characters/new/page.tsx`, and `crud-panel.tsx`) still fail `apps/web` `eslint` due to `react-hooks/set-state-in-effect` errors.
- Only `apps/web/cypress/e2e/public-boundary.cy.ts` exists today; there is no Cypress E2E suite exercising the complete game loop from dev login through campaign creation, structured monster creation, PC attachment, live `Play Session`, dice rolls, encounter/initiative, clue grant, `Clue Board` publish, and session end.
- `README.md` and `docs/workflows.md` still describe planned features as undelivered rather than documenting Etapas 1–7.

When this ships, 100% of `apps/web` shares the **Quadro de Investigação (Mesa de Evidências)** visual system (`AD-007`), `AD-003` (`globals.css` Clue Style rules and Ordem Paranormal Community License v1.0) remains intact, `apps/web` global `lint` exits `0` without suppression hacks, redundant `/jogador` and `/mestre` routes redirect cleanly, and Cypress verifies the full live tabletop loop end-to-end.

## Flow

Reuses existing `apps/api` routes (zero backend changes expected), `apps/web/app/evidence-board.css`, `apps/web/app/components/app-ui.tsx`, `apps/web/app/components/evidence-desk.tsx`, `ClueDocument` (`AD-003`), and `apps/web/cypress.config.ts`.

1. Shared framing component `EvidenceBoardShell` (door 1) wraps public (`/`, `/spectate/[token]`, `/not-found`) and non-`/home`, non-`/play` protected pages with the charcoal/framed **Quadro de Investigação** board (`#080709` surface, `#1d1718` frame, corner brackets, subtle ambient glow that never obscures dense forms).
2. Upgraded `app-ui.tsx` dossier primitives (door 2) preserve all 20 existing exports (`AD-002`) while aligning surfaces, mastheads, stamps, inputs, and buttons to the board aesthetic.
3. Redundant routes `/jogador` and `/mestre` (door 3) issue Next.js server redirects to `/characters` and `/campaigns`, while preserving `/mestre/npcs` and `/mestre/npcs/[templateId]` intact.
4. Remaining screens (exists) replace every legacy neutral Tailwind class with semantic board/dossier tokens and resolve the 3 legacy `react-hooks/set-state-in-effect` lint errors cleanly without adding `eslint-disable` comments.
5. `apps/web/cypress/e2e/live-tabletop-flow.cy.ts` (door 4) runs alongside `public-boundary.cy.ts` (exists) against live local `apps/api` (`NODE_ENV=test`, `loreforge_test`) and `apps/web` (`next start -p 3001`), proving the full authoritative tabletop loop.
6. `README.md` (exists) and `docs/workflows.md` (exists) document the delivered capabilities accurately.

```mermaid
flowchart TD
    PUB["Public routes: /, /spectate/[token], /not-found (exists)"] --> SHELL["EvidenceBoardShell (door 1)"]
    PROT["ProtectedLayout header & main (exists)"] --> SHELL
    HOME["/home (EvidenceDesk, exists)"] --> PROT
    PLAY["/campaigns/[campaignId]/play (exists)"] --> PROT
    SHELL --> UI["app-ui.tsx dossier primitives (door 2)"]
    UI --> LISTS["/campaigns, /characters, /monsters, /items, /mestre/npcs (exists)"]
    UI --> HUB["/campaigns/[campaignId] & /clues (AD-003 ClueDocument, exists)"]
    UI --> FORMS["/characters/new, /[characterId], /edit, /npc/new, /profile (exists)"]
    JOG["/jogador"] -->|server redirect| CHARS["/characters (door 3)"]
    MEST["/mestre"] -->|server redirect| CAMPS["/campaigns (door 3)"]
    E2E["live-tabletop-flow.cy.ts (door 4)"] --> PLAY
```

## Impact

| Front | What changes |
| --- | --- |
| design system | new `EvidenceBoardShell` component and `.evidence-dossier-*` utility classes in `apps/web/app/evidence-board.css`; `apps/web/app/components/app-ui.tsx` updates visuals keeping all 20 exports compatible (`AD-002`) |
| clue styles | `apps/web/app/globals.css` Clue Style block remains byte-for-byte untouched (`AD-003`) |
| routing | `/jogador` redirects to `/characters` and `/mestre` redirects to `/campaigns`; `/mestre/npcs` and `/mestre/npcs/[templateId]` remain untouched routes |
| lint hygiene | `characters/page.tsx`, `characters/new/page.tsx`, and `crud-panel.tsx` fix `react-hooks/set-state-in-effect` errors cleanly without new suppressions |
| verification | new `apps/web/cypress/e2e/live-tabletop-flow.cy.ts` plus unit tests for redirects and restyled public routes; `public-boundary.cy.ts` preserved |
| docs | `README.md`, `docs/workflows.md`, `docs/roadmap.md`, and `.specs/STATE.md` updated to reflect Etapas 1–7 delivered |
| stored data | none - zero `apps/api` or database changes |

## Relations

No new persisted entities or database tables. Client routes reuse existing server-owned entities:

```mermaid
erDiagram
    Campaign ||--o{ CampaignMember : "single GM + <= 9 players"
    Campaign ||--o{ PlaySession : "max 1 active"
    Campaign ||--o{ CampaignClue : "text or image"
    Campaign ||--o{ ClueBoardEntry : "published clues"
    User ||--o{ Monster : "system, user, or campaign scope"
    User ||--o{ Character : "PC or NPC sheet"
```

Read/write boundaries: public `/spectate/[token]` remains strictly limited to `name`, `description`, and `hasCoverImage` with `robots: noindex, nofollow` and `referrer: no-referrer`; private `Image Clues` continue loading through authenticated private API routes only.

## Surface

Only routes, UI components, E2E specs, and documentation changed in Etapa 7 (`apps/web` + docs).

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `PAGE /` | optional `?auth=` query | `EvidenceBoardShell` + `LandingHero` + `LicenseDisclaimerFooter` | `200` |
| `PAGE /spectate/[token]` | `token` param | public campaign dossier card + license notice (no private data) | `200`, `404` |
| `PAGE /not-found` | unmatched route | `EvidenceBoardShell` 404 dossier with link back to `/` | `404` |
| `PAGE /jogador` | authenticated request | server `redirect("/characters")` | `307` |
| `PAGE /mestre` | authenticated request | server `redirect("/campaigns")` | `307` |
| `PAGE /characters` & `/characters/new` | authenticated user | restyled board UI, zero `zinc-*`, zero `set-state-in-effect` errors | `200` |
| `PAGE /items` & `CrudPanel` | authenticated user | restyled board UI, zero `zinc-*`, zero `set-state-in-effect` errors | `200` |
| `PAGE /profile` | authenticated user | restyled board UI, zero `zinc-*` | `200` |
| `PAGE /campaigns/[campaignId]/clues` | authenticated GM | restyled `clue-workspace`/`editor`/`image-preview` keeping `ClueDocument` intact | `200` |
| `E2E cypress/e2e/live-tabletop-flow.cy.ts` | live local API + Web | full loop assertions across login, campaign, monster, PC, live play, dice, encounter, clue grant, board, end | `200`, `201`, `204` |
| `E2E cypress/e2e/public-boundary.cy.ts` | live local API + Web | invalid spectator token returns `404` and mobile boundary message | `200`, `404` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Door 1: Shared `EvidenceBoardShell` framing | Create `apps/web/app/components/evidence-board-shell.tsx` and extend `apps/web/app/evidence-board.css` with `.evidence-dossier-surface`, `.evidence-dossier-header`, `.evidence-pin-accent`, and `.evidence-tape-accent` respecting `prefers-reduced-motion: reduce` and WCAG 2.2 AA contrast; apply in `ProtectedLayout` (excluding `/home` and `/campaigns/[campaignId]/play`) and public pages (`/`, `/spectate/[token]`, `/not-found`) | Copy-pasting the board frame markup into every route — creates drift and duplicates ambient layers |
| Door 2: Backward-compatible `app-ui.tsx` dossier upgrade | Keep all 20 existing exported symbols and prop signatures in `apps/web/app/components/app-ui.tsx` (`AD-002`) while refining surface, border, stamp, and focus styles to match `AD-007` | Renaming or removing existing primitives — breaks existing consumers and Vitest suites unnecessarily |
| Door 3: Server redirects for `/jogador` and `/mestre` | Replace `apps/web/app/(protected)/jogador/page.tsx` with `redirect("/characters")` and `apps/web/app/(protected)/mestre/page.tsx` with `redirect("/campaigns")`, preserving `/mestre/npcs` and `/mestre/npcs/[templateId]` unchanged | Deleting `/jogador` and `/mestre` outright — breaks old bookmarks; keeping full duplicate dashboards — confuses users |
| Door 4: Full-flow Cypress E2E suite | Add `apps/web/cypress/e2e/live-tabletop-flow.cy.ts` driving the live local API (`NODE_ENV=test`, `loreforge_test`) and Web (`next start -p 3001`) while preserving `apps/web/cypress/e2e/public-boundary.cy.ts` unchanged | Relying solely on mocked Vitest tests — leaves real cookie auth, Socket.IO, CORS, and DB persistence untested in a browser |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Shared Investigation Board Shell, Public Routes & Route Consolidation (P1)

All public routes and the protected shell share the **Quadro de Investigação** frame and redundant `/jogador` and `/mestre` routes redirect to their canonical destinations.

**Acceptance Criteria**

1. WHEN rendering `EvidenceBoardShell` THEN the system SHALL wrap children in the dark framed board (`#080709` surface, `#1d1718` frame, corner brackets) with `prefers-reduced-motion: reduce` respected and zero horizontal overflow on mobile viewports.
2. WHEN rendering `/` (`LandingHero`), `/spectate/[token]`, or `/not-found` THEN the system SHALL use `EvidenceBoardShell`, contain zero `zinc-*` classes, display the Ordem Paranormal Community License v1.0 notice on `/` and `/spectate/[token]`, and expose only `name`, `description`, and `hasCoverImage` on `/spectate/[token]`.
3. WHEN an authenticated user visits `/jogador` THEN the system SHALL redirect server-side to `/characters`; WHEN visiting `/mestre` THEN the system SHALL redirect server-side to `/campaigns`, while `/mestre/npcs` and `/mestre/npcs/[templateId]` remain operational.
4. WHEN inspecting `apps/web/app/components/app-ui.tsx` THEN all 20 existing exports SHALL remain backward-compatible (`AD-002`) with `:focus-visible` outlines having `>= 3:1` contrast against dark board surfaces.

**Independent test:** Vitest tests for `landing-hero.test.tsx`, `not-found.test.tsx`, `spectate-page.test.tsx`, and `redirects.test.tsx` (plus `grep` confirming zero `zinc-` hits in public routes).

### S2: Global `zinc-*` Elimination, Clue Style Preservation & Lint Hygiene (P1)

Every remaining `apps/web/app/**` screen adopts the **Quadro de Investigação** palette with zero residual `zinc-*` classes, untouched `globals.css` Clue Styles, and zero `react-hooks/set-state-in-effect` lint errors.

**Acceptance Criteria**

5. WHEN searching non-test `.tsx` files under `apps/web/app/` THEN the system SHALL contain zero matches for `zinc-`.
6. WHEN checking `git diff HEAD -- apps/web/app/globals.css` THEN the diff SHALL be empty, keeping `AD-003` Clue Style parchment and newspaper rules byte-for-byte intact inside `ClueDocument`.
7. WHEN running `corepack.cmd pnpm@11.8.0 run lint` in `apps/web` THEN ESLint SHALL exit `0` with zero errors and zero newly introduced `eslint-disable` suppressions (cleanly resolving `react-hooks/set-state-in-effect` in `characters/page.tsx`, `characters/new/page.tsx`, and `crud-panel.tsx`).
8. WHEN running `prettier --check` on touched files, `typecheck`, `vitest run`, and `next build` in `apps/web` THEN all four commands SHALL exit `0`.

**Independent test:** PowerShell `Select-String -Pattern 'zinc-'` returns empty; `git diff HEAD -- apps/web/app/globals.css` returns empty; `apps/web` `lint`, `typecheck`, `test`, and `build` exit `0`.

### S3: Full-Flow Cypress E2E Suite & Updated Documentation (P1)

End-to-end Cypress tests exercise the complete live tabletop flow in a real browser against `apps/api` and `apps/web`, and documentation reflects all delivered stages.

**Acceptance Criteria**

9. WHEN running `cypress run` against live local `apps/api` (`NODE_ENV=test`, `loreforge_test`) and `apps/web` (`next start -p 3001`) THEN `public-boundary.cy.ts` SHALL pass with zero regressions.
10. WHEN running `cypress/e2e/live-tabletop-flow.cy.ts` THEN Cypress SHALL verify: dev GM login (`GET /auth/bypass?profile=gm`), campaign creation, structured Monster creation (no raw JSON textarea), PC creation and Player invitation/join (`GET /auth/bypass?profile=player`), `Play Session` start, `/r 2d20+5` roll and GM secret roll, encounter start with Monster instance `#1` + initiative + turn advance + attack roll, `Text Clue` grant + publish to `Clue Board`, Player visibility checks (sees published clue, does NOT see GM-only rolls or hidden HP/GM notes), and `Play Session` end.
11. WHEN reviewing `README.md` and `docs/workflows.md` THEN both documents SHALL accurately describe all delivered Etapas 1–7 features (structured monsters, Campaign Hub, live `Play Session` & Ordem 1.3 dice engine, encounters/initiative, shared `Clue Board`, **Quadro de Investigação** UI, Cypress E2E) while retaining the Ordem Paranormal Community License v1.0 notice and zero claims of unbuilt 2D maps.

**Independent test:** Live Cypress run exits `0` for both specs; inspect `README.md` and `docs/workflows.md` diffs.

## Out of scope

| Excluded | Why |
| --- | --- |
| Backend schema or endpoint changes in `apps/api` | All API contracts are complete and committed through `b3c3abd` |
| 2D tactical maps (PixiJS), React Flow corkboards, or audio/video chat | Explicitly excluded in `docs/spec.md` |
| Formatting untouched legacy files globally (`pnpm format`) | Rewrites CRLF to LF across unrelated files |
| Modifying `apps/web/app/globals.css` Clue Style rules | Forbidden by `AD-003` |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Legacy route consolidation | Server `redirect()` from `/jogador` to `/characters` and `/mestre` to `/campaigns` | Keeps old bookmarks working while removing duplicate hub views and preserving `/mestre/npcs` | y |
| Cypress test users | Use existing `NODE_ENV=test` `/auth/bypass?profile=gm` and `?profile=player` endpoints | Reuses built-in test bypass with zero production exposure | y |
| Fixing `react-hooks/set-state-in-effect` | Refactor mount fetches and derived updates cleanly without `eslint-disable` | Satisfies user requirement of zero technical debt while keeping global `lint` exit `0` | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| `EvidenceBoardShell` & `app-ui.tsx` | dark framed board shell, dossier utility classes, 20 backward-compatible exports, WCAG AA focus rings | AC 1, AC 4 |
| Public routes (`/`, `/spectate/[token]`, `/not-found`) | board shell, zero `zinc-*`, license notice, spectator privacy boundary | AC 2 |
| Route redirects (`/jogador`, `/mestre`) | server `redirect()` to `/characters` and `/campaigns`, `/mestre/npcs` preserved | AC 3 |
| Restyled protected screens & lint | zero `zinc-*` in `apps/web/app/**`, untouched `globals.css`, global `lint`/`typecheck`/`test`/`build` exit `0` | AC 5, AC 6, AC 7, AC 8 |
| Cypress E2E (`public-boundary.cy.ts`, `live-tabletop-flow.cy.ts`) | full live tabletop loop and public spectator boundary verified in browser | AC 9, AC 10 |
| Documentation (`README.md`, `docs/workflows.md`) | accurate Etapas 1–7 coverage and license notice | AC 11 |

## Sources

- `docs/roadmap.md` — Etapa 7 (`full-restyling-and-e2e`) deliverables and acceptance criteria
- `.specs/STATE.md` — `AD-002`, `AD-003`, `AD-007`, `AD-008`
- `apps/web/app/components/evidence-desk.tsx` and `apps/web/app/evidence-board.css` — canonical **Quadro de Investigação** design system
- `apps/web/cypress/e2e/public-boundary.cy.ts` — existing public boundary E2E spec
- `CONTEXT.md` — canonical domain terminology
