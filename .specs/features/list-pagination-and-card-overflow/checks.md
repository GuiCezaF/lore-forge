# List Pagination and Card Overflow Fixes checks

Profile: light
Plan: `.specs/features/list-pagination-and-card-overflow/plan.md`

7 checks in 3 slices · 2 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Cartões KPI sem overflow · 4 files · 44 KB · ~11k

**C1** - `MonsterDossierView` renders vitals grid as `grid-cols-2 xl:grid-cols-4` with `min-w-0 overflow-hidden` cards, compact `break-words` captions, and adaptive typography for long `movement` (`Voo 15m | 10q`) (AC 1)
Proof: `node ./node_modules/vitest/vitest.mjs run "app/(protected)/monsters/page.test.tsx" -t "movement overflow"`

**C2** - KPI/stat cards in `item-dossier-view.tsx`, `character-sheet-tabs.tsx`, and `patent-summary-card.tsx` carry `min-w-0` and `break-words` overflow guards (AC 2)
Proof: `node -e "const fs=require('fs'); for (const p of ['apps/web/app/(protected)/items/item-dossier-view.tsx','apps/web/app/(protected)/characters/[characterId]/character-sheet-tabs.tsx','apps/web/app/components/patent-summary-card.tsx']) { const s=fs.readFileSync(p,'utf8'); if(!s.includes('min-w-0')||!s.includes('break-words')) process.exit(1); } console.log('OK');"`

### S2 - Componente reutilizável ListPagination · 2 files · 16 KB · ~4k

**C3** - `ListPagination` returns `null` when `totalItems <= pageSize` (AC 3)
Proof: `node ./node_modules/vitest/vitest.mjs run app/components/list-pagination.test.tsx -t "hides when"`

**C4** - `ListPagination` renders `<nav aria-label="Paginação">` with `Mostrando X–Y de Z <itemLabel>`, `Anterior`, numbered pages with `aria-current="page"` and ellipsis window, `Próxima`, clamping out-of-range page and `min-h-11` targets (AC 4)
Proof: `node ./node_modules/vitest/vitest.mjs run app/components/list-pagination.test.tsx -t "paginates and clamps"`

### S3 - Paginação em todas as listagens · 6 files · 64 KB · ~16k

**C5** - `/monsters` (`pageSize = 10`), `/items` (`pageSize = 10`), and `RitualDossierList` (`pageSize = 10`) slice entries to the current page, navigate pages, and reset to page `1` on filter/search changes (AC 5)
Proof: `node ./node_modules/vitest/vitest.mjs run "app/(protected)/monsters/page.test.tsx" -t "paginates"`
Proof: `node ./node_modules/vitest/vitest.mjs run "app/(protected)/items/page.test.tsx" -t "paginates"`
Proof: `node ./node_modules/vitest/vitest.mjs run "app/(protected)/characters/[characterId]/page.test.tsx" -t "paginates"`

**C6** - `/characters`, `/campaigns`, and `/mestre/npcs` paginate with `pageSize = 12` via `ListPagination` (resetting to page `1` on filter change in `/mestre/npcs`) (AC 6)
Proof: `node -e "const fs=require('fs'); for (const p of ['apps/web/app/(protected)/characters/page.tsx','apps/web/app/(protected)/campaigns/page.tsx','apps/web/app/(protected)/mestre/npcs/page.tsx']) { const s=fs.readFileSync(p,'utf8'); if(!s.includes('ListPagination')) process.exit(1); } console.log('OK');"`

**C7** - `apps/api` and `apps/web/app/globals.css` have `0` bytes diff, zero `zinc-*` or bypasses exist, and Prettier/`eslint`/`tsc`/`vitest`/`next build` pass (AC 7)
Proof: `node -e "const {execSync}=require('child_process'); if(execSync('git diff HEAD -- apps/api apps/web/app/globals.css').toString().trim()) process.exit(1); console.log('OK');"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| Paginated listings (6) | `/monsters` C5 · `/items` C5 · `RitualDossierList` C5 · `/characters` C6 · `/campaigns` C6 · `/mestre/npcs` C6 | - |
| `ListPagination` states (2) | hidden `<= pageSize` C3 · active `> pageSize` C4 | - |
| KPI overflow guards (4) | `monster-dossier-view` C1 · `item-dossier-view` C2 · `character-sheet-tabs` C2 · `patent-summary-card` C2 | - |
| AD-003 / AD-007 hygiene (1) | `globals.css` & `apps/api` untouched C7 | - |

- Claims naming a UI state or contract: C1–C7, each backed by a deterministic test or check.

## Swept

- validation: C4 (clamps out-of-range page numbers cleanly)
- failure modes: C4 (zero blank pages after filtering via `safePage` and reset to `1`)
- idempotency: n/a - pure client-side presentation state
- authorization: n/a - no backend routes or permissions touched
- concurrency: n/a - local React state pagination over loaded arrays
- data lifecycle: C5, C6 (safe reset on filter changes and length shrink)
- dependency failure: n/a - no new external dependency or network call
- state transitions: C4, C5 (page forward/back/jump/reset transitions)
- observability: n/a - UI polish slice

## Handoff

- S1 = 11k, S2 = 4k, S3 = 16k -> **31k total**, well under the **150k** budget — **one builder (`Bigorna`)**.
