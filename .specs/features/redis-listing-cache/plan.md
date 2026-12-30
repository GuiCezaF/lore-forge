# Redis Listing Cache and Mutation Invalidation

## Problem

As listagens de catálogo e de domínio (`GET /characters/ruleset`, `GET /campaigns`, `GET /monsters`, `GET /items`, `GET /characters`, `GET /characters/npcs`) executam múltiplas consultas SQL a cada carregamento de tela, mesmo quando os dados mudam raramente (ex.: `26` origens, `15` trilhas, `28` perícias, `21` poderes, `82` rituais, `159` itens, `67` ameaças). Sem cache em Redis, o banco sofre leitura repetitiva em toda navegação e paginação.

Quando esta fatia entrar, essas 6 leituras usarão cache JSON no Redis (`ioredis`, com suporte TLS `rediss://` para Upstash e TTL configurável de poucos minutos), cada criação/edição/remoção/clonagem/mudança de vínculo revogará exatamente as chaves afetadas após o commit no banco, e qualquer falha ou timeout do Redis fará fallback transparente para o PostgreSQL sem retornar `500`.

## Flow

Integra um módulo global `RedisCacheModule` (`apps/api/src/cache/`) logo após `DatabaseModule` em `AppModule`, sem alterar rotas HTTP nem payloads REST/WebSocket.

1. `environment.ts` (exists) valida `REDIS_URL` (obrigatório) e adiciona `REDIS_KEY_PREFIX` (opcional), `CACHE_LIST_TTL_SECONDS` (padrão `300`s) e `CACHE_RULESET_TTL_SECONDS` (padrão `900`s).
2. `RedisCacheService` (door 1) cria o cliente `ioredis` com `lazyConnect: true`, `enableOfflineQueue: false`, `maxRetriesPerRequest: 1`, `connectTimeout: 5000`, `commandTimeout: 2000`, TLS automático para `rediss://` e logs sanitizados sem credenciais nem URL.
3. Em `NODE_ENV === 'test'`, o prefixo de chaves isola execuções sob `lf:test:<id>` (quando `REDIS_KEY_PREFIX` não é fornecido) para que testes contra Redis compartilhado/Upstash nunca colidam nem apaguem chaves de produção ou desenvolvimento.
4. `RulesService.getCatalog`, `CampaignsService.listMyCampaigns`, `MonstersService.listMyMonsters`, `ItemsService.listMyItems`, `CharactersService.listMyCharacters` e `CharactersService.listNpcsForGm` consultam `cache.getOrSet(...)` com chaves isoladas por `userId` (exceto `ruleset:<version>` global) e época `catalog:v` para listas que mesclam entidades `system`.
5. Após o commit no banco, cada mutação relevante revoga imediatamente apenas as chaves afetadas (owner, ator e participantes da campanha via `listCampaignParticipantUserIds`); `seed-book.ts` revoga `ruleset:op-rpg-1.3` e incrementa `catalog:v` quando `REDIS_URL` está acessível.
6. Em erro/timeout/JSON inválido do Redis, o serviço registra warning sanitizado e executa a consulta no PostgreSQL (fail-open); ao encerrar o módulo (door 2), fecha o socket com `quit()` e fallback `disconnect()` para zero open handles no Jest.

## Impact

| Front | What changes |
| --- | --- |
| config | adiciona `REDIS_KEY_PREFIX`, `CACHE_LIST_TTL_SECONDS` (`300`) e `CACHE_RULESET_TTL_SECONDS` (`900`) em `environment.ts` e `.env.example` |
| infra | novo `@Global()` `RedisCacheModule` e `RedisCacheService` em `apps/api/src/cache/` com `ioredis` |
| api services | cache por `userId` + revogação pós-commit em `rules`, `campaigns`, `campaign-characters`, `monsters`, `items`, `characters` e `users` |
| seed cli | `seed-book.ts` revoga `ruleset:op-rpg-1.3` e incrementa `catalog:v` em modo fail-open quando `REDIS_URL` responde |
| ci | `.github/workflows/api-ci.yml` adiciona serviço `redis:7-alpine` para cobrir Redis real na CI |

## Relations

None - no database schema, table, column, or migration changes; cache stores serialized JSON representations of existing DTOs in Redis with TTL expiry.

## Surface

No new or changed HTTP/WebSocket routes; all 6 existing read endpoints keep their exact URLs, authorization guards, payloads, and status codes:

| Route | In | Out | Statuses |
| --- | --- | --- | --- |
| `GET /characters/ruleset` | JWT | `RulesetCatalog` (cached per version) | `200`, `401`, `404` |
| `GET /campaigns` | JWT | `CampaignResponseDto[]` (cached per `userId`) | `200`, `401` |
| `GET /monsters` | JWT | `MonsterDto[]` (cached per `userId` + `catalog:v`) | `200`, `401` |
| `GET /items` | JWT | `ItemDto[]` (cached per `userId` + `catalog:v`) | `200`, `401` |
| `GET /characters` | JWT | `CharacterDto[]` (cached per `userId`) | `200`, `401` |
| `GET /characters/npcs` | JWT | `CharacterDto[]` (cached per `userId`) | `200`, `401` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| `RedisCacheService` key scheme and prefix isolation | Single exported `CACHE_KEYS` (`ruleset`, `catalogVersion`, `campaignsList`, `monstersList`, `itemsList`, `charactersList`, `npcsList`) prefixed by `REDIS_KEY_PREFIX`, or `lf:v1` (dev/prod) / `lf:test:<8-hex>` (test); zero `FLUSHDB`, `FLUSHALL`, or `KEYS *` | Using `KEYS *` / `SCAN` pattern deletes or `FLUSHDB` risks O(N) stalls and wiping production Upstash data |
| Fail-open degradation contract | Every Redis read/write/delete catches errors, logs only sanitized `code`/`message` (never `REDIS_URL`), and falls back to PostgreSQL without throwing `500` | Failing closed would take down read endpoints during transient Redis blips or offline CLI seeds |
| Tenant-isolated caching keys | Every user-scoped list key embeds `userId`; campaign-scoped mutations invalidate owner + all active `campaign_members` via `listCampaignParticipantUserIds`; live tabletop routes (`campaign-clues`, `campaign-inventory`, `play-sessions`, `encounters`) stay direct PostgreSQL + WebSocket | Shared campaign-level keys risk leaking GM-private fields or wrong `permissions` flags across users |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Configuração e infraestrutura Redis segura (P1)

Entrega `RedisCacheModule` resiliente para Upstash (`rediss://`) e Redis local (`redis://`) com degradação fail-open e isolamento de chaves.

**Acceptance Criteria**

1. WHEN `validateEnvironment` parses environment variables THEN the system SHALL keep `REDIS_URL` required, accept optional `REDIS_KEY_PREFIX` (`^[a-zA-Z0-9:_-]+$`, max `64`), default `CACHE_LIST_TTL_SECONDS` to `300` (`10..3600`), and default `CACHE_RULESET_TTL_SECONDS` to `900` (`30..86400`).
2. WHEN `RedisCacheService` initializes with a `rediss://` URL THEN the system SHALL enable TLS options, configure `lazyConnect: true`, `enableOfflineQueue: false`, bounded timeouts/retries, isolate test keys under `lf:test:<id>` when `NODE_ENV === 'test'`, and never log `REDIS_URL` or credentials.
3. WHEN Redis returns an error, times out, disconnects, or stores malformed JSON THEN `RedisCacheService.getOrSet` SHALL log a sanitized warning and return the `loader` result without throwing, and `onModuleDestroy` SHALL close the client cleanly.
4. WHEN `RedisCacheService` invalidates data THEN the system SHALL use explicit `DEL` keys or `INCR` on `catalog:v` and SHALL NOT call `FLUSHDB`, `FLUSHALL`, or `KEYS`.

**Independent test:** Run Jest unit tests on `environment.spec.ts` and `redis-cache.service.spec.ts`.

### S2: Cache e revogação pós-commit nos serviços (P1)

Alivia leituras repetidas no banco mantendo consistência imediata após qualquer escrita.

**Acceptance Criteria**

5. WHEN `RulesService.getCatalog(version)` is called twice THEN the system SHALL serve the second call from Redis cache using `CACHE_RULESET_TTL_SECONDS` (`900`s) without hitting PostgreSQL again.
6. WHEN `CampaignsService.listMyCampaigns`, `MonstersService.listMyMonsters`, `ItemsService.listMyItems`, `CharactersService.listMyCharacters`, or `CharactersService.listNpcsForGm` is called twice for the same user THEN the system SHALL serve the second call from Redis under a `userId`-isolated key with `CACHE_LIST_TTL_SECONDS` (`300`s).
7. WHEN a user creates, updates, deletes, clones, attaches, archives, copies, leaves, accepts an invitation, deletes an account, or updates `prestigePoints` in campaign play-state THEN the system SHALL invalidate all affected user list caches AFTER the database write commits.
8. WHEN `seed-book.ts` finishes seeding with `REDIS_URL` reachable THEN the system SHALL delete `ruleset:op-rpg-1.3` and increment `catalog:v` (and SHALL log a warning without failing if Redis is unreachable).

**Independent test:** Run Jest unit tests across `rules`, `campaigns`, `monsters`, `items`, `characters`, and `redis-cache.service.spec.ts`.

### S3: Isolamento multi-usuário e E2E real com Redis (P1)

Comprova funcionamento contra Redis real (Upstash TLS em teste local e `redis:7-alpine` na CI) sem vazamento entre contas nem chaves órfãs.

**Acceptance Criteria**

9. WHEN two distinct users query `/campaigns`, `/monsters`, `/items`, `/characters`, and `/characters/npcs` against live Redis THEN the system SHALL isolate cache entries per `userId`, reflect mutations immediately on the next read, and clean up only its own `lf:test:<id>:` keys in `afterAll`.
10. The system SHALL add a `redis:7-alpine` service container with healthcheck in `.github/workflows/api-ci.yml` and pass `apps/api` Prettier, ESLint (zero errors on new/modified lines), `tsc --noEmit`, `nest build`, Jest unit, live E2E, and `scan_bypasses.py`.

**Independent test:** Run `test:e2e --runInBand` with live Postgres (`loreforge_test`) and Upstash Redis (`REDIS_URL`).

## Out of scope

| Excluded | Why |
| --- | --- |
| Caching live-tabletop routes (`play-sessions`, `encounters`, `campaign-clues`, `campaign-inventory`) | High write frequency and real-time WebSocket authority make PostgreSQL direct reads simpler and safer |
| Modifying `apps/web` or `apps/web/app/globals.css` | Strictly backend Redis caching slice |
| Using `FLUSHDB` / `FLUSHALL` / `KEYS *` anywhere | Unsafe on shared Upstash Redis and O(N) blocking |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| TTL values | `300`s (5 min) for user-scoped lists; `900`s (15 min) for ruleset catalog | Balances DB relief with short expiry for unexpected out-of-band updates | y |
| Optional injection in services | `@Optional() private readonly cache?: RedisCacheService` | Preserves existing unit tests constructing services directly without requiring Redis mocks everywhere | y |
| Testing against Upstash prod Redis | Ephemeral `lf:test:<8-hex>` prefix + explicit `DEL` of tracked keys only | Prevents any collision or accidental deletion of production/development keys | y |
| CI Redis container | `redis:7-alpine` service in `.github/workflows/api-ci.yml` | Keeps CI self-contained without needing Upstash secrets in GitHub Actions | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| Environment config | `REDIS_URL` required, `REDIS_KEY_PREFIX` optional, TTL defaults `300`/`900` | AC 1 |
| `RedisCacheService` | Upstash TLS `rediss://`, test prefix isolation, sanitized logs, fail-open fallback, clean shutdown, no dangerous commands | AC 2, AC 3, AC 4 |
| 6 read endpoints | Cache hit skips DB query, user isolation, catalog epoch `catalog:v` | AC 5, AC 6 |
| Mutation invalidation & seed CLI | Post-commit invalidation for owner + actor + campaign participants; `seed-book.ts` revokes ruleset & bumps `catalog:v` | AC 7, AC 8 |
| Live Redis E2E & CI | Real Upstash E2E with 2-user isolation + cleanup; `redis:7-alpine` in `api-ci.yml` | AC 9, AC 10 |

## Sources

- User request (2026-12-30): Redis listing cache with short TTL and mutation revocation, tested against Upstash `REDIS_URL`
- `apps/api/src/config/environment.ts`, `apps/api/src/app.module.ts`, `apps/api/src/database/seed-book.ts`
- `AGENTS.md` (Redis in approved backend stack, one export per file, strict TS, fail-secure)
