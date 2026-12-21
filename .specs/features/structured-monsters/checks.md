# Structured Monsters checks

Profile: standard
Plan: `.specs/features/structured-monsters/plan.md`

28 checks in 3 slices · 3 one-way doors · 0 open, of which 0 block

## Checks

### S1 - `MonsterThreatData` schema, bounded dice validator, and legacy normalization · 4 files · ~33 KB · ~8.3k

**C1** - Every `element` value (`blood`, `death`, `knowledge`, `energy`, `fear`, `mundane`) passes `MonsterThreatData` validation, and any other string returns validation error (Door 1, AC 1)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/monsters/monster-threat-data.spec.ts -t "validates all element enum values"`

**C2** - Every `size` value (`tiny`, `small`, `medium`, `large`, `huge`, `colossal`) passes `MonsterThreatData` validation, and any other string returns validation error (Door 1, AC 1)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/monsters/monster-threat-data.spec.ts -t "validates all size enum values"`

**C3** - Every `attackAttribute` value (`agility`, `strength`, `intellect`, `presence`, `vigor`) passes validation on attacks, and any other string returns validation error (Door 1, AC 1)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/monsters/monster-threat-data.spec.ts -t "validates all attackAttribute enum values"`

**C4** - Every `actionType` value (`passive`, `free`, `standard`, `movement`, `reaction`, `full`) passes validation on abilities, and any other string returns validation error (Door 1, AC 1)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/monsters/monster-threat-data.spec.ts -t "validates all actionType enum values"`

**C5** - Scalar and nested numeric/string bounds (`vd` `0..999`, `defense` `0..200`, `hp.max` `1..100000`, `hp.bloodied` `0..max`, `presenceDisturbance` `null` or `{ dt: 0..100, immunityNex: null | 5..99 }`, all 5 `attributes` `-5..20`, `creatureType` trimmed `1..120`, `movement` trimmed `1..120`, `senses`/`resistances`/`vulnerabilities` trimmed `0..500`, `skills` `0..40` with `bonus` `-50..100`, `attacks` `0..20` with `attackBonus` `-50..100`, `criticalRange` `1..20`, `criticalMultiplier` `2..6`, `damageType` `1..80`, `notes` `0..1000`, `abilities` `0..30` with `description` `1..4000`, `fearEnigma` trimmed `1..4000`) accept in-range boundaries and reject out-of-range values (Door 1, AC 1)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/monsters/monster-threat-data.spec.ts -t "enforces MonsterThreatData numeric string and array bounds"`

**C6** - Duplicate case-insensitive `skills[].slug`, duplicate `attacks[].id`, and duplicate `abilities[].id` are rejected on write, and whitespace-only or empty `fearEnigma` normalizes to `null` (Door 1, AC 2, AC 3)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/monsters/monster-threat-data.spec.ts -t "rejects duplicate keys and normalizes blank fearEnigma"`

**C7** - `boundedDiceFormula` accepts `2d8+4`, `4d6`, `1d10+2d6+5`, `10`, and `100d1000-10000`, and rejects empty string, `0d6`, `1d1`, `200d6`, 11 terms, strings over `60` characters, and arbitrary text/code (Door 1, AC 4)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/monsters/monster-threat-data.spec.ts -t "validates boundedDiceFormula expressions"`

**C8** - `normalizeMonsterThreatData` converts legacy `{}` and partial missing objects to canonical defaults (`vd: 20`, `element: 'blood'`, `creatureType: 'Criatura'`, `size: 'medium'`, `defense: 10`, `hp: { max: 20, bloodied: 10 }`, `presenceDisturbance: null`, `senses: ''`, `movement: '9m'`, `resistances: ''`, `vulnerabilities: ''`, all 5 `attributes: 1`, `skills: []`, `attacks: []`, `abilities: []`, `fearEnigma: null`) and converts legacy positive integer `raw.hp: 45` to `{ max: 45, bloodied: 22 }` while falling back non-positive/invalid `raw.hp` to `{ max: 20, bloodied: 10 }` (Door 1, AC 5, AC 6)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest src/monsters/monster-threat-data.spec.ts -t "normalizes legacy empty partial and numeric hp data"`

### S2 - Authoritative REST API, GM-only isolation, and HTTP contracts · 5 files · ~40 KB · ~10.0k

**C9** - Unauthenticated requests to all 6 routes (`GET /monsters`, `POST /monsters`, `GET /monsters/:monsterId`, `PATCH /monsters/:monsterId`, `DELETE /monsters/:monsterId`, `POST /monsters/:monsterId/clone`) return HTTP `401` (AC 7)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "returns 401 for unauthenticated requests on all monsters routes"`

**C10** - Non-UUID `:monsterId` params on `GET /monsters/:monsterId`, `PATCH /monsters/:monsterId`, `DELETE /monsters/:monsterId`, and `POST /monsters/:monsterId/clone` return HTTP `400` (Door 2, AC 8)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "returns 400 for non-uuid monsterId params"`

**C11** - `POST /monsters` creates a validated `user`-scoped monster (with absent, `null`, or `""` `campaignId`) and a GM-owned `campaign`-scoped monster returning HTTP `201` with normalized `MonsterThreatData`, and `GET /monsters` returns HTTP `200` containing `system`, own `user`, and owned `campaign` monsters while excluding `campaign` monsters where caller is a `Campaign Player` (Door 1, Door 2, Door 3, AC 9, AC 10)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "creates user and campaign monsters and lists only GM-visible campaign threats"`

**C12** - `GET /monsters/:monsterId` returns HTTP `200` with normalized legacy `MonsterThreatData` for a readable `system`, own `user`, or GM-owned `campaign` monster (Door 1, Door 3, AC 5, AC 6)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "returns 200 with normalized legacy monster data on GET"`

**C13** - `GET /monsters/:monsterId`, `PATCH /monsters/:monsterId`, `DELETE /monsters/:monsterId`, and `POST /monsters/:monsterId/clone` return HTTP `404` when caller is a `Campaign Player` on that campaign monster, an outsider, or when the `monsterId` does not exist or is soft-deleted (Door 3, AC 11)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "returns 404 for player outsider missing and soft-deleted monster ids"`

**C14** - `POST /monsters` and `POST /monsters/:monsterId/clone` with `scope: 'system'` return HTTP `403`, and `PATCH /monsters/:monsterId` and `DELETE /monsters/:monsterId` on `system` or `locked` monsters return HTTP `403` (AC 12)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "returns 403 for system scope creation cloning and mutating system or locked monsters"`

**C15** - A `Campaign Player` sending `POST /monsters` or `POST /monsters/:monsterId/clone` with `scope: 'campaign'` for a campaign owned by another user receives HTTP `403` (Door 3, AC 13)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "returns 403 when a campaign player creates or clones into GM campaign"`

**C16** - `POST /monsters` and `POST /monsters/:monsterId/clone` return HTTP `400` when `scope: 'campaign'` omits `campaignId` or passes a non-UUID `campaignId`, and when `scope: 'user'` supplies a non-null non-empty `campaignId` (Door 2, AC 14)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "returns 400 for invalid scope and campaignId combinations"`

**C17** - `POST /monsters/:monsterId/clone` clones a readable `system`, `locked`, or owned monster into `user` scope or a GM-owned `campaign` scope with an optional custom `name`, sets `sourceMonsterId` to the source id and `locked: false`, and returns HTTP `201` (Door 1, AC 15)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "clones system locked and owned monsters with lineage and returns 201"`

**C18** - `PATCH /monsters/:monsterId` persists valid `MonsterThreatData` updates and returns HTTP `200`, and `DELETE /monsters/:monsterId` sets `deletedAt` (soft delete) and returns HTTP `204` with an empty body (Door 2, AC 16)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "updates owned monster with 200 and soft deletes with 204"`

**C19** - `POST /monsters`, `PATCH /monsters/:monsterId`, and `POST /monsters/:monsterId/clone` reject blank `name`, out-of-range bounds, invalid `boundedDiceFormula`, duplicate `skills[].slug` (case-insensitive), duplicate `attacks[].id`, and duplicate `abilities[].id` with HTTP `400` (Door 1, AC 17)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "returns 400 for malformed threat payloads across write routes"`

**C20** - Runtime OpenAPI document mounted via `setupSwagger` documents all 6 `/monsters` routes with `201` on `POST` routes and `204` on `DELETE /monsters/:monsterId` alongside `MonstersModule` assembly (Door 2, AC 16)
Proof: `Set-Location apps/api; rtk proxy corepack.cmd pnpm exec jest --config ./test/jest-e2e.json test/monsters.e2e-spec.ts -t "exposes synchronized swagger metadata for monsters routes"`

### S3 - Structured Monster workspace at `/monsters` · 7 files · ~81 KB · ~20.3k

**C21** - `monster-form.ts` normalizes legacy empty `{}` and partial `{ hp: 45 }` payloads into safe structured form defaults and validates blank `name`, `bloodied > hp.max`, invalid `boundedDiceFormula`, duplicate case-insensitive `skills[].slug`, duplicate attack/ability IDs, and missing `campaignId` when `scope === 'campaign'` (AC 23, AC 24)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/monsters/monster-form.test.ts -t "normalizes legacy monster data and validates structured form rules"`

**C22** - `/monsters` loads `/auth/me`, `/campaigns`, and `/monsters` via `apiFetch`, renders a `role="status"` `.lf-spinner` while loading, filters `campaignOptions` strictly to campaigns where `campaign.ownerUserId === currentUser.id`, and renders zero raw JSON textarea elements anywhere in the DOM while reusing Stage 1 `EditorialMasthead`/`StampBadge`/`PageBackLink` primitives (AC 18, AC 19)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/monsters/page.test.tsx -t "loads via apiFetch shows spinner filters GM campaigns and omits raw JSON"`

**C23** - `/monsters` renders a Portuguese empty state for zero monsters and for zero filter/search matches, and renders a `HazardBanner` (`role="alert"`) with Portuguese error copy when loading, saving, cloning, or deleting fails (AC 20)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/monsters/page.test.tsx -t "renders accessible empty and alert error states"`

**C24** - `/monsters` scope filter tabs (`all`, `system`, `user`, `campaign`) and search input filter visible monsters case-insensitively by `scope`, `name`, and `creatureType` (AC 21)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/monsters/page.test.tsx -t "filters monsters by scope tabs and search query"`

**C25** - Selecting a `system` or `locked` monster renders a read-only dossier inspector with zero edit or delete buttons and executes 1-click `POST /monsters/:monsterId/clone` with chosen `scope` (`user` or GM-owned `campaign`) and optional custom `name` (AC 22)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/monsters/page.test.tsx -t "shows read-only dossier for system and locked monsters and clones"`

**C26** - Creating and editing an editable monster supports identity/scope, VD/element/type/size, HP/bloodied/defense/movement/senses/resistances/vulnerabilities, all 5 attributes (`-5..20`), optional `presenceDisturbance` toggle, dynamic `skills`, dynamic rollable `attacks`, dynamic `abilities`, and optional `fearEnigma`, submitting normalized `MonsterThreatData` via `POST /monsters` or `PATCH /monsters/:monsterId` (AC 23)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/monsters/page.test.tsx -t "creates and edits structured monster with dynamic rows"`

**C27** - Invalid structured form submission renders inline Portuguese validation feedback and makes zero `POST`/`PATCH` calls, and deleting an editable monster requires explicit confirmation before issuing `DELETE /monsters/:monsterId` (AC 24, AC 25)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run app/(protected)/monsters/page.test.tsx -t "blocks invalid submit with inline feedback and confirms delete"`

**C28** - `apps/web/messages/pt-BR.json` defines the `"monsters"` namespace with Brazilian Portuguese labels for all 6 `element` values, 6 `size` values, 5 `attackAttribute` values, 6 `actionType` values, scope tabs, dossier/editor controls, empty/loading/error states, and inline validation messages (AC 25)
Proof: `rtk proxy corepack.cmd pnpm --dir apps/web exec vitest run i18n/messages.test.ts -t "defines complete monsters namespace in pt-BR"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /monsters` statuses (2) | `200` C11 · `401` C9 | - |
| `POST /monsters` statuses (4) | `201` C11 · `400` C16, C19 · `401` C9 · `403` C14, C15 | - |
| `GET /monsters/:monsterId` statuses (4) | `200` C12 · `400` C10 · `401` C9 · `404` C13 | - |
| `PATCH /monsters/:monsterId` statuses (5) | `200` C18 · `400` C10, C19 · `401` C9 · `403` C14 · `404` C13 | - |
| `DELETE /monsters/:monsterId` statuses (5) | `204` C18 · `400` C10 · `401` C9 · `403` C14 · `404` C13 | - |
| `POST /monsters/:monsterId/clone` statuses (5) | `201` C17 · `400` C10, C16, C19 · `401` C9 · `403` C14, C15 · `404` C13 | - |
| `element` enum (6) | `blood` C1 · `death` C1 · `knowledge` C1 · `energy` C1 · `fear` C1 · `mundane` C1 (table-driven over all 6) | - |
| `size` enum (6) | `tiny` C2 · `small` C2 · `medium` C2 · `large` C2 · `huge` C2 · `colossal` C2 (table-driven over all 6) | - |
| `attackAttribute` enum (5) | `agility` C3 · `strength` C3 · `intellect` C3 · `presence` C3 · `vigor` C3 (table-driven over all 5) | - |
| `actionType` enum (6) | `passive` C4 · `free` C4 · `standard` C4 · `movement` C4 · `reaction` C4 · `full` C4 (table-driven over all 6) | - |
| `boundedDiceFormula` cases (11) | `2d8+4` C7 · `4d6` C7 · `1d10+2d6+5` C7 · `10` C7 · `100d1000-10000` C7 · empty C7 · `0d6` C7 · `1d1` C7 · `200d6` C7 · 11 terms C7 · `>60` chars / text C7 | - |
| `MonsterThreatData` bounds (12) | `vd` C5 · `defense` C5 · `hp.max` C5 · `hp.bloodied` C5 · `presenceDisturbance` C5 · `attributes` C5 · `creatureType`/`movement` C5 · `senses`/`resistances`/`vulnerabilities` C5 · `skills` C5 · `attacks` C5 · `abilities` C5 · `fearEnigma` C5, C6 | - |
| Duplicate uniqueness invariants (3) | `skills[].slug` case-insensitive C6, C19 · `attacks[].id` C6, C19 · `abilities[].id` C6, C19 | - |
| Legacy normalization cases (4) | empty `{}` C8, C12, C21 · partial missing fields C8, C21 · positive int `raw.hp` C8, C12, C21 · non-positive/invalid `raw.hp` C8 | - |
| Authorization matrix (6) | unauthenticated C9 · GM on owned campaign C11, C12, C18 · `Campaign Player` on campaign monster C11, C13, C15 · outsider C13 · `system` monster C14, C17 · `locked` monster C14, C17 | - |
| Scope & UUID rules (5) | `campaign` missing `campaignId` C16 · `campaign` non-UUID `campaignId` C16 · `user` non-null `campaignId` C16 · `user` empty/null/undefined `campaignId` C11 · non-UUID `:monsterId` C10 | - |
| One-way doors (3) | Door 1 (`MonsterThreatData` + `boundedDiceFormula`) C1–C8, C19 · Door 2 (UUID + scope/campaignId + `204`) C10, C16, C18, C20 · Door 3 (GM-only campaign visibility) C11, C13, C15 | - |
| `Relations` entities (3) | `users` C11, C13 · `campaigns` C11, C15, C16 · `monsters` C11, C17, C18 | - |
| `/monsters` scope filter tabs (4) | `all` C24 · `system` C24 · `user` C24 · `campaign` C24 | - |
| `/monsters` UI states & workflows (9) | loading `.lf-spinner` C22 · empty list C23 · empty filter match C23 · error `HazardBanner` C23 · zero raw JSON C22 · read-only dossier + clone C25 · create/edit dynamic rows C26 · inline validation + delete confirm C27 · `pt-BR.json` `"monsters"` C28 | - |
| `campaignOptions` GM filtering (2) | owned campaign included C22 · member-only campaign excluded C22 | - |
| Startup / module assembly (2) | `AppModule` + `setupSwagger` runtime bootstrap C20 · `Test.createTestingModule` E2E harness C9–C19 | - |

- Claims naming a status code, route, or HTTP response shape: C9–C20 — each has an E2E proof crossing the NestJS HTTP boundary.
- Pure schema, enum, bound, dice-formula, and legacy normalization invariants: C1–C8 — proven directly at the pure validator layer as well as boundary-sampled by C12 and C19.
- Frontend workspace checks: C21–C28 — pure form logic tested in `monster-form.test.ts`, DOM workflows in `page.test.tsx`, and i18n keys in `i18n/messages.test.ts`.

## Test policy

| Code | Required proofs | Coverage expectation |
| --- | --- | --- |
| Decides, reached across a boundary | one at the boundary **and** one at its own layer | HTTP status and payload contract at E2E; one asserted case per enum value, bound edge, dice edge, and legacy case at unit layer |
| Decides, not reached across a boundary | one at its own layer | one asserted case per branch / normalization / validation rule |
| Entry point that decides nothing | one at the boundary | accepted input, rejected inputs, auth/error paths |
| Instrumentation, pass-throughs | none of its own | covered by its consumer's proof |

Evidence:

- `apps/api/src/monsters/monster-threat-data.ts`: validates 4 enums (23 literals), 12 field-bound groups, 3 duplicate-key invariants, bounded dice chain parser, and legacy normalizer (>40 branch points) -> decides
- `apps/api/src/monsters/monsters.service.ts`: authorization matrix across `system`/`user`/`campaign`/`locked`, GM-only campaign filtering, soft delete, clone lineage (~18 branch points) -> decides, reached across HTTP boundary
- `apps/api/src/monsters/monsters.controller.ts`: HTTP routing, `JwtAuthGuard`, `ParseUUIDPipe`, `@HttpCode(204)`, Swagger metadata -> entry point / pass-through
- `apps/web/app/(protected)/monsters/monster-form.ts`: legacy normalization, form-to-payload mapping, client validation (~20 branch points) -> decides
- `apps/web/app/(protected)/monsters/page.tsx`: loading/empty/error states, scope/search filtering, dossier clone, dynamic editor rows, delete confirm -> UI workflow boundary
- closest analogue in the repo: `apps/api/test/campaign-clues.e2e-spec.ts` (real `_test` PostgreSQL + `supertest` E2E), `apps/web/lib/character-creation.test.ts` (pure TS form/rules unit tests), and `apps/web/i18n/messages.test.ts` (i18n contract test)

Cost: 8 API unit proofs + 12 API E2E proofs + 8 Web Vitest proofs across 5 test files. Without the unit-layer rows, 23 enum literals and 11 dice-formula branches would only be sampled by one happy/sad path over HTTP.

## Swept

Where each unwritten requirement landed. All nine, one line each, every time.

- validation: C1, C2, C3, C4, C5, C6, C7, C10, C16, C19, C21, C27
- failure modes: C13, C19, C23
- idempotency: n/a - `POST /monsters` and `POST /monsters/:monsterId/clone` intentionally create distinct records per request; `PATCH` overwrites with the submitted validated state; `DELETE` soft-deletes once (`404` on repeat)
- authorization: C9, C11, C13, C14, C15, C22, C25
- concurrency: n/a - single-GM private campaign catalog edits follow standard PostgreSQL last-write-wins row updates; isolated combat snapshots arrive in Stage 5
- data lifecycle: C8, C12, C13, C18
- dependency failure: C23
- state transitions: C14, C17, C18, C25, C27
- observability: n/a - no structured logging or metrics requirement in Stage 2; standard NestJS exception responses apply

## Handoff

Measured existing file sizes: `apps/api/src/monsters/` (`monsters.controller.ts` 2,587 B + `monsters.service.ts` 8,461 B + `monsters.module.ts` 456 B = 11,504 B), `apps/web/app/(protected)/monsters/page.tsx` (3,609 B), `apps/web/app/types/entities.ts` (1,275 B), `apps/web/app/components/app-ui.tsx` (8,414 B read-only), `apps/web/messages/pt-BR.json` (12,369 B), `apps/web/i18n/messages.test.ts` (1,676 B). Estimated new/modified code + test files:

- S1 (`monster-threat-data.ts` + `monster-threat-data.spec.ts` + schema reads): ~33 KB (~8.3k tokens)
- S2 (`monsters.dto.ts` + `monsters.controller.ts` + `monsters.service.ts` + `test/monsters.e2e-spec.ts`): ~40 KB (~10.0k tokens)
- S3 (`entities.ts` + `monster-form.ts` + `monster-form.test.ts` + editor/dossier components + `page.tsx` + `page.test.tsx` + `pt-BR.json` + `messages.test.ts`): ~81 KB (~20.3k tokens)
- Total: ~154 KB raw (~38.5k tokens), well under the `150k` budget. Because `apps/api` and `apps/web` share zero source code, S1+S2 (`api-builder`, ~18.3k) and S3 (`ui-builder`, ~20.3k) may run in parallel against the frozen contract above.

- **Boundary:** C1-C28 implemented (uncommitted pending code-judge)
- **Settled mid-build:** Used `div role="search"` instead of `<search>` in `monster-list-panel.tsx` for React 19/jsdom compatibility; used Zod v4 `z.strictObject` + linear-time `isValidBoundedDiceFormula` in `monster-threat-data.ts`; kept `campaignsService.getCampaign` behavior (`403` on member player create/clone to campaign, `404` anti-oracle on inaccessible/missing monster IDs or outsider campaign lookup)
- **Abandoned:** None — both parallel builders stayed inside their app boundaries (`crud-panel.tsx` and `profile/page.tsx` untouched)
