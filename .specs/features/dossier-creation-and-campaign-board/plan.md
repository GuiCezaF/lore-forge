# Dossier Creation, Connected Campaign Board, Navbar AD-007 & Security Hardening

## Problem

Holistic audits across Etapas 1–7 (`Lupa` + `Aegis` + `pnpm audit --prod`) and user feedback identified four concrete gaps to close before continuing:

- **Security, license & dependency gaps**: copyrighted canon name `Arthur Cervero` in dev bypass and test fixture (`B1`), `cloneItem` missing runtime scope allowlist (`ALTO 1`), WebSocket sessions missing `exp`/revalidation and `deleteAccount` revocation (`ALTO 2`), fail-open `NODE_ENV` default (`ALTO 3`), OAuth handoff JWT carrying tokens in URL without single-use consumption (`MEDIO 1`), unvalidated `coverImageAssetId` ownership (`MEDIO 2`), missing rate limiting (`MEDIO 3`), non-atomic refresh rotation, missing cookie domain cleanup, Swagger enabled in production, missing private headers on `/media/:assetId/file`, missing `@HttpCode(204)` on `DELETE /users/me`, missing `clue-event` feed persistence on clue delivery/transfer, missing license footer on `not-found.tsx`, and critical/high advisories in `next`, `drizzle-orm`, `sharp`, `@tiptap/*`, `zod`, `proxy-addr`, `multer`, `body-parser`, `prosemirror-view`, `postcss`, and `nanoid`.
- **Generic item creation**: `/items` still uses generic `CrudPanel` with a raw JSON textarea (`"Dados do item (JSON)"`) instead of structured Ordem Paranormal RPG 1.3 equipment fields.
- **Flat creation flows & navbar drift**: creation screens for Characters, NPCs, Monsters, and Items do not share a cohesive multi-page physical dossier (`DossierBookShell`), `/campaigns` uses a plain form instead of a connected investigation board with a one-click **"Jogar"** launch button, and the protected navbar lacks the **Quadro de Investigação** (`AD-007`) aesthetic and primary dossier links.
- **No demo seed**: there is no idempotent, license-compliant seed command to populate sample campaigns, characters, monsters, structured items, and clues for immediate visual inspection and testing.

When this ships, security/license blockers and critical advisories are remediated, all creation flows use numbered physical dossiers (`AD-007`, zero raw JSON), campaign creation uses a connected SVG-thread board with one-click **"Jogar"**, the navbar matches the investigation board, and `db:seed:demo` populates safe original test data idempotently.

## Flow

1. `apps/api/src/config/environment.ts` (door 1) enforces fail-closed `NODE_ENV=production` default; `apps/api/src/auth/` replaces URL-token handoff JWTs with SHA-256-hashed single-use opaque codes (door 2), makes refresh rotation atomic, clears `lf_oauth_state` with `domain`, and removes canon name `Arthur Cervero`.
2. `apps/api/src/common/rate-limit.guard.ts` (door 3) applies sliding-window rate limits to public auth/spectator endpoints, `POST /media`, and play-session chat/rolls; `play-sessions.gateway.ts` enforces WS `exp` timer disconnect, `session:join` revalidation/throttle, and `UsersService.deleteAccount` revocation.
3. `apps/api/src/items/item-equipment-data.ts` (door 4) validates structured `ItemEquipmentData` inside existing `items.data` JSONB (zero DB migration), blocks `scope: 'system'` escalation on `cloneItem`, and exposes typed Swagger DTOs with `204` deletes.
4. `apps/api/src/campaigns/campaigns.service.ts` (exists) validates `coverImageAssetId` ownership and payload types; `apps/api/src/campaign-clues/clue-custody.service.ts` (exists) writes safe `kind: 'clue-event'` feed entries during active play sessions; `apps/api/src/media/` (exists) sets private download headers and uses `Object.hasOwn`.
5. `apps/api/src/database/seed-demo.ts` (door 5) idempotently seeds license-compliant demo data (`pnpm run db:seed:demo`).
6. `apps/web/app/(protected)/layout.tsx` (door 6) renders the **Quadro de Investigação** navbar with pinned index tabs (`Início`, `Campanhas`, `Fichas`, `Ameaças`, `Equipamentos`), `aria-current="page"`, compact `/home` mode, and `LicenseDisclaimerFooter` on `not-found.tsx`.
7. `apps/web/app/components/dossier-book-shell.tsx` (door 7) powers multi-page physical dossiers for `/characters/new` (4p), `/characters/npc/new` (3p), `/monsters` (4p), and `/items` (3p, zero raw JSON).
8. `apps/web/app/(protected)/campaigns/campaign-creation-board.tsx` and `play-campaign-button.tsx` (door 8) deliver the connected SVG-thread campaign creation board and one-click **"Jogar"** launch button across `/campaigns`, `/campaigns/[campaignId]`, and `CampaignLaunchpad`.

```mermaid
flowchart TD
    NAV["Navbar AD-007 (door 6)"] --> HOME["/home (zero desktop scroll)"]
    NAV --> CAMPS["/campaigns (Connected Board + Jogar, door 8)"]
    NAV --> CHARS["/characters/new & /npc/new (DossierBookShell, door 7)"]
    NAV --> MONS["/monsters (DossierBookShell, door 7)"]
    NAV --> ITEMS["/items (DossierBookShell, zero JSON, door 7)"]
    CAMPS -->|POST /play-sessions| PLAY["/campaigns/[campaignId]/play (exists)"]
    ITEMS --> ITEMS_API["apps/api/src/items (ItemEquipmentData, door 4)"]
    AUTH["apps/api/src/auth (opaque handoff + atomic refresh, door 2)"] --> ENV["environment.ts fail-closed (door 1)"]
    SEED["db:seed:demo (door 5)"] --> ITEMS_API
```

## Impact

| Front | What changes |
| --- | --- |
| security & auth | fail-closed `NODE_ENV`, single-use opaque OAuth handoff code, atomic refresh rotation, cookie `domain` cleanup, Swagger gated off in prod, `RateLimitGuard`, WS `exp` timer & `deleteAccount` revocation, `coverImageAssetId` ownership validation, `cloneItem` allowlist, private `/media/:assetId/file` headers, `Object.hasOwn` signature lookup |
| license compliance | replace `Arthur Cervero` in `auth.service.ts` and `layout.test.tsx`; add `LicenseDisclaimerFooter` to `not-found.tsx`; keep all demo seed data 100% original |
| dependencies | upgrade `next`, `drizzle-orm`, `sharp`, `@tiptap/*`, `zod`, and transitive security overrides (`proxy-addr`, `multer`, `body-parser`, `prosemirror-view`, `postcss`, `nanoid`) |
| items domain | structured `ItemEquipmentData` JSONB schema, `ItemResponseDto`, `ParseUUIDPipe`, `204` delete, zero DB migration |
| clues & users | `clue-event` feed entry + WS emit on clue deliver/transfer during active session; `@HttpCode(204)` on `DELETE /users/me` |
| seed data | new idempotent `apps/api/src/database/seed-demo.ts` script (`pnpm run db:seed:demo`) |
| design system | AD-007 navbar in `layout.tsx`, `DossierBookShell`, `PlayCampaignButton`, connected SVG campaign creation board; `globals.css` (`AD-003`) remains untouched |
| stored data | zero new migrations; `ItemEquipmentData` lives inside existing `items.data` JSONB column |

## Relations

No new tables or database migrations. Existing entities are reused:

```mermaid
erDiagram
    User ||--o{ AuthSession : "atomic rotation"
    Campaign ||--o{ PlaySession : "max 1 active"
    Campaign ||--o{ SessionFeedEntry : "clue-event + rolls"
    Campaign ||--o{ Item : "structured ItemEquipmentData"
    Campaign ||--o{ Monster : "MonsterThreatData"
    Campaign ||--o{ Character : "PC or NPC"
```

Read/write boundaries: `cloneItem` writes only `user` or `campaign` scope; `updateCampaign` accepts only owned/campaign `mediaAssets`; `clue-event` feed entries expose only public clue title and custody action (never `gmLabel` or `privateNotes`).

## Surface

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `POST /items/:itemId/clone` | `{ scope, campaignId?, name? }` | cloned `ItemResponseDto` (`system` rejected) | `201`, `400`, `403`, `404` |
| `POST /items` & `PATCH /items/:itemId` | structured `ItemEquipmentData` | normalized `ItemResponseDto` | `200`, `201`, `400`, `403`, `404` |
| `DELETE /items/:itemId` | `:itemId` UUID | empty body | `204`, `400`, `403`, `404` |
| `DELETE /users/me` | authenticated user | empty body + revokes WS & increments `tokenVersion` | `204`, `401` |
| `PATCH /campaigns/:campaignId` | validated metadata + owned `coverImageAssetId` | `CampaignResponseDto` | `200`, `400`, `403`, `404` |
| `GET /auth/handoff/redeem` | single-use opaque code | session tokens (replay rejected) | `200`, `401` |
| `GET /media/:assetId/file` | `:assetId` UUID | image bytes + private cache + `nosniff` | `200`, `401`, `404` |
| `POST /campaigns/:campaignId/clues/:clueId/custody` | deliver/transfer/reclaim | custody DTO + `clue-event` feed entry if session active | `200`, `400`, `403`, `404`, `409` |
| `PAGE /items` | authenticated user | 3-page `DossierBookShell` equipment workspace (zero JSON) | `200` |
| `PAGE /monsters`, `/characters/new`, `/characters/npc/new` | authenticated user | multi-page `DossierBookShell` creation/edit flows | `200` |
| `PAGE /campaigns` & `/campaigns/[campaignId]` | authenticated user | connected creation board + `PlayCampaignButton` | `200` |
| `PAGE /not-found` | unmatched route | 404 dossier + `LicenseDisclaimerFooter` | `404` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Door 1: Fail-closed `NODE_ENV` | Set `DEFAULT_NODE_ENV = 'production'` in `apps/api/src/config/environment.ts` and keep `NODE_ENV=development` explicit in `apps/api/.env.example` | Keeping `'development'` default - enables bypass login and weak JWT secret whenever deploy omits `NODE_ENV` |
| Door 2: Single-use opaque OAuth handoff | Replace JWT-in-URL handoff with `randomBytes(32).toString('base64url')` stored SHA-256-hashed with 180s TTL and bounded map, atomically deleted on first redeem | Keeping signed JWT carrying access/refresh tokens in query string - leaks 30-day refresh tokens and allows 180s replay |
| Door 3: Zero-dependency `RateLimitGuard` | Create `apps/api/src/common/rate-limit.guard.ts` with sliding window, `.unref()` cleanup, and per-socket `session:join` throttling (disabled when `NODE_ENV === 'test'` unless explicitly enabled) | Adding new external throttler package - unnecessary dependency for private VTT scale |
| Door 4: Structured `ItemEquipmentData` JSONB | Create `apps/api/src/items/item-equipment-data.ts` mirroring `AD-004` (`schemaVersion: 1`, `equipmentType`, `category 0..4`, optional `weapon`/`protection`/`paranormal`, `effects[]`, `notes`) inside existing `items.data` | Adding relational columns/migrations for item subtypes - diverges from `AD-004` and complicates legacy `{}` rows |
| Door 5: Idempotent `seed-demo.ts` | Create `apps/api/src/database/seed-demo.ts` wired to `"db:seed:demo"` using deterministic lookups and 100% original non-canon data | Hardcoding random inserts - duplicates records on repeated runs |
| Door 6: AD-007 Navbar | Update `apps/web/app/(protected)/layout.tsx` and `evidence-board.css` with framed top rail, single-row index tabs (`Início`, `Campanhas`, `Fichas`, `Ameaças`, `Equipamentos`), `aria-current="page"`, non-color crimson pin/underline, and compact `/home` mode | Keeping generic dark header without board navigation tabs - fails user's AD-007 navbar request |
| Door 7: `DossierBookShell` | Create `apps/web/app/components/dossier-book-shell.tsx` (light paper `#f2e9e8`/`#c7bcb5`, ink `#1f1719`, manila numbered tabs `"Pág. 01 / N"`, error badges, `>=44px` Anterior/Próxima footer, `prefers-reduced-motion`) reused by Characters (4p), NPCs (3p), Monsters (4p), and Items (3p) | Four bespoke wizard components - duplicates layout, keyboard/focus, and error-routing logic |
| Door 8: Connected Campaign Board & `PlayCampaignButton` | Create `apps/web/app/(protected)/campaigns/campaign-creation-board.tsx` (SVG crimson threads `#9d1d2b` connecting 3 pinned paper nodes) and `apps/web/app/components/play-campaign-button.tsx` (`POST /play-sessions` then `/play`, tolerating `409`; card as `<article>` with sibling actions) | Using React Flow/PixiJS or nesting `<button>` inside `<Link>` - breaks repo architecture and HTML accessibility |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Security, License & Dependency Hardening (P1)

**Acceptance Criteria**

1. WHEN inspecting `apps/api/src/auth/auth.service.ts` and `apps/web/app/(protected)/layout.test.tsx` THEN neither file SHALL contain `Arthur Cervero`, using `Investigador Local` instead.
2. WHEN calling `POST /items/:itemId/clone` with `scope: "system"` THEN the API SHALL return `400` and never persist a system-scoped item.
3. WHEN a WebSocket access token expires or `DELETE /users/me` runs THEN the API SHALL return `204` on `DELETE /users/me`, increment `tokenVersion`, revoke active sockets via `realtime.revokeUser`, and revalidate user/tokenVersion on `session:join`.
4. WHEN `NODE_ENV` is omitted THEN `validateEnvironment` SHALL default to `'production'` and reject default JWT secrets or missing OAuth credentials.
5. WHEN redeeming an OAuth handoff code THEN the redirect URL SHALL contain an opaque single-use code (no JWT/tokens), the first redeem SHALL succeed, and any replay SHALL return `401`.
6. WHEN calling `PATCH /campaigns/:campaignId` with a foreign `coverImageAssetId` or invalid types THEN the API SHALL reject with `400`/`403`/`404` and never leak third-party assets.
7. WHEN rotating refresh tokens concurrently, clearing OAuth state cookies with `COOKIE_DOMAIN`, starting in `production`, or downloading `/media/:assetId/file` THEN refresh rotation SHALL be atomic, state cookie clearing SHALL include `domain`, Swagger SHALL not mount in `production`, and media downloads SHALL send `Cache-Control: private, no-cache`, `Vary: Cookie, Authorization`, and `X-Content-Type-Options: nosniff` (with `Object.hasOwn` signature checks).
8. WHEN delivering or transferring a clue during an active Play Session THEN the API SHALL persist a `kind: 'clue-event'` feed entry without `gmLabel` or `privateNotes` and emit `session:feed-entry` post-commit.
9. WHEN `RateLimitGuard` executes in non-test mode and exceeds the configured window limit THEN the API SHALL return `429`.
10. WHEN upgrading production dependencies in `apps/api` and `apps/web` THEN critical/high advisories in `next`, `drizzle-orm`, `sharp`, `@tiptap/*`, `zod`, `proxy-addr`, `multer`, `body-parser`, `prosemirror-view`, `postcss`, and `nanoid` SHALL be resolved with both apps passing typecheck, build, and tests.

### S2: Structured Items API & Idempotent Demo Seed (P1)

**Acceptance Criteria**

11. WHEN creating or updating an item with structured `ItemEquipmentData` THEN `apps/api` SHALL validate bounds/enums via Zod, normalize legacy `{}` rows safely on read, reject invalid payloads with `400`, enforce `ParseUUIDPipe` and `204` on `DELETE /items/:itemId`, and expose `ItemResponseDto` in OpenAPI.
12. WHEN running `db:seed:demo` twice against PostgreSQL THEN the script SHALL create original non-canon demo users, 2 campaigns, 3 PCs, 2 NPCs, 3 structured monsters, 6 structured items, and 3 clues (including 1 clue-board entry) with zero duplicates on the second run.

### S3: Navbar AD-007, Multi-Page Dossiers, Connected Campaign Board & "Jogar" (P1)

**Acceptance Criteria**

13. WHEN rendering `ProtectedLayout` THEN the navbar SHALL follow `AD-007` with single-row index tabs (`Início`, `Campanhas`, `Fichas`, `Ameaças`, `Equipamentos`), `aria-current="page"` and non-color crimson pin/underline indicator, compact `/home` mode keeping desktop `scrollHeight <= innerHeight`, and `not-found.tsx` SHALL display `LicenseDisclaimerFooter`.
14. WHEN visiting `/items` THEN users SHALL create, edit, view, and clone items through a 3-page `DossierBookShell` with ZERO raw JSON textareas.
15. WHEN visiting `/characters/new` (4p), `/characters/npc/new` (3p), or `/monsters` (4p) THEN each creation/edit flow SHALL render inside `DossierBookShell` with numbered `"Pág. 01 / N"` tabs, error counts/focus routing, `>=44px` navigation buttons, and `prefers-reduced-motion` support.
16. WHEN opening `/campaigns` THEN the new-campaign composer SHALL render as a connected **Quadro de Investigação** with SVG crimson threads linking 3 pinned paper nodes (`Dossiê do Caso`, `Vínculos da Mesa`, `Abertura`) and both `Criar Campanha` and `Criar e Jogar Agora` actions.
17. WHEN clicking **"Jogar"** on a campaign card (`<article>` without nested interactive elements), `/campaigns/[campaignId]` header, or `CampaignLaunchpad` THEN `PlayCampaignButton` SHALL start the session if GM and idle (tolerating `409`) and navigate to `/campaigns/[campaignId]/play`.

## Out of scope

| Excluded | Why |
| --- | --- |
| 2D tactical maps (PixiJS), React Flow canvas, audio/video chat | Explicitly excluded in `docs/spec.md` |
| Database migrations for `ItemEquipmentData` or board node coordinates | `ItemEquipmentData` reuses existing `items.data` JSONB (`AD-004` pattern) |
| Editing `apps/web/app/globals.css` Clue Style block | Forbidden by `AD-003` |
| Running global `pnpm format` | Rewrites CRLF to LF on untouched files |
| `git push` or production deployments | Local commits only |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| `RateLimitGuard` storage | Bounded in-memory sliding window map | Zero new dependency; appropriate for private single-instance VTT | y |
| OAuth handoff code store | Bounded in-memory SHA-256-hashed TTL map (180s) | Single-use atomic consume without adding a new DB table | y |
| Open user registration directory (`Aegis` BAIXO 7) | Keep existing behavior pending user product decision | Not a campaign authorization bypass; documented in report | y |
| Demo seed accounts | Match dev bypass GM (`investigator@loreforge.local`) and Player (`player@loreforge.test`) | Lets user test seeded data immediately with dev login | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| Auth, env & rate limit | fail-closed `NODE_ENV`, single-use opaque handoff, atomic refresh, cookie domain, prod Swagger gate, `RateLimitGuard`, canon name removal | AC 1, AC 4, AC 5, AC 7, AC 9 |
| Realtime, users, campaigns, media, clues | WS `exp` timer & revalidation, `DELETE /users/me` `204` + revoke, `coverImageAssetId` ownership, private media headers + `Object.hasOwn`, `clue-event` feed | AC 3, AC 6, AC 7, AC 8 |
| Dependency security | upgrade critical/high packages in both apps | AC 10 |
| Structured Items API & Demo Seed | `ItemEquipmentData` Zod + legacy `{}` normalization, `cloneItem` allowlist, OpenAPI, `204` delete, idempotent `db:seed:demo` | AC 2, AC 11, AC 12 |
| Navbar AD-007 & `not-found` footer | board top rail, index tabs with `aria-current`, compact `/home`, license footer on 404 | AC 13 |
| Multi-page Dossiers (`DossierBookShell`) | Items (3p, zero JSON), Characters (4p), NPCs (3p), Monsters (4p) | AC 14, AC 15 |
| Campaign Board & `PlayCampaignButton` | SVG-connected 3-node board + one-click `Jogar` CTA on cards/hub/launchpad | AC 16, AC 17 |

## Sources

- `Aegis` holistic security audit (`0 CRITICO | 3 ALTO | 3 MEDIO | 7 BAIXO`)
- `Lupa` holistic architecture & tech-debt audit (`B1`, `SF1–SF5`, `N1–N6`)
- `Prisma` AD-007 visual & UX spec (Navbar, `DossierBookShell`, Connected Campaign Board, `PlayCampaignButton`)
- `modern-web-guidance` guides: `tabs`, `forms`, `motion`, `accessible-error-announcement`
- `.specs/STATE.md` (`AD-001` through `AD-009`)
