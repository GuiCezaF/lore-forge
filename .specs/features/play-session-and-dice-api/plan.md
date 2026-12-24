# Play Session and Dice API

## Problem

LoreForge cannot run a live tabletop session inside the backend today:

- `GET /campaigns/:campaignId` hardcodes `playSession: { status: 'idle', activeSessionId: null }` (`apps/api/src/campaigns/campaign-hub.helpers.ts:95-98`), and there is no `play_sessions` or `session_feed_entries` persistence in PostgreSQL.
- There is no REST API to start, inspect, list, or end a `Play Session`, nor to record or paginate chat messages, dice rolls, clue events, or combat events chronologically with `gm-only` visibility filtering.
- There is no authoritative **Ordem Paranormal RPG 1.3** dice engine on the backend (`A >= 1` keep highest of `A` d20, `A <= 0` keep lowest of `2 + |A|` d20, training bonuses `0/5/10/15`, critical multiplier on dice count, and safe bounded `/r` formula parsing).
- There is no Socket.IO WebSocket gateway (`@nestjs/websockets` / `@nestjs/platform-socket.io`), no isolated GM/user room topology, no real-time broadcast when `Campaign State` (`PV`, `SAN`, `PE`, conditions, temporary effects, `Campaign Rituals`) updates, and no forced socket disconnection when a member leaves/is removed, a campaign is deleted, or a user logs out (`tokenVersion` invalidation).

No external support metrics or dates exist in the source docs; evidence comes from direct repository inspection, `docs/roadmap.md` Etapa 4, and `docs/spec.md`.

When this ships, the `Campaign GM` and up to nine `Campaign Players` can open, join, chat, roll authoritative Ordem Paranormal RPG 1.3 dice (including secret GM rolls), receive real-time `Campaign State` updates without polling, and enforce immediate socket revocation on removal or logout.

## Flow

Reuses `JwtAuthGuard`, `AuthService.verifyAccessToken` (including `tokenVersion` revocation checks), `CampaignsService`, `CampaignCharactersService`, `CharactersService`, `RulesService`, and `MONSTER_LIMITS` dice-formula bounds (`AD-004`) instead of duplicating auth, campaign-access, or rules logic.

1. `PlaySessionsController` (door 3) validates UUID params (`400`), enforces `JwtAuthGuard` (exists), and delegates lifecycle, feed, chat, and roll requests to `PlaySessionsService` (door 1, door 3).
2. `PlaySessionsService` verifies campaign membership/ownership (`404` anti-oracle for missing/outsider campaigns, `403` for non-GM on GM-only actions), enforces at most one `active` `Play Session` per campaign via partial unique index (door 1), and calls `ordem-dice-engine` (door 2) for authoritative **Ordem Paranormal RPG 1.3** pools, critical multipliers, and bounded `/r` formulas.
3. `fetchCampaignHubSummary` (exists) queries `play_sessions` for an `active` row and returns live `playSession: { status: 'active' | 'idle', activeSessionId }` on `GET /campaigns/:campaignId` (door 3).
4. `PlaySessionsGateway` (door 4) authenticates Socket.IO handshakes on namespace `/play-sessions` via existing Bearer token or `lf_access` cookie using `AuthService.verifyAccessToken` (exists), rejecting unauthenticated clients and `Spectator Access` tokens; joins authorized users into `campaign:${campaignId}`, `campaign:${campaignId}:user:${userId}`, `user:${userId}`, and (GM only) `campaign:${campaignId}:gm`.
5. `PlaySessionRealtimeService` (door 5, `@Global()` provider injected via `@Optional()` into `CharactersService`, `CampaignCharactersService`, `CampaignsService`, and `AuthService`) emits post-commit `session:started`, `session:ended`, `session:presence`, `session:feed-entry`, and `campaign:state-updated` events (stripping `gmNotes` from player room, keeping threat NPC state strictly in GM room) and disconnects sockets on member removal, campaign deletion, or logout.

```mermaid
flowchart TD
    HTTP["REST Request"] --> CTRL["PlaySessionsController (door 3)"]
    CTRL --> SVC["PlaySessionsService (door 1)"]
    SVC --> DICE["ordem-dice-engine (door 2)"]
    SVC --> DB["PostgreSQL: play_sessions / session_feed_entries (door 1)"]
    SVC --> RT["PlaySessionRealtimeService (door 5)"]
    WS["Socket.IO /play-sessions"] --> GW["PlaySessionsGateway (door 4)"]
    GW --> AUTH["AuthService.verifyAccessToken (exists)"]
    GW --> RT
    CHAR["CharactersService (exists)"] --> RT
    MEM["CampaignCharactersService / CampaignsService / AuthService (exists)"] --> RT
    HUB["fetchCampaignHubSummary (exists)"] --> DB
```

## Impact

| Front | What changes |
| --- | --- |
| domain | new term: `Play Session` - GM-started live table session per campaign (`active` or `ended`), lives in `play-sessions` |
| domain | new term: `Session Feed Entry` - append-only chronological log entry (`chat`, `dice-roll`, `clue-event`, `combat-event`) with `visibility: 'table' \| 'gm-only'`, lives in `play-sessions` |
| domain | new term: `Ordem Dice Roll` - authoritative base 1.3 `Nd20` pool or bounded `/r` expression result with kept/dropped dice and critical breakdown, lives in `play-sessions` |
| domain | existing term: `CampaignPlaySessionSummaryDto` - `status` widens from `'idle'` to `'idle' \| 'active'` in `apps/api/src/campaigns/campaigns.dto.ts` and `apps/api/src/campaigns/campaign-hub.helpers.ts`; callers checking `playSession.status === 'idle'` (`apps/web/app/(protected)/campaigns/[campaignId]/page.tsx`, `apps/api/test/campaigns-hub.e2e-spec.ts`) remain compatible when no session is active |
| stored data | additive migration `apps/api/drizzle/0015_play_sessions_and_feed.sql` creating `play_sessions` and `session_feed_entries`; nothing to backfill on existing tables |

## Relations

```mermaid
erDiagram
    campaigns ||--o{ play_sessions : "hosts at most one active (partial unique, door 1)"
    users ||--o{ play_sessions : "starts / ends"
    play_sessions ||--o{ session_feed_entries : "records chronologically (sequence, door 1)"
    users ||--o{ session_feed_entries : "authors"
    characters ||--o{ session_feed_entries : "optional actor sheet"
```

One-way constraints: partial unique `play_sessions_active_campaign_unique` limiting at most one `active` session per campaign (door 1); check constraints enforcing `status` in `('active', 'ended')`, `kind` in `('chat', 'dice-roll', 'clue-event', 'combat-event')`, and `visibility` in `('table', 'gm-only')` (door 1); monotonic `sequence` on `session_feed_entries` (door 1). No columns and no types here.

## Surface

Only routes and WebSocket events this feature adds or whose signature changes.

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `GET /campaigns/:campaignId` | `campaignId` (UUID param) | existing fields · `playSession` (`status: idle or active`, `activeSessionId`) | `200`, `400`, `401`, `404` |
| `POST /campaigns/:campaignId/play-sessions` | `campaignId` (UUID param), optional `title` | `PlaySessionDto` | `201`, `400`, `401`, `403`, `404`, `409` |
| `GET /campaigns/:campaignId/play-sessions/active` | `campaignId` (UUID param) | `PlaySessionDto` or `null` | `200`, `400`, `401`, `404` |
| `GET /campaigns/:campaignId/play-sessions` | `campaignId` (UUID param), optional `limit` · `cursor` | `items: PlaySessionDto[]` · `nextCursor` | `200`, `400`, `401`, `404` |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/end` | `campaignId`, `sessionId` (UUID params) | `PlaySessionDto` | `200`, `400`, `401`, `403`, `404`, `409` |
| `GET /campaigns/:campaignId/play-sessions/:sessionId/feed` | `campaignId`, `sessionId`, optional `limit` · `beforeSequence` | `items: SessionFeedEntryDto[]` · `nextBeforeSequence` | `200`, `400`, `401`, `404` |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/chat` | `campaignId`, `sessionId`, `message`, optional `characterId` · `visibility` | `SessionFeedEntryDto` | `201`, `400`, `401`, `403`, `404`, `409` |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/rolls` | `campaignId`, `sessionId`, discriminated `mode` (`formula` · `attribute` · `skill`), optional `characterId` · `visibility` · `bonusDice` · `penaltyDice` · `flatModifier` · `criticalRange` · `criticalMultiplier` · `label` | `SessionFeedEntryDto` | `201`, `400`, `401`, `403`, `404`, `409` |
| `WS /play-sessions` | handshake JWT (Bearer or cookie); `session:join` / `session:leave` (`campaignId`) | `session:started` · `session:ended` · `session:presence` · `session:feed-entry` · `campaign:state-updated` · `session:revoked` · `session:error` | `101`, `401`, `404` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Door 1: `play_sessions` & `session_feed_entries` schema invariants | Migration `apps/api/drizzle/0015_play_sessions_and_feed.sql` with partial unique index `play_sessions_active_campaign_unique` on `play_sessions(campaign_id) WHERE status = 'active'`, check constraints `status IN ('active', 'ended')`, `kind IN ('chat', 'dice-roll', 'clue-event', 'combat-event')`, `visibility IN ('table', 'gm-only')`, and monotonic `sequence` (`serial`) on `session_feed_entries` | Application-level existence check without partial unique index — concurrent `POST /play-sessions` races produce duplicate active rooms; timestamp-only feed ordering — ties in the same millisecond reorder concurrent rolls |
| Door 2: Authoritative Ordem Paranormal 1.3 dice engine | Pure module `ordem-dice-engine.ts` accepting injectable RNG `(min, max) => number` (default `crypto.randomInt`), `A = baseAttribute + bonusDice - penaltyDice` (`A >= 1` rolls `A` d20 keeping max; `A <= 0` rolls `2 + Math.abs(A)` d20 keeping min), training bonuses `{ untrained: 0, trained: 5, veteran: 10, expert: 15 }`, critical multiplier multiplying dice count only (never flat bonuses), and strict linear parser supporting `+/-` integer and `NdS` terms (`1..60` chars, `1..10` terms, `1 <= N <= 100`, `2 <= S <= 1000`, total dice `<= 200`, flat `0..10000`, zero `eval`/`Function`) | Third-party expression evaluator or `eval`/`new Function` — introduces code-injection and CPU/memory DoS surfaces and diverges from `AD-004` bounded formula rules |
| Door 3: Synchronized OpenAPI DTOs & widened hub summary | Typed `@nestjs/swagger` DTO classes in `apps/api/src/play-sessions/play-sessions.dto.ts` bound via `@ApiOkResponse`/`@ApiCreatedResponse`/`@ApiBody`, plus `CampaignPlaySessionStatus = 'idle' \| 'active'` in `apps/api/src/campaigns/campaigns.dto.ts` | Inline untyped response objects — hides WebSocket/REST session shapes from OpenAPI consumed by Stage 6 (`live-tabletop-workspace`) |
| Door 4: Socket.IO WebSocket stack & room isolation | Add `@nestjs/websockets@^11.0.1`, `@nestjs/platform-socket.io@^11.0.1`, `socket.io` (and `socket.io-client` dev dep) on namespace `/play-sessions` with CORS matching `FRONTEND_BASE_URL`, authenticating handshakes via `AuthService.verifyAccessToken` (Bearer or `lf_access` cookie), rejecting unauthenticated and `Spectator Access` tokens, and isolating rooms `campaign:${campaignId}`, `campaign:${campaignId}:gm`, `campaign:${campaignId}:user:${userId}`, and `user:${userId}` | Raw `ws` without room primitives or client polling — cannot express scoped `gm-only` vs `table` vs per-user rooms mandated by `docs/spec.md` for Stages 4, 5, and 6 |
| Door 5: Decoupled `@Global()` `PlaySessionRealtimeService` | Dedicated `@Global()` realtime provider exported cleanly and injected with `@Optional()` into `CharactersService`, `CampaignCharactersService`, `CampaignsService`, and `AuthService` to broadcast post-commit `campaign:state-updated` (stripping `gmNotes` from player room, keeping threat NPC state in GM room only) and force-disconnect revoked sockets | Importing `PlaySessionsModule` directly into `AuthModule`/`CampaignsModule`/`CharactersModule` — creates circular NestJS DI cycles and breaks existing isolated unit specs |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Play Session Lifecycle & Campaign Hub Status (P1)

A `Campaign GM` starts and ends at most one `active` `Play Session` per campaign while `GET /campaigns/:campaignId` reports live session state.

**Acceptance Criteria**

1. WHEN an authenticated `Campaign GM` sends `POST /campaigns/:campaignId/play-sessions` with no active session THEN the system SHALL create a `play_sessions` row with `status: "active"`, return `201` with `PlaySessionDto`, and emit `session:started` to `campaign:${campaignId}`.
2. IF a `Campaign GM` sends `POST /campaigns/:campaignId/play-sessions` while an `active` session already exists for that campaign (including concurrent requests hitting `play_sessions_active_campaign_unique`) THEN the system SHALL return `409`.
3. WHEN an authenticated `Campaign GM` sends `POST /campaigns/:campaignId/play-sessions/:sessionId/end` for an `active` session THEN the system SHALL set `status: "ended"` and `endedAt`, return `200` with `PlaySessionDto`, and emit `session:ended` to `campaign:${campaignId}`.
4. IF `POST /campaigns/:campaignId/play-sessions/:sessionId/end` targets a session already in `ended` status THEN the system SHALL return `409`.
5. WHEN an authenticated `Campaign GM` or `Campaign Player` requests `GET /campaigns/:campaignId/play-sessions/active` THEN the system SHALL return `200` with the active `PlaySessionDto` or `null` when idle.
6. WHEN an authenticated `Campaign GM` or `Campaign Player` requests `GET /campaigns/:campaignId/play-sessions` THEN the system SHALL return `200` with newest-first paginated `PlaySessionDto` items (`limit` default `20`, max `50`).
7. WHEN an authenticated `Campaign GM` or `Campaign Player` requests `GET /campaigns/:campaignId` THEN the system SHALL return `playSession: { status: "active", activeSessionId }` while an active session exists and `playSession: { status: "idle", activeSessionId: null }` otherwise.
8. IF `:campaignId` or `:sessionId` is malformed UUID THEN the system SHALL return `400`; IF unauthenticated THEN `401`; IF missing/soft-deleted/outsider campaign or wrong-campaign session THEN `404`; IF a `Campaign Player` attempts to start or end a session THEN `403`.
9. The system SHALL publish typed `@nestjs/swagger` DTO schemas in `apps/api/src/play-sessions/play-sessions.dto.ts` and widened `CampaignPlaySessionStatus` in `apps/api/src/campaigns/campaigns.dto.ts`.

**Independent test:** Boot NestJS E2E against `loreforge_test` and verify `POST`, duplicate `409`, concurrent `409`, `/active`, history pagination, hub `playSession` reflection, `end`, double-end `409`, `400`/`401`/`403`/`404`, and OpenAPI schemas.

### S2: Authoritative Ordem Paranormal 1.3 Dice Engine (P1)

A pure deterministic engine computes **Ordem Paranormal RPG 1.3** attribute pools, skill checks, critical hits, and bounded `/r` formulas with zero dynamic code evaluation.

**Acceptance Criteria**

10. WHEN rolling an attribute or skill check with effective pool `A = baseAttribute + bonusDice - penaltyDice >= 1` THEN the system SHALL roll `A` `d20`s, keep the maximum value, mark all other `d20`s as dropped, and add training bonus plus `flatModifier`.
11. WHEN rolling an attribute or skill check with effective pool `A <= 0` THEN the system SHALL roll `2 + Math.abs(A)` `d20`s, keep the minimum value, mark all other `d20`s as dropped, and add training bonus plus `flatModifier`.
12. WHEN resolving a skill degree THEN the system SHALL apply `0` for untrained, `5` for trained, `10` for veteran, and `15` for expert, using the base Ordem Paranormal RPG 1.3 skill-to-attribute mapping across all 28 catalog skills.
13. WHEN evaluating a free dice formula (with or without leading `/r ` prefix) containing `+/-` integer and `NdS` terms THEN the system SHALL compute each die roll, term subtotal, and final total deterministically from the injected RNG without calling `eval` or `Function`.
14. IF a free formula is empty, longer than `60` characters, has more than `10` terms, has `N < 1` or `N > 100`, has `S < 2` or `S > 1000`, exceeds `200` total dice across terms, has a flat integer outside `0..10000`, or contains invalid syntax/operators THEN the system SHALL throw a `BadRequestException` with a clear Brazilian Portuguese message.
15. WHEN a `d20` check's kept natural die is `>= criticalRange` (default `20`, configurable `1..20`) THEN the system SHALL flag `isCritical: true`; WHEN rolling critical damage with `criticalMultiplier` (`2..6`), the system SHALL multiply dice counts only and never flat modifiers.

**Independent test:** Run pure Jest unit suite `src/play-sessions/ordem-dice-engine.spec.ts` with deterministic RNG sequences covering `A >= 1`, `A <= 0`, all 4 training degrees, all 28 skill mappings, valid/invalid formulas, total-dice cap, critical flags, and critical multiplier semantics.

### S3: Persisted Session Feed, Chat & Rolls REST API (P1)

Participants append chat messages and authoritative dice rolls to an active session's persisted feed and read paginated history with strict `gm-only` isolation.

**Acceptance Criteria**

16. WHEN a `Campaign GM` or `Campaign Player` sends `POST /campaigns/:campaignId/play-sessions/:sessionId/chat` with a trimmed message (`1..2000` chars) on an `active` session THEN the system SHALL persist a `session_feed_entries` row (`kind: "chat"`, monotonic `sequence`), return `201`, and emit `session:feed-entry` to authorized room(s).
17. IF a `Campaign Player` sends `visibility: "gm-only"` on `/chat` or `/rolls`, OR sends a `characterId` they do not own or that is not an `active` PC in `:campaignId` THEN the system SHALL return `403`.
18. WHEN a `Campaign GM` sends `visibility: "gm-only"` on `/chat` or `/rolls` THEN the system SHALL persist the entry with `visibility: "gm-only"`, emit `session:feed-entry` exclusively to `campaign:${campaignId}:gm`, and exclude it from player `GET .../feed` responses.
19. WHEN a user sends `POST /campaigns/:campaignId/play-sessions/:sessionId/rolls` with `mode: "formula"`, `"attribute"`, or `"skill"` on an `active` session THEN the system SHALL validate the input (`bonusDice`/`penaltyDice` integers `0..10`, `flatModifier` integer `-100..100`, `characterId` required for `attribute`/`skill`), resolve the roll authoritatively using `ordem-dice-engine` and persisted character stats/skills, persist `kind: "dice-roll"`, return `201`, and emit `session:feed-entry` to authorized room(s).
20. IF `/chat` or `/rolls` targets an `ended` session THEN the system SHALL return `409`; IF `message` is empty/over `2000` chars, `formula` is invalid, `mode` is invalid, or `skillSlug` is unknown THEN the system SHALL return `400`.
21. WHEN an authenticated `Campaign GM` or `Campaign Player` requests `GET /campaigns/:campaignId/play-sessions/:sessionId/feed` with optional `limit` (default `50`, max `100`) and `beforeSequence` THEN the system SHALL return `200` ordered chronologically by `sequence` with `nextBeforeSequence`, including `gm-only` entries only for the `Campaign GM` (never for `Campaign Players`).

**Independent test:** Run NestJS E2E tests in `test/play-sessions.e2e-spec.ts` covering chat, `/r` formula rolls, PC attribute/skill rolls, player `gm-only` rejection (`403`), cross-player character roll rejection (`403`), ended-session rejection (`409`), feed pagination by `sequence`, and strict `gm-only` filtering.

### S4: Socket.IO Gateway, Room Isolation, Revocation & Real-Time `Campaign State` (P1)

Real-time clients connect to `/play-sessions` with verified JWTs, stay isolated to authorized rooms, receive live `Campaign State` broadcasts, and are disconnected upon removal or logout.

**Acceptance Criteria**

22. WHEN a Socket.IO client connects to `/play-sessions` with a valid access JWT (via `Authorization: Bearer`, `handshake.auth.token`, or `lf_access` cookie) and emits `session:join` for a campaign where they are `Campaign GM` or `Campaign Player` THEN the system SHALL join `campaign:${campaignId}`, `campaign:${campaignId}:user:${userId}`, and `user:${userId}` (plus `campaign:${campaignId}:gm` exclusively for the `Campaign GM`) and broadcast updated `session:presence` to `campaign:${campaignId}`.
23. IF a Socket.IO client connects without a valid JWT, with a revoked `tokenVersion` JWT, or with a `Spectator Access` token THEN the system SHALL disconnect/reject the handshake immediately without admitting the client to any room.
24. IF an authenticated Socket.IO client emits `session:join` for a non-existent, soft-deleted, or outsider campaign THEN the system SHALL emit `session:error` with code `not-found` and leave the client out of the campaign rooms.
25. WHEN at least four simultaneous `Campaign Players` and the `Campaign GM` are joined to the same campaign THEN the system SHALL deliver `table` feed entries to all five sockets and deliver `gm-only` feed entries exclusively to the `Campaign GM` socket.
26. WHEN `CharactersService` updates `Campaign State` (`updateCampaignState`) or `Campaign Rituals` (`putCampaignRitual`, `deleteCampaignRitual`) for an attached PC THEN the system SHALL emit post-commit `campaign:state-updated` with clamped values and `gmNotes: null` to `campaign:${campaignId}` (excluding `gm` room) and full state (including `gmNotes`) to `campaign:${campaignId}:gm`; WHEN updated for a threat NPC, the system SHALL emit `campaign:state-updated` exclusively to `campaign:${campaignId}:gm`.
27. WHEN a member leaves or is removed (`CampaignCharactersService.leaveCampaign`), a campaign is deleted (`CampaignsService.deleteCampaign`), or a user logs out (`AuthService.logoutFromCookies`) THEN the system SHALL emit `session:revoked` and forcefully disconnect the affected sockets from the campaign (or all user rooms on logout) so subsequent broadcasts never reach them.

**Independent test:** Run NestJS E2E tests in `test/play-sessions.e2e-spec.ts` with real `socket.io-client` instances (GM, 4 concurrent players, outsider, unauthenticated, spectator token) asserting room secrecy, presence updates, clamped `campaign:state-updated` broadcasts, stripped `gmNotes`, NPC GM-only isolation, and forced disconnect on member removal, campaign delete, and logout.

## Out of scope

| Excluded | Why |
| --- | --- |
| Encounters, initiative tracker, monster instances, and `Clue Board` REST/WS APIs | Scheduled for Etapa 5 (`encounters-and-clue-board-api`) |
| Live `Play Session` React UI (`/campaigns/[campaignId]/play`) and Socket.IO web client | Scheduled for Etapa 6 (`live-tabletop-workspace`) |
| `Spectator Access` real-time streaming | Explicitly forbidden by `docs/spec.md` and `CONTEXT.md` boundary rules |
| Redis Socket.IO adapter for horizontal multi-instance scaling | Single-instance private VTT scope per `AGENTS.md` |
| Web/Cypress E2E tests | Etapa 4 is backend-only; full flow Cypress E2E runs in Etapa 7 |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Skill-to-attribute base mapping for Ordem Paranormal RPG 1.3 | Store canonical 28-skill mapping in `ordem-dice-engine.ts` (`FOR`: `atletismo`, `luta`; `AGI`: `acrobacia`, `crime`, `furtividade`, `iniciativa`, `pilotagem`, `pontaria`, `reflexos`; `INT`: `atualidades`, `ciencia`, `investigacao`, `medicina`, `ocultismo`, `profissao`, `sobrevivencia`, `tatica`, `tecnologia`; `PRE`: `adestramento`, `artes`, `diplomacia`, `enganacao`, `intimidacao`, `intuicao`, `percepcao`, `religiao`, `vontade`; `VIG`: `fortitude`) | `rule_skills` table has only `slug` and `name`; keeping the pure mapping in `ordem-dice-engine.ts` avoids unnecessary schema backfill while allowing optional `attributeOverride` on skill roll requests | y |
| `feed` endpoint ordering & pagination cursor | `GET .../feed` returns entries ordered by `sequence ASC` (chronological slice) fetching the latest `limit` rows by default and older slices via `beforeSequence` | Matches chronological tabletop feed rendering and avoids timestamp tie collisions | y |
| Socket.IO CORS & handshake token sources | Allow origins matching `FRONTEND_BASE_URL` with `credentials: true`; accept token from `handshake.auth.token`, `Authorization: Bearer ...`, or `lf_access` cookie | Matches existing HTTP CORS and `JwtAuthGuard` conventions while remaining ergonomic for browser and test clients | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| API `GET /campaigns/:campaignId` | live `playSession` status shape and codes | AC 7, AC 8 |
| API `POST/GET /campaigns/:campaignId/play-sessions*` | response shapes, error codes (`400`, `401`, `403`, `404`, `409`), empty active (`null`), pagination | AC 1, AC 2, AC 3, AC 4, AC 5, AC 6, AC 8, AC 9 |
| API `GET .../feed`, `POST .../chat`, `POST .../rolls` | chronological ordering, `gm-only` filtering, bounds, error codes | AC 16, AC 17, AC 18, AC 19, AC 20, AC 21 |
| API all new `/play-sessions*` routes | versioning, rate limits | n/a - private single-version VTT API; existing NestJS global defaults apply |
| WS `/play-sessions` | auth rejection, spectator block, outsider error, presence, broadcast secrecy, forced revocation disconnect | AC 22, AC 23, AC 24, AC 25, AC 26, AC 27 |
| dice engine `ordem-dice-engine` | pool rule, training degrees, bounded `/r` syntax, Portuguese validation errors, critical semantics | AC 10, AC 11, AC 12, AC 13, AC 14, AC 15 |

## Sources

- `docs/roadmap.md` — Etapa 4 (`play-session-and-dice-api`) deliverables and acceptance criteria
- `docs/spec.md` — `Play Session`, authoritative dice engine, real-time `Campaign State`, and WebSocket room isolation requirements
- `CONTEXT.md` — canonical terminology for `Play Session`, `Campaign GM`, `Campaign Player`, `Campaign Character`, `Campaign State`, `Campaign Ritual`, `NPC Sheet`, and `Spectator Access`
