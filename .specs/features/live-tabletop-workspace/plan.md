# Live Tabletop Workspace

## Problem

Although LoreForge already provides the full authoritative backend for live `Play Sessions`, Ordem Paranormal RPG 1.3 dice rolling, encounters with isolated Monster instances, live `Campaign Clue` delivery alerts, and the shared `Clue Board` (Etapas 4 and 5), players and the `Campaign GM` still have no web workspace to actually play a session:

- `CampaignLaunchpad` (`apps/web/app/(protected)/campaigns/[campaignId]/campaign-launchpad.tsx:28-76`) still renders static `Inativa` / `Aguardando ativação` placeholder cards instead of navigating to a live table or shared `Clue Board`.
- There is no `/campaigns/[campaignId]/play` route, no `socket.io-client` integration, no same-origin token bridge for authenticated WebSocket handshakes, and no automatic reconnection resync in `apps/web`.
- `GrantedClueReader` (`apps/web/app/components/clues/granted-clue-reader.tsx:10-50`) only handles `Text Clues` (`ClueDocument`) and cannot display granted `Image Clues` privately through authenticated API routes.
- There is no live feed for `/r` commands, 1-click sheet rolls, GM secret roll toggles, real-time `PV`/`SAN`/`PE` controls with `< 25%` alerts, encounter/initiative management with Monster instances (`#1`, `#2`), dramatic clue arrival banners, or shared `Clue Board` publishing and removal.

No external support metrics or dates exist in the source docs; evidence comes from direct repository inspection, `docs/roadmap.md` Etapa 6, `docs/spec.md`, and `.specs/STATE.md` (`AD-006`, `AD-007`).

When this ships, a `Campaign GM` and `Campaign Players` run an entire theater-of-the-mind **Ordem Paranormal RPG 1.3** session in `/campaigns/[campaignId]/play` styled in the approved **Quadro de Investigação (Mesa de Evidências)** design system (`AD-007`).

## Flow

Reuses existing `apiFetch` (`apps/web/lib/api-client.ts`), `getBrowserApiUrl` / `getPublicApiUrl` (`apps/web/lib/api-url.ts`), `ClueDocument` (`apps/web/app/components/clues/clue-document.tsx`), `ClueImagePreview` (`apps/web/app/components/clues/clue-image-preview.tsx`), `app-ui.tsx` primitives, `evidence-board.css` (`AD-007`), and all Etapa 4/5 REST and Socket.IO endpoints in `apps/api` without altering backend code or sharing source between apps.

1. `CampaignLaunchpad` (door 4) reads `campaign.playSession.status` and links directly to `/campaigns/[campaignId]/play` and `/campaigns/[campaignId]/play?tab=clue-board`.
2. `PlaySessionPage` (door 2) hydrates campaign hub metadata, active/latest `Play Session`, paginated feed, authorized character/NPC sheets, encounter state, and `Clue Board` entries via `apiFetch` (exists).
3. `createPlaySessionSocket` (door 1) obtains a short-lived access token from the same-origin `GET /api/play-session-token` route handler (reads HttpOnly `lf_access` cookie, returns `Cache-Control: no-store`, never stores in Web Storage), connects to `${getSocketApiUrl()}/play-sessions` with `reconnection: true`, emits `session:join`, listens for all lifecycle/feed/state/encounter/clue/revocation events, and triggers full HTTP resync after temporary disconnects.
4. Workspace panels (door 2) render the board header/presence, chronological dice/chat feed (`/r` parser command + GM-only secret toggle), 1-click sheet rolls with live `PV`/`SAN`/`PE` (`< 25%` alerts), encounter/initiative tracker (player-safe filtered view vs GM monster-instance & attack controls), and pinned `Clue Board`.
5. `PlayClueDialog` (door 3) and `GrantedClueReader` (updated, door 3) open both `Text Clues` (`ClueDocument`) and `Image Clues` (`ClueImagePreview` via private API URLs) inside a native `<dialog>` using `showModal()`, `aria-labelledby`, and `overscroll-behavior: contain`.

```mermaid
flowchart TD
    HUB["CampaignLaunchpad (door 4)"] --> PAGE["/campaigns/[campaignId]/play (door 2)"]
    PAGE --> HOOK["usePlaySession (door 2)"]
    HOOK --> API["apiFetch -> Etapa 4/5 REST API (exists)"]
    HOOK --> TOKEN["GET /api/play-session-token (door 1)"]
    HOOK --> SOCK["createPlaySessionSocket -> /play-sessions (door 1)"]
    PAGE --> HDR["PlaySessionHeader + Presence (door 2)"]
    PAGE --> FEED["PlayFeedPanel (/r + Secret GM, door 2)"]
    PAGE --> SHEET["PlaySheetPanel (PV/SAN/PE + Rituals + Inventory, door 2)"]
    PAGE --> ENC["PlayEncounterPanel (Initiative + Instances, door 2)"]
    PAGE --> BOARD["PlayClueBoardPanel (door 2)"]
    PAGE --> DLG["PlayClueDialog native dialog (door 3)"]
    INV["GrantedClueReader (door 3)"] --> DLG
```

## Impact

| Front | What changes |
| --- | --- |
| domain | new UI workspace: `Live Tabletop Workspace` at `/campaigns/[campaignId]/play` orchestrating `Play Session`, `Session Feed Entry`, `Campaign State`, `Session Encounter`, `Monster Instance`, and `Clue Board`, lives in `apps/web/app/(protected)/campaigns/[campaignId]/play/` |
| domain | existing component: `CampaignLaunchpad` replaces static idle cards with active/idle links to `/campaigns/[campaignId]/play` and `/campaigns/[campaignId]/play?tab=clue-board` |
| domain | existing component: `GrantedClueReader` widens from text-only to discriminated `text` or `image` rendering via `ClueDocument` and `ClueImagePreview` |
| auth boundary | new same-origin Next.js route handler `GET /api/play-session-token` returning `{ token }` solely from the HttpOnly `lf_access` cookie with `Cache-Control: no-store` and `Vary: Cookie` |
| styling | `apps/web/app/evidence-board.css` adds `dialog:modal` and `dialog::backdrop` scroll containment plus restrained live-board layout rules; `apps/web/app/globals.css` Clue Style rules remain untouched (`AD-003`) |
| stored data | none - `apps/web` consumes Etapa 4/5 APIs; zero database or `apps/api` changes |

## Relations

Client-side projection over existing server-owned entities:

```mermaid
erDiagram
    CampaignHubDetail ||--o| PlaySession : "active or idle"
    PlaySession ||--o{ SessionFeedEntry : "chronological sequence"
    PlaySession ||--o| SessionEncounter : "optional active combat"
    SessionEncounter ||--o{ EncounterCombatant : "sorted by initiative DESC"
    CampaignHubDetail ||--o{ ClueBoardEntry : "shared published clues"
    CampaignHubDetail ||--o{ ClueAlert : "targeted clue:granted / clue:reclaimed"
```

Read/write boundaries: `apps/web` never persists authoritative dice rolls, encounter state, or access tokens locally; all mutations go through `apiFetch` to `apps/api`. No database schema changes.

## Surface

Only routes and client contracts this feature adds or changes in `apps/web`.

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `GET /api/play-session-token` | HttpOnly `lf_access` cookie | `{ token: string }` with `Cache-Control: no-store`, `Vary: Cookie` | `200`, `401` |
| `PAGE /campaigns/[campaignId]/play` | `campaignId` param, optional `?tab=` (`feed` · `sheet` · `encounter` · `clue-board`) | live `Quadro de Investigação` tabletop workspace | `200`, `401`, `404` |
| `PAGE /campaigns/[campaignId]` | existing campaign hub | `CampaignLaunchpad` wired to `/play` and `/play?tab=clue-board` | `200`, `401`, `404` |
| `PAGE /characters/[characterId]/clues/[clueId]` | existing granted clue reader | renders `Text Clue` (`ClueDocument`) or `Image Clue` (`ClueImagePreview`) | `200`, `404` |
| `WS /play-sessions` (client) | token via `GET /api/play-session-token`, emits `session:join` / `session:leave` | handles `session:started` · `session:ended` · `session:presence` · `session:feed-entry` · `campaign:state-updated` · `encounter:updated` · `clue:granted` · `clue:reclaimed` · `clue-board:updated` · `session:revoked` | `101`, `401`, `404` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Door 1: Same-origin WS token bridge & `socket.io-client` adapter | Add `socket.io-client` to `apps/web`; create `apps/web/app/api/play-session-token/route.ts` returning `200 { token }` with `Cache-Control: no-store` and `Vary: Cookie` (or `401` when `lf_access` cookie is missing); add `getSocketApiUrl()` in `apps/web/lib/api-url.ts` targeting the direct API origin (without `/api/backend` proxy); wrap connection in `apps/web/lib/play-session-socket.ts` with `auth` callback refreshing token per connect/reconnect and zero `localStorage`/`sessionStorage` usage | Proxying WebSocket upgrades through Next.js App Router route handlers — Next.js route handlers do not support WebSocket upgrade hijacking; storing JWT in `localStorage` — exposes credentials to XSS |
| Door 2: `/campaigns/[campaignId]/play` modular workspace route | Route `apps/web/app/(protected)/campaigns/[campaignId]/play/page.tsx` backed by `play-workspace-types.ts`, `use-play-session.ts`, `play-session-header.tsx`, `play-feed-panel.tsx`, `play-sheet-panel.tsx`, `play-encounter-panel.tsx`, `play-clue-board-panel.tsx`, and `play-clue-dialog.tsx` styled via `AD-007` (`evidence-board.css` + `app-ui.tsx`) with desktop multi-column board and mobile tabbed view (`Feed`, `Ficha`, `Combate`, `Quadro`) | Cramming live play inside `/campaigns/[campaignId]` hub or `/characters/[characterId]` — violates Stage 3 Hub separation and overloads mobile viewports |
| Door 3: Native `<dialog>` Clue Reader for Text & Image Clues | `PlayClueDialog` renders a native `<dialog>` opened with `showModal()`, named via `aria-labelledby`, styled with `overscroll-behavior: contain` on `dialog:modal` and `dialog::backdrop` (zero manual focus trap, zero redundant `role="dialog"`/`aria-modal`); `GrantedClueReader` and `PlayClueDialog` render both `kind: "text"` (`ClueDocument`) and `kind: "image"` (`ClueImagePreview` pointing to authenticated private API URLs) | Custom `div` modal overlay with manual focus trap or public R2 URLs — duplicates native `<dialog>` accessibility bugs and violates private `Image Clue` boundary |
| Door 4: `CampaignLaunchpad` live navigation contract | Update `apps/web/app/(protected)/campaigns/[campaignId]/campaign-launchpad.tsx` so `playSession.status === "active"` shows active stamp and `Entrar na sessão` link to `/campaigns/${campaign.id}/play`, `idle` shows `Abrir mesa ao vivo` / `Iniciar sessão` link to `/campaigns/${campaign.id}/play`, and the `Clue Board` card links to `/campaigns/${campaign.id}/play?tab=clue-board` | Keeping dead placeholder cards — blocks users from discovering the live tabletop workspace from the Campaign Hub |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Session Connection, Presence, Lifecycle & Reconnection (P1)

Participants join the live `Play Session` over Socket.IO using the HttpOnly session cookie bridge, see online presence, recover automatically after disconnects, and the `Campaign GM` starts/ends sessions safely.

**Acceptance Criteria**

1. WHEN `GET /api/play-session-token` receives a request with an `lf_access` cookie THEN the system SHALL return `200` with `{ token }` and headers `Cache-Control: no-store` and `Vary: Cookie`; IF the cookie is absent THEN the system SHALL return `401` without a token.
2. WHEN an authenticated `Campaign GM` or `Campaign Player` opens `/campaigns/[campaignId]/play` THEN the system SHALL fetch campaign/session/feed/encounter/clue-board data via `apiFetch`, connect via `createPlaySessionSocket` using `GET /api/play-session-token` (never writing tokens to `localStorage`/`sessionStorage`), emit `session:join`, and render online participant presence in `PlaySessionHeader`.
3. WHEN the Socket.IO connection drops and reconnects THEN the system SHALL display a reconnecting status notice in the centralized `aria-live="polite"` region, emit `session:join` again, and reload feed, encounter, campaign state, and `Clue Board` data so missed updates are restored.
4. WHEN a `Campaign GM` clicks start session on an idle campaign THEN the system SHALL call `POST /campaigns/:campaignId/play-sessions` and transition to `active` upon response or `session:started`; WHEN ending an active session THEN the system SHALL ask confirmation in a native `<dialog>` before calling `POST .../end` and preserve the historical feed on `ended`.
5. IF a `Campaign Player` views `/campaigns/[campaignId]/play` THEN the system SHALL NOT render GM start/end session buttons; WHEN `session:revoked` arrives THEN the system SHALL display an alert notice (`role="alert"`) explaining the disconnection and stop automatic reconnect loops.
6. WHEN viewing `CampaignLaunchpad` on `/campaigns/[campaignId]` THEN the system SHALL display active/idle status and navigate to `/campaigns/${campaign.id}/play` and `/campaigns/${campaign.id}/play?tab=clue-board`.

**Independent test:** Run `apps/web/app/api/play-session-token/route.test.ts` and `apps/web/app/(protected)/campaigns/[campaignId]/play/page.test.tsx` (plus updated hub `page.test.tsx`) asserting `200`/`401` token headers, presence rendering, reconnect resync, GM start/end dialog, player button exclusion, `session:revoked` handling, and launchpad links.

### S2: Session Feed, `/r` Commands, 1-Click Rolls & GM Secret Toggle (P1)

Participants chat, execute `/r` formulas, see detailed dice breakdowns (kept vs dropped, criticals, attack damage), paginate older history, and only the `Campaign GM` can toggle secret `gm-only` rolls.

**Acceptance Criteria**

7. WHEN a user submits `/r 2d8+4` in the feed command bar THEN the system SHALL send `POST /campaigns/:campaignId/play-sessions/:sessionId/rolls` with `mode: "formula"` and `formula: "2d8+4"`; WHEN submitting plain text THEN the system SHALL send `POST .../chat` with `message`; IF the API returns `400`/`409` THEN the system SHALL display the Portuguese error message inline via `role="alert"`.
8. WHEN rendering a `dice-roll` entry in `PlayFeedPanel` THEN the system SHALL display actor name, timestamp, total, every individual die distinguishing kept vs dropped results, training bonus/flat modifier, a critical stamp when `isCritical` is true, and damage breakdown when `roll.damage` is present.
9. WHEN the user clicks to load older history THEN the system SHALL call `GET .../feed?beforeSequence=<cursor>` and prepend older entries without duplicating existing `sequence` IDs.
10. IF the authenticated user has `viewerRole === "gm"` THEN `PlayFeedPanel` SHALL expose the secret `Rolagem secreta (GM)` toggle sending `visibility: "gm-only"` and render a classified GM-only seal on `gm-only` entries; IF `viewerRole === "player"` THEN the secret toggle SHALL NOT be rendered.
11. WHEN a `session:feed-entry` WebSocket event arrives THEN the system SHALL append it once (deduplicating by `id`/`sequence`) in chronological order.

**Independent test:** Vitest/RTL tests in `play/page.test.tsx` verifying `/r` vs plain chat POST payloads, kept/dropped dice & critical rendering, `beforeSequence` pagination dedup, GM secret toggle visibility and `gm-only` payload, and real-time `session:feed-entry` dedup.

### S3: Live `Campaign State`, Rituals, Inventory & 1-Click Sheet Rolls (P1)

Players and the GM control live `PV`/`SAN`/`PE`, conditions, temporary effects, rituals, and inspect inventory/granted clues directly beside the feed, with `< 25%` high-contrast warnings and real-time sync.

**Acceptance Criteria**

12. WHEN a user clicks an attribute or skill roll button in `PlaySheetPanel` THEN the system SHALL send `POST .../rolls` with `mode: "attribute"` or `"skill"`, the active `characterId`, and any selected `bonusDice`, `penaltyDice`, and `flatModifier`.
13. WHEN a user adjusts `PV`, `SAN`, or `PE` (stepper/input) or updates conditions/temporary effects THEN the system SHALL call `PATCH /characters/:characterId/campaign-state`, update state on `campaign:state-updated` events, and render high-contrast warning visuals whenever `current / max < 0.25` (or critical at `0`).
14. WHEN a `Campaign Player` manages `Campaign Rituals` in `PlaySheetPanel` THEN the system SHALL call `PUT`/`DELETE /characters/:characterId/campaign-state/rituals/:slug` and reflect updates immediately; WHEN viewing granted clues in `Campaign Inventory` THEN the user SHALL be able to open each clue in `PlayClueDialog` or publish it to the `Clue Board` when active holder.
15. WHEN a `Campaign GM` opens `PlaySheetPanel` THEN the system SHALL allow switching between attached active PCs and threat NPCs, inspecting GM-private notes and inventories without leaking them to players, and delivering a `Campaign Clue` (`PUT .../custody` `deliver`).

**Independent test:** Vitest/RTL tests in `play/page.test.tsx` verifying 1-click attribute/skill roll requests, `< 25%` warning state, `campaign:state-updated` live sync, ritual add/remove calls, and GM sheet switching/clue delivery.

### S4: Encounter Tracker, Isolated Monster Instances & Player-Safe View (P1)

The `Campaign GM` manages combat encounters, multiple Monster instances (`#1`, `#2`), initiative order, round/turn cycling, and threat attack rolls, while `Campaign Players` see only safe player-filtered projections.

**Acceptance Criteria**

16. WHEN a `Campaign GM` manages an encounter in `PlayEncounterPanel` THEN the system SHALL expose controls to start/clear the encounter, add `pc`, threat `npc`, or `monster-instance` combatants (including spawning multiple independent instances of the same Monster), roll initiative, advance/rewind turn (`direction: "next" | "previous"`), edit HP/conditions/`isHpVisibleToPlayers`, and remove combatants.
17. WHEN a `Campaign GM` clicks an attack button on a `monster-instance` or threat `npc` combatant THEN the system SHALL call `POST .../encounter/combatants/:combatantId/attack` with `attackId` and the chosen `visibility` (`table` or `gm-only`).
18. WHEN a `Campaign Player` views `PlayEncounterPanel` THEN the system SHALL display `round`, active turn highlight, initiative order, conditions, and player-visible HP (`currentHp / maxHp` only when non-null); WHEN `currentHp` is `null` the UI SHALL display hidden status (`Oculto`) and SHALL NOT render GM mutation controls, `gmNotes`, `abilities`, `fearEnigma`, `resistances`, `vulnerabilities`, or `attacks`.
19. WHEN `encounter:updated` arrives over Socket.IO (including `null` when cleared) THEN `PlayEncounterPanel` SHALL replace its displayed encounter immediately.

**Independent test:** Vitest/RTL tests in `play/page.test.tsx` verifying GM encounter creation, spawning two Monster instances, initiative roll, turn cycling, attack roll (public and `gm-only`), player hidden-HP rendering without private fields/controls, and `encounter:updated` updates.

### S5: Live Clue Alerts, Private Text/Image Reader & Shared `Clue Board` (P1)

Players receive dramatic real-time clue alerts, read both Text and Image Clues privately inside an accessible native `<dialog>`, and authorized users publish/remove clues on the shared `Clue Board`.

**Acceptance Criteria**

20. WHEN `clue:granted` arrives over Socket.IO THEN the workspace SHALL display a dramatic arrival banner announcing the clue title (never exposing `gmLabel` or custody trail) with an `Abrir pista` button that opens `PlayClueDialog`; WHEN `clue:reclaimed` arrives THEN the workspace SHALL notify the user and refresh granted inventory clues (closing the reader if that clue is open).
21. WHEN opening a clue in `PlayClueDialog` or `GrantedClueReader` THEN the system SHALL use a native `<dialog>` (`showModal()`, `aria-labelledby`, `Esc` dismissal, `overscroll-behavior: contain`) and render `Text Clues` via `ClueDocument` and `Image Clues` via `ClueImagePreview` pointing to authenticated private API URLs (`/characters/:id/inventory/clues/:clueId/image` or `/campaigns/:id/clue-board/:clueId/image`).
22. WHEN rendering `PlayClueBoardPanel` THEN the system SHALL list published clues without `gmLabel`, `privateNotes`, or custody history; WHEN the `Campaign GM` or an active `Clue Grant` holder publishes or removes a clue THEN the system SHALL call `POST`/`DELETE /campaigns/:campaignId/clue-board*` and update on `clue-board:updated` events.
23. WHEN viewing on narrow mobile viewports THEN the workspace SHALL provide accessible tabbed navigation (`Feed`, `Ficha`, `Combate`, `Quadro`) respecting `aria-pressed` / tab semantics, keyboard navigation, `:focus-visible`, `prefers-reduced-motion: reduce`, and **Quadro de Investigação** styling (`AD-007`).

**Independent test:** Vitest/RTL tests in `play/page.test.tsx` verifying `clue:granted` banner + native `<dialog>` open for both Text and Image Clues, `clue:reclaimed` refresh/close, `Clue Board` publish/remove/realtime sync without `gmLabel`, and mobile tab navigation + reduced-motion/accessibility assertions.

## Out of scope

| Excluded | Why |
| --- | --- |
| Changes to `apps/api` or database schema | Delivered and committed in Etapas 4 (`e34b78b`) and 5 (`8fe3439`) |
| 2D tactical map, grid, tokens, fog of war (PixiJS), or React Flow corkboard | Explicitly excluded by `docs/spec.md` |
| Restyling unrelated pages (`/characters`, `/items`, `/profile`, `/spectate`, `/campaigns`, `/clues`) | Scheduled for Etapa 7 (`full-restyling-and-e2e`) |
| Full Cypress E2E suite across the entire game loop | Scheduled for Etapa 7 (`full-restyling-and-e2e`) |
| Audio/video chat, WebRTC, or soundboards | Out of scope per `docs/spec.md` |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| WebSocket authentication with HttpOnly `lf_access` cookie in split-origin deployments | Add same-origin `GET /api/play-session-token` route handler returning `{ token }` with `Cache-Control: no-store` and `Vary: Cookie`, passed to Socket.IO `auth` callback connecting directly to `NEXT_PUBLIC_API_URL` | Works in both same-origin and split-origin setups (where `lf_access` lives on the frontend host) without exposing tokens in Web Storage or hacking Next.js WS proxies | y |
| Initial tab query parameter | Support `?tab=clue-board` (and `feed` · `sheet` · `encounter`) when landing from `CampaignLaunchpad`, defaulting to `feed` on mobile | Gives direct navigation to the shared `Clue Board` from `/campaigns/[campaignId]` while keeping all panels visible side-by-side on desktop | y |
| Low resource threshold | Flag `< 25%` (`current / max < 0.25`) as `Crítico` / `Baixo` high-contrast warning; `0` as `Crítico` | Matches `docs/spec.md` Story 21 verbatim | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| Route `GET /api/play-session-token` | `200 { token }` + `no-store` / `Vary: Cookie`, `401` when missing cookie | AC 1 |
| Page `/campaigns/[campaignId]/play` | hydration, presence, reconnect resync, GM vs Player controls, `session:revoked`, mobile tabs, `AD-007` styling | AC 2, AC 3, AC 4, AC 5, AC 23 |
| Component `CampaignLaunchpad` | active/idle session badge and links to `/play` and `/play?tab=clue-board` | AC 6 |
| Feed & Rolls `PlayFeedPanel` | `/r` vs chat payloads, dice kept/dropped/critical/damage display, `beforeSequence` pagination, GM-only secret toggle | AC 7, AC 8, AC 9, AC 10, AC 11 |
| Sheet & State `PlaySheetPanel` | 1-click rolls, `< 25%` alerts, live state sync, rituals, inventory clue open/publish, GM sheet switch/clue deliver | AC 12, AC 13, AC 14, AC 15 |
| Encounter `PlayEncounterPanel` | GM CRUD/instances/initiative/turns/attacks, player hidden HP & stripped fields, `encounter:updated` | AC 16, AC 17, AC 18, AC 19 |
| Clues & Board `PlayClueDialog`, `GrantedClueReader`, `PlayClueBoardPanel` | `clue:granted` banner, `clue:reclaimed`, native `<dialog>`, Text + private Image rendering, board publish/remove/secrecy | AC 20, AC 21, AC 22 |

## Sources

- `docs/roadmap.md` — Etapa 6 (`live-tabletop-workspace`) deliverables and acceptance criteria
- `docs/spec.md` — live `Play Session` workspace, dice feed, `Campaign State`, encounter tracker, clue alerts, `Clue Board`, and **Quadro de Investigação** design system
- `.specs/STATE.md` — `AD-003` (Clue Styles & License), `AD-006` (Play Session WS contract), `AD-007` (Investigation Board design system)
- `CONTEXT.md` — canonical domain vocabulary
