# Web Patents and Ritual Dossiers

## Problem

O backend da Fatia 1 (`9c47f32`) já calcula `patent`, `prestigePoints`, `category` por item de inventário, `isOverPatentLimit`, `rule_options.data` estruturado para os 82 rituais e poderes, `modification`/`curse`, `secondaryDamageFormula`/`properties` e `secondaryElements`, mas `apps/web` ainda exibe apenas `<select>` de rituais filtrado por `requiredClassSlug`, não possui controles/resumos de Patente e PP na ficha/inventário/mesa ao vivo, não expõe armas versáteis/modificações/maldições em `/items` nem `secondaryElements` em `/monsters`.

Quando esta fatia entrar, todo o frontend `apps/web` seguirá o padrão `AD-007` (`DossierBookShell` / `evidence-board.css`, zero `zinc-*`, `globals.css` intocado) com gestão completa de Patente/PP, inventário por Categoria `I–IV`, dossiês expansíveis/filtráveis para os 82 rituais (para qualquer classe elegível ou concessão do GM), e campos v1.3 em `/items` e `/monsters`.

## Flow

Reutiliza `DossierBookShell`, `StampBadge`, `apiFetch`, `CampaignInventoryPanel`, `PlaySheetPanel`, `RitualPanel`, `ItemEditorForm`/`ItemDossierView` e `MonsterEditorForm`/`MonsterDossierView` sem duplicar regras autoritativas (o backend permanece fonte de verdade).

1. Helper puro `apps/web/lib/ordem-patents.ts` (door 1) espelha apenas rótulos/presets de exibição da Tabela 3.1 (`Recruta 0`..`Agente de Elite 200`, bônus visual `magnata`, rótulos `Cat. 0..IV`) para prévia UX antes do save; o valor autoritativo sempre vem da API.
2. Em `/characters/new`, `/characters/[characterId]` e `/characters/[characterId]/edit`, um bloco `PatentSummaryCard` exibe `prestigePoints`, presets rápidos, `creditLimit` e grade `Cat. I–IV` (editável onde permitido, leitura na ficha publicada).
3. Em `campaign-inventory-panel.tsx` e `play-sheet-panel.tsx`, o cabeçalho duplo exibe `Carga` + `Patente` (`usedByCategory`/`limitsByCategory`), carimbo `Cat. 0..IV` por item com seletor de categoria efetiva, `StampBadge variant="hazard"` quando `isOverPatentLimit`, e controle rápido de `PP` para o `Campaign GM`.
4. Em `character-play-panels.tsx` e `play-sheet-panel.tsx`, o novo `RitualDossierList` (door 2) usa `<details>`/`<summary>` nativos não-exclusivos (sem heading dentro de `<summary>`, `prefers-reduced-motion`) exibindo selo de Elemento + Círculo `1º–4º` + PE, linha técnica (`Execução · Alcance · Alvo · Duração · Resistência`), descrição e blocos `Discente`/`Verdadeiro`, além de barra de filtros (Elemento, Círculo, busca textual) sem esconder rituais por `requiredClassSlug`.
5. Em `/items` (`item-form.ts`, `item-editor-form.tsx`, `item-dossier-view.tsx`, `item-list-panel.tsx`) e `/monsters` (`monster-form.ts`, `monster-threat-normalizer.ts`, `monster-editor-identity-section.tsx`, `monster-dossier-view.tsx`), adicionam-se `modification`/`curse`, `secondaryDamageFormula`, `properties` e `secondaryElements` (door 3).

## Impact

| Front | What changes |
| --- | --- |
| ui | novo padrão de cartões de ritual expansíveis (`<details>`/`<summary>`) + filtros de Elemento/Círculo/busca |
| ui | novo painel/seção de Patente & PP em criação, edição, leitura de ficha, inventário e mesa ao vivo |
| types | amplia `apps/web/app/types/entities.ts`, `character-sheet-types.ts` e `play-workspace-types.ts` com `Patent`, `prestigePoints`, `category`, `RitualOptionData`, `PowerOptionData`, `modification`/`curse`, `secondaryDamageFormula`, `properties` e `secondaryElements` |
| styles | regras opcionais em `apps/web/app/dossier-book.css` ou `evidence-board.css` (`globals.css` intocado per `AD-003`) |

## Relations

None - frontend presentation slice consuming existing REST/WebSocket contracts from `9c47f32` (`patents-and-rituals-by-build`).

## Surface

None - consumes existing API routes (`GET /characters/ruleset`, `POST/PATCH/PUT /characters*`, `PATCH /characters/:id/play-state`, `PUT /characters/:id/rituals/:slug`, `GET/POST/PATCH /characters/:id/inventory*`, `/items*`, `/monsters*`); no new backend routes added.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| `apps/web/lib/ordem-patents.ts` display helper | Pure UI presets (`0/20/50/100/200`), PT-BR labels (`Recruta`..`Agente de Elite`, `Baixo`..`Ilimitado`), `Cat. 0..IV` formatting; API response overrides preview | Duplicating backend authorization or blocking adds above patent limit violates backend authority |
| Native `<details>`/`<summary>` ritual dossiers | Non-exclusive `<details>` cards (no heading inside `<summary>`), `aria-label`ed filter bar (element, circle, text search), never hiding by `requiredClassSlug`, `prefers-reduced-motion` transition guard | Custom JS accordion or `<select>` with 82 raw options breaks find-in-page and live-session ergonomics |
| Additive v1.3 entity form extensions | `ItemEquipmentType` adds `'modification' \| 'curse'`; `ItemWeaponStats` adds `secondaryDamageFormula?`, `properties?`; `MonsterThreatData` adds `secondaryElements` (deduplicated against `element`) | Separate routes for mods/curses or dropping legacy `{}` normalization breaks existing records |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Patente e Pontos de Prestígio nas fichas (P1)

Exibe e edita `PP` e resumo de Patente em criação, edição e leitura de personagem.

**Acceptance Criteria**

1. WHEN a user opens `/characters/new` or `/characters/[characterId]/edit` THEN the system SHALL render a `Patente & Prestígio` card with quick presets (`Recruta 0`, `Operador 20`, `Agente Especial 50`, `Oficial de Operações 100`, `Agente de Elite 200`), computed credit limit (reflecting `magnata`), and `Cat. I–IV` limits grid, sending `prestigePoints` in the save payload.
2. WHEN a user views `/characters/[characterId]` THEN the system SHALL display `prestigePoints`, patent name, credit limit, and `Cat. I–IV` limits from the API response.

**Independent test:** Run Vitest on `characters/page.test.tsx` and `characters/[characterId]/page.test.tsx`.

### S2: Inventário por Categoria e Ajuste de PP pelo GM (P1)

Exibe limites por categoria e permite override não-bloqueante e ajuste rápido de `PP`.

**Acceptance Criteria**

3. WHEN `CampaignInventoryPanel` renders an inventory THEN the system SHALL display a dual header (`Carga` + `Patente` with `usedByCategory`/`limitsByCategory` for `I–IV`), per-item `Cat. 0..IV` stamp with override selector (`PATCH` `{ category }` when editable), and a `StampBadge` (`variant="hazard"`) warning when `isOverPatentLimit` is `true` without blocking additions.
4. WHEN a `Campaign GM` views `PlaySheetPanel` THEN the system SHALL show a labeled quick `PP` adjuster updating `prestigePoints` via `PATCH /characters/:characterId/play-state`, while `Campaign Players` SHALL NOT see that edit control.

**Independent test:** Run Vitest on `campaign-inventory-panel.test.tsx` and `campaigns/[campaignId]/play/page.test.tsx`.

### S3: Dossiês expansíveis e filtro dos 82 rituais (P1)

Substitui `<select>` simples por cartões expansíveis ricos e filtros rápidos sem esconder por classe.

**Acceptance Criteria**

5. WHEN `RitualPanel` or `PlaySheetPanel` renders rituals THEN the system SHALL render independent native `<details>`/`<summary>` cards (no heading inside `<summary>`, non-exclusive) showing Element badge, Circle `1º–4º`, PE cost (`1/3/6/10`), technical line (`Execução · Alcance · Alvo · Duração · Resistência`), description, and highlighted `Discente`/`Verdadeiro` blocks.
6. WHEN adding a ritual from the catalog THEN the system SHALL provide Element, Circle, and text-search filters with visible count over all catalog rituals without filtering out rituals via `requiredClassSlug`.

**Independent test:** Run Vitest on `characters/[characterId]/page.test.tsx` and `campaigns/[campaignId]/play/page.test.tsx`.

### S4: Equipamentos e Ameaças v1.3 + Higiene AD-007 (P2)

Expõe campos v1.3 em `/items` e `/monsters` respeitando `AD-003` e `AD-007`.

**Acceptance Criteria**

7. WHEN a user uses `/items` THEN the system SHALL support `modification` and `curse` types in list filters/forms/dossier views, plus `weapon.secondaryDamageFormula` and `weapon.properties` tags for versatile weapons.
8. WHEN a user views or edits `/monsters` THEN the system SHALL display and persist `secondaryElements` deduplicated against `element`.
9. The system SHALL leave `apps/web/app/globals.css` untouched (`0` bytes diff), contain zero `zinc-*` classes in touched files, pass ESLint (`0` errors), `typecheck`, Vitest, and `next build`, and pass `scan_bypasses.py`.

**Independent test:** Run Vitest on `items/page.test.tsx`, `monsters/page.test.tsx`, `monsters/monster-form.test.ts`, plus `lint`, `typecheck`, `build`.

## Out of scope

| Excluded | Why |
| --- | --- |
| Backend API or schema changes (`apps/api`) | Completed in `9c47f32` (`patents-and-rituals-by-build`) |
| PDF book extractor scripts | Kept strictly local in gitignored `.tmp/book-extractor/` |
| Editing `apps/web/app/globals.css` | Forbidden by `AD-003` (`Clue Style` block protection) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Fallback for legacy `{}` `rule_options.data` | Render ritual card gracefully using name, `minNex` circle inference, and empty-description fallback | Keeps older DB rows and test fixtures working without crashes | y |
| Inventory category selector | Visible when `canManage && !isHistorical` sending `PATCH /characters/:characterId/inventory/:id` | Mirrors existing inventory mutation permissions | y |
| GM `PP` adjuster in live play | Shown only when `isGm` is true in `PlaySheetPanel` | Matches backend `403` rule on `PATCH /play-state` | y |

**Open questions:** none - all resolved or logged above.

## Observable

| Surface | Decision | Landing |
| --- | --- | --- |
| `/characters/new`, `/characters/[characterId]`, `/characters/[characterId]/edit` | Patent/PP presets, credit limit with `magnata`, `Cat. I–IV` grid | AC 1, AC 2 |
| `CampaignInventoryPanel`, `PlaySheetPanel` | dual header, `Cat. 0..IV` override, hazard badge, GM-only PP adjuster | AC 3, AC 4 |
| Ritual cards & filter bar | native `<details>`/`<summary>`, element/circle/search, no `requiredClassSlug` hiding | AC 5, AC 6 |
| `/items` | `modification`/`curse` filter/editor/view, `secondaryDamageFormula`, `properties` | AC 7 |
| `/monsters` | `secondaryElements` display and edit | AC 8 |
| AD-007 & AD-003 hygiene | zero `zinc-*`, `globals.css` untouched, build/lint/test green | AC 9 |

## Sources

- `Prisma` AD-007 UI/UX spec delivered on Maestri canvas (2026-12-30)
- `modern-web-guidance` guides: `accordion` and `search-hidden-content` (native `<details>`/`<summary>`, no headings inside `<summary>`, non-exclusive, `prefers-reduced-motion`)
- `.specs/STATE.md` (`AD-003`, `AD-007`, `AD-012`)
