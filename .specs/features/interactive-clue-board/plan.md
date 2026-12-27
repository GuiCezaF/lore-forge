# Interactive Clue Board

## Problem

LoreForge's current `Clue Board` inside the live `Play Session` workspace renders as a cramped vertical list inside a corner panel of the session grid, with no shared spatial canvas, no collaborative annotations, no visual connection threads, and no unread activity indicator in the header:

- Players and the `Campaign GM` cannot pin `Campaign Clues` onto a shared 2D chalkboard surface or arrange evidence spatially across sessions.
- Players cannot stick concise Post-it annotations or customize Post-it/thread colors to track hypotheses, elements, suspects, or open questions.
- Players cannot connect board items (`clue ↔ clue`, `clue ↔ note`, `note ↔ note`) with curved SVG yarn threads and optional short labels.
- Revoking or unpinning a `Campaign Clue` currently only removes the entry row; the board needs transactional cleanup that cuts threads attached to that clue while preserving all Post-its.

Evidence comes directly from `.specs/interactive-clue-board-spec.md`, `apps/api/src/campaign-clues/clue-board.service.ts`, and `apps/web/app/(protected)/campaigns/[campaignId]/play/play-clue-board-panel.tsx`.

When this ships, any `Campaign Player` or the `Campaign GM` can open a near-fullscreen collaborative Investigation Chalkboard modal (*Lousa*), drag pinned clues and Post-its at 60fps, tie color-coded labeled SVG threads, customize `#RRGGBB` colors, inspect full `Clue Style` documents or private `Image Clues`, and collaborate live across sessions with strict authorization and revocation cascades.

## Flow

Reuses `JwtAuthGuard`, `PlaySessionRealtimeService` (`@Global()` room `campaign:${id}`), `CampaignClueImageAssetsService`, `clue-board-cascade.ts`, `PlayClueDialog`, `ClueDocument`, and `ClueImagePreview` instead of introducing third-party canvas packages or duplicating auth/media logic.

1. `ClueBoardController` (door 4) validates UUID params (`400`), enforces `JwtAuthGuard` (exists), and routes snapshot, clue pin/move/unpin, Post-it CRUD, connection CRUD, and GM clear requests to `ClueBoardService` (door 1, door 2, door 3).
2. `ClueBoardService` validates strict `#rrggbb` colors, bounded coordinates (`[-5000, 5000]`), text/label caps, per-campaign resource limits (`150` Post-its, `300` threads), membership anti-oracle (`404` before `403`), and authorship/grant permissions in PostgreSQL (door 1, door 2).
3. `ClueBoardService` and existing revocation cascades (`ClueCustodyService`, `CampaignCluesService`, `CampaignCharactersService`, `CampaignsService`) rely on `ON DELETE CASCADE` foreign keys from `clue_board_connections` to `clue_board_entries` and `clue_board_notes` so unpinning/revoking a clue cuts only its attached threads inside the same transaction while preserving all Post-its (door 2).
4. After each committed board mutation, `PlaySessionRealtimeService.emitClueBoardUpdated` (door 3) broadcasts `{ campaignId, action, actorUserId, ... }` to `campaign:${id}`, triggering connected clients to resync the board snapshot and highlight the unread indicator on closed modals (excluding the actor's own mutations).
5. In the existing `apps/web` play workspace, `usePlaySession` hydrates `ClueBoardSnapshot`, auto-opens `ClueBoardModal` when `?tab=clue-board`, renders `PlaySessionHeader` counters/unread pulse + compact `PlayClueBoardPanel` quick-launch card, and drives the zero-dependency HTML+SVG chalkboard canvas (pan, zoom, Fit All, drag, pushpin linking, color pickers, and layered `PlayClueDialog` inspection).

```mermaid
flowchart TD
    UI["PlaySessionHeader / PlayClueBoardPanel / ClueBoardModal (exists)"] --> HOOK["usePlaySession (exists)"]
    HOOK --> CBC["ClueBoardController (door 4)"]
    CBC --> CBS["ClueBoardService (door 1, 2)"]
    CBS --> VAL["validation helpers (door 1)"]
    CBS --> DB["PostgreSQL: clue_board_entries / notes / connections (door 1, 2)"]
    CBS --> IMG["CampaignClueImageAssetsService (exists)"]
    CBS --> RT["PlaySessionRealtimeService (door 3)"]
    REV["ClueCustody / Clues / Characters / Campaigns (exists)"] --> DB
    REV --> RT
    RT -.->|"clue-board:updated"| HOOK
```

## Impact

| Front | What changes |
| --- | --- |
| domain | existing term: `Clue Board` - evolves from a flat list of published `Campaign Clues` into a campaign-persistent 2D chalkboard snapshot containing pinned clues with `(x, y)` coordinates, collaborative Post-it notes, and undirected labeled SVG threads |
| domain | new term: `Board Post-it Note` - concise campaign-scoped plain-text annotation (`1..300` chars) with custom `#rrggbb` paper/text colors, coordinates, and author/GM edit-delete rules |
| domain | new term: `Board Connection` - undirected curved investigation thread linking two distinct board nodes (`clue` or `note`) with optional short label (`1..60` chars) and custom `#rrggbb` thread/label colors |
| stored data | additive migration `apps/api/drizzle/0017_interactive_clue_board.sql` extending `clue_board_entries` (`position_x`, `position_y`, `updated_at`) and adding `clue_board_notes` and `clue_board_connections`; zero destructive changes |

## Relations

```mermaid
erDiagram
    campaigns ||--o{ clue_board_entries : "pins clues (door 1)"
    campaigns ||--o{ clue_board_notes : "stores Post-its (door 1)"
    campaigns ||--o{ clue_board_connections : "stores threads (door 2)"
    campaign_clues ||--o| clue_board_entries : "pinned at most once per campaign"
    users ||--o{ clue_board_notes : "authors"
    clue_board_entries ||--o{ clue_board_connections : "cascades attached threads on delete (door 2)"
    clue_board_notes ||--o{ clue_board_connections : "cascades attached threads on delete (door 2)"
```

One-way constraints: check bounds `[-5000, 5000]` on coordinates (door 1); strict `#rrggbb` color checks on notes and connections (door 1, door 2); unique `(campaign_id, pair_key)` preventing duplicate undirected threads (door 2); check prohibiting self-loops and enforcing exact typed endpoint FK (door 2); `ON DELETE CASCADE` on endpoint FKs so revoking a clue removes its threads without deleting Post-its (door 2). No columns and no types here.

## Surface

Only routes and WebSocket events this feature adds or whose signature changes.

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `GET /campaigns/:campaignId/clue-board` | `campaignId` (UUID) | `ClueBoardSnapshotDto` (`clues`, `notes`, `connections`) | `200`, `400`, `401`, `404` |
| `POST /campaigns/:campaignId/clue-board` | `clueId` (UUID), optional `positionX` · `positionY` | `ClueBoardEntryDto` | `201`, `400`, `401`, `403`, `404`, `409` |
| `PATCH /campaigns/:campaignId/clue-board/:clueId/position` | `positionX`, `positionY` | `ClueBoardEntryDto` | `200`, `400`, `401`, `404` |
| `DELETE /campaigns/:campaignId/clue-board/:clueId` | `campaignId`, `clueId` (UUID) | empty body | `204`, `400`, `401`, `403`, `404` |
| `POST /campaigns/:campaignId/clue-board/notes` | `text`, optional `paperColor` · `textColor` · `positionX` · `positionY` | `ClueBoardNoteDto` | `201`, `400`, `401`, `404`, `409` |
| `PATCH /campaigns/:campaignId/clue-board/notes/:noteId` | optional `text` · `paperColor` · `textColor` · `positionX` · `positionY` | `ClueBoardNoteDto` | `200`, `400`, `401`, `403`, `404` |
| `DELETE /campaigns/:campaignId/clue-board/notes/:noteId` | `campaignId`, `noteId` (UUID) | empty body | `204`, `400`, `401`, `403`, `404` |
| `POST /campaigns/:campaignId/clue-board/connections` | `source`, `target`, optional `label` · `threadColor` · `labelTextColor` | `ClueBoardConnectionDto` | `201`, `400`, `401`, `404`, `409` |
| `PATCH /campaigns/:campaignId/clue-board/connections/:connectionId` | optional `label` · `threadColor` · `labelTextColor` | `ClueBoardConnectionDto` | `200`, `400`, `401`, `404` |
| `DELETE /campaigns/:campaignId/clue-board/connections/:connectionId` | `campaignId`, `connectionId` (UUID) | empty body | `204`, `400`, `401`, `404` |
| `POST /campaigns/:campaignId/clue-board/clear` | `scope` (`notes-and-connections` · `connections-only`) | `ClueBoardSnapshotDto` | `200`, `400`, `401`, `403`, `404` |
| `GET /campaigns/:campaignId/clue-board/:clueId/image` | `campaignId`, `clueId` (UUID), optional `If-None-Match` | private binary image (`Cache-Control: private, no-cache`) | `200`, `304`, `400`, `401`, `404` |
| `WS /play-sessions` | existing JWT auth | expands `clue-board:updated` with `action`, `actorUserId`, optional node IDs | `101`, `401`, `404` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Door 1: Board node coordinates & Post-it persistence | Migration `apps/api/drizzle/0017_interactive_clue_board.sql` adding `position_x`/`position_y`/`updated_at` (`CHECK -5000..5000`) to `clue_board_entries` and creating `clue_board_notes` (`text` `1..300`, `paper_color`/`text_color` `~ '^#[0-9a-f]{6}$'`, `author_role IN ('gm', 'player')`) | Storing the whole board inside one campaign JSONB column — loses per-row FK integrity, concurrent move safety, and clean cascade deletion |
| Door 2: Polymorphic thread endpoints & cascade deletes | Table `clue_board_connections` with typed nullable FKs (`source_clue_entry_id`/`source_note_id`, `target_clue_entry_id`/`target_note_id`) `ON DELETE CASCADE`, check constraints enforcing matching kind and no self-loop, and unique `(campaign_id, pair_key)` for canonical undirected pairs | Untyped UUID columns without FKs — allows orphan threads and requires fragile manual cleanup across every clue revocation path |
| Door 3: Expanded `clue-board:updated` broadcast | `ClueBoardUpdatedEvent` emits `{ campaignId, action, actorUserId?, clueId?, noteId?, connectionId? }` to `campaign:${id}` post-commit so clients resync the unified snapshot and suppress self-triggered unread highlights | Streaming raw per-field deltas — risks drift and out-of-order state across concurrent drags and revocation cascades |
| Door 4: Synchronized OpenAPI snapshot & CRUD routes | Typed `@nestjs/swagger` DTOs in `clue-board.dto.ts` with static routes (`notes`, `connections`, `clear`) registered before `:clueId` parameter routes | Nesting static routes after `:clueId` — breaks Express route matching and OpenAPI contract |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Board Snapshot, Spatial Coordinates & Private Clue Pinning (P1)

Any member or the `Campaign GM` reads the unified campaign-persistent board snapshot with `(x, y)` coordinates, pins clues with explicit or auto-slotted positions, moves pinned clues collaboratively, and respects `Clue Grant` custody secrecy.

**Acceptance Criteria**

1. WHEN a `Campaign GM` or `Campaign Player` requests `GET /campaigns/:campaignId/clue-board` THEN the system SHALL return `200` with `{ clues, notes, connections }`, including `positionX`, `positionY`, `updatedAt`, and `publishedByUserId` on each pinned clue while strictly omitting `gmLabel`, `privateNotes`, and `clueCustodyEvents`.
2. WHEN an authorized publisher calls `POST /campaigns/:campaignId/clue-board` with optional `positionX`/`positionY` (or omitted coordinates) THEN the system SHALL persist the entry at the validated coordinate (or a deterministic non-overlapping slot), emit `clue-board:updated` with `action: "published"` and `actorUserId`, and return `201`; duplicate or archived clues SHALL return `409`; unauthorized players SHALL return `403`.
3. WHEN any `Campaign Player` or the `Campaign GM` calls `PATCH /campaigns/:campaignId/clue-board/:clueId/position` with finite coordinates in `[-5000, 5000]` THEN the system SHALL update `(positionX, positionY)`, emit `clue-board:updated` (`action: "moved"`), and return `200`; out-of-range coordinates or unknown fields SHALL return `400`.
4. IF unauthenticated or using a `Spectator Access` token THEN all `Clue Board` REST routes SHALL return `401`; IF outsider or missing/deleted campaign THEN `404` anti-oracle before any `403` check; IF malformed UUID THEN `400`.

**Independent test:** Run `test/clue-board.e2e-spec.ts` verifying snapshot shape, GM secrecy, explicit vs auto-slotted pin coords, collaborative clue move, `400` bounds, `401`/`403`/`404`/`409` guards, and private board image streaming with `304`.

### S2: Collaborative Post-it Notes, Authorship & Color Validation (P1)

Members create Post-it notes with custom `#rrggbb` paper and text colors, anyone can drag notes on the board, and only the note author or `Campaign GM` can edit text/colors or delete a note.

**Acceptance Criteria**

5. WHEN any `Campaign Player` or `Campaign GM` calls `POST /campaigns/:campaignId/clue-board/notes` with trimmed plain text (`1..300` chars) and valid `#RRGGBB` colors (or defaults) THEN the system SHALL persist the note (normalizing hex to lowercase), emit `clue-board:updated` (`action: "note-created"`), and return `201`; exceeding `150` notes per campaign SHALL return `409`.
6. WHEN a non-author `Campaign Player` calls `PATCH /campaigns/:campaignId/clue-board/notes/:noteId` with ONLY `positionX`/`positionY` THEN the system SHALL move the note and return `200`; IF that non-author sends `text`, `paperColor`, or `textColor`, OR calls `DELETE .../notes/:noteId`, THEN the system SHALL return `403`.
7. WHEN the Post-it author or `Campaign GM` edits `text`/`paperColor`/`textColor` or deletes the note THEN the system SHALL persist the change (`200`) or delete the note and its attached threads (`204`), emitting `clue-board:updated`; invalid `#RRGGBB` strings, empty/>300 text, or invalid coordinates SHALL return `400`.

**Independent test:** Run `test/clue-board.e2e-spec.ts` verifying note CRUD, hex normalization, invalid color/text/coord `400`, collaborative move by non-author, non-author edit/delete `403`, GM override, and `150`-note cap `409`.

### S3: Undirected SVG Connections, GM Clear & Revocation Cascades (P1)

Members connect any pair of distinct board nodes with labeled, color-coded threads, duplicate pairs and self-loops are blocked, GM can clear notes/threads safely, and revoking/unpinning a clue transactionally deletes only its attached threads while preserving all Post-its.

**Acceptance Criteria**

8. WHEN any `Campaign Player` or `Campaign GM` calls `POST /campaigns/:campaignId/clue-board/connections` linking `clue ↔ clue`, `clue ↔ note`, or `note ↔ note` with optional `label` (`1..60` chars) and `#RRGGBB` colors THEN the system SHALL store the undirected canonical `pair_key`, emit `clue-board:updated` (`action: "connection-created"`), and return `201`; self-loops or invalid colors/labels SHALL return `400`; missing/archived endpoints SHALL return `404`; duplicate pairs (including reversed order) or exceeding `300` connections SHALL return `409`.
9. WHEN any `Campaign Player` or `Campaign GM` calls `PATCH .../connections/:connectionId` or `DELETE .../connections/:connectionId` THEN the system SHALL update label/colors (`200`) or cut the thread (`204`) and emit `clue-board:updated`.
10. WHEN the `Campaign GM` calls `POST /campaigns/:campaignId/clue-board/clear` with `scope: "notes-and-connections"` or `"connections-only"` THEN the system SHALL delete only the scoped records without touching pinned clues or `Clue Grants`, emit `clue-board:updated` (`action: "cleared"`), and return `200` with the updated snapshot; a `Campaign Player` SHALL receive `403`.
11. WHEN a pinned clue is unpinned, reclaimed, transferred, archived, or its holding character stops being `active` THEN the system SHALL transactionally remove that clue and all threads connected to it while leaving all Post-its intact and emitting `clue-board:updated`.

**Independent test:** Run `test/clue-board.e2e-spec.ts` verifying all 3 node combinations, reversed duplicate `409`, self-loop `400`, label/color update, cut `204`, GM clear vs player `403`, and revocation cascade preserving Post-its while cutting attached threads.

### S4: Play Workspace Entry, Zero-Dependency Chalkboard Modal & Live E2E (P1)

The `Play Session` header displays live clue/Post-it counts and unread remote highlights, `?tab=clue-board` opens the near-fullscreen chalkboard modal automatically, and users drag/pan/zoom/link/color/inspect clues seamlessly in Brazilian Portuguese.

**Acceptance Criteria**

12. WHEN a user opens `/campaigns/[campaignId]/play` THEN the header SHALL show a prominent **"Quadro de Investigação"** button with live clue and Post-it counts, and the grid board slot SHALL show a compact summary/quick-launch card; remote `clue-board:updated` events arriving while the modal is closed (with `actorUserId !== currentUserId`) SHALL highlight an unread indicator that clears immediately when opened.
13. WHEN the URL contains `?tab=clue-board` or the user clicks **"Quadro de Investigação"** / **"Abrir Lousa"** THEN the native `<dialog>` chalkboard modal SHALL open near-fullscreen (`showModal()`, `AD-007` framed dark board, `overscroll-behavior: contain`) and close via button or `Escape` without disrupting the session underneath.
14. WHEN inside the chalkboard modal THEN users SHALL pan by dragging background, zoom with `+`/`-`/wheel/pinch, click **"Enquadrar tudo"**, view pinned `Text Clue` excerpts and authenticated `Image Clue` thumbnails, inspect full clues via **"Inspecionar"** or double-click in `PlayClueDialog`, drag cards to persist `(x, y)` on drop, pin clues from `+ Colar Pista` or `Campaign Inventory`, create/edit/color/delete Post-its (author/GM only), link pushpins (click-to-link or drag-to-link), edit/color/cut threads, and let the GM run confirmed **"Limpar lousa"**; `prefers-reduced-motion: reduce` and keyboard navigation SHALL be respected.
15. The live tabletop Cypress E2E flow SHALL complete clue delivery, opening the modal, pinning, creating a colored Post-it, tying a labeled colored thread, verifying real-time visibility and inspection as the second participant, and closing the session.

**Independent test:** Run Vitest (`clue-board-helpers.test.ts` and `page.test.tsx`) plus isolated live Cypress E2E (`live-tabletop-flow.cy.ts`).

## Out of scope

| Excluded | Why |
| --- | --- |
| Freehand brush drawing on the chalkboard | Explicitly excluded by `.specs/interactive-clue-board-spec.md` |
| Uploading raw uncatalogued images onto the board | Must stay inside the private `Campaign Clue` / R2 pipeline |
| 60Hz multi-user live cursor trails | Explicitly excluded by `.specs/interactive-clue-board-spec.md` |
| Force-directed auto-layout overwriting manual positions | Players must own their spatial organization |
| `Spectator Access` exposure of the `Clue Board` | Forbidden by `CONTEXT.md` boundary rules |
| Third-party canvas/graph packages (React Flow, PixiJS) | Zero new packages required; native HTML + SVG + Pointer Events |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Existing `GET /clue-board` contract migration | Replace flat array response with `{ clues, notes, connections }` snapshot matching the spec and update all callers in `apps/web` and `apps/api/test` | Matches `.specs/interactive-clue-board-spec.md` directly with zero dead duplicate endpoints | y |
| Unpinned clue auto-slot | Deterministic spiral/grid slot offset (`>= 60px` clearance) around viewport center (modal) or board origin (inventory/API) | Prevents overlapping cards when pinning multiple clues without coordinates | y |
| Default colors | Post-it paper `#f5e1a4`, Post-it text `#1f1915`, thread `#b91c1c`, label text `#f5efe2` | High contrast parchment/crimson defaults aligned with AD-007 | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| API `GET/POST/PATCH/DELETE /campaigns/:campaignId/clue-board*` | snapshot shape, hex/coord validation, authorship/grant `403`, caps/duplicates `409`, anti-oracle `404`, cascades | AC 1, AC 2, AC 3, AC 4, AC 5, AC 6, AC 7, AC 8, AC 9, AC 10, AC 11 |
| WS `/play-sessions` `clue-board:updated` | expanded `action`/`actorUserId` payload driving snapshot resync and unread highlight | AC 2, AC 3, AC 5, AC 7, AC 8, AC 9, AC 10, AC 11, AC 12 |
| UI `/campaigns/[campaignId]/play` Header & Panel | live counts, unread pulse, compact quick-launch card, `?tab=clue-board` auto-open | AC 12, AC 13 |
| UI `ClueBoardModal` (`<dialog>`) | AD-007 chalkboard frame, pan/zoom/Fit All, Text/Image cards, drag persist, Post-its, pushpin linking, color pickers, GM clear, inspector layering, reduced-motion/keyboard | AC 13, AC 14, AC 15 |

## Sources

- `.specs/interactive-clue-board-spec.md` — full functional, security, authorization, and UX requirements
- `.specs/STATE.md` — architectural decisions `AD-001` through `AD-010`
- `CONTEXT.md` — canonical LoreForge domain terminology
