# Web Patents and Ritual Dossiers checks

Profile: light
Plan: `.specs/features/web-patents-and-ritual-dossiers/plan.md`

9 checks in 4 slices · 3 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Patente e Pontos de Prestígio nas fichas · 4 files · 64 KB · ~16k

**C1** - `/characters/new` and `/characters/[characterId]/edit` render `Patente & Prestígio` with presets (`0/20/50/100/200`), `magnata`-aware credit limit, and `Cat. I–IV` grid, persisting `prestigePoints` (AC 1)
Proof: `node ./node_modules/vitest/vitest.mjs run "app/(protected)/characters/[characterId]/page.test.tsx" -t "patent"`

**C2** - `/characters/[characterId]` displays `prestigePoints`, patent name, credit limit, and `Cat. I–IV` limits from the API response (AC 2)
Proof: `node ./node_modules/vitest/vitest.mjs run "app/(protected)/characters/[characterId]/page.test.tsx" -t "patent"`

### S2 - Inventário por Categoria e Ajuste de PP pelo GM · 3 files · 72 KB · ~18k

**C3** - `CampaignInventoryPanel` renders dual header (`Carga` + `Patente` `I–IV`), per-item `Cat. 0..IV` override selector, and non-blocking `StampBadge` (`hazard`) when `isOverPatentLimit` is `true` (AC 3)
Proof: `node ./node_modules/vitest/vitest.mjs run app/components/campaign-inventory-panel.test.tsx -t "patent"`

**C4** - `PlaySheetPanel` shows a GM-only quick `PP` adjuster updating `prestigePoints` via `PATCH /characters/:characterId/play-state` and hides it from `Campaign Players` (AC 4)
Proof: `node ./node_modules/vitest/vitest.mjs run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "prestige"`

### S3 - Dossiês expansíveis e filtro dos 82 rituais · 3 files · 56 KB · ~14k

**C5** - `RitualPanel` and `PlaySheetPanel` render independent native `<details>`/`<summary>` cards (no heading inside `<summary>`) displaying element, circle, PE cost, technical line, description, and `Discente`/`Verdadeiro` (AC 5)
Proof: `node ./node_modules/vitest/vitest.mjs run "app/(protected)/characters/[characterId]/page.test.tsx" -t "ritual dossier"`

**C6** - Ritual picker filters by Element, Circle, and text search with visible count and never hides catalog rituals by `requiredClassSlug` (AC 6)
Proof: `node ./node_modules/vitest/vitest.mjs run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "ritual filter"`

### S4 - Equipamentos e Ameaças v1.3 + Higiene AD-007 · 6 files · 64 KB · ~16k

**C7** - `/items` supports `modification` and `curse` filters/forms/views plus `weapon.secondaryDamageFormula` and `weapon.properties` (AC 7)
Proof: `node ./node_modules/vitest/vitest.mjs run "app/(protected)/items/page.test.tsx" -t "modification"`

**C8** - `/monsters` displays and persists `secondaryElements` deduplicated against `element` (AC 8)
Proof: `node ./node_modules/vitest/vitest.mjs run "app/(protected)/monsters/monster-form.test.ts" -t "secondaryElements"`

**C9** - `apps/web/app/globals.css` has `0` bytes diff, zero `zinc-*` classes in touched files, `lint` exits `0`, `typecheck` exits `0`, `build` exits `0`, and `scan_bypasses.py` exits `0` (AC 9)
Proof: `node -e "const {execSync}=require('child_process'); if(execSync('git diff HEAD -- apps/web/app/globals.css').toString().trim()) process.exit(1); console.log('OK');"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| Patent preset tiers (5) | `0` C1 · `20` C1 · `50` C1 · `100` C1 · `200` C1 | - |
| Ritual disclosure fields (6) | `element` C5 · `circle` C5 · `PE` C5 · `technical line` C5 · `description` C5 · `discente/verdadeiro` C5 | - |
| Ritual filter controls (3) | `element` C6 · `circle` C6 · `search` C6 | - |
| New item equipment types (2) | `modification` C7 · `curse` C7 | - |
| Versatile weapon fields (2) | `secondaryDamageFormula` C7 · `properties` C7 | - |
| Monster multi-element (1) | `secondaryElements` C8 | - |
| AD-003 / AD-007 hygiene (1) | `globals.css` untouched C9 | - |

- Claims naming a UI state or interactive contract: C1, C2, C3, C4, C5, C6, C7, C8, C9 - each has a focused Vitest or deterministic check.

## Swept

- validation: C1, C7, C8 (UX bounds matching backend Zod/DTO rules)
- failure modes: C3 (non-blocking hazard banner, inline error alert)
- idempotency: n/a - UI dispatches standard PATCH/PUT mutations to idempotent backend endpoints
- authorization: C4 (GM-only PP control hidden from player DOM; backend enforces `403`)
- concurrency: existing - workspace state refreshes from server responses and WS events
- data lifecycle: C7, C8 (normalizes legacy `{}` JSONB without crashing)
- dependency failure: existing - `apiFetch` error banners handle failed network calls
- state transitions: C1, C3, C5 (preset selection, category override, independent details toggle)
- observability: n/a - frontend presentation slice with no new telemetry requirement

## Handoff

- S1 = 16k, S2 = 18k, S3 = 14k, S4 = 16k -> **64k total**, well under the **150k** budget — **one builder (`Bigorna`)**.
