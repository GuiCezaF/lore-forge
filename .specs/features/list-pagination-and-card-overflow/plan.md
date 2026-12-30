# List Pagination and Card Overflow Fixes

## Problem

Na visualização de dossiê de ameaças (`monster-dossier-view.tsx`), o cartão `DESLOCAMENTO` com `tracking-[0.16em]` e fonte `text-2xl` estoura horizontalmente a moldura em valores longos como `Voo 15m | 10`, e o glifo privado de quadrados (`\uf071`) do PDF foi removido na extração local deixando um `|` pendente em `movement`. Além disso, com o banco populado (`67` ameaças, `159` equipamentos, `82` rituais), as listagens em `/monsters`, `/items`, rituais, `/characters`, `/campaigns` e `/mestre/npcs` renderizam tudo corrido sem paginação.

Quando esta fatia entrar, os cartões de indicadores (`DESLOCAMENTO`, `PV`, `DEFESA`, `CARGA`, etc.) terão `min-w-0`, quebra segura e tamanho adaptativo sem estourar molduras, a extração local preservará `q` (`10q`, `6q`) no banco local `loreforge`, e todas as listagens terão paginação AD-007 acessível via um único componente reutilizável `ListPagination`.

## Flow

Reutiliza `monster-dossier-view.tsx`, `item-dossier-view.tsx`, `character-sheet-tabs.tsx`, `patent-summary-card.tsx` e os painéis de listagem existentes sem alterar contratos de API nem `globals.css`.

1. No extrator local gitignored (`.tmp/book-extractor/book_extract_helpers.py`, exists), `"\uf071"` passa a mapear para `"q"`, seguido de re-extração e `db:seed:book` idempotente no banco local `loreforge`.
2. Novo componente reutilizável `apps/web/app/components/list-pagination.tsx` (door 1) renderiza paginação AD-007 acessível (`Mostrando X–Y de Z <label>`, `Anterior`, botões numerados com reticências e `aria-current="page"`, `Próxima`, `min-h-11`, variantes `board` e `paper`), ocultando-se quando `totalItems <= pageSize`.
3. Os painéis de listagem (`/monsters`, `/items`, `RitualDossierList`, `/characters`, `/campaigns`, `/mestre/npcs`) fatiaram os itens filtrados usando `safePage = Math.min(page, totalPages)` derivado no render (sem `useEffect` `setState`) e resetam a página para `1` ao alterar filtros/busca.
4. `monster-dossier-view.tsx` (door 2) usa `grid-cols-2 xl:grid-cols-4`, `min-w-0 overflow-hidden`, tracking compacto (`tracking-[0.06em] break-words`) e fonte adaptativa para `threat.movement`; `item-dossier-view.tsx`, `character-sheet-tabs.tsx` e `patent-summary-card.tsx` recebem `min-w-0 break-words` nas caixas de KPI.

## Impact

| Front | What changes |
| --- | --- |
| ui | novo componente reutilizável `ListPagination` aplicado às 6 listagens principais |
| ui | grades de KPI/vitais com `min-w-0`, tracking seguro e tipografia adaptativa em `DESLOCAMENTO` |
| local data | re-seed local em `loreforge` atualiza `movement` das ameaças (`10q`, `6q`) preservando UUIDs (fora do Git) |

## Relations

None - pure frontend presentation slice plus local gitignored re-seed; no backend schema or contract changes.

## Surface

None - no new or modified HTTP/WebSocket routes; pagination operates client-side over already-fetched arrays.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| `apps/web/app/components/list-pagination.tsx` | Single export `ListPagination` (`currentPage`, `totalItems`, `pageSize`, `onPageChange`, `itemLabel`, `variant?: 'board' \| 'paper'`), returning `null` when `totalItems <= pageSize`, ellipsis window for many pages, `min-h-11` targets | Duplicating pagination markup inside each of the 6 listing panels |
| Safe KPI grid layout in `monster-dossier-view.tsx` | `grid-cols-2 xl:grid-cols-4`, `min-w-0 overflow-hidden` on cards, `tracking-[0.06em] break-words` labels, adaptive font size (`text-base sm:text-lg leading-snug break-words` when `movement.length > 8`, else `text-2xl`) | Truncating `DESLOCAMENTO` with `ellipsis` hides movement distance from players/GM |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Cartões KPI sem overflow (P1)

Elimina cortes e vazamentos em `DESLOCAMENTO` e caixas de estatísticas.

**Acceptance Criteria**

1. WHEN `MonsterDossierView` renders a creature with long `movement` (such as `Voo 15m | 10q`) THEN the system SHALL render the vitals grid as `grid-cols-2 xl:grid-cols-4` with `min-w-0 overflow-hidden` cards, compact `break-words` labels, and adaptive movement typography without clipping or overflowing the card border.
2. The system SHALL apply `min-w-0 break-words` guards to stat/KPI cards in `item-dossier-view.tsx`, `character-sheet-tabs.tsx`, and `patent-summary-card.tsx`.

**Independent test:** Run Vitest on `monsters/page.test.tsx -t "movement overflow"`.

### S2: Componente reutilizável `ListPagination` (P1)

Entrega paginação acessível e compacta compatível com quadro escuro e papel claro.

**Acceptance Criteria**

3. WHEN `totalItems <= pageSize` THEN `ListPagination` SHALL render `null`.
4. WHEN `totalItems > pageSize` THEN `ListPagination` SHALL render `<nav aria-label="Paginação">` showing `Mostrando X–Y de Z <itemLabel>`, `Anterior`, numbered page buttons with `aria-current="page"` (and ellipsis window when there are many pages), and `Próxima`, clamping out-of-range `currentPage` safely with `min-h-11` tap targets.

**Independent test:** Run Vitest on `app/components/list-pagination.test.tsx`.

### S3: Paginação em todas as listagens (P1)

Evita listas corridas em ameaças, equipamentos, rituais, fichas, campanhas e NPCs.

**Acceptance Criteria**

5. WHEN `/monsters` (`pageSize = 10`), `/items` (`pageSize = 10`), or `RitualDossierList` (`pageSize = 10`) has more entries than `pageSize` THEN the system SHALL slice items to the active page, navigate cleanly across pages, and reset to page `1` when search or filter criteria change.
6. WHEN `/characters` (`pageSize = 12`), `/campaigns` (`pageSize = 12`), or `/mestre/npcs` (`pageSize = 12`) has more entries than `pageSize` THEN the system SHALL paginate entries via `ListPagination` (resetting to page `1` on filter changes in `/mestre/npcs`).
7. The system SHALL keep `apps/api` untouched, `apps/web/app/globals.css` untouched (`0` bytes diff), zero `zinc-*`, zero `any`/`as unknown as`/`eslint-disable`, and pass Prettier, ESLint (`0` errors), `tsc --noEmit`, Vitest, `next build`, and `scan_bypasses.py`.

**Independent test:** Run Vitest on `monsters/page.test.tsx`, `items/page.test.tsx`, `characters/[characterId]/page.test.tsx`, and `list-pagination.test.tsx`, plus full `apps/web` checks.

## Out of scope

| Excluded | Why |
| --- | --- |
| Server-side cursor pagination changes in `apps/api` | Current catalog sizes (`67`, `159`, `82`) are fast in memory and API stays untouched |
| Committing `.tmp/book-extractor/` changes | Strictly gitignored local extractor per user decision |
| Editing `apps/web/app/globals.css` | Forbidden by `AD-003` |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Page sizes per listing | `10` for sidebar/panel lists (`/monsters`, `/items`, `RitualDossierList`); `12` for card grids (`/characters`, `/campaigns`, `/mestre/npcs`) | Matches 2/3-column grid symmetry (`12` divides by `2`, `3`, `4`) and keeps sidebars compact | y |
| Page reset on filter change | Reset `page` state to `1` inside filter event handlers, plus derive `safePage` in render | Avoids `react-hooks/set-state-in-effect` and guarantees zero blank pages after filtering | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| `MonsterDossierView` & KPI cards | responsive `grid-cols-2 xl:grid-cols-4`, `min-w-0`, adaptive `movement` font | AC 1, AC 2 |
| `ListPagination` | visibility threshold, `Mostrando X–Y de Z`, ellipsis window, `min-h-11`, clamping | AC 3, AC 4 |
| 6 listings (`/monsters`, `/items`, rituals, `/characters`, `/campaigns`, `/mestre/npcs`) | sliced page display, navigation, filter reset | AC 5, AC 6 |
| AD-003 / AD-007 hygiene | `globals.css` untouched, `apps/api` untouched, zero `zinc-*`, zero bypasses | AC 7 |

## Sources

- User screenshot (2026-12-30) showing `DESLOCAMENTO` / `Voo 15m | 10` overflowing its card frame
- `Prisma` AD-007 micro-spec on Maestri canvas
- `.specs/STATE.md` (`AD-003`, `AD-007`, `AD-014`)
