# Patents and Rituals by Build

## Problem

Hoje no LoreForge todo ritual da `rule_options` exige `required_class_slug = 'ocultista'`, impedindo Combatentes e Especialistas de aprenderem rituais pela própria build (poder paranormal `aprender-ritual`, origem `cultista-arrependido` em NEX 5% ou concessão narrativa do `Campaign GM`). Além disso, o catálogo `op-rpg-1.3` contém a origem inexistente `ludico`, omite `investigador` e `lutador`, omite 3 trilhas (`operacoes-especiais`, `tropa-de-choque`, `intuitivo`), usa marcos antigos de círculo (`50/75` em vez de `55/85`), não armazena dados estruturados em `rule_options`, não modela Pontos de Prestígio/Patente/limites por Categoria `I–IV`, e ainda não suporta `modification`/`curse`, `secondaryDamageFormula` nem `secondaryElements` nos schemas de itens e ameaças.

Quando esta fatia entrar, o catálogo `op-rpg-1.3`, as regras de domínio e as APIs de personagens, rituais, inventário, itens e ameaças suportarão integralmente rituais por build, patentes por `PP` e metadados estruturados retrocompatíveis prontos para a ingestão automatizada do livro v1.3 (Fatia 2) e para a UI `AD-007` (Fatia 3).

## Flow

Reutiliza `RulesService.getCatalog`, `ordem-ruleset.ts`, `CharactersService`, `CampaignInventoryService`, `item-equipment-data.ts`, `monster-threat-data.ts` e `PlaySessionRealtimeService` sem duplicar validações nem engines.

1. Migration `0018_rituals_patents_and_catalog_v1_3.sql` (door 1) atualiza `rule_options`, `rule_origins`, `rule_paths`, `characters`, `character_edit_drafts` e `character_inventory` (com migração segura `ludico` → `artista` e backfill de `category`).
2. `RulesService.getCatalog` (exists) lê `rule_options.data` e normaliza via `rule-option-data.ts` (door 2), devolvendo `powers` e `rituals` estruturados em `GET /characters/ruleset`.
3. `CharactersService` (exists) delega cálculo de patente a `ordem-patents.ts` (door 3) e cálculo/validação de círculo máximo de rituais + `cultista-arrependido` a `ordem-ruleset.ts` (exists), emitindo atualizações em tempo real via `PlaySessionRealtimeService` (exists).
4. `CampaignInventoryService` (exists) herda `category` de `items.data.category` ao criar entrada via `sourceItemId` (permitindo override `0..4`), persiste em `character_inventory` e retorna o resumo `patent` com `usedByCategory`, `exceededCategories` e `isOverPatentLimit`.
5. `item-equipment-data.ts` (exists) e `monster-threat-data.ts` (exists) validam e normalizam de forma retrocompatível as extensões opcionais de modificações/maldições, armas versáteis e elementos secundários.

## Impact

| Front | What changes |
| --- | --- |
| domain | new term: `Patent` — classificação operacional derivada de `prestigePoints` (Tabela 3.1), definindo `creditLimit` e limites de itens por categoria `1..4`, lives in `apps/api/src/characters/ordem-patents.ts` |
| domain | new term: `RitualOptionData` / `PowerOptionData` — metadados estruturados de rituais e poderes armazenados em `rule_options.data`, lives in `apps/api/src/rules/rule-option-data.ts` |
| domain | existing term: `Campaign Ritual` antes exigia `characterClass === 'ocultista'`; agora depende da build (`ocultista`, `aprender-ritual` + `intellect`, `cultista-arrependido`) ou concessão do `Campaign GM` — afeta `ordem-ruleset.ts` e `characters.service.ts` |
| stored data | migrate now via `0018_rituals_patents_and_catalog_v1_3.sql`: backfill `ludico` → `artista` em `characters`/`character_edit_drafts`, backfill `character_inventory.category` a partir de `items.data->>'category'`, `rule_options.required_class_slug = NULL` para rituais e `min_nex` `50 -> 55` / `75 -> 85` |

## Relations

```mermaid
erDiagram
    rulesets ||--o{ rule_options : "declares"
    rule_classes ||--o{ rule_paths : "offers"
    rule_origins ||--o{ rule_origin_skill_grants : "grants"
    characters ||--o| character_edit_drafts : "stages"
    characters ||--o{ character_inventory : "carries"
    characters ||--o{ campaign_character_rituals : "knows"
    items ||--o{ character_inventory : "snapshots"
```

One-way constraints: `rule_options.data` non-null defaulting to `{}` (door 2); `characters.prestige_points` and `character_edit_drafts.prestige_points` bounded `0..9999` (door 3); `character_inventory.category` bounded `0..4` (door 3); `rule_options.required_class_slug` nullable for rituals (door 1). No columns or types here.

## Surface

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `GET /characters/ruleset` | auth JWT | `origins` (26), `classes` (3, 15 `paths`), `skills` (28), `powers` with `data`, `rituals` with `data` | `200`, `401` |
| `POST /characters`, `PATCH /characters/:characterId`, `PATCH /characters/:characterId/draft`, `PUT /characters/:characterId/edit-draft` | existing body + optional `prestigePoints` | `CharacterDto` / `CharacterEditDraftDto` with `prestigePoints` and computed `patent` | `200`, `201`, `400`, `401`, `403`, `404`, `409` |
| `PATCH /characters/:characterId/play-state` | existing body + GM-only `prestigePoints` | `CampaignPlayStateDto` with `prestigePoints` and `patent` | `200`, `400`, `401`, `403`, `404`, `409` |
| `PUT /characters/:characterId/rituals/:ritualSlug` | `{ rank }` | `CampaignRitualDto` (build-validated for player, narrative grant allowed for GM) | `200`, `400`, `401`, `403`, `404`, `409` |
| `GET /characters/:characterId/inventory` | auth JWT | `load`, `patent`, `items` (with `category`), `clues` | `200`, `401`, `403`, `404` |
| `POST /characters/:characterId/inventory` | existing body + optional `category` | `CampaignInventoryEntryDto` with `category` | `201`, `400`, `401`, `403`, `404`, `409` |
| `PATCH /characters/:characterId/inventory/:inventoryId` | existing body + optional `category` | `CampaignInventoryEntryDto` with `category` | `200`, `400`, `401`, `403`, `404`, `409` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Migration `0018_rituals_patents_and_catalog_v1_3.sql` | Adds `rule_options.data jsonb DEFAULT '{}'`, `characters.prestige_points` / `character_edit_drafts.prestige_points` (`CHECK 0..9999`), `character_inventory.category` (`CHECK 0..4`), migrates `ludico` → `artista` before deleting `ludico`, adds `investigador`/`lutador`, paths `operacoes-especiais`/`tropa-de-choque`/`intuitivo`, powers `aprender-ritual`/`transcender`, sets ritual `required_class_slug = NULL` and `min_nex` `50→55`, `75→85` | Deleting `ludico` directly would orphan existing sheets; leaving `required_class_slug = 'ocultista'` blocks non-occultist builds |
| `rule-option-data.ts` Zod schema | `RitualOptionData` (`schemaVersion: 1`, `circle: 1\|2\|3\|4`, `baseCostPe: 1\|3\|6\|10`, `elements`, `execution`, `range`, `target`, `duration`, `resistance`, `description`, `discente`, `verdadeiro`, `requiresPath99Slug`) and `PowerOptionData` (`schemaVersion: 1`, `powerKind`, `element`, `prerequisites`, `description`, `affinityDescription`), legacy `{}` normalized safely | Untyped JSONB would allow malformed book data into the API contract |
| `ordem-patents.ts` pure domain table | Tabela 3.1 thresholds (`0/20/50/100/200`), `creditLimit` (`low/medium/high/unlimited`) bumped +1 tier by `magnata`, `limitsByCategory` `{1,2,3,4}`; non-blocking `isOverPatentLimit` on inventory | Blocking inventory adds above patent limit would break loot found mid-mission or `O Crime Compensa` |
| `ItemEquipmentData` & `MonsterThreatData` additive fields | Add `'modification'` and `'curse'` to `ITEM_EQUIPMENT_TYPES`, optional `weapon.secondaryDamageFormula`, `weapon.properties` (max 8, 40 chars), `modification?: ItemModificationStats`, and optional `secondaryElements?: MonsterElement[]` normalized to `[]` | Rejecting `/` in `damageFormula` or forcing a single element breaks versatile weapons and multi-element threats |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Catálogo op-rpg-1.3 e metadados estruturados (P1)

Corrige origens, trilhas, círculos e prepara `rule_options.data` estruturado.

**Acceptance Criteria**

1. WHEN `0018_rituals_patents_and_catalog_v1_3.sql` runs against a database containing `origin = 'ludico'` THEN the system SHALL migrate those rows to `'artista'` before deleting `'ludico'`, leaving `26` origins (`investigador` and `lutador` included) and `15` paths (`operacoes-especiais`, `tropa-de-choque`, `intuitivo` included).
2. The system SHALL store all `op-rpg-1.3` ritual rows with `required_class_slug = NULL` and updated circle thresholds (`5`, `25`, `55`, `85`), and seed `aprender-ritual` (`max_rank = 5`, `min_nex = 5`) and `transcender` (`max_rank = 6`, `min_nex = 15`).
3. WHEN `GET /characters/ruleset` returns `powers` and `rituals` THEN the system SHALL normalize each `rule_options.data` JSONB value through `rule-option-data.ts` without failing on legacy `{}` objects.
4. IF `parseRitualOptionData` or `parsePowerOptionData` receives invalid `schemaVersion`, circle, `baseCostPe`, element, or unknown fields THEN the system SHALL throw `BadRequestException` (`400`).

**Independent test:** Apply migration `0018` on `loreforge_test` and call `GET /characters/ruleset` plus run `rule-option-data.spec.ts`.

### S2: Rituais destravados por build (P1)

Qualquer classe aprende rituais conforme sua build ou por concessão do `Campaign GM`.

**Acceptance Criteria**

5. WHEN a character has `characterClass = 'ocultista'` THEN the system SHALL compute max ritual circle as `1` (`NEX >= 5`), `2` (`NEX >= 25`), `3` (`NEX >= 55`), and `4` (`NEX >= 85`).
6. WHEN a `combatente` or `especialista` holds the `aprender-ritual` power (`rank >= 1`) THEN the system SHALL allow rituals up to circle `1` (`NEX >= 5`), `2` (`NEX >= 45`), and `3` (`NEX >= 75`) up to `min(rank, max(intellect, 1))` rituals, and reject builds without `aprender-ritual`.
7. WHEN a character has `origin = 'cultista-arrependido'` THEN the system SHALL grant `1` extra power slot starting at `NEX 5%` and halve initial base Sanity (`Math.floor(baseSan / 2)` before advances).
8. WHEN a `Campaign Player` calls `PUT /characters/:characterId/rituals/:ritualSlug` THEN the system SHALL validate build eligibility, circle limit, and `aprender-ritual` cap, returning `400` with a PT-BR message when ineligible.
9. WHEN the `Campaign GM` calls `PUT /characters/:characterId/rituals/:ritualSlug` THEN the system SHALL allow granting any valid catalog ritual with valid `rank` (`1..maxRank`) regardless of class/NEX/slot cap.
10. IF a caller passes a non-string `imageAssetId` (such as a number or object) to `updateCharacter` / `saveDraft` THEN the system SHALL reject with `BadRequestException` (`400`) instead of crashing with `TypeError`.

**Independent test:** Run `ordem-ruleset.spec.ts` and `patents-rituals.e2e-spec.ts` covering Ocultista, Combatente/Especialista with `aprender-ritual`, `cultista-arrependido`, and GM vs Player ritual PUT.

### S3: Patente, Pontos de Prestígio e Limite por Categoria (P1)

Calcula patente autoritativamente e contabiliza itens por categoria no inventário.

**Acceptance Criteria**

11. The system SHALL compute `patent` from `prestigePoints` per Tabela 3.1: `recruta` (`0`, `low`, `2/0/0/0`), `operador` (`20`, `medium`, `3/1/0/0`), `agente-especial` (`50`, `medium`, `3/2/1/0`), `oficial-de-operacoes` (`100`, `high`, `3/3/2/1`), and `agente-de-elite` (`200`, `unlimited`, `3/3/3/2`).
12. WHERE `origin = 'magnata'` the system SHALL raise `patent.creditLimit` by one step (`low -> medium -> high -> unlimited`).
13. WHEN a character is created, drafted, updated, edit-drafted, or copied with `prestigePoints` THEN the system SHALL validate integer range `0..9999` (default `0`) and return both `prestigePoints` and computed `patent`.
14. WHEN the `Campaign GM` sends `prestigePoints` in `PATCH /characters/:characterId/play-state` THEN the system SHALL persist it and emit `campaign:state-updated`; IF a non-GM sends `prestigePoints` THEN the system SHALL return `403`.
15. WHEN `POST /characters/:characterId/inventory` uses `sourceItemId` without explicit `category` THEN the system SHALL copy `category` (`0..4`) from `items.data.category`, and allow explicit `category` (`0..4`) on create/update.
16. WHEN `GET /characters/:characterId/inventory` runs THEN the system SHALL return `category` per item and `patent` with `usedByCategory` (summing `quantity` for categories `1..4`, excluding category `0` and clues), `exceededCategories`, and non-blocking `isOverPatentLimit`.

**Independent test:** Run `ordem-patents.spec.ts`, `campaign-inventory.service.spec.ts`, and `patents-rituals.e2e-spec.ts`.

### S4: Extensões retrocompatíveis de itens e ameaças (P2)

Suporta modificações, maldições, armas versáteis e ameaças multielementais.

**Acceptance Criteria**

17. The system SHALL accept `'modification'` and `'curse'` in `ITEM_EQUIPMENT_TYPES`, optional `weapon.secondaryDamageFormula` (bounded dice formula), optional `weapon.properties` (max `8` items, `40` chars each), and optional `modification` (`targetTypes`, `categoryDelta`, optional `element`, `prerequisites`).
18. The system SHALL accept optional `secondaryElements` on `MonsterThreatData` (deduplicated against `element`) and normalize missing legacy values to `[]` on read.
19. IF an invalid `secondaryDamageFormula`, unknown `equipmentType`, or invalid `secondaryElements` entry is supplied THEN the system SHALL reject with `BadRequestException` (`400`).

**Independent test:** Run `item-equipment-data.spec.ts` and `monster-threat-data.spec.ts`.

## Out of scope

| Excluded | Why |
| --- | --- |
| PDF extractor and automated book seed (`extract-book-v1-3.py`, `seed-book.ts`) | Belongs to Fatia 2 (`book-v1-3-automated-seed`) |
| Frontend UI components (`apps/web`) | Belongs to Fatia 3 (`web-patents-and-ritual-dossiers`) |
| Automated enforcement blocking inventory additions above patent limit | Intentionally non-blocking (mirrors `isOverloaded`) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Non-occultist ritual circle cap uses `5/45/75` and intellect cap `min(rank, max(intellect, 1))` | Enforce on player `PUT /rituals/:slug` and `validateSelections`, while GM may grant narratively | Matches plan section 4.3 and PDF p. 129 | y |
| `prestigePoints` on `copyCharacter` | Preserve `source.prestigePoints` on permanent sheet copy | Plan allows `prestigePoints` on character create/draft/copy as Permanent Sheet Data | y |
| Play-state `prestigePoints` route | Use existing `PATCH /characters/:characterId/play-state` (not `/campaign-state`) | Matches actual `CharactersController` route | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| API `GET /characters/ruleset` | response shape and error codes | AC 3, AC 4 |
| API `GET /characters/ruleset` | versioning, rate limits | n/a - single ruleset version `op-rpg-1.3`, authenticated internal VTT |
| API `POST/PATCH/PUT /characters*` | `prestigePoints` bounds and `patent` shape | AC 11, AC 12, AC 13 |
| API `PATCH /characters/:characterId/play-state` | GM-only `prestigePoints` authorization and `403` | AC 14 |
| API `PUT /characters/:characterId/rituals/:ritualSlug` | player vs GM eligibility and error shape | AC 8, AC 9 |
| API `GET/POST/PATCH /characters/:characterId/inventory*` | `category`, `patent` summary, non-blocking limit | AC 15, AC 16 |
| API `items` & `monsters` data schemas | backward-compatible extensions and validation errors | AC 17, AC 18, AC 19 |
| Migration `0018_rituals_patents_and_catalog_v1_3.sql` | safe backfill for `ludico` and `category` | AC 1, AC 2 |

## Sources

- `plano-ingestao-livro-rituais-patente.md` (sections 4.1–4.5 and Fatia 1) - defines all domain rules, migration targets, and schemas
- `.specs/STATE.md` (`AD-004`, `AD-006`, `AD-010`) - establishes JSONB Zod validation, WS real-time masking, and OP v1.0 license compliance
- `apps/api/src/characters/characters.controller.ts` - authoritative REST routes used by this slice
