# Encounters and Clue Board API checks

Profile: light
Plan: `.specs/features/encounters-and-clue-board-api/plan.md`

20 checks in 4 slices · 4 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Encounter Lifecycle, Combatants & Isolated Monster Instances · 5 files · 44 KB · ~11k

**C1** - `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter` as `Campaign GM` on an active session creates `session_encounters` (`status: "active"`, `round: 1`, `activeCombatantId: null`), returns `201`, and emits `encounter:updated` (AC 1)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/encounters.e2e-spec.ts -t "GM creates encounter and emits event"`

**C2** - Duplicate `POST .../encounter` or mutations on an `ended` session return `409`; `DELETE .../encounter` as `Campaign GM` clears the encounter, emits `encounter:updated` (`null`), and returns `204` (AC 2)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/encounters.e2e-spec.ts -t "rejects duplicate and ended encounters and deletes with 204"`

**C3** - Adding two `monster-instance` combatants from the same Monster template creates independent `monster_snapshot` JSONB entries labeled `#1` and `#2` with isolated `currentHp`, `maxHp`, `conditions`, and copied `attacks` (AC 3)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/encounters.e2e-spec.ts -t "spawns independent monster instances from one template"`

**C4** - Updating `currentHp` (clamped `0..maxHp`), `conditions`, `label`, `initiative`, or `isHpVisibleToPlayers` on one `monster-instance`, or deleting it, leaves sibling instances and the source `monsters` row unchanged (AC 4)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/encounters.e2e-spec.ts -t "isolates monster instance mutations from siblings and template"`

**C5** - Adding an `Active Campaign Character` (`pc`) or attached threat `NPC Sheet` (`npc`) persists it; duplicate `characterId` returns `409` via partial unique index; inactive/archived/narrative/foreign character returns `400` or `404` (AC 5)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/encounters.e2e-spec.ts -t "validates pc and threat npc combatants and blocks duplicates"`

**C6** - Encounter endpoints return `400` on malformed UUIDs, `401` when unauthenticated, `404` for missing/soft-deleted/outsider campaigns or wrong-session combatants, and `403` when a `Campaign Player` mutates an encounter (AC 6)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/encounters.e2e-spec.ts -t "enforces encounter status codes 400 401 403 404"`

### S2 - Initiative Order, Turn Cycling, Threat Attacks & Filtered Projections · 4 files · 36 KB · ~9k

**C7** - `POST .../encounter/roll-initiative` rolls Ordem Paranormal RPG 1.3 `iniciativa` checks via `ordem-dice-engine`, appends a `combat-event` feed entry, and sorts combatants by `initiative DESC`, `initiativeAgility DESC`, `insertionOrder ASC` (AC 7)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/encounters.e2e-spec.ts -t "rolls initiative and sorts deterministically"`

**C8** - `POST .../encounter/turn` with `direction: "next"` or `"previous"` cycles `activeCombatantId`, increments `round` on forward wrap, and decrements `round` (min `1`) on backward wrap (AC 8)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/encounters.e2e-spec.ts -t "cycles turns and wraps rounds forward and backward"`

**C9** - `POST .../encounter/combatants/:combatantId/attack` rolls attack test and damage formula via `ordem-dice-engine` for a `monster-instance` or threat `NPC Sheet`, persists `dice-roll`, emits `session:feed-entry` respecting `table` vs `gm-only`, and returns `201` (AC 9)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/encounters.e2e-spec.ts -t "executes monster and npc attack rolls with visibility secrecy"`

**C10** - Player `GET .../encounter` and Socket.IO `encounter:updated` omit `gmNotes`, `abilities`, `fearEnigma`, `resistances`, `vulnerabilities`, `presenceDisturbance`, `attacks`, and `defense` from enemy combatants, and hide `currentHp`/`maxHp` as `null` when `isHpVisibleToPlayers` is `false` (AC 10)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/encounters.e2e-spec.ts -t "strips gm-private threat details and hidden hp for players"`

**C11** - Generated OpenAPI document publishes typed schemas in `encounters.dto.ts` (including nullable `oneOf` on `GET .../encounter`) and `clue-board.dto.ts` (AC 11)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/encounters.e2e-spec.ts -t "publishes openapi schemas for encounters and clue board"`

### S3 - Clue Archiving, Text/Image Custody & Targeted Real-Time Alerts · 5 files · 52 KB · ~13k

**C12** - `POST /campaigns/:campaignId/clues/:clueId/archive` sets `archived_at`, cascade-deletes matching `clue_board_entries` in the same transaction, emits `clue-board:updated` when removed, and returns `200`; returns `409` while an active `Clue Grant` exists (AC 12)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "archives clue only without active grant and clears board"`

**C13** - `POST /campaigns/:campaignId/clues/:clueId/restore` clears `archived_at` and returns `200`; `PUT .../custody` attempting to deliver or transfer an archived clue returns `409` (AC 13)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "restores archived clue and blocks archived custody delivery"`

**C14** - `PUT /campaigns/:campaignId/clues/:clueId/custody` supports both `Text Clues` and `Image Clues`, records immutable `clue_custody_events`, cascades board removal on `reclaim`/`transfer`, and emits targeted `clue:granted` / `clue:reclaimed` strictly to affected user + GM without `gmLabel`, `privateNotes`, or `clueCustodyEvents` (AC 14)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "delivers text and image clues with targeted secret alerts"`

**C15** - `GET /characters/:characterId/inventory` lists granted `Image Clues` with `totalSpace: 0` and `GET /characters/:characterId/inventory/clues/:clueId/image` streams private image bytes with `Cache-Control: private, no-cache`, `Vary: Cookie, Authorization`, and `ETag`/`304`; rejects unauthorized callers with `403`/`404` (AC 15)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "streams granted image clues privately through inventory"`

### S4 - Shared `Clue Board` Authorization, Private Image Delivery & Transactional Cascades · 5 files · 48 KB · ~12k

**C16** - Active grant holder owner or `Campaign GM` publishes a non-archived clue via `POST /campaigns/:campaignId/clue-board` (`201`, emits `clue-board:updated`); duplicate or archived clue returns `409`; non-holder player returns `403` (AC 16)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "publishes clues to clue board with grant authorization"`

**C17** - `GET /campaigns/:campaignId/clue-board` returns `200` with player-safe published clues omitting `gmLabel`, `privateNotes`, and `clueCustodyEvents` (AC 17)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "lists clue board entries without gm-private fields"`

**C18** - `DELETE /campaigns/:campaignId/clue-board/:clueId` by the `Campaign GM` or current active grant holder/publisher deletes the entry, emits `clue-board:updated`, and returns `204`; another player receives `403`; absent entry returns `404` (AC 18)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "removes clue board entries with owner or gm authorization"`

**C19** - `GET /campaigns/:campaignId/clue-board/:clueId/image` streams private R2 bytes with `Cache-Control: private, no-cache`, `Vary: Cookie, Authorization`, and `ETag`/`304` for members/GM; returns `404` if not on board, archived, or caller is outsider (AC 19)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "serves published board image privately with 304 and 404 guards"`

**C20** - Reclaiming/transferring a `Clue Grant`, archiving a clue, removing/leaving a holding member, archiving a holding PC, or deleting the campaign deletes matching `clue_board_entries` inside the same database transaction and emits `clue-board:updated` post-commit (AC 20)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm@11.8.0 exec jest --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "cascades clue board removal transactionally on revocation events"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /campaigns/:campaignId/play-sessions/:sessionId/encounter` statuses (4) | `200` C10 · `400` C6 · `401` C6 · `404` C6 | - |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter` statuses (6) | `201` C1 · `400` C6 · `401` C6 · `403` C6 · `404` C6 · `409` C2 | - |
| `DELETE /campaigns/:campaignId/play-sessions/:sessionId/encounter` statuses (6) | `204` C2 · `400` C6 · `401` C6 · `403` C6 · `404` C6 · `409` C2 | - |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter/combatants` statuses (6) | `201` C3 · `400` C5 · `401` C6 · `403` C6 · `404` C6 · `409` C5 | - |
| `PATCH /campaigns/:campaignId/play-sessions/:sessionId/encounter/combatants/:combatantId` statuses (6) | `200` C4 · `400` C6 · `401` C6 · `403` C6 · `404` C6 · `409` C2 | - |
| `DELETE /campaigns/:campaignId/play-sessions/:sessionId/encounter/combatants/:combatantId` statuses (6) | `200` C4 · `400` C6 · `401` C6 · `403` C6 · `404` C6 · `409` C2 | - |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter/roll-initiative` statuses (6) | `200` C7 · `400` C6 · `401` C6 · `403` C6 · `404` C6 · `409` C2 | - |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter/turn` statuses (6) | `200` C8 · `400` C6 · `401` C6 · `403` C6 · `404` C6 · `409` C2 | - |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter/combatants/:combatantId/attack` statuses (6) | `201` C9 · `400` C6 · `401` C6 · `403` C6 · `404` C6 · `409` C2 | - |
| `POST /campaigns/:campaignId/clues/:clueId/archive` statuses (6) | `200` C12 · `400` C12 · `401` C12 · `403` C12 · `404` C12 · `409` C12 | - |
| `POST /campaigns/:campaignId/clues/:clueId/restore` statuses (6) | `200` C13 · `400` C13 · `401` C13 · `403` C13 · `404` C13 · `409` C13 | - |
| `PUT /campaigns/:campaignId/clues/:clueId/custody` statuses (6) | `200` C14 · `400` C14 · `401` C14 · `403` C14 · `404` C14 · `409` C13 | - |
| `GET /campaigns/:campaignId/clue-board` statuses (4) | `200` C17 · `400` C17 · `401` C17 · `404` C17 | - |
| `POST /campaigns/:campaignId/clue-board` statuses (6) | `201` C16 · `400` C16 · `401` C16 · `403` C16 · `404` C16 · `409` C16 | - |
| `DELETE /campaigns/:campaignId/clue-board/:clueId` statuses (5) | `204` C18 · `400` C18 · `401` C18 · `403` C18 · `404` C18 | - |
| `GET /campaigns/:campaignId/clue-board/:clueId/image` statuses (5) | `200` C19 · `304` C19 · `400` C19 · `401` C19 · `404` C19 | - |
| `GET /characters/:characterId/inventory/clues/:clueId/image` statuses (6) | `200` C15 · `304` C15 · `400` C15 · `401` C15 · `403` C15 · `404` C15 | - |
| `WS /play-sessions` outcomes (3) | `101` C1 · `401` C14 · `404` C14 | - |
| Combatant `sourceKind` values (3) | `pc` C5 · `npc` C5 · `monster-instance` C3 | - |
| Turn `direction` values (2) | `next` C8 · `previous` C8 | - |
| Clue kinds supporting custody (2) | `text` C14 · `image` C14 | - |
| Clue Board cascade triggers (5) | reclaim C20 · transfer C20 · archive C12, C20 · member leave/remove & PC archive C20 · campaign delete C20 | - |
| `Landing` one-way doors (4) | door 1 C2, C3, C4, C5 · door 2 C12, C16, C20 · door 3 C10, C14, C17 · door 4 C11 | - |

- Claims naming a status code, route, or WebSocket event: C1–C20 — each has a proof crossing the live NestJS HTTP or Socket.IO boundary against `loreforge_test`

## Swept

Where each unwritten requirement landed. All nine, one line each, every time.

- validation: C5, C6, C14, C16 (UUID param `400`, combatant eligibility, attackId validation, archived/duplicate clue `409`)
- failure modes: C2, C12, C13 (ended-session `409`, archive blocked by active grant `409`, archived delivery `409`)
- idempotency: C2, C5, C16 (duplicate encounter `409`, duplicate PC/NPC `409` via partial unique index, duplicate board publish `409`)
- authorization: C6, C10, C14, C15, C16, C18, C19 (GM-only mutations `403`, player projection stripping, targeted clue alerts, non-holder `403`, private R2 image streaming)
- concurrency: C2, C5, C14, C20 (row locks / unique constraints preventing duplicate encounters, combatants, stale custody, and stale board rows)
- data lifecycle: C12, C13, C20 (`archived_at` archive/restore lifecycle and transactional board cleanup on revocation/deletion)
- dependency failure: n/a - reuses PostgreSQL + in-memory R2 test double + in-process Socket.IO; transaction rollbacks suppress post-commit emits
- state transitions: C1, C2, C8, C12, C13 (`active` -> cleared encounter; `round >= 1` wraparound; active <-> archived clue; grant -> board -> cascade delete)
- observability: n/a - no new metrics/tracing requirements in Etapa 5; existing NestJS logging applies

## Handoff

Size, with the arithmetic, written after the checks exist and before any code.

Under the budget — one builder (`Bigorna`), no ask:

- S1 (`encounters.service.ts` + `encounters.controller.ts` + `encounters.dto.ts` + migration/schema ~44 KB) = 44 KB (~11k)
- S2 (initiative, turn cycling, attack rolls, player projections + OpenAPI ~36 KB) = 36 KB (~9k)
- S3 (`campaign-clues.service.ts` 14 KB + `clue-custody.service.ts` 7 KB + `campaign-inventory.service.ts` 8 KB + archive/image/alerts ~23 KB) = 52 KB (~13k)
- S4 (`clue-board.service.ts` + `clue-board.controller.ts` + `clue-board.dto.ts` + cascades in `campaign-characters.service.ts`/`campaigns.service.ts` ~48 KB) = 48 KB (~12k)
- Tests (`test/encounters.e2e-spec.ts` + `test/clue-board.e2e-spec.ts` ~32 KB) = 32 KB (~8k)
- Total: ~53k tokens, well under the 150k budget — single builder (`Bigorna`) on the Maestri canvas
