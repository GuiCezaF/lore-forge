# Structured Monsters

## Problem

LoreForge currently forces users to author and edit Monsters through a generic `CrudPanel` form displaying a raw JSON textarea (`data: "{}"`), with zero server-side validation on `monsters.data`. Malformed formulas, invalid bounds, duplicate skill slugs, missing attack attributes, and arbitrary JSON keys persist straight into PostgreSQL, making session preparation error-prone and leaving Stage 5 encounter combat without a reliable threat contract.

In addition, `MonstersService` currently leaks GM-only campaign monsters to `Campaign Players`: `listMyMonsters` includes every campaign returned by `listMyCampaigns` (both owned and member campaigns), and `getAccessibleMonster` grants read access whenever `Boolean(memberRole)` is true, exposing `fearEnigma`, vulnerabilities, exact HP, and abilities. `MonstersController` also accepts unvalidated `:monsterId` strings, uses `any` request bodies, advertises `ApiNoContentResponse` on `DELETE /monsters/:monsterId` without `@HttpCode(204)`, and `apps/web/app/(protected)/monsters/page.tsx` calls raw `fetch` instead of `apiFetch` while showing non-owned campaigns in the selector.

When this ships, `Campaign GMs` and users manage Monsters through a validated Ordem Paranormal RPG 1.3 `MonsterThreatData` contract on the API and a structured *Tabloide Oculto & Dossiê Sensacionalista* workspace at `/monsters` with zero raw JSON editing, while `Campaign Players` can no longer read GM-private campaign threats.

Evidence from `docs/spec.md` and repository inspection: `docs/spec.md` user stories 39–40 call out raw JSON editing and legacy partial data; `apps/api/src/monsters/monsters.service.ts` lines 38–48 and 252–263 contain the campaign-member visibility leak; `apps/api/src/monsters/monsters.controller.ts` lines 68–78 omit `@HttpCode(204)` and UUID validation.

## Flow

Reuses `JwtAuthGuard`, `CampaignsService`, `DATABASE` (Drizzle PostgreSQL), `apiFetch`, `next-intl` (`pt-BR.json`), and Stage 1 primitives from `apps/web/app/components/app-ui.tsx` (`EditorialMasthead`, `StampBadge`, `HazardBanner`, `PageBackLink`, `PageSection`, `TabButton`, and shared control class names); `apps/web/app/components/crud-panel.tsx` stays untouched for `/items`.

```mermaid
flowchart TD
    IN["Authenticated user on /monsters"] --> WEB["apps/web/app/(protected)/monsters/page.tsx (exists, rewritten)"]
    WEB --> API_FETCH["apiFetch (exists)"]
    API_FETCH --> CTRL["MonstersController (exists)"]
    CTRL --> GUARD["JwtAuthGuard (exists)"]
    GUARD --> SVC["MonstersService (exists)"]
    SVC --> VAL["MonsterThreatData & bounded dice validator (door 1)"]
    SVC --> CAMP["CampaignsService (exists)"]
    SVC --> DB["PostgreSQL monsters.data JSONB (exists)"]
    DB --> OUT["out: MonsterDto with normalized MonsterThreatData"]
```

1. Authenticated client requests `GET /monsters`, `POST /monsters`, `GET /monsters/:monsterId`, `PATCH /monsters/:monsterId`, `DELETE /monsters/:monsterId`, or `POST /monsters/:monsterId/clone` via `apiFetch` (exists) -> `MonstersController` (exists) enforces `JwtAuthGuard` (exists) and UUID param validation (door 2).
2. `MonstersController` (exists) delegates to `MonstersService` (exists), which validates request payloads and `MonsterThreatData` (plus bounded dice formulas) using the Zod validator (door 1) and checks campaign ownership through `CampaignsService` (exists).
3. `MonstersService` (exists) reads or writes the existing `monsters` table via `DATABASE` (exists) inside the `monsters.data` JSONB column, filtering `campaign`-scoped reads strictly to `campaign.ownerUserId === userId` (door 3).
4. `MonstersService` (exists) normalizes legacy partial or empty `data` objects on read so every returned `MonsterDto` carries a complete `MonsterThreatData` shape -> out: JSON response (`200`, `201`, or `204`).
5. On `/monsters`, `apps/web/app/(protected)/monsters/page.tsx` (exists, rewritten) loads `/auth/me`, `/campaigns`, and `/monsters` via `apiFetch` (exists), filters `campaignOptions` strictly to `campaign.ownerUserId === currentUser.id`, and renders the Stage 1 dossier workspace (`app-ui.tsx`, exists) with filter tabs, search, read-only dossier inspector with clone action, structured create/edit form, and delete confirmation.

## Impact

| Front | What changes |
| --- | --- |
| domain | new term: `MonsterThreatData` — structured Ordem Paranormal RPG 1.3 stat block stored in `monsters.data` JSONB (VD, element, creatureType, size, defense, hp/bloodied, presenceDisturbance, senses, movement, resistances, vulnerabilities, attributes, skills, attacks, abilities, fearEnigma), lives in `apps/api/src/monsters` and mirrored as TS types in `apps/web/app/types/entities.ts` |
| domain | new term: `boundedDiceFormula` — additive/subtractive dice expression (`1..10` terms, `1..60` chars, `NdS` with `1 <= N <= 100` and `2 <= S <= 1000`, flat integers `0..10000`) used in `presenceDisturbance.damageFormula` and `attacks[].damageFormula` |
| domain | existing term: `campaign`-scoped monster visibility meant GM or any campaign member could list/read (`listMyMonsters`, `getAccessibleMonster`); now means exclusively the `Campaign GM` (`campaign.ownerUserId === userId`) — callers affected: `Campaign Players` calling `GET /monsters` or `GET /monsters/:monsterId` (and Stage 5 encounter loading, which already runs under GM authority) |
| API transport | `DELETE /monsters/:monsterId` returns `204 No Content` (previously omitted `@HttpCode(204)`), `:monsterId` rejects non-UUID values with `400`, `POST` / `PATCH` / `clone` validate strict DTOs and return `400` on invalid input, and OpenAPI reflects DTO schemas and `201`/`204` responses |
| web workspace | `apps/web/app/(protected)/monsters/page.tsx` replaces `CrudPanel` with a structured editor and switches from raw `fetch` to `apiFetch`; `apps/web/app/components/crud-panel.tsx` remains untouched because `/items` still consumes it |
| i18n | adds `"monsters"` namespace to `apps/web/messages/pt-BR.json` in Brazilian Portuguese |
| stored data | migrate on read — zero database table schema migration; existing `monsters.data` rows (including `{}` or legacy `{ hp: N }`) are normalized to complete `MonsterThreatData` on read and persisted in normalized form on subsequent writes |

## Relations

```mermaid
erDiagram
    users ||--o{ monsters : "owns user or campaign copies"
    campaigns ||--o{ monsters : "scopes GM-private threats"
    monsters ||--o{ monsters : "clones via sourceMonsterId"
```

No DB table schema migration is required; `MonsterThreatData` lives inside the existing `monsters.data` JSONB column (door 1). One-way constraints: `scope` in `('system', 'user', 'campaign')`; `campaign`-scoped monsters require a valid `campaignId` owned by the caller (door 2); `user`-scoped monsters forbid a non-null `campaignId` (door 2); `campaign`-scoped monsters are readable exclusively by the `Campaign GM` (door 3); soft delete uses `deletedAt`.

## Surface

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `GET /monsters` | session cookie / bearer token | array of accessible `MonsterDto` with normalized `MonsterThreatData` | `200`, `401` |
| `POST /monsters` | `scope`, `campaignId`, `name`, `description`, `data` (`MonsterThreatData`), `imageAssetId`, `sourceMonsterId` | created `MonsterDto` | `201`, `400`, `401`, `403` |
| `GET /monsters/:monsterId` | UUID `monsterId` param | `MonsterDto` with normalized `MonsterThreatData` | `200`, `400`, `401`, `404` |
| `PATCH /monsters/:monsterId` | UUID `monsterId` param, optional `name`, `description`, `data`, `imageAssetId` | updated `MonsterDto` | `200`, `400`, `401`, `403`, `404` |
| `DELETE /monsters/:monsterId` | UUID `monsterId` param | empty body (soft-deleted) | `204`, `400`, `401`, `403`, `404` |
| `POST /monsters/:monsterId/clone` | UUID `monsterId` param, optional `scope`, `campaignId`, `name` | cloned `MonsterDto` with `sourceMonsterId` | `201`, `400`, `401`, `403`, `404` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Door 1 — `MonsterThreatData` JSONB contract & `boundedDiceFormula` | `vd: int 0..999` (default `20`), `element: 'blood'\|'death'\|'knowledge'\|'energy'\|'fear'\|'mundane'` (default `'blood'`), `creatureType: string 1..120` (default `'Criatura'`), `size: 'tiny'\|'small'\|'medium'\|'large'\|'huge'\|'colossal'` (default `'medium'`), `defense: int 0..200` (default `10`), `hp: { max: int 1..100000, bloodied: int 0..max }` (default `{ max: 20, bloodied: 10 }`; legacy positive int `N` -> `{ max: N, bloodied: Math.floor(N/2) }`), `presenceDisturbance: null \| { dt: int 0..100, damageFormula: boundedDiceFormula, immunityNex: null \| int 5..99 }` (default `null`), `senses: string 0..500`, `movement: string 1..120` (default `'9m'`), `resistances: string 0..500`, `vulnerabilities: string 0..500`, `attributes: { agility, strength, intellect, presence, vigor }` each `int -5..20` (default `1`), `skills: 0..40` items `{ slug: 1..80 case-insensitive unique, bonus: -50..100 }`, `attacks: 0..20` items `{ id: 1..64 unique, name: 1..120, attackAttribute: 5 attrs, attackBonus: -50..100, damageFormula: boundedDiceFormula, criticalRange: 1..20, criticalMultiplier: 2..6, damageType: 1..80, notes: 0..1000 }`, `abilities: 0..30` items `{ id: 1..64 unique, name: 1..120, actionType: 'passive'\|'free'\|'standard'\|'movement'\|'reaction'\|'full', description: 1..4000 }`, `fearEnigma: null \| trimmed 1..4000` (whitespace -> `null`); `boundedDiceFormula`: additive/subtractive chain, `1..10` terms, `1..60` chars, `NdS` (`1 <= N <= 100`, `2 <= S <= 1000`) or flat int (`0..10000`) | Relational child tables rejected because Stage 5 consumes immutable monster snapshots copied into encounter JSONB and the existing `monsters.data` column avoids migration risk; unbounded regex/eval dice strings rejected because they allow CPU abuse and code injection |
| Door 2 — Strict request/param boundary & scope-campaign invariant | `:monsterId` validated as UUID up front (`400` on invalid UUID); `scope: 'campaign'` requires valid UUID `campaignId` (`400` on missing/invalid); `scope: 'user'` rejects non-null `campaignId` (`400`; empty string/null/undefined treated as absent/null); `DELETE /monsters/:monsterId` uses `@HttpCode(204)` | Coercing invalid `campaignId` silently to `null` rejected because it hides client bugs and can mis-scope GM-private threats into personal storage; returning `200` on DELETE rejected because it contradicts `@ApiNoContentResponse` |
| Door 3 — GM-only visibility of `campaign`-scoped monsters | `listMyMonsters` includes `campaignIds` only where `campaign.ownerUserId === userId`; `getAccessibleMonster` grants access only for `row.scope === 'system'`, `row.ownerUserId === userId`, or (`row.campaignId` present AND `campaign.ownerUserId === userId`); inaccessible or missing IDs return `404 Not Found` | Allowing `Campaign Players` to read campaign-scoped monsters rejected because monster records hold GM-only threat secrets (`fearEnigma`, vulnerabilities, exact HP, abilities); returning `403` on missing/inaccessible IDs rejected because it creates an existence oracle |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Structured `MonsterThreatData` schema, bounded dice validator, and legacy normalization (P1)

Every monster written passes strict Ordem Paranormal RPG 1.3 validation, and every legacy record normalizes deterministically on read.

**Acceptance Criteria**

1. The system SHALL validate `MonsterThreatData` fields against exact types and bounds: `vd` integer `0..999`, `element` in `['blood','death','knowledge','energy','fear','mundane']`, `creatureType` trimmed `1..120`, `size` in `['tiny','small','medium','large','huge','colossal']`, `defense` integer `0..200`, `hp` with `max` integer `1..100000` and `bloodied` integer `0..max`, `presenceDisturbance` equal to `null` or `{ dt: 0..100, damageFormula: boundedDiceFormula, immunityNex: null | 5..99 }`, `senses` trimmed `0..500`, `movement` trimmed `1..120`, `resistances` trimmed `0..500`, `vulnerabilities` trimmed `0..500`, `attributes` (`agility`, `strength`, `intellect`, `presence`, `vigor`) each integer `-5..20`, `skills` `0..40` items (`slug` trimmed `1..80`, `bonus` `-50..100`), `attacks` `0..20` items (`id` `1..64`, `name` `1..120`, `attackAttribute` in the 5 attributes, `attackBonus` `-50..100`, `damageFormula: boundedDiceFormula`, `criticalRange` `1..20`, `criticalMultiplier` `2..6`, `damageType` `1..80`, `notes` `0..1000`), `abilities` `0..30` items (`id` `1..64`, `name` `1..120`, `actionType` in `['passive','free','standard','movement','reaction','full']`, `description` `1..4000`), and `fearEnigma` equal to `null` or trimmed non-empty `1..4000`.
2. IF `skills` contains duplicate `slug` values compared case-insensitively, OR `attacks` contains duplicate `id` values, OR `abilities` contains duplicate `id` values, THEN the system SHALL reject the write with HTTP `400`.
3. WHEN `fearEnigma` is whitespace-only or empty on write THEN the system SHALL normalize `fearEnigma` to `null`.
4. The system SHALL accept `boundedDiceFormula` values containing `1..10` additive or subtractive terms of `NdS` (`1 <= N <= 100`, `2 <= S <= 1000`) or flat integers (`0..10000`) within `1..60` trimmed characters (such as `2d8+4`, `4d6`, `1d10+2d6+5`, `10`), and IF a formula is empty, exceeds `60` characters, exceeds `10` terms, uses `0d6`, `1d1`, `200d6`, or contains arbitrary code/text THEN the system SHALL reject it with HTTP `400`.
5. WHEN a legacy monster row has `data: {}` or missing fields THEN the normalization function SHALL return defaults `vd: 20`, `element: 'blood'`, `creatureType: 'Criatura'`, `size: 'medium'`, `defense: 10`, `hp: { max: 20, bloodied: 10 }`, `presenceDisturbance: null`, `senses: ''`, `movement: '9m'`, `resistances: ''`, `vulnerabilities: ''`, all 5 `attributes` equal to `1`, `skills: []`, `attacks: []`, `abilities: []`, and `fearEnigma: null`.
6. WHEN a legacy monster row stores `raw.hp` as a positive integer `N` THEN the normalization function SHALL convert it to `{ max: N, bloodied: Math.floor(N / 2) }`.

**Independent test:** Run pure unit specs on the `MonsterThreatData` validator, bounded dice validator, and legacy normalizer covering every enum value, boundary edge, duplicate key rejection, and legacy `{}`/`{ hp: 45 }` input.

### S2: Authoritative REST API, GM-only isolation, and HTTP contracts (P1)

Every `/monsters` endpoint validates inputs and UUIDs, enforces GM-only secrecy for `campaign`-scoped monsters, and matches its documented HTTP status code.

**Acceptance Criteria**

7. IF an unauthenticated caller requests any `/monsters` route (`GET /monsters`, `POST /monsters`, `GET /monsters/:monsterId`, `PATCH /monsters/:monsterId`, `DELETE /monsters/:monsterId`, `POST /monsters/:monsterId/clone`) THEN the API SHALL return HTTP `401`.
8. WHEN an authenticated caller sends a non-UUID `:monsterId` to `GET /monsters/:monsterId`, `PATCH /monsters/:monsterId`, `DELETE /monsters/:monsterId`, or `POST /monsters/:monsterId/clone` THEN the API SHALL return HTTP `400`.
9. WHEN a `Campaign GM` calls `POST /monsters` with valid `MonsterThreatData` for `scope: 'user'` (no `campaignId`) or `scope: 'campaign'` (owned `campaignId`) THEN the API SHALL persist the normalized record and return HTTP `201` with the created `MonsterDto`.
10. WHEN a caller sends `GET /monsters` THEN the API SHALL return HTTP `200` containing `system` monsters, the caller's own `user` monsters, and `campaign` monsters ONLY for campaigns where `campaign.ownerUserId === caller.id`, excluding `campaign` monsters where the caller is a `Campaign Player`.
11. IF a `Campaign Player` or outsider requests `GET /monsters/:monsterId`, `PATCH /monsters/:monsterId`, `DELETE /monsters/:monsterId`, or `POST /monsters/:monsterId/clone` for a `campaign`-scoped monster they do not own, OR requests any non-existent/soft-deleted `monsterId`, THEN the API SHALL return HTTP `404`.
12. IF any authenticated caller sends `POST /monsters` or `POST /monsters/:monsterId/clone` with `scope: 'system'`, OR sends `PATCH` / `DELETE` on a `system` or `locked` monster, THEN the API SHALL return HTTP `403`.
13. IF a `Campaign Player` sends `POST /monsters` or `POST /monsters/:monsterId/clone` with `scope: 'campaign'` referencing a campaign owned by another user THEN the API SHALL return HTTP `403`.
14. IF a caller sends `POST /monsters` or `POST /monsters/:monsterId/clone` with `scope: 'campaign'` and a missing or invalid UUID `campaignId`, OR with `scope: 'user'` and a non-null non-empty `campaignId`, THEN the API SHALL return HTTP `400` (treating `""`, `null`, and `undefined` as absent on `user` scope).
15. WHEN an authenticated caller clones a readable `system`, `locked`, or owned monster via `POST /monsters/:monsterId/clone` with valid target `scope` (`user` or GM-owned `campaign`) and optional custom `name` THEN the API SHALL create an unlocked copy referencing `sourceMonsterId` and return HTTP `201`.
16. WHEN the owner or `Campaign GM` sends a valid `PATCH /monsters/:monsterId` THEN the API SHALL persist the updated record with validated `MonsterThreatData` and return HTTP `200`, and WHEN the owner or `Campaign GM` sends `DELETE /monsters/:monsterId` THEN the API SHALL soft-delete the record via `deletedAt` and return HTTP `204` with an empty body.
17. The API SHALL reject malformed payloads on `POST /monsters`, `PATCH /monsters/:monsterId`, and `POST /monsters/:monsterId/clone` (including invalid `MonsterThreatData`, blank `name`, out-of-range numbers, invalid `boundedDiceFormula`, duplicate attack/ability IDs, or duplicate case-insensitive skill slugs) with HTTP `400`.

**Independent test:** Run `test/monsters.e2e-spec.ts` against the migrated `_test` PostgreSQL database exercising all 6 routes, GM vs `Campaign Player` vs outsider access, immutable `system`/`locked` guards, clone lineage, legacy row read normalization, soft delete `204`, and `400` validation rejections.

### S3: Structured Monster workspace at `/monsters` (P1)

Users and `Campaign GMs` manage monsters at `/monsters` in the *Tabloide Oculto & Dossiê Sensacionalista* theme with zero raw JSON editing and full Brazilian Portuguese copy.

**Acceptance Criteria**

18. The `/monsters` page SHALL use Stage 1 primitives from `apps/web/app/components/app-ui.tsx` (`EditorialMasthead`, `StampBadge`, `HazardBanner`, `PageBackLink`, `PageSection`, `TabButton`, `inputClassName`, `textareaClassName`, `selectClassName`, `primaryButtonClassName`, `secondaryButtonClassName`, `dangerButtonClassName`), SHALL replace `CrudPanel` completely, and SHALL NOT render any raw JSON textarea anywhere on `/monsters` while leaving `apps/web/app/components/crud-panel.tsx` untouched for `/items`.
19. WHEN `/monsters` loads THEN the page SHALL fetch `/auth/me`, `/campaigns`, and `/monsters` through `apiFetch`, render a `role="status"` loading indicator using `.lf-spinner` while loading, and restrict `campaignOptions` strictly to campaigns where `campaign.ownerUserId === currentUser.id`.
20. WHEN `/monsters` loads zero monsters or a filter/search yields zero matches THEN the page SHALL display a Brazilian Portuguese empty state message, and IF loading, saving, cloning, or deleting fails THEN the page SHALL display a `HazardBanner` with `role="alert"` and a Portuguese error message.
21. WHEN a user switches scope filter tabs (`all`, `system`, `user`, `campaign`) or types in the search box THEN the page SHALL filter the visible list case-insensitively by `scope`, `name`, and `creatureType`.
22. WHEN a user selects a `system` or `locked` monster THEN the page SHALL render a read-only dossier inspector (displaying no edit or delete buttons) with a 1-click clone form allowing target `scope` (`user` or GM-owned `campaign`) and an optional custom `name`.
23. WHEN a user creates or edits an editable monster THEN the structured form SHALL expose identity/scope fields, VD/element/creatureType/size, HP/bloodied/defense/movement/senses/resistances/vulnerabilities, all 5 attributes (`-5..20`), optional `presenceDisturbance` toggle and fields, dynamic `skills` rows, dynamic rollable `attacks` rows, dynamic `abilities` rows, and optional `fearEnigma`, normalizing legacy partial `data` into safe form defaults before rendering.
24. IF a user submits the structured form with invalid data (blank `name`, `bloodied > hp.max`, invalid `boundedDiceFormula`, duplicate skill slug, or missing `campaignId` for `campaign` scope) THEN the page SHALL show inline Portuguese validation feedback inside the form and block the invalid API call.
25. WHEN a user clicks delete on an editable monster THEN the page SHALL require an explicit confirmation step before issuing `DELETE /monsters/:monsterId`, and `apps/web/messages/pt-BR.json` SHALL define the `"monsters"` namespace in Brazilian Portuguese covering all labels, enums, actions, empty/loading/error states, and validation messages.

**Independent test:** Run Vitest tests for `monster-form.test.ts`, `page.test.tsx`, and `i18n/messages.test.ts` verifying legacy normalization, client validation, filter/search, read-only dossier + clone workflow, dynamic attacks/skills/abilities CRUD, delete confirmation, loading/empty/error states, absence of any raw JSON field, and `pt-BR.json` `"monsters"` keys.

## Out of scope

| Excluded | Why |
| --- | --- |
| Encounter combat instances, initiative tracking, and live attack rolling | Scheduled for Stage 5 (`encounters-and-clue-board-api`) and Stage 6 (`live-tabletop-workspace`) |
| Monster image file upload UI or R2 asset pipeline | Existing `imageAssetId` UUID field stays supported; media uploader is outside Stage 2 |
| Editing or replacing `CrudPanel` on `/items` | Explicitly deferred; `crud-panel.tsx` stays untouched so `/items` continues working |
| Database table migration or splitting `monsters.data` into relational tables | Existing `monsters.data` JSONB column suffices and matches Stage 5 snapshot semantics |
| Admin UI for managing `system`-scoped monsters | System monsters remain immutable via public API |
| Multi-language runtime UI beyond Brazilian Portuguese | Project constraint in `docs/spec.md` |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Existing `PATCH /monsters/:monsterId` accepts full `data` replacement rather than deep partial merge | Validate full `MonsterThreatData` whenever `data` is included in `PATCH`; keep `current.data` normalized when `data` is omitted | Matches the structured editor submitting the complete form state and prevents partial-merge invariant violations (e.g., `bloodied > max`) | y |
| `POST /monsters` response when `scope: 'campaign'` references an inaccessible or non-existent campaign | Reuse existing `CampaignsService.getCampaign` behavior (`404 Not Found`) | Preserves repository authorization convention and avoids leaking campaign existence; `Surface` records the core route status contract | y |
| Default `attackAttribute`, `criticalRange`, `criticalMultiplier`, `actionType`, and `size` when adding a new dynamic row in the editor | `attackAttribute: 'strength'`, `criticalRange: 20`, `criticalMultiplier: 2`, `actionType: 'standard'`, `damageType: 'Cortante'`, new row IDs generated via `crypto.randomUUID()` | Gives valid Ordem Paranormal RPG 1.3 defaults so users can add rows immediately without validation traps | n |
| `sourceMonsterId` on direct `POST /monsters` | Optional `null` or valid UUID string, stored as-is when provided | Preserves existing column support in `monsters.service.ts` while preventing invalid UUID database errors | n |
| Sorting of monsters in the `/monsters` sidebar list | Sort alphabetically by `name` (pt-BR locale) within the active filter | Makes finding threats deterministic regardless of PostgreSQL row order | n |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| screen `/monsters` | loading state | AC 19 |
| screen `/monsters` | empty state (no monsters / no filter match) | AC 20 |
| screen `/monsters` | error state (load/save/clone/delete) | AC 20 |
| screen `/monsters` | unauthorized / read-only `system` & `locked` state | AC 22 |
| screen `/monsters` | density, tabs, and search ordering | AC 21 |
| screen `/monsters` | destructive action confirms before DELETE | AC 25 |
| screen `/monsters` | inline form validation & zero raw JSON | AC 18, AC 24 |
| API `GET /monsters` | response shape, auth (`401`), GM-only scoping | AC 7, AC 10 |
| API `POST /monsters` | response shape, validation (`400`), auth (`401`), scope guards (`403`) | AC 1, AC 2, AC 4, AC 7, AC 9, AC 12, AC 13, AC 14, AC 17 |
| API `GET /monsters/:monsterId` | response shape, UUID validation (`400`), auth (`401`), `404` anti-oracle | AC 5, AC 6, AC 7, AC 8, AC 11 |
| API `PATCH /monsters/:monsterId` | response shape, validation (`400`), auth (`401`), immutable guard (`403`), `404` anti-oracle | AC 1, AC 2, AC 4, AC 7, AC 8, AC 11, AC 12, AC 16, AC 17 |
| API `DELETE /monsters/:monsterId` | empty `204` response, UUID validation (`400`), auth (`401`), immutable guard (`403`), `404` anti-oracle | AC 7, AC 8, AC 11, AC 12, AC 16 |
| API `POST /monsters/:monsterId/clone` | response shape, validation (`400`), auth (`401`), scope guards (`403`), `404` anti-oracle | AC 7, AC 8, AC 11, AC 12, AC 13, AC 14, AC 15, AC 17 |
| all `/monsters*` routes | versioning, rate limits | n/a - private friends-only VTT using unversioned REST routes; no rate-limit middleware exists in `apps/api` |
| copy `apps/web/messages/pt-BR.json` | tone, language, namespace structure | AC 25 — Brazilian Portuguese matching existing `"characters"` and `"npc"` namespaces |

## Sources

- `docs/spec.md` — Structured Monster Threat Data Shape, user stories 39–40, and Ordem Paranormal Community License v1.0 constraints.
- `docs/roadmap.md` — Etapa 2 (`structured-monsters`) deliverables and dependency link to Stage 1 (`tabloid-design-system`) and Stage 5 (`encounters-and-clue-board-api`).
- `.specs/STATE.md` — Active architectural decisions `AD-001`, `AD-002`, and `AD-003` defining Stage 1 pressroom tokens, `app-ui.tsx` primitives, and protected shell requirements.
