# Redis Listing Cache and Mutation Invalidation checks

Profile: light
Plan: `.specs/features/redis-listing-cache/plan.md`

10 checks in 3 slices · 3 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Configuração e infraestrutura Redis segura · 6 files · 28 KB · ~7k

**C1** - `validateEnvironment` keeps `REDIS_URL` required, validates optional `REDIS_KEY_PREFIX`, and defaults `CACHE_LIST_TTL_SECONDS` to `300` and `CACHE_RULESET_TTL_SECONDS` to `900` (AC 1)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/config/environment.spec.ts`

**C2** - `RedisCacheService` enables TLS for `rediss://`, isolates test keys under `lf:test:<id>`, avoids logging `REDIS_URL`, and closes cleanly in `onModuleDestroy` (AC 2)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/cache/redis-cache.service.spec.ts -t "TLS and prefix"`

**C3** - `RedisCacheService.getOrSet` falls back transparently to `loader` on Redis errors, timeouts, or malformed JSON without throwing (AC 3)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/cache/redis-cache.service.spec.ts -t "fails open"`

**C4** - `apps/api/src/cache/` contains zero calls to `flushdb`, `flushall`, or `keys(` (AC 4)
Proof: `node -e "const fs=require('fs'),p=require('path');const d='apps/api/src/cache';for(const f of fs.readdirSync(d)){if(!f.endsWith('.ts')||f.endsWith('.spec.ts'))continue;const s=fs.readFileSync(p.join(d,f),'utf8').toLowerCase();if(/\.flushdb\(|\.flushall\(|\.keys\(/.test(s))process.exit(1);}console.log('OK');"`

### S2 - Cache e revogação pós-commit nos serviços · 10 files · 160 KB · ~40k

**C5** - `RulesService.getCatalog(version)` serves repeated calls from Redis cache with `CACHE_RULESET_TTL_SECONDS` without querying the database again (AC 5)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/cache/redis-cache.service.spec.ts -t "caches ruleset"`

**C6** - `CampaignsService`, `MonstersService`, `ItemsService`, and `CharactersService` cache list reads per `userId` with `CACHE_LIST_TTL_SECONDS` and reuse cached entries on repeat calls (AC 6)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/cache/redis-cache.service.spec.ts -t "serves cached lists"`

**C7** - Mutations invalidate affected user list caches after database writes (owner, actor, and campaign participants) (AC 7)
Proof: `node ./node_modules/jest/bin/jest.js --runInBand src/cache/redis-cache.service.spec.ts -t "invalidates"`

**C8** - `seed-book.ts` invalidates `ruleset:op-rpg-1.3` and bumps `catalog:v` in fail-open mode when `REDIS_URL` is configured (AC 8)
Proof: `node -e "const s=require('fs').readFileSync('apps/api/src/database/seed-book.ts','utf8');if(!s.includes('catalog')||!s.includes('ruleset')||!s.includes('ioredis'))process.exit(1);console.log('OK');"`

### S3 - Isolamento multi-usuário e E2E real com Redis · 2 files · 24 KB · ~6k

**C9** - Live E2E (`test/redis-cache.e2e-spec.ts`) proves real Redis `ping()`, 2-user cache isolation, immediate post-mutation revocation across `/campaigns`, `/monsters`, `/items`, `/characters`, and `/characters/npcs`, and cleans up only its own `lf:test:<id>:` keys (AC 9)
Proof: `node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand test/redis-cache.e2e-spec.ts`

**C10** - `.github/workflows/api-ci.yml` defines a `redis:7-alpine` service with healthcheck (AC 10)
Proof: `node -e "const s=require('fs').readFileSync('.github/workflows/api-ci.yml','utf8');if(!s.includes('redis:7-alpine')||!s.includes('redis-cli ping'))process.exit(1);console.log('OK');"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| Cached read endpoints (6) | `GET /characters/ruleset` C5 · `GET /campaigns` C6 · `GET /monsters` C6 · `GET /items` C6 · `GET /characters` C6 · `GET /characters/npcs` C6 | - |
| Endpoint status / security invariants (3) | `userId` isolation C9 · fail-open fallback C3 · no dangerous Redis commands C4 | - |
| One-way doors (3) | key scheme & prefix C2, C4 · fail-open contract C3 · tenant-isolated keys C6, C7, C9 | - |
| Mutation & seed invalidations (2) | service post-commit revocations C7, C9 · `seed-book.ts` catalog bump C8 | - |
| CI infra (1) | `redis:7-alpine` service in `api-ci.yml` C10 | - |

- Claims naming a route, status, or invariant: C1–C10, each backed by a deterministic test or check.

## Swept

- validation: C1 (`environment.ts` Zod bounds on prefix and TTLs)
- failure modes: C3 (Redis error, timeout, disconnect, malformed JSON fall back to DB)
- idempotency: C4, C7 (repeated `DEL` and `INCR` operations are safe)
- authorization: C6, C9 (strict `userId` key scoping prevents cross-user or GM leaks)
- concurrency: C7 (invalidation happens after DB commit; catalog epoch avoids `KEYS *` races)
- data lifecycle: C9 (ephemeral test prefix cleaned up via explicit `DEL` in `afterAll`)
- dependency failure: C3, C8 (fail-open on API and offline CLI seed)
- state transitions: C7, C9 (create/update/delete/clone/attach/archive/leave/invite transitions revoke lists)
- observability: C2, C3 (sanitized warning logs without `REDIS_URL` or credentials)

## Handoff

- S1 = 7k, S2 = 40k, S3 = 6k -> **53k total**, well under the **150k** budget — **one builder (`Bigorna`)**.
