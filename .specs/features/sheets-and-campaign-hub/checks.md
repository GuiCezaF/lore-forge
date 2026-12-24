# Sheets and Campaign Hub checks

Profile: light
Plan: `.specs/features/sheets-and-campaign-hub/plan.md`

26 checks in 4 slices · 4 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Backend Campaign Hub Summary & Endpoint Hygiene · 4 files · 42 KB · ~11k

**C1** - `GET /campaigns/:campaignId` as the `Campaign GM` returns `200` with existing campaign fields, `viewerRole: "gm"`, `playSession: { status: "idle", activeSessionId: null }`, `spectatorAccess: { isActive: boolean }`, and attached non-deleted `npcs` (`id`, `name`, `npcMode`, `status`, `concept`, `archiveReason`, `campaignAttachedAt`, `statusChangedAt`) (AC 1)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/campaigns-hub.e2e-spec.ts -t "GM gets enriched hub summary"`

**C2** - `GET /campaigns/:campaignId` as a `Campaign Player` returns `200` with `viewerRole: "player"`, `playSession: { status: "idle", activeSessionId: null }`, and omits both `npcs` and `spectatorAccess` keys (AC 2)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/campaigns-hub.e2e-spec.ts -t "player summary omits gm-only fields"`

**C3** - Malformed `:campaignId` returns `400` on `GET /campaigns/:campaignId`, `PATCH /campaigns/:campaignId`, `DELETE /campaigns/:campaignId`, and `GET /campaigns/:campaignId/invitations` (AC 3)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/campaigns-hub.e2e-spec.ts -t "rejects malformed campaignId uuid with 400"`

**C4** - Unauthenticated requests return `401` on `GET /campaigns/:campaignId`, `PATCH /campaigns/:campaignId`, `DELETE /campaigns/:campaignId`, and `GET /campaigns/:campaignId/invitations` (AC 4)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/campaigns-hub.e2e-spec.ts -t "rejects unauthenticated requests with 401"`

**C5** - Authenticated non-member callers, missing UUIDs, or soft-deleted campaign IDs return `404` on `GET /campaigns/:campaignId`, `PATCH /campaigns/:campaignId`, `DELETE /campaigns/:campaignId`, and `GET /campaigns/:campaignId/invitations` (AC 5)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/campaigns-hub.e2e-spec.ts -t "returns 404 for outsider or missing campaign"`

**C6** - Authenticated `Campaign Player` (non-GM member) receives `403` on `PATCH /campaigns/:campaignId`, `DELETE /campaigns/:campaignId`, and `GET /campaigns/:campaignId/invitations` (AC 6)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/campaigns-hub.e2e-spec.ts -t "returns 403 for non-gm member"`

**C7** - `PATCH /campaigns/:campaignId` as the `Campaign GM` updates `name`, `description`, and `coverImageAssetId` and returns `200` with the updated campaign DTO (AC 7)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/campaigns-hub.e2e-spec.ts -t "GM updates campaign"`

**C8** - `DELETE /campaigns/:campaignId` as the `Campaign GM` returns `204` with an empty body, soft-deletes the campaign, deletes `campaign_spectator_access`, and archives attached characters (AC 8)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/campaigns-hub.e2e-spec.ts -t "GM deletes campaign with 204"`

**C9** - `GET /campaigns/:campaignId/invitations` as the `Campaign GM` returns `200` with pending invitations (`id`, `invitedUserId`, `invitedUserName`, `invitedUserShortCode`, `expiresAt`, `status`) (AC 9)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/campaigns-hub.e2e-spec.ts -t "GM lists pending invitations"`

**C10** - Generated OpenAPI document exposes typed `campaigns.dto.ts` schemas for `GET /campaigns/:campaignId`, `PATCH /campaigns/:campaignId`, `DELETE /campaigns/:campaignId`, and `GET /campaigns/:campaignId/invitations` (AC 10)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/campaigns-hub.e2e-spec.ts -t "publishes openapi schemas for campaign hub endpoints"`

### S2 - Complete `NPC Sheet` Creation, Editing & Library · 6 files · 28 KB · ~7k

**C11** - While `/mestre/npcs/[templateId]` or `/characters/[characterId]/edit` fetches `/characters/:id` and `/characters/:id/npc-stat-block` via `apiFetch`, a spinner with class `lf-spinner` and `role="status"` renders (AC 11)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/npc-template-editor.test.tsx -t "renders loading spinner while fetching npc"`

**C12** - When loading `/characters/:id` fails or returns `404` on `/mestre/npcs/[templateId]` or `/characters/[characterId]/edit`, a `HazardBanner` with `role="alert"` renders instead of a blank screen (AC 12)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/npc-template-editor.test.tsx -t "renders hazard banner on load failure"`

**C13** - `NpcSheetEditor` renders `name` as a single-line `<input>`, keeps narrative fields (`concept`, `appearance`, `personality`, `history`, `objective`, `playerNotes`), supports portrait upload and removal via defined `npc.removePortrait` key, and keeps each modular component under `450` lines (AC 13)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/npc-template-editor.test.tsx -t "renders narrative fields and portrait controls"`
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run i18n/messages.test.ts -t "defines npc and campaign hub messages"`

**C14** - In `npcMode === "threat"`, `NpcSheetEditor` hydrates `/npc-stat-block` and adds/edits/removes `attacks`, `resistances` (`resistance`, `vulnerability`, `immunity`), and `abilities` alongside the 5 attributes and combat stats (`threatLevel`, `hp`, `defense`, `fortitude`, `reflex`, `will`, `perception`, `movement`, `size`, `senses`, `notes`) (AC 14)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/npc-template-editor.test.tsx -t "hydrates and saves threat stat block arrays"`

**C15** - Submitting `NpcSheetEditor` with empty `name`, negative/non-integer combat stat, empty attack `name`, empty resistance `damageType` or non-integer `value`, or empty ability `name`/`description` blocks `saveActive` and renders a `HazardBanner` (`role="alert"`) (AC 15)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/npc-template-editor.test.tsx -t "validates narrative and threat fields before save"`

**C16** - On `/characters/npc/new`, `NpcSheetEditor` displays autosave draft status (`local`, `saving`, `saved`, `offline`); on an attached campaign NPC (`npcId`), it exposes archive confirmation calling `POST /characters/:id/archive` (AC 16)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/components/npc-template-editor.test.tsx -t "tracks draft status and archives attached npc"`

**C17** - `/mestre/npcs` renders status filter tabs (`all`, `draft`, `active`, `attached`, `archived`), copies via `"Copiar ficha"` (`POST /characters/:id/copy`), and renders confirmed delete exclusively when both `campaignId` and `campaignAttachedAt` are null (AC 17)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/mestre/npcs/page.test.tsx -t "filters copies and guards delete by attachment"`

### S3 - `Character Edit Draft` Conflict UX & Modular Character Sheet · 4 files · 52 KB · ~13k

**C18** - With `draft.conflicts.length > 0`, `characters/[characterId]/page.tsx` groups conflicts without `Object.groupBy`, localizes field headings (`name`, `nex`, `origin`, `characterClass`, `path`, `attributes`, `agility`, `strength`, `intellect`, `presence`, `vigor`, `skills`, `powers`, `selections`), renders `ConflictList` above the tab bar inside a `HazardBanner` (`role="alert"`), and shows conflict count next to disabled `"Salvar alterações"` (AC 18)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/characters/[characterId]/page.test.tsx -t "renders localized conflict banner above tabs"`

**C19** - Clicking `"Ir para Ficha"` switches active tab to `"sheet"` and clicking `"Ir para Perícias e poderes"` switches active tab to `"build"` (AC 19)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/characters/[characterId]/page.test.tsx -t "jumps to offending tab from conflict banner"`

**C20** - A character with non-null `campaignId` renders a clickable header link to `/campaigns/${character.campaignId}` (AC 20)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/characters/[characterId]/page.test.tsx -t "links attached character back to campaign hub"`

**C21** - The modularized character sheet preserves `"sheet"`, `"build"`, and `"description"` tabs, derived stats, live `Campaign State` resources, `Campaign Rituals`, and `CampaignInventoryPanel` with each module under `500` lines (AC 21)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/characters/[characterId]/page.test.tsx -t "preserves sheet tabs state rituals and inventory"`

### S4 - Dedicated Campaign Hub (`/campaigns/[campaignId]`) & Decongested `/campaigns` · 5 files · 55 KB · ~14k

**C22** - `/campaigns` uses `apiFetch` exclusively (zero raw `fetch`), stays under `350` lines, handles pending `Player Invitations` (`"Aceitar"` / `"Recusar"`), displays directory cards with `"Mestre"` / `"Jogador"` linking to `/campaigns/${campaign.id}`, and navigates to `/campaigns/${created.id}` after `"Nova campanha"` submission (AC 22)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/campaigns/page.test.tsx -t "renders directory invitations and navigates on create"`

**C23** - `/campaigns/[campaignId]` displays `.lf-spinner` (`role="status"`) while loading and `HazardBanner` (`role="alert"`) with a link back to `/campaigns` on `404`, `401`, or network failure (AC 23)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/campaigns/[campaignId]/page.test.tsx -t "handles loading and error states"`

**C24** - As `Campaign GM`, `/campaigns/[campaignId]` renders `"Mestre"` `StampBadge`, edit (`PATCH`) and confirmed delete (`DELETE`), `Play Session` (`idle`), `Campaign Clues` link (`/campaigns/${campaignId}/clues`), `Clue Board` status card, PC archive confirmations (`retired`, `deceased`), GM-only NPC panel with `"Vincular NPC"` (`PUT /campaigns/:id/npcs/:npcId` via `router.push`), member roster (`X / 9`), `Player Invitation` form (`lf-xxxxxx`) + `"Cancelar"`, and `Spectator Access` create/copy/rotate/revoke (AC 24)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/campaigns/[campaignId]/page.test.tsx -t "renders gm hub controls and actions"`

**C25** - As `Campaign Player`, `/campaigns/[campaignId]` renders `"Jogador"` `StampBadge`, confirmed leave (`DELETE /campaigns/:id/membership`), `Play Session` (`idle`), active PC sheet link (or `/characters/new` empty prompt), `Clue Board` status card, active PC attachment/reactivation (`PUT /campaigns/:id/characters/active` with confirmation when replacing an `inactive` sheet), PC roster, and member roster (`X / 9`), omitting GM-only controls (AC 25)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/campaigns/[campaignId]/page.test.tsx -t "renders player hub and hides gm controls"`

**C26** - `/campaigns/[campaignId]` and its extracted subcomponents use `apiFetch` exclusively (zero raw `fetch`) and define all new UI strings in `pt-BR.json` (AC 26)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/campaigns/[campaignId]/page.test.tsx -t "renders hub without raw fetch"`
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run i18n/messages.test.ts -t "defines npc and campaign hub messages"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /campaigns/:campaignId` statuses (4) | `200` C1, C2 · `400` C3 · `401` C4 · `404` C5 | - |
| `PATCH /campaigns/:campaignId` statuses (5) | `200` C7 · `400` C3 · `401` C4 · `403` C6 · `404` C5 | - |
| `DELETE /campaigns/:campaignId` statuses (5) | `204` C8 · `400` C3 · `401` C4 · `403` C6 · `404` C5 | - |
| `GET /campaigns/:campaignId/invitations` statuses (5) | `200` C9 · `400` C3 · `401` C4 · `403` C6 · `404` C5 | - |
| `viewerRole` summary projection (2) | `gm` C1 · `player` C2 | - |
| `npcMode` editor modes (2) | `narrative` C13 · `threat` C14 | - |
| NPC resistance `kind` values (3) | `resistance` C14 · `vulnerability` C14 · `immunity` C14 | - |
| NPC draft autosave states (4) | `local` C16 · `saving` C16 · `saved` C16 · `offline` C16 | - |
| NPC library status filter tabs (5) | `all` C17 · `draft` C17 · `active` C17 · `attached` C17 · `archived` C17 | - |
| `ConflictList` tab-jump field groups (2) | `"sheet"` (`name`, `nex`, `origin`, `characterClass`, `path`, `attributes`, `agility`, `strength`, `intellect`, `presence`, `vigor`) C18, C19 · `"build"` (`skills`, `powers`, `selections`) C18, C19 | - |
| GM PC archive reasons (2) | `retired` C24 · `deceased` C24 | - |
| `Landing` one-way doors (4) | door 1 C1, C2 · door 2 C3, C5, C6, C8 · door 3 C22, C24, C25 · door 4 C10 | - |
| `pt-BR.json` new NPC/Campaign/Hub keys (1) | C13, C26 (table-driven check of `npc.removePortrait` and hub keys) | - |

- Claims naming a status code, route or response shape: C1–C10 - each has a proof that crosses the NestJS HTTP boundary against the migrated `_test` database
- No other check claims more than the single case its proof exercises

## Swept

Where each unwritten requirement landed. All nine, one line each, every time.

- validation: C3, C15 (UUID param validation `400` on API; client UX validation blocking `saveActive` in `NpcSheetEditor`)
- failure modes: C12, C23 (error/404 `HazardBanner` alerts on NPC edit and Campaign Hub routes)
- idempotency: existing - `attachNpc` returns existing attached record when `npc.campaignId === campaignId` and `respondToInvitation` uses `onConflictDoNothing` in `CampaignsService`
- authorization: C2, C4, C5, C6, C25 (`JwtAuthGuard`, `404` anti-oracle for outsiders, `403` for non-GM members, omitted `npcs`/`spectatorAccess` keys for players, GM controls hidden in player hub)
- concurrency: existing - `invitePlayer`, `cancelInvitation`, `respondToInvitation`, and `attachNpc` execute inside PostgreSQL `FOR UPDATE` row locks in `CampaignsService`
- data lifecycle: C8, C16, C17, C24 (campaign soft-delete cascades spectator deletion and character archival; NPC delete restricted to never-attached sheets; PC/NPC archival confirmations)
- dependency failure: C12, C23 (network/API failure renders `HazardBanner` with recovery link rather than blank screen; `offline` draft status in C16)
- state transitions: C16, C17, C24, C25 (`draft` -> `active` -> `archived` for NPCs; `inactive` -> `active` replacement confirmation for PCs; `idle` `Play Session` slot)
- observability: n/a - no new logging, metrics, or tracing requirements in Etapa 3; existing NestJS request/error logging applies

## Handoff

Size, with the arithmetic, written after the checks exist and before any code.

Under the budget — one builder, no ask:

- S1 (`campaigns.controller.ts` 9.1 KB + `campaigns.service.ts` 23.7 KB + new `campaigns.dto.ts` ~4 KB + E2E test ~5 KB) = 42 KB (~11k)
- S2 (`npc-template-editor.tsx` 11.2 KB + `mestre/npcs/page.tsx` 4.5 KB + `[templateId]/page.tsx` 0.9 KB + `[characterId]/edit/page.tsx` 1.0 KB + subcomponents/tests ~10 KB) = 28 KB (~7k)
- S3 (`characters/[characterId]/page.tsx` 42.8 KB + subcomponents/tests ~9 KB) = 52 KB (~13k)
- S4 (`campaigns/page.tsx` 38.8 KB + new `[campaignId]/page.tsx` + subcomponents/tests ~16 KB) = 55 KB (~14k)
- Shared (`messages/pt-BR.json` 20.8 KB + `app-ui.tsx` reference 8.2 KB) = 29 KB (~7k)
- Total: ~52k tokens (existing footprint 165,159 B / 4 ≈ 41k tokens + new files ~11k tokens), well under the 150k budget - one builder

- **Boundary:** C1-C26 implemented (uncommitted pending `the-judge`)
- **Settled mid-build:** Added `(): AnyPgColumn =>` return annotations on circular FKs in `apps/api/src/database/schema.ts` to eliminate Drizzle `any` collapse (clearing 10 pre-existing ESLint errors in `campaigns.service.ts`); used semantic `role="tablist"`/`role="tab"` on character sheet tabs for `jsx-a11y`; checked row presence on `campaignSpectatorAccess` (no `revokedAt` column — revoking deletes the row)
- **Abandoned:** None — both parallel builders stayed strictly inside their app boundaries
