# Book v1.3 Seed Loader

## Problem

O esquema de dados da Fatia 1 (`patents-and-rituals-by-build`) já suporta `rule_options.data`, `prestige_points`, `category`, `modification`/`curse` e `secondaryElements`, mas o repositório ainda não possui um loader genérico, validado e idempotente para carregar um catálogo local externo (`schemaVersion: 1`, gerado fora do Git em `.tmp/book-v1.3-catalog.json`) sem quebrar chaves estrangeiras nem versionar prosa protegida pela Licença Comunitária Ordem Paranormal v1.0.

Quando esta fatia entrar, `apps/api/src/database/seed-book.ts` validará todo o manifesto JSON via Zod antes de abrir transação, fará upsert idempotente preservando UUIDs de `monsters` e `items` de sistema, remapeará slugs obsoletos da migration `0001` e reportará as contagens finais verificadas. O extrator de PDF permanece estritamente local em `.tmp/book-extractor/` (ignorado pelo Git).

## Flow

Reutiliza `validateMonsterThreatData`, `parseItemEquipmentData`, `parseRitualOptionData`, `parsePowerOptionData` e Drizzle `db.transaction` sem duplicar schemas nem motores de validação.

1. O CLI `db:seed:book` (door 1) lê o JSON informado por `--file` (default `.tmp/book-v1.3-catalog.json`).
2. `validateBookCatalog` (door 2) valida todo o manifesto com os schemas Zod existentes antes de abrir transação, lançando erro com domínio, índice, nome e campo em caso de falha.
3. Dentro de `db.transaction` com awaits sequenciais, `seedBookCatalog` (door 3) faz upsert `ON CONFLICT DO UPDATE` em `rule_origins`, `rule_origin_skill_grants`, `rule_paths`, `rule_skills` e `rule_options`, remapeia slugs obsoletos da migration `0001` em `campaign_character_rituals` e `character_selections` antes de remover rituais obsoletos, e faz upsert de `monsters` (`scope='system'`, `locked=true`) e `items` (`scope='system'`, `kind='item'`, `locked=true`) por `(scope='system', lower(name), deleted_at IS NULL)` sem jamais executar `DELETE` em `monsters`/`items`.
4. Ao final, retorna e imprime as contagens verificadas (`origins`, `paths`, `skills`, `powers`, `rituals`, `items`, `monsters`) garantindo `0` duplicatas.

## Impact

| Front | What changes |
| --- | --- |
| tooling | novo script `"db:seed:book": "ts-node src/database/seed-book.ts"` em `apps/api/package.json` |
| stored data | popula e atualiza `rule_origins`, `rule_origin_skill_grants`, `rule_paths`, `rule_skills`, `rule_options`, `monsters` (`scope='system'`) e `items` (`scope='system'`, `kind='item'`) preservando UUIDs e FKs |
| license | zero PDF, zero extrator Python e zero texto literal do livro entram no Git; testes usam apenas fixtures sintéticas |

## Relations

```mermaid
erDiagram
    rulesets ||--o{ rule_origins : "contains"
    rule_origins ||--o{ rule_origin_skill_grants : "grants"
    rule_classes ||--o{ rule_paths : "offers"
    rulesets ||--o{ rule_skills : "lists"
    rulesets ||--o{ rule_options : "declares"
    monsters ||--o{ encounter_combatants : "referenced by"
    items ||--o{ character_inventory : "referenced by"
    rule_options ||--o{ campaign_character_rituals : "slug matched by"
```

One-way constraints: `validateBookCatalog` runs strictly before `db.transaction` (door 2); `seedBookCatalog` never executes `DELETE` on `monsters` or `items` (door 3); obsolete ritual slug remaps execute before obsolete `rule_options` cleanup (door 3). No columns or types here.

## Surface

None - offline CLI loader only (`db:seed:book`, exit `0` / `1`); no HTTP or WebSocket routes added or changed.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| `apps/api/src/database/seed-book.ts` CLI | `db:seed:book --file <path>` (default `.tmp/book-v1.3-catalog.json`) with zero bundled book data | Committing PDF extractor or book JSON violates Ordem Paranormal Community License v1.0 |
| `validateBookCatalog` pre-tx gate | Validates `schemaVersion: 1`, `rulesetVersion`, `origins`, `paths`, `skills`, `powers`, `rituals`, `items`, `monsters` via existing Zod schemas and throws domain + index + name + field | Partial writes before validation leave half-seeded catalogs in PostgreSQL |
| `seedBookCatalog` FK-safe upsert | Matches system `monsters`/`items` by `(scope='system', lower(name), deleted_at IS NULL)` and remaps `OBSOLETE_RITUAL_SLUG_MAP` before removing obsolete ritual rows | `DELETE FROM monsters/items WHERE scope='system'` breaks `encounter_combatants`, `character_inventory`, and cloned-entity FKs |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Validação estrita antes da transação (P1)

Rejeita catálogos inválidos com diagnóstico preciso antes de tocar no banco.

**Acceptance Criteria**

1. WHEN `validateBookCatalog` receives an invalid monster, item, ritual, power, or manifest version THEN the system SHALL throw an error identifying domain, index, name, and field before opening any database transaction.
2. The system SHALL define `"db:seed:book": "ts-node src/database/seed-book.ts"` in `apps/api/package.json`.

**Independent test:** Run Jest `src/database/seed-book.spec.ts -t "rejects invalid catalog"`.

### S2: Upsert idempotente e remapeamento seguro (P1)

Preserva UUIDs/FKs de entidades de sistema e migra referências de rituais legados.

**Acceptance Criteria**

3. WHEN `seedBookCatalog` runs twice against a database containing system `monsters` and `items` THEN the system SHALL update rows in place by `(scope='system', lower(name), deleted_at IS NULL)`, preserve existing UUIDs, and never call `delete` on `monsters` or `items`.
4. WHEN `seedBookCatalog` encounters obsolete migration-`0001` ritual slugs in `campaign_character_rituals` or `character_selections` THEN the system SHALL remap them via `OBSOLETE_RITUAL_SLUG_MAP` (skipping conflicts) before deleting uncatalogued ritual rows from `rule_options`.
5. WHEN `db:seed:book` executes twice consecutively against local PostgreSQL with `.tmp/book-v1.3-catalog.json` THEN the system SHALL exit `0` both times, preserve UUIDs, report exact counts (`26` origins, `15` paths, `28` skills, `82` rituals, `67` system threats, populated items/modifications/maldições), and leave `0` duplicates.

**Independent test:** Run Jest `src/database/seed-book.spec.ts` and execute `db:seed:book` twice against local PostgreSQL.

### S3: Higiene de licença (P2)

Mantém o extrator e o conteúdo protegido estritamente fora do Git.

**Acceptance Criteria**

6. The system SHALL contain zero `.tmp/` artifacts, zero Python extractor files, and zero copyrighted book prose in tracked repository files added or modified by this slice, passing `scan_bypasses.py`.

**Independent test:** Run `git status --short` and `scan_bypasses.py`.

## Out of scope

| Excluded | Why |
| --- | --- |
| PDF extraction scripts (`extract-book-v1-3.py`, helpers, Python tests) | Kept strictly local in gitignored `.tmp/book-extractor/` per user instruction |
| Schema migrations or domain rule changes | Completed in Fatia 1 (`9c47f32`) |
| Frontend UI (`apps/web`) | Belongs to Fatia 3 (`web-patents-and-ritual-dossiers`) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Where the PDF extractor lives | Strictly inside `.tmp/book-extractor/` (never committed) | Explicitly requested by user | y |
| Matching key for system `monsters`/`items` | `(scope='system', lower(name), deleted_at IS NULL)` | Preserves UUIDs referenced by encounters, inventories, and user copies | y |
| Obsolete ritual slugs from migration `0001` | Remap references via `OBSOLETE_RITUAL_SLUG_MAP` before cleanup, handling unique constraint conflicts safely | Preserves existing character builds without FK or unique-index errors | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| CLI `db:seed:book` | package script, `--file` option, stdout summary counts | AC 2, AC 5 |
| CLI `db:seed:book` | auth, rate limits | n/a - local offline CLI script targeting admin `DATABASE_URL` |
| `validateBookCatalog` | pre-tx strict Zod validation and error format | AC 1 |
| `seedBookCatalog` | FK-safe upsert, zero system deletes, obsolete slug remap | AC 3, AC 4, AC 5 |
| Git hygiene | zero `.tmp/`, zero extractor scripts, zero canon prose tracked | AC 6 |

## Sources

- `.specs/STATE.md` (`AD-004`, `AD-010`, `AD-012`) - Zod JSONB contracts, OP v1.0 license rules, and Fatia 1 schema
- `apps/api/src/rules/rule-option-data.ts`, `apps/api/src/items/item-equipment-data.ts`, `apps/api/src/monsters/monster-threat-data.ts` - authoritative validators reused by `seed-book.ts`
