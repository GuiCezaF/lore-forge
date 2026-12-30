# Launch Readiness Polish checks

Profile: light
Plan: `.specs/features/launch-readiness-polish/plan.md`

7 checks in 3 slices · 3 one-way doors · 0 open, of which 0 block

## Checks

### S1 - SEO, Metadata, Open Graph, Robots & Sitemap · 22 files · 32 KB · ~8k

**C1** - `apps/web/app/robots.ts` allows `/` and `/termos` and disallows `/home`, `/campaigns`, `/characters`, `/items`, `/monsters`, `/mestre`, `/jogador`, `/profile`, `/spectate/`, `/api/`, and `/auth/` (AC 1)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run app/seo.test.ts -t "robots"`

**C2** - `apps/web/app/sitemap.ts` returns entries for `/` and `/termos` only and excludes private and `/spectate/` routes (AC 2)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run app/seo.test.ts -t "sitemap"`

**C3** - `apps/web/app/layout.tsx` configures `metadataBase`, `title.template` (`"%s | LoreForge"`), `openGraph`, and `twitter`, `apps/web/app/opengraph-image.tsx` renders 1200×630 PNG, and every public and protected route defines a specific `title` and `description` (AC 3)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run app/seo.test.ts -t "metadata"`

### S2 - Terms, Essential Cookie Disclosure & Login Env Note · 5 files · 16 KB · ~4k

**C4** - `/termos` renders Terms & Conditions, the Ordem Paranormal Community License v1.0 notice, and the strictly-necessary session cookie disclosure inside `EvidenceBoardShell`, with links from `LicenseDisclaimerFooter` and `LandingHero` (AC 4)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run app/termos/page.test.tsx app/components/landing-hero.test.tsx -t "termos"`

**C5** - `apps/api/.env.example` documents that `ALLOWED_USER_EMAILS` is unset in production so all Google emails are accepted normally unless configured (AC 5)
Proof: `Select-String -LiteralPath 'apps/api/.env.example' -Pattern 'ALLOWED_USER_EMAILS'` # matches production note

### S3 - Loading/Error Boundaries, Alt Text & Mobile Responsiveness · 10 files · 28 KB · ~7k

**C6** - `apps/web/app/loading.tsx`, `apps/web/app/error.tsx`, and `apps/web/app/global-error.tsx` render clear Portuguese loading/error states with recovery actions in the Evidence Board style (AC 6)
Proof: `Set-Location apps/web; node node_modules/vitest/vitest.mjs run app/boundaries.test.tsx -t "renders"`

**C7** - Every `<img>` and `<Image>` element in `apps/web/app` provides a non-empty `alt` attribute, mobile viewports (`360px–768px`) have zero horizontal overflow fixes applied, and `apps/web` `format:check`, `lint`, `typecheck`, `test`, and `build` exit `0` (AC 7)
Proof: `Set-Location apps/web; corepack.cmd pnpm@11.8.0 run format:check; corepack.cmd pnpm@11.8.0 run lint; corepack.cmd pnpm@11.8.0 run typecheck; corepack.cmd pnpm@11.8.0 run test; corepack.cmd pnpm@11.8.0 run build` # exit 0

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| Crawler endpoints (2) | `/robots.txt` C1 · `/sitemap.xml` C2 | - |
| Metadata & OG (3) | root `layout.tsx` C3 · `opengraph-image.tsx` C3 · per-route metadata C3 | - |
| Legal & env docs (2) | `/termos` + links C4 · `apps/api/.env.example` C5 | - |
| Boundaries & quality (2) | `loading.tsx`/`error.tsx`/`global-error.tsx` C6 · `alt` + mobile + ladder C7 | - |
| `Landing` one-way doors (3) | door 1 C3 · door 2 C1, C2 · door 3 C4 | - |

## Swept

- validation: C1, C2, C3 (metadata & crawler route structures)
- failure modes: C6 (`error.tsx` and `global-error.tsx` recovery UI)
- idempotency: C1, C2 (deterministic static/env-derived `robots` and `sitemap` outputs)
- authorization: C1, C5 (private routes disallowed in `robots.txt`; `ALLOWED_USER_EMAILS` documented)
- concurrency: n/a - pure metadata, static legal copy, and UI boundary/responsive polish
- data lifecycle: C4 (session cookie transparency on `/termos`)
- dependency failure: C6 (`error.tsx` / `global-error.tsx` fallback when route rendering fails)
- state transitions: C6 (`loading.tsx` -> loaded route -> `error.tsx` reset)
- observability: C7 (`format:check`, `lint`, `typecheck`, `test`, `build` exit 0)

## Handoff

Under the 150k budget — single builder executed sequentially:

- S1 (`layout.tsx`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, per-route `metadata` layouts/pages, `seo.test.ts`) = ~32 KB (~8k)
- S2 (`termos/page.tsx`, `app-ui.tsx`, `landing-hero.tsx`, `pt-BR.json`, `apps/api/.env.example`, `termos/page.test.tsx`) = ~16 KB (~4k)
- S3 (`loading.tsx`, `error.tsx`, `global-error.tsx`, mobile CSS/layout & `alt` audit, `boundaries.test.tsx`) = ~28 KB (~7k)
- Total: ~19k tokens, well under the 150k budget.
