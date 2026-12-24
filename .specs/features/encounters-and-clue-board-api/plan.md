# Encounters and Clue Board API

## Problem

Even with live `Play Session` rooms, chat, and the authoritative Ordem Paranormal RPG 1.3 dice engine delivered in Etapa 4, LoreForge still cannot run structured combat encounters, notify players of clue deliveries in real time, archive clues safely, or share discoveries through a campaign `Clue Board`:

- There are no `session_encounters` or `encounter_combatants` tables or REST/WebSocket endpoints to track round/turn order, add `Active Campaign Characters`, threat `NPC Sheets`, or multiple isolated Monster instances (`#1`, `#2`) without mutating catalog `monsters` records, toggle `isHpVisibleToPlayers`, roll initiative, or trigger 1-click threat attacks.
- `ClueCustodyService.change` rejects `Image Clues` (`Only Text Clues support custody`, `apps/api/src/campaign-clues/clue-custody.service.ts:51-53`), emits no real-time WebSocket alert when a `Clue Grant` is delivered, transferred, or reclaimed, and `campaign_clues` has no `archived_at` lifecycle to archive/restore clues safely.
- `CampaignInventoryService` lists and serves only `Text Clues` (`eq(campaignClues.kind, 'text')`), with no authenticated private image delivery endpoint for a granted `Image Clue`.
- There is no `clue_board_entries` persistence, REST/WebSocket API, or transactional cascade removing published clues from the `Clue Board` when a `Clue Grant` is reclaimed/transferred, a `Campaign Clue` is archived, a holding character leaves `active` status, or a campaign is deleted.

No external support metrics or dates exist in the source docs; evidence comes from direct repository inspection, `docs/roadmap.md` Etapa 5, and `docs/spec.md`.

When this ships, the `Campaign GM` runs complete encounters with isolated Monster instances and hidden-HP player projections, delivers Text and Image `Campaign Clues` with targeted real-time alerts and private image access, archives/restores clues safely, and the table shares discoveries through a transactionally consistent `Clue Board`.

## Flow

Reuses `JwtAuthGuard`, `PlaySessionsService` (active session validation and chronological `session_feed_entries` persistence), `ordem-dice-engine` (`rollOrdemCheck`, `evaluateDiceFormula`), `PlaySessionRealtimeService` (`@Global()` isolated rooms `campaign:${id}`, `campaign:${id}:gm`, `campaign:${id}:user:${uid}`), `normalizeMonsterThreatData`, `CampaignClueImageAssetsService`, `ClueCustodyService`, `CampaignInventoryService`, and `CampaignCharactersService` instead of duplicating auth, dice math, storage, or WebSocket infrastructure.

1. `EncountersController` (door 4) validates UUID params (`400`), enforces `JwtAuthGuard` (exists), and delegates encounter lifecycle, combatant CRUD, initiative, turn cycling, and threat attack rolls to `EncountersService` (door 1, door 3).
2. `EncountersService` snapshots `monsters.data` through `normalizeMonsterThreatData` (exists) into isolated `monster_snapshot` JSONB records per `monster-instance` combatant (never mutating `monsters`), rolls initiative and threat attacks through `ordem-dice-engine` (exists), persists `combat-event` / `dice-roll` entries in `session_feed_entries` (exists), and broadcasts role-filtered `encounter:updated` events through `PlaySessionRealtimeService` (door 3).
3. `CampaignCluesService` (exists) and `ClueCustodyService` (exists) add `archive`/`restore` lifecycle via `archived_at` (door 1), allow custody for both `Text Clues` and `Image Clues`, emit targeted `clue:granted` and `clue:reclaimed` events strictly to `campaign:${id}:user:${uid}` and `campaign:${id}:gm` (door 3, zero `gmLabel` or custody trail leak), and cascade-delete `clue_board_entries` inside the same database transaction on reclaim, transfer, or archive (door 2).
4. `CampaignInventoryService` (exists) includes granted `Image Clues` and streams private image bytes through `GET /characters/:characterId/inventory/clues/:clueId/image` using `CampaignClueImageAssetsService` (exists) with `private, no-cache` and `Vary: Cookie, Authorization`.
5. `ClueBoardController` (door 4) and `ClueBoardService` (door 2) manage `clue_board_entries` (unique per campaign and clue), serve private `Image Clue` bytes exclusively to campaign members/GM at `GET /campaigns/:campaignId/clue-board/:clueId/image`, broadcast `clue-board:updated` to `campaign:${id}` (door 3), and rely on transactional cascade deletes in `CampaignCharactersService` (exists) and `CampaignsService.deleteCampaign` (exists) whenever a holder leaves `active` status or a campaign is deleted.

```mermaid
flowchart TD
    EC["EncountersController (door 4)"] --> ES["EncountersService (door 1)"]
    ES --> DICE["ordem-dice-engine (exists)"]
    ES --> DB1["PostgreSQL: session_encounters / encounter_combatants (door 1)"]
    ES --> RT["PlaySessionRealtimeService (door 3)"]
    CC["CampaignCluesController (exists)"] --> CCS["ClueCustodyService / CampaignCluesService (exists)"]
    CCS --> DB2["PostgreSQL: campaign_clues / clue_grants / clue_board_entries (door 2)"]
    CCS --> RT
    CBC["ClueBoardController (door 4)"] --> CBS["ClueBoardService (door 2)"]
    CBS --> DB2
    CBS --> IMG["CampaignClueImageAssetsService (exists)"]
    CBS --> RT
    CHAR["CampaignCharactersService / CampaignsService (exists)"] --> DB2
    CHAR --> RT
```

## Impact

| Front | What changes |
| --- | --- |
| domain | new term: `Session Encounter` - per-session combat tracker with `round`, `activeCombatantId`, and ordered combatants (`pc`, `npc`, `monster-instance`), lives in `play-sessions` |
| domain | new term: `Monster Instance` - isolated combat snapshot spawned from a `Monster` template with its own HP, conditions, initiative, and rollable attacks, lives in `play-sessions` |
| domain | existing term: `Clue Custody` - previously restricted to `Text Clues`; now supports both `Text Clues` and `Image Clues`, emits targeted `clue:granted`/`clue:reclaimed` WS alerts, and deletes matching `clue_board_entries` inside the same transaction on reclaim/transfer |
| domain | existing term: `Campaign Inventory` - now lists granted `Image Clues` alongside `Text Clues` and serves their private bytes via authenticated API delivery |
| domain | existing term: `Campaign Clue` - adds reversible `archived_at` archival (requires no active grant, blocks delivery/board publication while archived, deletes board row transactionally) |
| domain | new term: `Clue Board Entry` - deliberate publication of an active `Campaign Clue` onto the campaign-shared `Clue Board` without `gmLabel`, `privateNotes`, or custody trail, lives in `campaign-clues` |
| stored data | additive migration `apps/api/drizzle/0016_encounters_and_clue_board.sql` adding `session_encounters`, `encounter_combatants`, `clue_board_entries`, and nullable `archived_at` on `campaign_clues`; zero destructive changes to existing rows |

## Relations

```mermaid
erDiagram
    play_sessions ||--o| session_encounters : "hosts at most one encounter (door 1)"
    session_encounters ||--o{ encounter_combatants : "orders combatants (door 1)"
    characters ||--o{ encounter_combatants : "optional pc or threat npc (partial unique per session, door 1)"
    monsters ||--o{ encounter_combatants : "optional template source for isolated monster-instance (door 1)"
    campaigns ||--o{ clue_board_entries : "publishes shared clues (unique per campaign and clue, door 2)"
    campaign_clues ||--o| clue_board_entries : "appears at most once on board (door 2)"
    users ||--o{ clue_board_entries : "publishes"
    characters ||--o{ clue_board_entries : "optional active grant holder"
```

One-way constraints: partial unique `encounter_combatants_session_character_unique` preventing duplicate `pc`/`npc` combatants in the same encounter (door 1); check constraint tying `monster_snapshot` non-null strictly to `source_kind = 'monster-instance'` (door 1); unique `clue_board_entries_campaign_clue_unique` allowing each clue at most once per board (door 2); check constraint requiring `grant_character_id` whenever `published_by_role = 'player'` (door 2). No columns and no types here.

## Surface

Only routes and WebSocket events this feature adds or whose signature changes.

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `GET /campaigns/:campaignId/play-sessions/:sessionId/encounter` | `campaignId`, `sessionId` (UUID) | role-filtered `EncounterDto` or `null` | `200`, `400`, `401`, `404` |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter` | `campaignId`, `sessionId` (UUID) | GM `EncounterDto` | `201`, `400`, `401`, `403`, `404`, `409` |
| `DELETE /campaigns/:campaignId/play-sessions/:sessionId/encounter` | `campaignId`, `sessionId` (UUID) | empty body | `204`, `400`, `401`, `403`, `404`, `409` |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter/combatants` | `sourceKind` (`pc` · `npc` · `monster-instance`), source ID, optional `label` · `initiative` · `isHpVisibleToPlayers` | GM `EncounterDto` | `201`, `400`, `401`, `403`, `404`, `409` |
| `PATCH /campaigns/:campaignId/play-sessions/:sessionId/encounter/combatants/:combatantId` | optional `label` · `initiative` · `currentHp` · `conditions` · `isHpVisibleToPlayers` | GM `EncounterDto` | `200`, `400`, `401`, `403`, `404`, `409` |
| `DELETE /campaigns/:campaignId/play-sessions/:sessionId/encounter/combatants/:combatantId` | `campaignId`, `sessionId`, `combatantId` (UUID) | GM `EncounterDto` | `200`, `400`, `401`, `403`, `404`, `409` |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter/roll-initiative` | optional `combatantIds` | GM `EncounterDto` | `200`, `400`, `401`, `403`, `404`, `409` |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter/turn` | `direction` (`next` · `previous`) | GM `EncounterDto` | `200`, `400`, `401`, `403`, `404`, `409` |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter/combatants/:combatantId/attack` | `attackId`, optional `visibility` · `bonusDice` · `penaltyDice` · `flatModifier` · `isCritical` | `SessionFeedEntryDto` | `201`, `400`, `401`, `403`, `404`, `409` |
| `POST /campaigns/:campaignId/clues/:clueId/archive` | `campaignId`, `clueId` (UUID) | `CampaignClueDetailDto` with `archivedAt` | `200`, `400`, `401`, `403`, `404`, `409` |
| `POST /campaigns/:campaignId/clues/:clueId/restore` | `campaignId`, `clueId` (UUID) | `CampaignClueDetailDto` with `archivedAt: null` | `200`, `400`, `401`, `403`, `404`, `409` |
| `PUT /campaigns/:campaignId/clues/:clueId/custody` | `action` (`deliver` · `transfer` · `reclaim`), `fromCharacterId` / `toCharacterId` (Text or Image Clue) | `ClueCustodyDto` | `200`, `400`, `401`, `403`, `404`, `409` |
| `GET /campaigns/:campaignId/clue-board` | `campaignId` (UUID) | `ClueBoardEntryDto[]` | `200`, `400`, `401`, `404` |
| `POST /campaigns/:campaignId/clue-board` | `clueId` (UUID) | `ClueBoardEntryDto` | `201`, `400`, `401`, `403`, `404`, `409` |
| `DELETE /campaigns/:campaignId/clue-board/:clueId` | `campaignId`, `clueId` (UUID) | empty body | `204`, `400`, `401`, `403`, `404` |
| `GET /campaigns/:campaignId/clue-board/:clueId/image` | `campaignId`, `clueId` (UUID), optional `If-None-Match` | private binary image (`Cache-Control: private, no-cache`) | `200`, `304`, `400`, `401`, `404` |
| `GET /characters/:characterId/inventory/clues/:clueId/image` | `characterId`, `clueId` (UUID), optional `If-None-Match` | private binary image (`Cache-Control: private, no-cache`) | `200`, `304`, `400`, `401`, `403`, `404` |
| `WS /play-sessions` | existing JWT auth | adds `encounter:updated` · `clue:granted` · `clue:reclaimed` · `clue-board:updated` | `101`, `401`, `404` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Door 1: Encounter & isolated Monster Instance persistence | Migration `apps/api/drizzle/0016_encounters_and_clue_board.sql` adding `session_encounters` (`session_id` PK, `round >= 1`, `status IN ('active', 'ended')`), `encounter_combatants` (`source_kind IN ('pc', 'npc', 'monster-instance')`, check constraint ensuring `monster_snapshot` is non-null iff `source_kind = 'monster-instance'`, partial unique `encounter_combatants_session_character_unique` on `(session_id, character_id) WHERE character_id IS NOT NULL`, `insertion_order` serial), and nullable `archived_at` on `campaign_clues` | Mutating `monsters` catalog rows during combat — corrupts reusable templates and couples sibling monster instances |
| Door 2: `clue_board_entries` & transactional revocation cascades | Table `clue_board_entries` in `0016_encounters_and_clue_board.sql` with unique index `clue_board_entries_campaign_clue_unique` on `(campaign_id, clue_id)` and check `(published_by_role = 'gm') OR (published_by_role = 'player' AND grant_character_id IS NOT NULL)`; cascade-delete matching rows inside the SAME DB transaction in `ClueCustodyService.change` (`reclaim`/`transfer`), `CampaignCluesService.archive`, `CampaignCharactersService` (`leaveCampaign`, `archiveCharacter`, `deactivateCharacter`, `archiveCampaignCharacters`), and `CampaignsService.deleteCampaign` | Read-time lazy filtering on `GET /clue-board` — leaves revoked clues persisted in `clue_board_entries` and fails to emit deterministic removal events |
| Door 3: Role-filtered encounter & clue realtime events | Extend `@Global()` `PlaySessionRealtimeService` with: `emitEncounterUpdated` sending player projection to `campaignRoom` excluding `campaignGmRoom` (omitting `gmNotes`, `abilities`, `fearEnigma`, `resistances`, `vulnerabilities`, `presenceDisturbance`, `attacks`, `defense`, and hiding `currentHp`/`maxHp` when `isHpVisibleToPlayers === false`) and full GM projection to `campaignGmRoom`; `emitClueGranted` / `emitClueReclaimed` strictly to `campaignUserRoom` + `campaignGmRoom` (no `gmLabel`, `privateNotes`, or custody trail); `emitClueBoardUpdated` to `campaignRoom` | Single unfiltered broadcast to `campaignRoom` — leaks hidden monster HP, secret threat abilities, and GM-private clue labels |
| Door 4: Synchronized OpenAPI DTOs | Typed `@nestjs/swagger` DTOs in `apps/api/src/play-sessions/encounters.dto.ts` and `apps/api/src/campaign-clues/clue-board.dto.ts` with `@ApiParam`, `@ApiExtraModels`, and nullable `oneOf` on `GET .../encounter` | Untyped inline payloads — breaks OpenAPI contract consumed by Stage 6 (`live-tabletop-workspace`) |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Encounter Lifecycle, Combatants & Isolated Monster Instances (P1)

A `Campaign GM` manages an encounter per active `Play Session`, spawning `Active Campaign Characters`, threat `NPC Sheets`, and multiple isolated Monster instances without mutating catalog templates.

**Acceptance Criteria**

1. WHEN an authenticated `Campaign GM` sends `POST /campaigns/:campaignId/play-sessions/:sessionId/encounter` on an `active` session with no active encounter THEN the system SHALL create `session_encounters` (`status: "active"`, `round: 1`, `activeCombatantId: null`), return `201`, and emit role-filtered `encounter:updated`.
2. IF an encounter already exists in `active` status on `:sessionId`, OR if `:sessionId` is `ended` THEN `POST .../encounter` or combatant mutations SHALL return `409`; WHEN `DELETE .../encounter` runs as `Campaign GM` THEN the system SHALL delete/clear the encounter, emit `encounter:updated` (`null`), and return `204`.
3. WHEN an authenticated `Campaign GM` adds two `monster-instance` combatants from the same accessible `Monster` template (system, GM-owned, or same-campaign) THEN the system SHALL snapshot `normalizeMonsterThreatData(monster.data)` into independent `monster_snapshot` JSONB records labeled `#1` and `#2` (or custom label), each with its own `currentHp`, `maxHp`, `conditions`, and copied `attacks`.
4. WHEN the `Campaign GM` updates `currentHp` (clamped `0..maxHp`), `conditions`, `label`, `initiative`, or `isHpVisibleToPlayers` on one `monster-instance`, or removes it THEN the system SHALL leave sibling instances and the source `monsters` catalog row completely unchanged.
5. WHEN the `Campaign GM` adds an `Active Campaign Character` (`pc`) or an attached threat `NPC Sheet` (`npc`) from `:campaignId` THEN the system SHALL persist it; IF the same `characterId` is already in that encounter THEN the system SHALL return `409` via `encounter_combatants_session_character_unique`; IF the character is inactive, archived, narrative NPC, or from another campaign THEN `400` or `404`.
6. IF `:campaignId`, `:sessionId`, or `:combatantId` is malformed UUID THEN the system SHALL return `400`; IF unauthenticated THEN `401`; IF missing/soft-deleted/outsider campaign or wrong-session combatant THEN `404`; IF a `Campaign Player` calls any encounter mutation endpoint THEN `403`.

**Independent test:** Run `test/encounters.e2e-spec.ts` verifying lifecycle, duplicate `409`, ended-session `409`, sibling monster instance isolation (`#1` vs `#2`), template integrity, duplicate PC `409`, `DELETE` `204`, and `400`/`401`/`403`/`404`.

### S2: Initiative Order, Turn Cycling, Threat Attacks & Filtered Projections (P1)

The encounter sorts combatants deterministically, advances rounds/turns, executes 1-click threat attacks via `ordem-dice-engine`, and strips GM-private threat details from player views.

**Acceptance Criteria**

7. WHEN the `Campaign GM` calls `POST .../encounter/roll-initiative` THEN the system SHALL roll **Ordem Paranormal RPG 1.3** `iniciativa` checks through `ordem-dice-engine` (for PCs using character `agility` and skill degree, for NPCs using `npc_stat_blocks`/attributes, for monster instances using `monster_snapshot.attributes.agility` and `iniciativa` skill bonus if present), persist `initiative`, emit a `combat-event` feed entry, and return combatants sorted by `initiative DESC` (ties broken by `initiativeAgility DESC`, then `insertionOrder ASC`).
8. WHEN the `Campaign GM` calls `POST .../encounter/turn` with `direction: "next"` or `"previous"` THEN the system SHALL advance or rewind `activeCombatantId` in sorted order, incrementing `round` when wrapping from the last combatant to the first and decrementing `round` (minimum `1`) when wrapping backward from the first.
9. WHEN the `Campaign GM` calls `POST .../encounter/combatants/:combatantId/attack` with a valid `attackId` from a `monster-instance` snapshot or threat `NPC Sheet` THEN the system SHALL execute both the attack test and damage formula via `ordem-dice-engine` (multiplying damage dice count only when critical), persist a `dice-roll` feed entry (`visibility: "table" | "gm-only"`), emit `session:feed-entry` strictly to authorized room(s), and return `201`.
10. WHEN a `Campaign Player` reads `GET .../encounter` or receives `encounter:updated` over Socket.IO THEN the system SHALL omit `gmNotes`, `abilities`, `fearEnigma`, `resistances`, `vulnerabilities`, `presenceDisturbance`, `attacks`, and `defense` from enemy combatants, and SHALL set `currentHp` and `maxHp` to `null` whenever `isHpVisibleToPlayers` is `false`.
11. The system SHALL publish synchronized `@nestjs/swagger` schemas in `encounters.dto.ts` (including nullable `oneOf` on `GET .../encounter`) and `clue-board.dto.ts`.

**Independent test:** Run `test/encounters.e2e-spec.ts` verifying initiative sorting and tie-breaking, next/previous wraparound incrementing/clamping `round`, monster and threat NPC attack rolls (both `table` and `gm-only` secrecy), strict player projection stripping over HTTP and Socket.IO, and OpenAPI schema generation.

### S3: Clue Archiving, Text/Image Custody & Targeted Real-Time Alerts (P1)

A `Campaign GM` archives/restores clues safely, delivers/transfers/reclaims both Text and Image Clues with targeted player alerts, and players read granted `Image Clues` privately through authenticated API routes.

**Acceptance Criteria**

12. WHEN the `Campaign GM` calls `POST /campaigns/:campaignId/clues/:clueId/archive` on a clue with no active `Clue Grant` THEN the system SHALL set `archived_at`, remove any matching `clue_board_entries` row inside the same transaction, emit `clue-board:updated` if removed, and return `200`; IF an active `Clue Grant` still exists THEN the system SHALL return `409`.
13. WHEN the `Campaign GM` calls `POST /campaigns/:campaignId/clues/:clueId/restore` on an archived clue THEN the system SHALL clear `archived_at` and return `200`; IF the `Campaign GM` attempts to deliver or transfer an archived clue THEN `PUT .../custody` SHALL return `409`.
14. WHEN the `Campaign GM` delivers, transfers, or reclaims a `Text Clue` OR an `Image Clue` via `PUT /campaigns/:campaignId/clues/:clueId/custody` (deliver/transfer target must be an `active` PC in `:campaignId`) THEN the system SHALL record the immutable `clue_custody_events` row, cascade-delete any `clue_board_entries` row inside the same transaction on `reclaim` or `transfer`, and emit targeted `clue:granted` (to recipient's `campaignUserRoom` + `campaignGmRoom`) and/or `clue:reclaimed` (to previous holder's `campaignUserRoom` + `campaignGmRoom`) WITHOUT `gmLabel`, `privateNotes`, or `clueCustodyEvents`.
15. WHEN a `Campaign Player` owning an `Active Campaign Character` requests `GET /characters/:characterId/inventory` or `GET /characters/:characterId/inventory/clues/:clueId/image` THEN the system SHALL list granted `Image Clues` (without consuming load) and stream the private image bytes with `Cache-Control: private, no-cache`, `Vary: Cookie, Authorization`, and `ETag`/`304` support; IF the clue is not granted to that active character or the caller is unauthorized THEN `403` or `404`.

**Independent test:** Run `test/clue-board.e2e-spec.ts` verifying archive blocked by grant (`409`), archive/restore success, delivery blocked on archived clue (`409`), Text & Image Clue custody alerts reaching ONLY recipient + GM (never bystanders), zero `gmLabel` leak, and private inventory image streaming + `304`.

### S4: Shared `Clue Board` Authorization, Private Image Delivery & Transactional Cascades (P1)

Authorized players and the GM publish and remove clues on the campaign `Clue Board`, stream board `Image Clues` privately, and revoked clues vanish transactionally from the board.

**Acceptance Criteria**

16. WHEN the owner of the `Active Campaign Character` holding an active `Clue Grant`, OR the `Campaign GM`, sends `POST /campaigns/:campaignId/clue-board` with `{ clueId }` for a non-archived clue THEN the system SHALL persist a `clue_board_entries` row (unique per campaign and clue), emit `clue-board:updated` to `campaign:${campaignId}`, and return `201`; IF the clue is already on the board or archived THEN `409`; IF a non-holder `Campaign Player` tries to publish THEN `403`.
17. WHEN the `Campaign GM` or a `Campaign Player` calls `GET /campaigns/:campaignId/clue-board` THEN the system SHALL return `200` with player-safe published clues (`clueId`, `kind`, `title`, `style`/`content` for text, `altText`/`transcription`/image metadata for image, `publishedByRole`, `publishedAt`) strictly omitting `gmLabel`, `privateNotes`, and `clueCustodyEvents`.
18. WHEN the `Campaign GM`, or the `Campaign Player` whose `Active Campaign Character` currently holds the grant / published the entry, calls `DELETE /campaigns/:campaignId/clue-board/:clueId` THEN the system SHALL delete the row, emit `clue-board:updated` to `campaign:${campaignId}`, and return `204`; IF another player tries to remove it THEN `403`; IF absent THEN `404`.
19. WHEN a campaign member or the `Campaign GM` requests `GET /campaigns/:campaignId/clue-board/:clueId/image` for an `Image Clue` currently published on the board THEN the system SHALL stream the private R2 image with `Cache-Control: private, no-cache`, `Vary: Cookie, Authorization`, and `ETag`/`304`; IF the clue is not on the board, archived, or the caller is not a member THEN `404`.
20. WHEN a `Clue Grant` is reclaimed/transferred (`ClueCustodyService.change`), a `Campaign Clue` is archived (`CampaignCluesService.archive`), a holding character leaves/is removed/is archived/deactivated (`CampaignCharactersService`), or the campaign is deleted (`CampaignsService.deleteCampaign`) THEN the system SHALL delete any corresponding `clue_board_entries` row inside the **same database transaction** and emit `clue-board:updated` post-commit.

**Independent test:** Run `test/clue-board.e2e-spec.ts` verifying publish/duplicate `409`/non-holder `403`, board read secrecy (no `gmLabel`), remove/non-owner `403`/`204`, private board image streaming + `304` + removal `404`, and transactional cascade deletes across reclaim, transfer, archive, member removal, character archival, and campaign deletion.

## Out of scope

| Excluded | Why |
| --- | --- |
| Live `Play Session` encounter & `Clue Board` React UI (`/campaigns/[campaignId]/play`) | Scheduled for Etapa 6 (`live-tabletop-workspace`) |
| 2D tactical grid, draggable tokens, fog of war, or React Flow node graph | Explicitly excluded by `docs/spec.md` |
| Automatic 60-day purge cron job for `Archived Campaign Clues` | Tombstone retention job is not part of Etapa 5 deliverables |
| `Spectator Access` exposure of encounters or `Clue Board` | Forbidden by `CONTEXT.md` boundary rules |
| Cypress E2E suite updates | Scheduled for Etapa 7 (`full-restyling-and-e2e`) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Monster instance HP clamping & default visibility | Initialize `currentHp = maxHp` from `normalizeMonsterThreatData`, clamp updates to `0..maxHp`, and default `isHpVisibleToPlayers` to `false` | Preserves paranormal horror tension unless the `Campaign GM` explicitly reveals monster HP | y |
| Existing `clue-custody` target rule for `deliver`/`transfer` | Require `status = 'active'` PC in `:campaignId` when delivering or transferring (matching `CONTEXT.md` `Clue Grant` definition and AC 14); keep existing grants administrable (`reclaim`) even if dormant | Aligns strictly with `CONTEXT.md` while keeping existing custody tests green | y |
| `Image Clue` inventory space | `totalSpace: 0` (same invariant as `Text Clues`) | `CONTEXT.md` mandates that `Campaign Clues` never consume carrying capacity | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| API `GET/POST/DELETE .../encounter*` | response shapes, role-filtered player projection, error codes (`400`, `401`, `403`, `404`, `409`), empty (`null`) | AC 1, AC 2, AC 3, AC 4, AC 5, AC 6, AC 7, AC 8, AC 9, AC 10, AC 11 |
| API `POST .../clues/:clueId/archive` & `restore`, `PUT .../custody` | grant conflict `409`, archived delivery `409`, Text + Image custody, targeted WS privacy | AC 12, AC 13, AC 14 |
| API `GET /characters/:characterId/inventory/clues/:clueId/image` | private headers, `ETag`/`304`, unauthorized `403`/`404` | AC 15 |
| API `GET/POST/DELETE /campaigns/:campaignId/clue-board*` | publish/remove auth, secrecy (no `gmLabel`), duplicate/archived `409`, private board image `200`/`304`/`404`, transactional cascades | AC 16, AC 17, AC 18, AC 19, AC 20 |
| API all new routes | versioning, rate limits | n/a - private single-version VTT API; existing NestJS global defaults apply |
| WS `/play-sessions` | `encounter:updated` projection secrecy, targeted `clue:granted`/`clue:reclaimed` isolation, `clue-board:updated` broadcast | AC 1, AC 9, AC 10, AC 14, AC 16, AC 18, AC 20 |

## Sources

- `docs/roadmap.md` — Etapa 5 (`encounters-and-clue-board-api`) deliverables and acceptance boundaries
- `docs/spec.md` — encounter tracker, isolated monster instances, live clue delivery alerts, and `Clue Board` consistency rules
- `CONTEXT.md` — canonical terminology for `Campaign Clue`, `Archived Campaign Clue`, `Clue Grant`, `Dormant Clue Grant`, `Clue Custody Event`, `Clue Board`, and `Play Session`
