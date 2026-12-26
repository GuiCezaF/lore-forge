# Dossier Creation, Connected Campaign Board, Navbar AD-007 & Security Hardening checks

Profile: light
Plan: `.specs/features/dossier-creation-and-campaign-board/plan.md`

17 checks in 3 slices · 8 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Security, License & Dependency Hardening (`apps/api` + `apps/web`) · 14 files · 80 KB · ~20k

**C1** - `Arthur Cervero` is absent from `apps/api/src/auth/auth.service.ts` and `apps/web/app/(protected)/layout.test.tsx`, replaced with `Investigador Local` (AC 1)
Proof: `Select-String -LiteralPath 'apps/api/src/auth/auth.service.ts','apps/web/app/(protected)/layout.test.tsx' -Pattern 'Arthur Cervero'` # empty output

**C2** - `POST /items/:itemId/clone` with `scope: "system"` returns `400` and never creates a system-scoped item (AC 2)
Proof: `Set-Location apps/api; corepack.cmd pnpm@11.8.0 run test:e2e -- --runInBand test/items.e2e-spec.ts -t "rejects system scope"`

**C3** - `DELETE /users/me` returns `204`, increments `tokenVersion`, revokes active sockets, and `play-sessions.gateway.ts` disconnects on token expiry and revalidates on `session:join` (AC 3)
Proof: `Set-Location apps/api; corepack.cmd pnpm@11.8.0 run test:e2e -- --runInBand test/play-sessions.e2e-spec.ts`

**C4** - `validateEnvironment` defaults `NODE_ENV` to `'production'` when omitted and rejects default JWT secret or missing OAuth credentials (AC 4)
Proof: `Set-Location apps/api; corepack.cmd pnpm@11.8.0 run test -- --runInBand src/config/environment.spec.ts`

**C5** - OAuth handoff returns an opaque single-use code with no JWT/tokens in the redirect URL; first redeem succeeds and replay returns `401` (AC 5)
Proof: `Set-Location apps/api; corepack.cmd pnpm@11.8.0 run test -- --runInBand src/auth/auth-handoff.spec.ts src/auth/auth.service.spec.ts`

**C6** - `PATCH /campaigns/:campaignId` rejects foreign `coverImageAssetId` and invalid payload types without leaking third-party assets (AC 6)
Proof: `Set-Location apps/api; corepack.cmd pnpm@11.8.0 run test -- --runInBand src/campaigns/campaigns.service.spec.ts`

**C7** - Refresh token rotation is atomic, OAuth state cookie clearing passes `domain`, Swagger is skipped in `production`, and `/media/:assetId/file` sends `Cache-Control: private, no-cache`, `Vary: Cookie, Authorization`, and `X-Content-Type-Options: nosniff` with `Object.hasOwn` signature checks (AC 7)
Proof: `Set-Location apps/api; corepack.cmd pnpm@11.8.0 run test -- --runInBand src/auth/auth.service.spec.ts src/media/media.service.spec.ts`

**C8** - Delivering or transferring a clue during an active Play Session records a `kind: 'clue-event'` feed entry without `gmLabel` or `privateNotes` and emits `session:feed-entry` post-commit (AC 8)
Proof: `Set-Location apps/api; corepack.cmd pnpm@11.8.0 run test:e2e -- --runInBand test/clue-board.e2e-spec.ts`

**C9** - `RateLimitGuard` returns `429` when requests exceed the configured window limit in non-test mode (AC 9)
Proof: `Set-Location apps/api; corepack.cmd pnpm@11.8.0 run test -- --runInBand src/common/rate-limit.guard.spec.ts`

**C10** - Upgraded production dependencies in `apps/api` and `apps/web` pass `typecheck`, `build`, unit tests, and resolve critical/high advisories in `pnpm audit --prod` (AC 10)
Proof: `Set-Location apps/api; corepack.cmd pnpm@11.8.0 run build; Set-Location ../web; corepack.cmd pnpm@11.8.0 run build` # exit 0

### S2 - Structured Items API & Idempotent Demo Seed (`apps/api`) · 6 files · 44 KB · ~11k

**C11** - `ItemEquipmentData` Zod validation, legacy `{}` normalization, `ItemResponseDto`, `ParseUUIDPipe`, and `204` delete work end-to-end with zero DB migrations (AC 11)
Proof: `Set-Location apps/api; corepack.cmd pnpm@11.8.0 run test -- --runInBand src/items/item-equipment-data.spec.ts; corepack.cmd pnpm@11.8.0 run test:e2e -- --runInBand test/items.e2e-spec.ts` # exit 0

**C12** - Running `db:seed:demo` twice produces zero duplicate users, campaigns, characters, monsters, structured items, or clues and uses 100% original non-canon names (AC 12)
Proof: `Set-Location apps/api; corepack.cmd pnpm@11.8.0 run db:seed:demo; corepack.cmd pnpm@11.8.0 run db:seed:demo` # exit 0

### S3 - Navbar AD-007, Multi-Page Dossiers, Connected Campaign Board & "Jogar" (`apps/web`) · 18 files · 140 KB · ~35k

**C13** - `ProtectedLayout` renders the AD-007 navbar with single-row tabs (`Início`, `Campanhas`, `Fichas`, `Ameaças`, `Equipamentos`), `aria-current="page"`, non-color crimson pin/underline indicator, compact `/home` mode, and `not-found.tsx` displays `LicenseDisclaimerFooter` (AC 13)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run "app/(protected)/layout.test.tsx" app/not-found.test.tsx -t "renders"`

**C14** - `/items` provides create, edit, view, and clone inside a 3-page `DossierBookShell` with zero raw JSON textareas (AC 14)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run "app/(protected)/items/page.test.tsx" -t "dossier"`

**C15** - `/characters/new` (4p), `/characters/npc/new` (3p), and `/monsters` (4p) render inside `DossierBookShell` with `"Pág. 01 / N"` tabs, error counts/focus routing, `>=44px` buttons, and `prefers-reduced-motion` (AC 15)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run "app/(protected)/monsters/page.test.tsx" "app/(protected)/characters/page.test.tsx" -t "renders"`

**C16** - `/campaigns` renders the connected 3-node SVG-thread creation board (`Dossiê do Caso`, `Vínculos da Mesa`, `Abertura`) with `Criar Campanha` and `Criar e Jogar Agora` actions (AC 16)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run "app/(protected)/campaigns/page.test.tsx" -t "board"`

**C17** - `PlayCampaignButton` starts an idle session (tolerating `409`) and navigates to `/campaigns/[campaignId]/play` from campaign cards (`<article>` without nested interactive elements), hub header, and `CampaignLaunchpad`; Cypress verifies the full flow (AC 17)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run "app/(protected)/campaigns/page.test.tsx" "app/(protected)/campaigns/[campaignId]/page.test.tsx" -t "Jogar"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| Aegis ALTO findings (3) | ALTO 1 C2 · ALTO 2 C3 · ALTO 3 C4 | - |
| Aegis MEDIO findings (3) | MEDIO 1 C5 · MEDIO 2 C6 · MEDIO 3 C9 | - |
| Aegis BAIXO findings (6) | B1 C7 · B2 C7 · B3 C7 · B4 C7 · B5 C6 · B6 C13 | - |
| Lupa audit items (3) | B1 C1 · DELETE /users/me 204 C3 · clue-event C8 | - |
| `apps/api` routes (8) | `clone` C2 · `items CRUD` C11 · `DELETE /users/me` C3 · `PATCH /campaigns/:id` C6 · `GET /auth/handoff/redeem` C5 · `GET /media/:id/file` C7 · `/campaigns/:campaignId/clues/:clueId/custody` C8 · `rate limit` C9 | - |
| `apps/web` routes (7) | navbar `layout.tsx` C13 · `/not-found` C13 · `/items` C14 · `/monsters` C15 · `/characters/new` C15 · `/characters/npc/new` C15 · `/campaigns` C16, C17 | - |
| `Landing` one-way doors (8) | door 1 C4 · door 2 C5 · door 3 C9 · door 4 C11 · door 5 C12 · door 6 C13 · door 7 C14, C15 · door 8 C16, C17 | - |

## Swept

Where each unwritten requirement landed. All nine, one line each, every time.

- validation: C2, C6, C11, C14, C15 (strict Zod schemas, `ParseUUIDPipe`, per-page dossier error routing)
- failure modes: C3, C5, C6, C9 (expired token disconnect, handoff replay 401, foreign asset rejection, 429)
- idempotency: C5, C12, C17 (single-use handoff, 2x `db:seed:demo`, `PlayCampaignButton` tolerating 409)
- authorization: C2, C3, C6, C8 (system scope block, WS GM revocation, cover asset ownership, clue-event secret masking)
- concurrency: C3, C7, C17 (atomic refresh rotation, WS expiry/join revalidation, concurrent session start 409)
- data lifecycle: C3, C11, C12 (account deletion revocation, item CRUD/clone/soft-delete, idempotent demo seed)
- dependency failure: C10 (upgraded production packages and full build/test verification)
- state transitions: C5, C8, C17 (handoff valid -> consumed, clue custody -> feed event, idle -> active play session)
- observability: C7, C8, C10 (Swagger gated in prod, clue-event feed entries, audit/test outputs)

## Handoff

Size, with the arithmetic, written after the checks exist and before any code.

Under the budget — single builder (`Bigorna`) executed in clean sequential chunks to keep context sharp:

- S1 (`apps/api` security/license/clue-event/rate-limit/deps) = ~80 KB (~20k)
- S2 (`apps/api` structured items + demo seed) = ~44 KB (~11k)
- S3 (`apps/web` navbar AD-007 + `DossierBookShell` + `PlayCampaignButton` + `/items` + `/monsters` + `/characters` + `/campaigns` board) = ~140 KB (~35k)
- Total: ~66k tokens, under the 150k budget — single builder (`Bigorna`) executed sequentially (Chunk 3A, Chunk 3B, Chunk 4A, Chunk 4B, Chunk 4C)
