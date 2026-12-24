# Play Session and Dice API checks

Profile: light
Plan: `.specs/features/play-session-and-dice-api/plan.md`

27 checks in 4 slices · 5 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Play Session Lifecycle & Campaign Hub Status · 5 files · 44 KB · ~11k

**C1** - `POST /campaigns/:campaignId/play-sessions` as `Campaign GM` with no active session creates a `play_sessions` row with `status: "active"`, returns `201` with `PlaySessionDto`, and emits `session:started` to `campaign:${campaignId}` (AC 1)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "GM starts play session and emits event"`

**C2** - `POST /campaigns/:campaignId/play-sessions` while an `active` session exists — including two concurrent requests hitting `play_sessions_active_campaign_unique` — returns `409` for the duplicate (AC 2)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "rejects duplicate and concurrent active play sessions with 409"`

**C3** - `POST /campaigns/:campaignId/play-sessions/:sessionId/end` as `Campaign GM` sets `status: "ended"` and `endedAt`, returns `200` with `PlaySessionDto`, and emits `session:ended` to `campaign:${campaignId}` (AC 3)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "GM ends active play session and emits event"`

**C4** - `POST /campaigns/:campaignId/play-sessions/:sessionId/end` on an already `ended` session returns `409` (AC 4)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "rejects ending an already ended session with 409"`

**C5** - `GET /campaigns/:campaignId/play-sessions/active` returns `200` with the active `PlaySessionDto` when active and `null` when idle (AC 5)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "returns active play session or null when idle"`

**C6** - `GET /campaigns/:campaignId/play-sessions` returns `200` with newest-first paginated `PlaySessionDto` items respecting `limit` and `cursor` (AC 6)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "lists play sessions newest first with pagination"`

**C7** - `GET /campaigns/:campaignId` returns `playSession: { status: "active", activeSessionId }` while an active session exists and `playSession: { status: "idle", activeSessionId: null }` otherwise (AC 7)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "reflects live playSession status on campaign hub"`

**C8** - Lifecycle endpoints return `400` on malformed UUIDs, `401` when unauthenticated, `404` for missing/soft-deleted/outsider campaigns or wrong-campaign sessions, and `403` when a `Campaign Player` tries to start or end a session (AC 8)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "enforces lifecycle status codes 400 401 403 404"`

**C9** - Generated OpenAPI document publishes typed DTO schemas for `play-sessions.dto.ts` and widened `CampaignPlaySessionSummaryDto` (`idle` / `active`) (AC 9)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "publishes openapi schemas for play sessions"`

### S2 - Authoritative Ordem Paranormal 1.3 Dice Engine · 2 files · 28 KB · ~7k

**C10** - Effective pool `A = baseAttribute + bonusDice - penaltyDice >= 1` rolls `A` `d20`s, keeps the maximum, marks the others dropped, and adds training bonus plus `flatModifier` (AC 10)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/play-sessions/ordem-dice-engine.spec.ts -t "rolls A d20 and keeps highest when A >= 1"`

**C11** - Effective pool `A <= 0` rolls `2 + Math.abs(A)` `d20`s, keeps the minimum, marks the others dropped, and adds training bonus plus `flatModifier` (AC 11)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/play-sessions/ordem-dice-engine.spec.ts -t "rolls 2 plus abs A d20 and keeps lowest when A <= 0"`

**C12** - Training bonuses map `untrained -> 0`, `trained -> 5`, `veteran -> 10`, `expert -> 15`, and all 28 base Ordem Paranormal RPG 1.3 catalog skills map to their canonical attribute (AC 12)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/play-sessions/ordem-dice-engine.spec.ts -t "maps training bonuses and all 28 skills"`

**C13** - Free formula evaluator handles optional `/r ` prefix and `+/-` integer and `NdS` terms deterministically via injected RNG without `eval` or `Function` (AC 13)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/play-sessions/ordem-dice-engine.spec.ts -t "evaluates bounded free dice formulas deterministically"`

**C14** - Invalid or oversized formulas (empty, `> 60` chars, `> 10` terms, `N < 1`, `N > 100`, `S < 2`, `S > 1000`, total dice `> 200`, flat `> 10000`, bad syntax) throw `BadRequestException` with a Brazilian Portuguese message (AC 14)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/play-sessions/ordem-dice-engine.spec.ts -t "rejects invalid and abusive formulas in Portuguese"`

**C15** - Kept natural `d20 >= criticalRange` (default `20`) sets `isCritical: true`, and `criticalMultiplier` (`2..6`) multiplies dice counts only and never flat modifiers (AC 15)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/play-sessions/ordem-dice-engine.spec.ts -t "flags critical checks and multiplies damage dice only"`

### S3 - Persisted Session Feed, Chat & Rolls REST API · 4 files · 48 KB · ~12k

**C16** - `POST /campaigns/:campaignId/play-sessions/:sessionId/chat` persists a `kind: "chat"` entry with monotonic `sequence`, returns `201`, and emits `session:feed-entry` (AC 16)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "posts chat message and persists sequence"`

**C17** - A `Campaign Player` sending `visibility: "gm-only"` on `/chat` or `/rolls`, or referencing a `characterId` they do not own or that is not an `active` PC in `:campaignId`, receives `403` (AC 17)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "forbids player gm-only and foreign character rolls"`

**C18** - A `Campaign GM` sending `visibility: "gm-only"` on `/chat` or `/rolls` persists `visibility: "gm-only"`, emits exclusively to `campaign:${campaignId}:gm`, and hides the entry from player `GET .../feed` (AC 18)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "isolates gm-only chat and rolls from players"`

**C19** - `POST /campaigns/:campaignId/play-sessions/:sessionId/rolls` supports `mode: "formula"`, `"attribute"`, and `"skill"`, resolves authoritatively from persisted character stats/skills, persists `kind: "dice-roll"`, returns `201`, and emits `session:feed-entry` (AC 19)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "executes formula attribute and skill rolls authoritatively"`

**C20** - `/chat` and `/rolls` return `409` on an `ended` session and `400` on invalid `message`, `formula`, `mode`, `bonusDice`/`penaltyDice`, `flatModifier`, or unknown `skillSlug` (AC 20)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "rejects chat and rolls on ended session or invalid payloads"`

**C21** - `GET /campaigns/:campaignId/play-sessions/:sessionId/feed` returns `200` ordered chronologically by `sequence` with `nextBeforeSequence`, showing `gm-only` rows only to the `Campaign GM` (AC 21)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "paginates feed chronologically and filters gm-only"`

### S4 - Socket.IO Gateway, Room Isolation, Revocation & Real-Time `Campaign State` · 5 files · 56 KB · ~14k

**C22** - Connecting to `/play-sessions` with a valid JWT (Bearer, `auth.token`, or `lf_access` cookie) and emitting `session:join` joins campaign/user rooms (plus `:gm` only for GM) and broadcasts `session:presence` (AC 22)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "authenticates websocket join and broadcasts presence"`

**C23** - Handshakes without a valid JWT, with a revoked `tokenVersion` JWT, or with a `Spectator Access` token are rejected/disconnected without entering any room (AC 23)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "rejects unauthenticated revoked and spectator sockets"`

**C24** - Authenticated `session:join` for a missing, soft-deleted, or outsider campaign emits `session:error` (`not-found`) and leaves the socket outside campaign rooms (AC 24)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "denies outsider socket join with not-found error"`

**C25** - With four simultaneous `Campaign Players` and the `Campaign GM` joined, `table` feed entries reach all five sockets while `gm-only` entries reach only the GM socket (AC 25)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "broadcasts to four concurrent players with gm secrecy"`

**C26** - Updating PC `Campaign State` or `Campaign Rituals` emits post-commit `campaign:state-updated` (clamped, `gmNotes: null` for players, full `gmNotes` for GM); updating a threat NPC emits exclusively to `campaign:${campaignId}:gm` (AC 26)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "broadcasts clamped campaign state with gmNotes and npc isolation"`

**C27** - Member removal/leave, campaign deletion, and user logout emit `session:revoked` and forcefully disconnect affected sockets so later broadcasts never arrive (AC 27)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/play-sessions.e2e-spec.ts -t "disconnects sockets on member removal campaign delete and logout"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /campaigns/:campaignId` statuses (4) | `200` C7 · `400` C8 · `401` C8 · `404` C8 | - |
| `POST /campaigns/:campaignId/play-sessions` statuses (6) | `201` C1 · `400` C8 · `401` C8 · `403` C8 · `404` C8 · `409` C2 | - |
| `GET /campaigns/:campaignId/play-sessions/active` statuses (4) | `200` C5 · `400` C8 · `401` C8 · `404` C8 | - |
| `GET /campaigns/:campaignId/play-sessions` statuses (4) | `200` C6 · `400` C8 · `401` C8 · `404` C8 | - |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/end` statuses (6) | `200` C3 · `400` C8 · `401` C8 · `403` C8 · `404` C8 · `409` C4 | - |
| `GET /campaigns/:campaignId/play-sessions/:sessionId/feed` statuses (4) | `200` C21 · `400` C8 · `401` C8 · `404` C8 | - |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/chat` statuses (6) | `201` C16 · `400` C20 · `401` C8 · `403` C17 · `404` C8 · `409` C20 | - |
| `POST /campaigns/:campaignId/play-sessions/:sessionId/rolls` statuses (6) | `201` C19 · `400` C20 · `401` C8 · `403` C17 · `404` C8 · `409` C20 | - |
| `WS /play-sessions` outcomes (3) | `101` C22 · `401` C23 · `404` C24 | - |
| Ordem 1.3 dice pool sign (2) | `A >= 1` C10 · `A <= 0` C11 | - |
| Training degree bonuses (4) | `untrained` C12 · `trained` C12 · `veteran` C12 · `expert` C12 | - |
| Roll modes (3) | `formula` C19 · `attribute` C19 · `skill` C19 | - |
| Feed visibility values (2) | `table` C16, C25 · `gm-only` C18, C25 | - |
| Socket token sources (3) | `Authorization: Bearer` C22 · `handshake.auth.token` C22 · `lf_access` cookie C22 | - |
| Socket revocation triggers (3) | member removal C27 · campaign delete C27 · logout C27 | - |
| `Landing` one-way doors (5) | door 1 C2, C16, C21 · door 2 C10, C11, C12, C13, C14, C15 · door 3 C9 · door 4 C22, C23, C24, C25 · door 5 C26, C27 | - |
| `Campaign State` broadcast scopes (2) | attached PC C26 · threat NPC C26 | - |

- Claims naming a status code, route, or WebSocket event: C1–C9, C16–C27 — each has a proof crossing the live NestJS HTTP or Socket.IO boundary against `loreforge_test`
- Dice math claims: C10–C15 — each has a pure deterministic Jest unit proof in `src/play-sessions/ordem-dice-engine.spec.ts`

## Swept

Where each unwritten requirement landed. All nine, one line each, every time.

- validation: C8, C14, C20 (UUID param `400`, bounded `/r` formula parser in Portuguese, roll/chat payload bounds)
- failure modes: C4, C20, C24 (ended-session `409`, invalid syntax `400`, outsider socket `session:error`)
- idempotency: C2, C4 (duplicate active session `409` via partial unique index; double-end `409`)
- authorization: C8, C17, C18, C23, C24, C25 (`JwtAuthGuard`, `404` anti-oracle, `403` non-GM/foreign PC, spectator token block, `:gm` room secrecy)
- concurrency: C2, C16, C25 (concurrent `POST /play-sessions` race blocked by `play_sessions_active_campaign_unique`; monotonic `sequence` ordering; 4+ concurrent sockets)
- data lifecycle: C3, C27 (`ended` sessions preserved in history; sockets revoked on member leave, campaign delete, and logout)
- dependency failure: n/a - single PostgreSQL + in-process Socket.IO server without Redis adapter; transaction errors fail closed without emitting post-commit events
- state transitions: C1, C3, C4, C20 (`idle` -> `active` -> `ended`; no `ended` -> `active` or writes to `ended`)
- observability: n/a - no new metrics/tracing requirements in Etapa 4; existing NestJS logging applies

## Handoff

Size, with the arithmetic, written after the checks exist and before any code.

Under the budget — one builder (`Bigorna`), no ask:

- S1 (schema/migration + `campaigns.dto.ts` 4.6 KB + `campaign-hub.helpers.ts` 4.2 KB + `play-sessions.controller.ts`/`service.ts`/`dto.ts` ~20 KB + E2E setup ~15 KB) = 44 KB (~11k)
- S2 (`ordem-dice-engine.ts` ~12 KB + `ordem-dice-engine.spec.ts` ~16 KB) = 28 KB (~7k)
- S3 (feed/chat/rolls handlers + DTOs + E2E specs ~48 KB) = 48 KB (~12k)
- S4 (`play-session-realtime.service.ts` + `play-sessions.gateway.ts` + hooks in `characters.service.ts`, `campaign-characters.service.ts`, `campaigns.service.ts`, `auth.service.ts` + Socket.IO E2E ~56 KB) = 56 KB (~14k)
- Shared reference (`schema.ts` excerpt, `monster-threat-data.ts` limits, `0001_ruleset_catalog.sql`) = 36 KB (~9k)
- Total: ~53k tokens, well under the 150k budget — single builder (`Bigorna`) on the Maestri canvas
