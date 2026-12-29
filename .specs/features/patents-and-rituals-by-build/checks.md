# Patents and Rituals by Build checks

Profile: light
Plan: `.specs/features/patents-and-rituals-by-build/plan.md`

19 checks in 4 slices · 4 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Catálogo op-rpg-1.3 e metadados estruturados · 5 files · 64 KB · ~16k

**C1** - Migration `0018_rituals_patents_and_catalog_v1_3.sql` migrates `origin = 'ludico'` rows to `'artista'` before removing `'ludico'`, leaving `26` origins (`investigador`, `lutador` present) and `15` paths (`operacoes-especiais`, `tropa-de-choque`, `intuitivo` present) (AC 1)
Proof: `node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand test/patents-rituals.e2e-spec.ts -t "exposes 26 origins and 15 paths"`

**C2** - All `op-rpg-1.3` ritual rows in `rule_options` have `required_class_slug = NULL` and updated circle thresholds (`5`, `25`, `55`, `85`), and `aprender-ritual` (`max_rank = 5`, `min_nex = 5`) and `transcender` (`max_rank = 6`, `min_nex = 15`) are present (AC 2)
Proof: `node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand test/patents-rituals.e2e-spec.ts -t "unlocks ritual options across classes"`

**C3** - `GET /characters/ruleset` returns normalized `data` on `powers` and `rituals` without failing on legacy `{}` JSONB objects (AC 3)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/rules/rule-option-data.spec.ts -t "normalizes legacy empty"`
Proof: `node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand test/patents-rituals.e2e-spec.ts -t "returns normalized option data"`

**C4** - `parseRitualOptionData` and `parsePowerOptionData` throw `BadRequestException` on invalid `schemaVersion`, circle, `baseCostPe`, element, or unknown fields (AC 4)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/rules/rule-option-data.spec.ts -t "rejects invalid"`

### S2 - Rituais destravados por build · 4 files · 88 KB · ~22k

**C5** - `resolveMaxRitualCircleForBuild` returns `1` (`NEX 5`), `2` (`NEX 25`), `3` (`NEX 55`), and `4` (`NEX 85`) for `ocultista` (AC 5)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/characters/ordem-ruleset.spec.ts -t "ocultista ritual circle"`

**C6** - `combatente` and `especialista` with `aprender-ritual` (`rank >= 1`) unlock circles `1/2/3` at `NEX 5/45/75` capped at `min(rank, max(intellect, 1))`, and cannot learn rituals without `aprender-ritual` (AC 6)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/characters/ordem-ruleset.spec.ts -t "non-occultist aprender-ritual"`

**C7** - `cultista-arrependido` grants `1` extra power slot at `NEX 5%` and halves initial base Sanity (`Math.floor(baseSan / 2)` before advances) (AC 7)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/characters/ordem-ruleset.spec.ts -t "cultista-arrependido"`

**C8** - A `Campaign Player` calling `PUT /characters/:characterId/rituals/:ritualSlug` is validated against build eligibility, circle limit, and `aprender-ritual` cap, returning `400` in PT-BR when ineligible and `200` when eligible (AC 8)
Proof: `node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand test/patents-rituals.e2e-spec.ts -t "validates player ritual put"`

**C9** - The `Campaign GM` calling `PUT /characters/:characterId/rituals/:ritualSlug` can grant any valid catalog ritual with valid `rank` (`1..maxRank`) regardless of class/NEX/slot cap (AC 9)
Proof: `node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand test/patents-rituals.e2e-spec.ts -t "allows gm narrative ritual grant"`

**C10** - Non-string `imageAssetId` passed to `updateCharacter` / `saveDraft` throws `BadRequestException` (`400`) instead of `TypeError` (AC 10)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/characters/characters.service.spec.ts -t "non-string imageAssetId"`

### S3 - Patente, Pontos de Prestígio e Limite por Categoria · 6 files · 108 KB · ~27k

**C11** - `computePatent` maps `prestigePoints` per Tabela 3.1: `recruta` (`0`, `low`, `2/0/0/0`), `operador` (`20`, `medium`, `3/1/0/0`), `agente-especial` (`50`, `medium`, `3/2/1/0`), `oficial-de-operacoes` (`100`, `high`, `3/3/2/1`), and `agente-de-elite` (`200`, `unlimited`, `3/3/3/2`) (AC 11)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/characters/ordem-patents.spec.ts -t "Tabela 3.1"`

**C12** - `origin = 'magnata'` raises `patent.creditLimit` by one tier (`low -> medium -> high -> unlimited`) (AC 12)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/characters/ordem-patents.spec.ts -t "magnata"`

**C13** - Character create, draft, update, edit-draft, and copy validate `prestigePoints` integer `0..9999` (default `0`) and return `prestigePoints` plus computed `patent` (AC 13)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/characters/characters.service.spec.ts -t "prestigePoints"`
Proof: `node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand test/patents-rituals.e2e-spec.ts -t "persists prestigePoints"`

**C14** - `PATCH /characters/:characterId/play-state` allows `Campaign GM` to update `prestigePoints` (emitting `campaign:state-updated`) and returns `403` when a non-GM sends `prestigePoints` (AC 14)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/characters/campaign-play-state.spec.ts -t "prestigePoints"`
Proof: `node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand test/patents-rituals.e2e-spec.ts -t "restricts play-state prestigePoints"`

**C15** - `POST /characters/:characterId/inventory` copies `category` (`0..4`) from `items.data.category` when `sourceItemId` is provided without override, and accepts explicit `category` (`0..4`) on create/update (AC 15)
Proof: `node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand test/patents-rituals.e2e-spec.ts -t "inherits and overrides inventory category"`

**C16** - `GET /characters/:characterId/inventory` returns `category` per item and `patent` with `usedByCategory` (categories `1..4` summing `quantity`, excluding category `0` and clues), `exceededCategories`, and non-blocking `isOverPatentLimit` (AC 16)
Proof: `node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand test/patents-rituals.e2e-spec.ts -t "reports non-blocking patent limits"`

### S4 - Extensões retrocompatíveis de itens e ameaças · 4 files · 48 KB · ~12k

**C17** - `ITEM_EQUIPMENT_TYPES` accepts `'modification'` and `'curse'`, optional `weapon.secondaryDamageFormula` (bounded dice formula), optional `weapon.properties` (max `8`, `40` chars), and optional `modification` (`targetTypes`, `categoryDelta`, optional `element`, `prerequisites`) (AC 17)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/items/item-equipment-data.spec.ts -t "modification and curse"`

**C18** - `MonsterThreatData` accepts optional `secondaryElements` deduplicated against `element`, and normalizes legacy missing values to `[]` (AC 18)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/monsters/monster-threat-data.spec.ts -t "secondaryElements"`

**C19** - Invalid `secondaryDamageFormula`, unknown `equipmentType`, or invalid `secondaryElements` entry throws `BadRequestException` (AC 19)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/items/item-equipment-data.spec.ts -t "rejects invalid"`
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/monsters/monster-threat-data.spec.ts -t "rejects invalid secondaryElements"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `Patent` tiers Tabela 3.1 (5) | `recruta` C11 · `operador` C11 · `agente-especial` C11 · `oficial-de-operacoes` C11 · `agente-de-elite` C11 | - |
| `creditLimit` tiers with `magnata` (4) | `low` C12 · `medium` C12 · `high` C12 · `unlimited` C12 | - |
| `ocultista` circle thresholds (4) | `5` C5 · `25` C5 · `55` C5 · `85` C5 | - |
| non-occultist circle thresholds (3) | `5` C6 · `45` C6 · `75` C6 | - |
| `GET /characters/ruleset` tested statuses (1) | `200` C3 | - |
| `POST/PATCH/PUT /characters*` tested statuses (3) | `200` C13 · `201` C13 · `400` C10 | - |
| `PATCH /characters/:characterId/play-state` tested statuses (3) | `200` C14 · `400` C14 · `403` C14 | - |
| `PUT /characters/:characterId/rituals/:ritualSlug` tested statuses (2) | `200` C8 · `400` C8 | - |
| `GET /characters/:characterId/inventory` tested statuses (1) | `200` C16 | - |
| `POST /characters/:characterId/inventory` tested statuses (2) | `201` C15 · `400` C15 | - |
| `PATCH /characters/:characterId/inventory/:inventoryId` tested statuses (2) | `200` C15 · `400` C15 | - |
| `ITEM_EQUIPMENT_TYPES` new members (2) | `modification` C17 · `curse` C17 | - |
| Migration `0018` doors (4) | `ludico->artista` C1 · `required_class_slug=NULL` C2 · `rule_options.data` C3 · `category` backfill C15 | - |

- Claims naming a status code, route or response shape: C3, C8, C9, C10, C13, C14, C15, C16 - each has a proof crossing the boundary or service gate.

## Swept

- validation: C4, C10, C13, C17, C19
- failure modes: C4, C10, C19
- idempotency: C1, C2
- authorization: C8, C9, C14
- concurrency: existing - `characters` row updates and `campaign_character_rituals` primary key upsert keep last-write consistency without duplicate rows
- data lifecycle: C1, C15 (safe backfill of `ludico` -> `artista` and `character_inventory.category`)
- dependency failure: n/a - pure PostgreSQL/Zod backend logic with no new external dependency
- state transitions: C5, C6, C7, C11, C12
- observability: n/a - no new logging or telemetry requirement in Fatia 1

## Handoff

- S1 = 16k, S2 = 22k, S3 = 27k, S4 = 12k -> **77k total**, well under the **150k** budget — **one builder (`Bigorna`)**.
