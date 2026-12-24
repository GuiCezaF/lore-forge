# Sheets and Campaign Hub

## Problem

Campaign administration, `NPC Sheet` authoring, and `Character Edit Draft` conflict recovery are fragmented or incomplete today:

- `apps/web/app/(protected)/campaigns/page.tsx` (`1,058` lines) combines the campaign directory, pending `Player Invitations` inbox, campaign editing, member management, `Spectator Access`, PC attachment/archiving, and NPC attachment into one overcrowded page with raw `fetch` calls at lines `93`, `110`, `303`, `322`, and `343`. There is no dedicated `/campaigns/[campaignId]` Campaign Hub route.
- `GET /campaigns/:campaignId` omits `viewerRole`, `playSession` status, GM-private attached `NPC Sheets`, and `Spectator Access` state, forcing the client to issue extra fetches and infer ownership from `ownerUserId`. Malformed `:campaignId` params bypass UUID validation on `GET`/`PATCH`/`DELETE /campaigns/:campaignId` and `GET /campaigns/:campaignId/invitations`; `DELETE /campaigns/:campaignId` omits `@HttpCode(204)` despite `@ApiNoContentResponse`; and `listCampaignInvitations` throws `403` instead of `404` when a campaign does not exist or the caller is not a member.
- `NpcSheetEditor` (`apps/web/app/components/npc-template-editor.tsx`) renders `name` as a multi-line `<textarea>`, references a missing `npc.removePortrait` key in `apps/web/messages/pt-BR.json`, omits `size`, `senses`, `notes`, and dynamic `attacks`, `resistances`, and `abilities` editors required by `NpcStatBlocksService`, and `/mestre/npcs/[templateId]/page.tsx` never fetches `/characters/:id/npc-stat-block` or displays loading/error states. `/mestre/npcs/page.tsx` lacks status filters, sheet copying, and Stage 1 *Tabloide Oculto* styling.
- `apps/web/app/(protected)/characters/[characterId]/page.tsx` (`1,351` lines) uses `Object.groupBy` in `ConflictList` (unsupported under `tsconfig.json` `target: "ES2017"`), renders conflicts below the tab content with raw English field keys and no tab-jump controls, shows no conflict count beside the disabled `"Salvar alterações"` button, and has no clickable link back to `/campaigns/${character.campaignId}`.

No support metrics or dates exist in the source docs; the evidence comes from direct repository inspection and `docs/roadmap.md` Etapa 3.

When this ships, a `Campaign GM` or `Campaign Player` navigates from a decongested `/campaigns` directory into a dedicated `/campaigns/[campaignId]` Campaign Hub backed by a role-filtered summary endpoint, authors complete narrative or threat `NPC Sheets` with attacks/resistances/abilities, and resolves `Character Edit Draft` conflicts in one click from a modularized character sheet.

## Flow

Reuses `JwtAuthGuard`, `CampaignsService.getCampaignAccess`, `NpcStatBlocksService`, `apiFetch`, `CampaignInventoryPanel`, and Stage 1 `app-ui.tsx` primitives (`StampBadge`, `HazardBanner`, `EditorialMasthead`, `PageBackLink`, `TabButton`, button/input styles) instead of duplicating auth, storage, or tabloid UI code.

1. Request with `:campaignId` enters `CampaignsController` (exists) -> validates UUID format (`400`), enforces `JwtAuthGuard` (exists), delegates to `CampaignsService` (exists), and returns typed OpenAPI DTOs from `campaigns.dto.ts` (door 4).
2. `CampaignsService.getCampaign` (exists) -> reads campaign, members, and PCs, computes `viewerRole` (`'gm' | 'player'`), adds `playSession: { status: 'idle', activeSessionId: null }`, and only when `viewerRole === 'gm'` queries attached `NPC Sheets` and `campaignSpectatorAccess` existence (door 1, door 2).
3. `NpcSheetEditor` (exists) and subcomponents (new, no door - placement per conventions) -> `/mestre/npcs/[templateId]/page.tsx` (exists) and `/characters/[characterId]/edit/page.tsx` (exists) both load `/characters/:id` and `/characters/:id/npc-stat-block` via `apiFetch`, validate inputs client-side before `PATCH`/`POST`, and persist narrative and threat fields including `attacks`, `resistances`, and `abilities`; `/mestre/npcs/page.tsx` (exists) filters by status, copies via `POST /characters/:id/copy`, and deletes never-attached NPCs.
4. `characters/[characterId]/page.tsx` (exists) -> delegates rendering to modular subcomponents (new, no door - placement per conventions), preserves derived stats, `Campaign State`, `Campaign Rituals`, and `CampaignInventoryPanel` (exists), and renders `ConflictList` above the tab bar using ES2017-safe grouping with localized labels and tab-jump buttons.
5. `campaigns/page.tsx` (exists) and `campaigns/[campaignId]/page.tsx` (door 3) -> `/campaigns` renders pending `Player Invitations`, directory cards, and `"Nova campanha"` composer routing to `/campaigns/${created.id}`; `/campaigns/[campaignId]` renders role-scoped hub cards, PC/NPC rosters, member capacity (`X / 9`), `Player Invitation` controls, and `Spectator Access` controls via `apiFetch`.

## Impact

| Front | What changes |
| --- | --- |
| domain | existing term: `NPC Sheet` — editor UI now exposes full threat stat block (`attacks`, `resistances`, `abilities`, `size`, `senses`, `notes`) matching existing `NpcStatBlocksService`; no backend schema change |
| domain | existing term: `Campaign` detail response — adds `viewerRole`, `playSession`, and GM-only `npcs` / `spectatorAccess`; callers reading existing keys (`id`, `ownerUserId`, `name`, `description`, `coverImageAssetId`, `createdAt`, `updatedAt`, `deletedAt`, `members`, `characters`) keep working unchanged (`apps/web/app/(protected)/campaigns/page.tsx`, `apps/api/test/campaign-clues.e2e-spec.ts`) |
| domain | existing route: `/campaigns` — moves inline campaign management workspace out to `/campaigns/[campaignId]` (door 3); callers linking to `/campaigns` still land on the directory and `Player Invitations` inbox |
| stored data | nothing to migrate — reads existing `campaigns`, `campaign_members`, `campaign_invitations`, `campaign_spectator_access`, `characters`, `npc_stat_blocks`, `npc_attacks`, `npc_resistances`, and `npc_abilities` tables |

## Relations

`None - no stored-data shape change`

## Surface

Only routes this feature adds or whose signature changes.

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `GET /campaigns/:campaignId` | `campaignId` (UUID param) | `id` · `ownerUserId` · `name` · `description` · `coverImageAssetId` · `createdAt` · `updatedAt` · `deletedAt` · `members` · `characters` · `viewerRole` · `playSession` · GM-only `npcs` · GM-only `spectatorAccess` | `200`, `400`, `401`, `404` |
| `PATCH /campaigns/:campaignId` | `campaignId` (UUID param), `name`, `description`, `coverImageAssetId` | `id` · `ownerUserId` · `name` · `description` · `coverImageAssetId` · `createdAt` · `updatedAt` · `deletedAt` | `200`, `400`, `401`, `403`, `404` |
| `DELETE /campaigns/:campaignId` | `campaignId` (UUID param) | empty body | `204`, `400`, `401`, `403`, `404` |
| `GET /campaigns/:campaignId/invitations` | `campaignId` (UUID param) | `id` · `invitedUserId` · `invitedUserName` · `invitedUserShortCode` · `expiresAt` · `status` | `200`, `400`, `401`, `403`, `404` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Door 1: Enriched `GET /campaigns/:campaignId` payload | Existing fields plus `viewerRole: 'gm' \| 'player'`, `playSession: { status: 'idle', activeSessionId: null }`, and strictly omitted (`undefined`) when `viewerRole === 'player'`: `npcs: Array<{ id, name, npcMode, status, concept, archiveReason, campaignAttachedAt, statusChangedAt }>` and `spectatorAccess: { isActive: boolean }` | Always returning `npcs: []` and `spectatorAccess: { isActive: false }` to players — rejected because sending GM-private keys masks authorization boundaries and prevents Stage 4 consumers from relying on key omission as a privacy invariant |
| Door 2: Campaign param hygiene & invitation status order | Apply `this.validateUuid(campaignId)` on `GET`/`PATCH`/`DELETE /campaigns/:campaignId` and `GET /campaigns/:campaignId/invitations`; add `@HttpCode(204)` on `DELETE /campaigns/:campaignId`; check `if (!access) throw new NotFoundException('Campaign not found')` before `if (!access.isManager) throw new ForbiddenException(...)` in `listCampaignInvitations` | Returning `403` for unknown/non-member campaign IDs — rejected because it creates a campaign-existence oracle and disagrees with `updateCampaign` and `deleteCampaign` |
| Door 3: Dedicated Campaign Hub route | Create `/campaigns/[campaignId]` (`apps/web/app/(protected)/campaigns/[campaignId]/page.tsx`) as the single canonical management hub for `Play Session`, `Campaign Clues`, `Clue Board`, members, `Player Invitations`, PCs, GM-only NPCs, and `Spectator Access`, slimming `/campaigns` to directory + `Player Invitations` inbox + creation composer | Keeping all management controls embedded inside `/campaigns/page.tsx` — rejected because it cannot provide bookmarkable per-campaign URLs required by Stage 6 (`live-tabletop-workspace`) and keeps the page past `1,000` lines |
| Door 4: Synchronized OpenAPI DTO classes | Create `apps/api/src/campaigns/campaigns.dto.ts` with `@nestjs/swagger` `@ApiProperty` / `@ApiPropertyOptional` classes referenced by `@ApiOkResponse({ type: ... })` and `@ApiBody({ type: ... })` in `CampaignsController` | Inline TypeScript interfaces without Swagger metadata — rejected because generated OpenAPI schema omits `viewerRole`, `playSession`, `npcs`, and `spectatorAccess` shapes |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Backend Campaign Hub Summary & Endpoint Hygiene (P1)

`CampaignsController` and `CampaignsService` return a role-scoped Campaign Hub summary with strict UUID validation, aligned HTTP status codes, and synchronized OpenAPI DTOs.

**Acceptance Criteria**

1. WHEN an authenticated `Campaign GM` requests `GET /campaigns/:campaignId` THEN the system SHALL return `200` with all existing campaign fields, `viewerRole: "gm"`, `playSession: { status: "idle", activeSessionId: null }`, `spectatorAccess: { isActive: boolean }` matching `campaign_spectator_access` row presence, and `npcs` containing every non-deleted `kind = "npc"` sheet with `campaignId = :campaignId` projected to `id`, `name`, `npcMode`, `status`, `concept`, `archiveReason`, `campaignAttachedAt`, and `statusChangedAt`.
2. WHEN an authenticated `Campaign Player` requests `GET /campaigns/:campaignId` THEN the system SHALL return `200` with `viewerRole: "player"`, `playSession: { status: "idle", activeSessionId: null }`, and neither the `npcs` property nor the `spectatorAccess` property present in the JSON payload.
3. IF `:campaignId` is not a valid UUID on `GET /campaigns/:campaignId`, `PATCH /campaigns/:campaignId`, `DELETE /campaigns/:campaignId`, or `GET /campaigns/:campaignId/invitations` THEN the system SHALL return `400`.
4. IF the caller has no valid bearer token or session cookie on `GET /campaigns/:campaignId`, `PATCH /campaigns/:campaignId`, `DELETE /campaigns/:campaignId`, or `GET /campaigns/:campaignId/invitations` THEN the system SHALL return `401`.
5. IF an authenticated non-member requests `GET /campaigns/:campaignId`, `PATCH /campaigns/:campaignId`, `DELETE /campaigns/:campaignId`, or `GET /campaigns/:campaignId/invitations`, OR if `:campaignId` references a missing or soft-deleted campaign THEN the system SHALL return `404`.
6. IF an authenticated `Campaign Player` (non-GM member) requests `PATCH /campaigns/:campaignId`, `DELETE /campaigns/:campaignId`, or `GET /campaigns/:campaignId/invitations` THEN the system SHALL return `403`.
7. WHEN an authenticated `Campaign GM` sends `PATCH /campaigns/:campaignId` with valid fields THEN the system SHALL return `200` with the updated campaign DTO.
8. WHEN an authenticated `Campaign GM` sends `DELETE /campaigns/:campaignId` THEN the system SHALL soft-delete the campaign, delete its `campaign_spectator_access` row, archive attached characters, and return `204` with an empty body.
9. WHEN an authenticated `Campaign GM` sends `GET /campaigns/:campaignId/invitations` THEN the system SHALL return `200` with the array of pending invitations (`id`, `invitedUserId`, `invitedUserName`, `invitedUserShortCode`, `expiresAt`, `status`).
10. The system SHALL declare typed `@nestjs/swagger` DTO classes in `apps/api/src/campaigns/campaigns.dto.ts` and attach them to `GET /campaigns/:campaignId`, `PATCH /campaigns/:campaignId`, `DELETE /campaigns/:campaignId`, and `GET /campaigns/:campaignId/invitations` so OpenAPI reflects the exact response schemas.

**Independent test:** Boot NestJS E2E against the `_test` database and run `test/campaigns-hub.e2e-spec.ts` verifying GM vs player JSON projection, `400`/`401`/`403`/`404`, and `204` on delete.

### S2: Complete `NPC Sheet` Creation, Editing & Library (P1)

A `Campaign GM` can create, edit, filter, copy, archive, and delete `NPC Sheets` in both narrative and threat modes—including dynamic attacks, resistances, and abilities—in Stage 1 *Tabloide Oculto* design.

**Acceptance Criteria**

11. WHILE `/mestre/npcs/[templateId]` or `/characters/[characterId]/edit` is fetching `/characters/:id` and `/characters/:id/npc-stat-block` via `apiFetch` the system SHALL render a loading spinner with class `lf-spinner` and `role="status"`.
12. IF loading `/characters/:id` fails or returns `404` on `/mestre/npcs/[templateId]` or `/characters/[characterId]/edit` THEN the system SHALL render a `HazardBanner` with `role="alert"` instead of a blank screen.
13. WHEN `NpcSheetEditor` renders in narrative or threat mode THEN the system SHALL render `name` as a single-line `<input>`, keep narrative fields (`concept`, `appearance`, `personality`, `history`, `objective`, `playerNotes`), provide portrait upload and a working remove button using a defined `npc.removePortrait` key in `apps/web/messages/pt-BR.json`, and keep each modular component under `450` lines.
14. WHILE `npcMode === "threat"` in `NpcSheetEditor` the system SHALL hydrate from `/characters/:id/npc-stat-block` and allow adding, editing, and removing `attacks` (`name`, `test`, `damage`, `range`, `critical`, `effect`), `resistances` (`damageType`, `value`, `kind`: `"resistance" | "vulnerability" | "immunity"`), and `abilities` (`name`, `actionCost`, `description`) alongside the 5 attributes and combat stats (`threatLevel`, `hp`, `defense`, `fortitude`, `reflex`, `will`, `perception`, `movement`, `size`, `senses`, `notes`), sending them on draft save and final save.
15. IF the user submits `NpcSheetEditor` with an empty `name`, a negative or non-integer combat stat, an attack with an empty `name`, a resistance with an empty `damageType` or non-integer `value`, or an ability with an empty `name` or `description` THEN the system SHALL block the `saveActive` request and render a `HazardBanner` with `role="alert"` listing the validation errors.
16. WHILE editing a new draft on `/characters/npc/new` the system SHALL display autosave draft status (`local`, `saving`, `saved`, or `offline`) and, when editing an attached campaign NPC (`npcId`), expose an archive action triggering confirmation and `POST /characters/:id/archive`.
17. WHEN `/mestre/npcs` renders THEN the system SHALL display Stage 1 *Tabloide Oculto* styling with status filter tabs (`all`, `draft`, `active`, `attached`, `archived`), a `"Copiar ficha"` button calling `POST /characters/:id/copy`, and a confirmed delete button exclusively for NPCs where both `campaignId` and `campaignAttachedAt` are null.

**Independent test:** Run Vitest tests for `npc-template-editor.test.tsx`, `mestre/npcs/page.test.tsx`, and `i18n/messages.test.ts` verifying stat-block hydration, dynamic rows, validation alerts, draft status, filters, copy, and delete guards.

### S3: `Character Edit Draft` Conflict UX & Modular Character Sheet (P2)

A `Campaign Player` sees localized, actionable `Character Edit Draft` conflicts above the tab bar with 1-click navigation to the offending tab inside a modularized character sheet.

**Acceptance Criteria**

18. WHEN `characters/[characterId]/page.tsx` renders an existing character with `draft.conflicts.length > 0` THEN the system SHALL group conflicts without `Object.groupBy` (ES2017-safe), localize field headings in Brazilian Portuguese (`name`, `nex`, `origin`, `characterClass`, `path`, `attributes`, `agility`, `strength`, `intellect`, `presence`, `vigor`, `skills`, `powers`, `selections`), render the grouped `ConflictList` above the tab bar inside a `HazardBanner` with `role="alert"`, and render a conflict count indicator next to the disabled `"Salvar alterações"` button.
19. WHEN a user clicks a conflict tab-jump button (`"Ir para Ficha"` for identity/NEX/origin/class/path/attributes conflicts, `"Ir para Perícias e poderes"` for `skills`/`powers`/`selections` conflicts) THEN the system SHALL switch the active tab to `"sheet"` or `"build"` respectively.
20. WHEN a character has a non-null `campaignId` THEN the character sheet header SHALL render a clickable link navigating to `/campaigns/${character.campaignId}`.
21. The refactored character detail page and each extracted subcomponent SHALL remain under `500` lines while preserving all existing tabs (`"sheet"`, `"build"`, `"description"`), derived stats, live `Campaign State` resources, `Campaign Rituals`, and `CampaignInventoryPanel`.

**Independent test:** Run Vitest tests for `characters/[characterId]/page.test.tsx` verifying ES2017-safe conflict grouping, localized labels, banner placement above tabs, disabled save count, tab-jump switching, and campaign link rendering.

### S4: Dedicated Campaign Hub (`/campaigns/[campaignId]`) & Decongested `/campaigns` (P1)

Users manage each campaign from a dedicated `/campaigns/[campaignId]` Campaign Hub and browse/join/create campaigns from a slim, `apiFetch`-only `/campaigns` directory.

**Acceptance Criteria**

22. WHEN `/campaigns` renders THEN the system SHALL be under `350` lines, issue all HTTP requests via `apiFetch` (zero raw `fetch`), display pending `Player Invitations` with `"Aceitar"` and `"Recusar"` actions, render campaign directory cards showing role (`"Mestre"` or `"Jogador"`) linking to `/campaigns/${campaign.id}`, and navigate to `/campaigns/${created.id}` after `"Nova campanha"` submission succeeds.
23. WHILE `/campaigns/[campaignId]` is loading the system SHALL display `.lf-spinner` (`role="status"`), and IF the fetch returns `404`, `401`, or network failure THEN the system SHALL display a `HazardBanner` (`role="alert"`) with a link back to `/campaigns`.
24. WHEN a `Campaign GM` opens `/campaigns/[campaignId]` THEN the system SHALL render a masthead with a `"Mestre"` `StampBadge`, inline campaign edit form (`PATCH /campaigns/:id`), confirmed delete action (`DELETE /campaigns/:id`), `Play Session` status card (`idle`), `Campaign Clues` link to `/campaigns/${campaignId}/clues`, `Clue Board` status card, PC roster with `"Aposentar"` (`retired`) and `"Registrar morte"` (`deceased`) archive confirmations, GM-only NPC panel displaying active and archived `campaign.npcs` plus `"Vincular NPC"` selector (`PUT /campaigns/:id/npcs/:npcId` navigating via Next `router.push`), member roster (`X / 9`), `Player Invitation` form (`lf-xxxxxx`), pending invitations list with `"Cancelar"`, and `Spectator Access` create/copy/rotate/revoke controls.
25. WHEN a `Campaign Player` opens `/campaigns/[campaignId]` THEN the system SHALL render a masthead with a `"Jogador"` `StampBadge`, confirmed leave campaign action (`DELETE /campaigns/:id/membership`), `Play Session` status card (`idle`), active character sheet link in the clues launchpad slot (or empty prompt linking to `/characters/new` when no active PC is attached), `Clue Board` status card, player active character attachment/reactivation selector (`PUT /campaigns/:id/characters/active` with confirmation when replacing an `inactive` sheet), PC roster, and member roster (`X / 9`), while omitting GM-only edit/delete, NPC management, `Player Invitation`, and `Spectator Access` controls.
26. The `/campaigns/[campaignId]` page and every extracted subcomponent SHALL use `apiFetch` exclusively (zero raw `fetch`), follow Stage 1 *Tabloide Oculto* design, and remain under `450` lines each.

**Independent test:** Run Vitest tests for `campaigns/page.test.tsx` and `campaigns/[campaignId]/page.test.tsx` verifying directory navigation, invitation inbox actions, GM hub panels, player hub restrictions, replacement confirmation, NPC attachment via `router.push`, spectator link lifecycle, loading, and error states.

## Out of scope

| Excluded | Why |
| --- | --- |
| Live `Play Session` creation, WebSocket sync, and `/campaigns/[campaignId]/play` | Scheduled for Etapa 4 (`play-session-and-dice-api`) and Etapa 6 (`live-tabletop-workspace`); Etapa 3 renders only the `idle` status slot |
| Shared `Clue Board` backend CRUD and live updates | Scheduled for Etapa 5 (`encounters-and-clue-board-api`) and Etapa 6; Etapa 3 renders only the status card placeholder |
| Full restyling of `/home`, `/items`, `/profile`, `/spectate/[token]`, `/characters/new`, `/clues` | Scheduled for Etapa 7 (`full-restyling-and-e2e`) |
| Schema migrations or new database tables | Existing schema already supports all Etapa 3 entities and queries |
| Cypress E2E suite updates | Scheduled for Etapa 7 (`full-restyling-and-e2e`) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| `playSession` summary shape before Etapa 4 | Return `{ status: 'idle', activeSessionId: null }` statically in `CampaignsService.getCampaign` | Gives Stage 4 (`play-session-and-dice-api`) a typed extension point without introducing an unmigrated `play_sessions` table | y |
| GM NPC panel on `/campaigns/[campaignId]` source | Read attached NPCs from `campaign.npcs` and fetch unassigned active NPCs from `GET /characters/npcs` only when `viewerRole === 'gm'` | Avoids fetching GM-only NPC lists for players while keeping the attach selector populated with eligible unassigned active NPCs | y |
| Campaign Hub `npc` archive confirmation & copy | Reuse existing `POST /characters/:id/archive` and `POST /characters/:id/copy` endpoints | Both endpoints already exist in `CharactersController` and enforce ownership/attachment invariants | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| API `GET /campaigns/:campaignId` | response shape, GM vs player projection | AC 1, AC 2, AC 10 |
| API `GET/PATCH/DELETE /campaigns/:campaignId`, `GET /campaigns/:campaignId/invitations` | error shape and status codes (`400`, `401`, `403`, `404`, `204`) | AC 3, AC 4, AC 5, AC 6, AC 7, AC 8, AC 9 |
| API `GET/PATCH/DELETE /campaigns/:campaignId*` | versioning, rate limits | n/a - private single-version VTT API; existing NestJS global defaults apply |
| screen `/mestre/npcs/[templateId]` & `/characters/[characterId]/edit` | loading, error/404 states | AC 11, AC 12 |
| screen `NpcSheetEditor` | form fields, threat dynamic arrays, validation alert, draft status, destructive archive confirm | AC 13, AC 14, AC 15, AC 16 |
| screen `/mestre/npcs` | empty/filtered state, ordering, copy action, delete confirm guard | AC 17 |
| screen `/characters/[characterId]` | conflict error banner, localized labels, tab-jump navigation, campaign link | AC 18, AC 19, AC 20, AC 21 |
| screen `/campaigns` | empty/pending invitations inbox, role labels, creation flow | AC 22 |
| screen `/campaigns/[campaignId]` | loading, error/404, empty active PC state, GM vs player views, destructive confirms (delete/leave/archive/rotate/revoke) | AC 23, AC 24, AC 25, AC 26 |

## Sources

- `docs/roadmap.md` — defines Etapa 3 (`sheets-and-campaign-hub`) deliverables and acceptance boundaries
- `docs/spec.md` — defines Campaign Hub, `NPC Sheet` completion, `Character Edit Draft` conflict UX, and *Tabloide Oculto* design system tokens
- `CONTEXT.md` — canonical terminology for `Campaign GM`, `Campaign Player`, `Player Invitation`, `Campaign Character`, `NPC Sheet`, `Character Edit Draft`, `Spectator Access`, `Play Session`, `Campaign Clues`, and `Clue Board`
