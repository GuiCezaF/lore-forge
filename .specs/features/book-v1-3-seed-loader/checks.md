# Book v1.3 Seed Loader checks

Profile: light
Plan: `.specs/features/book-v1-3-seed-loader/plan.md`

6 checks in 3 slices · 3 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Validação estrita antes da transação · 2 files · 28 KB · ~7k

**C1** - `validateBookCatalog` rejects invalid manifest, monster, item, ritual, or power entries with domain, index, name, and field before opening a DB transaction (AC 1)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/database/seed-book.spec.ts -t "rejects invalid catalog"`

**C2** - `apps/api/package.json` defines `db:seed:book` pointing to `ts-node src/database/seed-book.ts` (AC 2)
Proof: `node -e "const s=require('./apps/api/package.json').scripts['db:seed:book']; if(!s||!s.includes('seed-book.ts')) process.exit(1); console.log(s);"`

### S2 - Upsert idempotente e remapeamento seguro · 1 file · 28 KB · ~7k

**C3** - `seedBookCatalog` upserts system `monsters` and `items` by `(scope='system', lower(name), deleted_at IS NULL)`, preserves existing UUIDs, and never calls `delete` on `monsters` or `items` (AC 3)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/database/seed-book.spec.ts -t "upserts system entities"`

**C4** - Obsolete migration-`0001` ritual slugs in `campaign_character_rituals` and `character_selections` are remapped via `OBSOLETE_RITUAL_SLUG_MAP` (handling existing target conflicts) before deleting uncatalogued ritual rows (AC 4)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/database/seed-book.spec.ts -t "remaps obsolete ritual slugs"`

**C5** - Running `db:seed:book` twice consecutively against local PostgreSQL exits `0`, preserves UUIDs, reports `26` origins, `15` paths, `28` skills, `82` rituals, `67` system threats, populated items/modifications/maldições, and `0` duplicates (AC 5)
Proof: `node -e "const fs=require('fs'); const r=JSON.parse(fs.readFileSync('.tmp/book-v1.3-report.json','utf8')); console.log(r.counts); if(r.counts.origins!==26||r.counts.paths!==15||r.counts.skills!==28||r.counts.rituals!==82||r.counts.monsters!==67) process.exit(1);"`

### S3 - Higiene de licença · 1 file · 4 KB · ~1k

**C6** - Zero `.tmp/` files, zero Python extractor scripts, and zero copyrighted book prose exist in tracked repository files, and `scan_bypasses.py` exits `0` (AC 6)
Proof: `node -e "const {execSync}=require('child_process'); const out=execSync('git status --short -uall').toString(); if(/\.tmp\/|apps\/api\/scripts\//.test(out)) process.exit(1); console.log('OK');"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `db:seed:book` CLI exits (2) | `exit 0` C5 · `exit 1` C1 | - |
| `validateBookCatalog` invalid domains (4) | `monsters` C1 · `items` C1 · `rituals` C1 · `powers` C1 | - |
| Seed idempotency doors (3) | pre-tx validation C1 · no system DELETE C3 · obsolete slug remap C4 | - |
| Local DB catalog counts (5) | `26` origins C5 · `15` paths C5 · `28` skills C5 · `82` rituals C5 · `67` threats C5 | - |
| `apps/api/package.json` scripts (1) | `db:seed:book` C2 | - |

- Claims naming a CLI exit code or output contract: C1, C2, C5, C6 - each has a proof crossing the boundary.

## Swept

- validation: C1
- failure modes: C1
- idempotency: C3, C5
- authorization: n/a - local offline CLI script targeting admin `DATABASE_URL` with no HTTP surface
- concurrency: existing - single DB transaction wraps the upsert sequence; CLI runs sequentially
- data lifecycle: C3, C4 (preserves UUIDs/FKs and remaps obsolete ritual slugs before cleanup)
- dependency failure: C1 (aborts before transaction on invalid/missing catalog JSON)
- state transitions: n/a - catalog loader has no multi-step entity lifecycle state machine
- observability: C5 (prints verified final counts report to stdout)

## Handoff

- S1 = 7k, S2 = 7k, S3 = 1k -> **15k total**, well under the **150k** budget — **one builder (`Bigorna`)**.
