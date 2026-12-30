# Launch Readiness Polish

## Problem

LoreForge already delivers the core **Quadro de Investigação (Mesa de Evidências)** VTT (`apps/web` + `apps/api`), including `apps/web/app/not-found.tsx`, favicons (`favicon.ico`, `favicon.gif`, `apple-touch-icon.png`), and `ALLOWED_USER_EMAILS` Google OAuth allowlist support in `apps/api`. However, several launch-readiness items remain incomplete for closing the first delivery:

- Search/social metadata is incomplete: there is no `robots.txt` or `sitemap.xml`, no `opengraph-image` or `openGraph`/`twitter` metadata, and individual pages lack per-route `title` and `description` metadata (relying on the generic root title/description).
- There is no `/termos` page covering Terms of Use, the Ordem Paranormal Community License v1.0, and transparent disclosure of the strictly necessary HttpOnly session cookie (with links from the footer and login screen).
- Next.js App Router route-level `loading.tsx`, `error.tsx`, and `global-error.tsx` boundaries are missing, and inline loading/error states across main pages need a consistency pass.
- Image `alt` attributes and mobile responsiveness (`360px–768px`) across navigation, main pages, modals, and the `/campaigns/[campaignId]/play` workspace need a final audit and targeted fixes so there is no horizontal overflow.
- `apps/api/.env.example` should explicitly note that in production `ALLOWED_USER_EMAILS` is currently unset so all Google emails are accepted normally until configured.

## Sources

nothing

## Flow

Reuses `apps/web/app/layout.tsx` (exists), `EvidenceBoardShell` (exists), `LicenseDisclaimerFooter` (exists), `apps/web/messages/pt-BR.json` (exists), and `apps/api/.env.example` (exists), with zero database or API endpoint changes.

1. Root metadata in `apps/web/app/layout.tsx` (door 1) configures `metadataBase`, `title.template` (`"%s | LoreForge"`), `openGraph`, and `twitter` metadata, paired with `opengraph-image` (door 1, dynamic 1200×630 PNG in Evidence Board style).
2. Crawler routes `robots.txt` and `sitemap.xml` (door 2) expose public routes (`/` and `/termos`) while disallowing private authenticated routes and `/spectate/`.
3. Per-route `metadata` exports give every public and protected route (exists) a distinct Portuguese `title` and `description`.
4. `/termos` (door 3) renders Terms & Conditions + essential session cookie disclosure inside `EvidenceBoardShell` (exists), linked from `LicenseDisclaimerFooter` (exists) and `LandingHero` (exists).
5. App Router loading and error boundaries provide Evidence Board loading and error recovery UI, alongside audited `alt` texts and mobile (`360px–768px`) overflow/layout fixes on existing screens (exists).
6. `apps/api/.env.example` (exists) documents that `ALLOWED_USER_EMAILS` is optional and currently unset in production (accepting all Google emails normally).

```mermaid
flowchart TD
    ROOT["RootLayout metadata + opengraph-image (door 1)"] --> ROUTES["Per-route metadata on existing routes (exists)"]
    SEO["robots.txt & sitemap.xml (door 2)"] --> PUB["Public: /, /termos (door 3)"]
    SEO --> PRIV["Private & /spectate/* routes (exists)"]
    TERMS["/termos page + cookie disclosure (door 3)"] --> FOOTER["LicenseDisclaimerFooter & LandingHero (exists)"]
    BOUNDARY["EvidenceBoardShell loading & error states (exists)"] --> MOBILE["Mobile 360-768px & alt audit (exists)"]
    ENV["apps/api/.env.example note (exists)"] --> AUTH["ALLOWED_USER_EMAILS allowlist (exists)"]
```

## Impact

| Front | What changes |
| --- | --- |
| seo & metadata | `apps/web/app/layout.tsx`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, and per-route `metadata` exports |
| legal & cookies | new `apps/web/app/termos/page.tsx` + footer/login links in `app-ui.tsx` and `landing-hero.tsx` |
| error & loading | new `apps/web/app/loading.tsx`, `error.tsx`, `global-error.tsx` + inline loading/error audit |
| accessibility & mobile | `alt` text audit on all `<img>`/`<Image>` and responsive CSS/layout fixes for `360px–768px` |
| auth docs | comment note in `apps/api/.env.example` on `ALLOWED_USER_EMAILS` production behavior |
| stored data | none - zero database, schema, or API runtime changes |

## Relations

No new persisted entities or database tables. Public routes (`/`, `/termos`) are indexable; `/spectate/[token]` remains `noindex, nofollow` and private routes remain behind `ProtectedLayout` authentication.

```mermaid
erDiagram
    PublicSite ||--o{ PublicRoute : "exposes / and /termos"
    PublicSite ||--o{ PrivateRoute : "disallows in robots.txt"
    PublicSite ||--|| OpenGraphImage : "1200x630 dynamic PNG"
```

## Surface

| Route | In | Out | Status |
| --- | --- | --- | --- |
| `GET /robots.txt` | crawler request | allow `/` & `/termos`, disallow private & `/spectate/` | `200` |
| `GET /sitemap.xml` | crawler request | XML sitemap for `/` & `/termos` | `200` |
| `GET /opengraph-image` | social preview | 1200×630 PNG Evidence Board card | `200` |
| `PAGE /termos` | public visitor | Terms & Conditions, OP License v1.0, essential cookie disclosure | `200` |
| `PAGE /*` | route navigation / error | per-route `<title>` & `<meta name="description">`, `loading.tsx`, `error.tsx` | `200`, `404`, `500` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Door 1: Root metadata & dynamic OG | `apps/web/app/layout.tsx` uses `title: { default: t("title"), template: "%s | LoreForge" }`, `metadataBase`, `openGraph`, and `twitter`; `apps/web/app/opengraph-image.tsx` renders 1200×630 PNG via `ImageResponse` | Static `og-image.png` asset — harder to keep in sync with copy and design tokens |
| Door 2: Public-only `robots.ts` & `sitemap.ts` | `apps/web/app/robots.ts` allows `/` and `/termos` and disallows `/home`, `/campaigns`, `/characters`, `/items`, `/monsters`, `/mestre`, `/jogador`, `/profile`, `/spectate/`, `/api/`, `/auth/`; `apps/web/app/sitemap.ts` lists `/` and `/termos` | Disallowing `/` entirely — prevents sharing/indexing even the public landing and terms pages |
| Door 3: Consolidated `/termos` page | `apps/web/app/termos/page.tsx` combines Terms of Use, Ordem Paranormal Community License v1.0, and essential session cookie disclosure (no consent banner), linked from `LicenseDisclaimerFooter` and `LandingHero` | Separate `/cookies` page + intrusive consent banner — unnecessary when only strictly necessary HttpOnly auth cookies are used |

- Nothing else in this change is hard to reverse.

## Out of scope

- Replacing or redesigning the existing `apps/web/app/not-found.tsx` or `favicon.*` assets (already implemented).
- Changing `ALLOWED_USER_EMAILS` runtime behavior in `apps/api/src/auth/auth.service.ts` (already implemented; only documentation note is added).
- Adding analytics, marketing trackers, or a cookie consent banner (not applicable because only strictly necessary session cookies are used).
- Redesigning the `/campaigns/[campaignId]/play` desktop tabletop into a separate mobile-only app (only ensuring `360px–768px` usability without horizontal overflow).

## Assumptions

- `NEXT_PUBLIC_SITE_URL` (or `VERCEL_URL` fallback, defaulting to `http://localhost:3001` in dev) provides the origin for `metadataBase`, `robots.txt`, and `sitemap.xml`.
- Existing `apps/web/app/not-found.tsx`, favicons, and `ALLOWED_USER_EMAILS` backend enforcement remain unchanged.
- Open questions: none.

## Criteria

### S1: SEO, Metadata, Open Graph, Robots & Sitemap (P1)

Every route has a clear Portuguese meta title and description, social links render a branded Open Graph card, and crawlers see accurate `robots.txt` and `sitemap.xml`.

**Acceptance Criteria**

1. WHEN requesting `/robots.txt` THEN the system SHALL allow `/` and `/termos` and disallow private routes (`/home`, `/campaigns`, `/characters`, `/items`, `/monsters`, `/mestre`, `/jogador`, `/profile`, `/spectate/`, `/api/`, `/auth/`).
2. WHEN requesting `/sitemap.xml` THEN the system SHALL return entries for `/` and `/termos` and exclude all private and `/spectate/` routes.
3. WHEN rendering root `layout.tsx` metadata and `opengraph-image.tsx` THEN the system SHALL configure `title.template` (`"%s | LoreForge"`), `openGraph`, `twitter`, and a 1200×630 Open Graph image, and every public and protected route SHALL define a specific `title` and `description`.

**Independent test:** Vitest unit tests for `robots.ts`, `sitemap.ts`, `layout.tsx`, and route metadata exports.

### S2: Terms, Essential Cookie Disclosure & Login Env Note (P1)

Users can read Terms & Conditions and essential cookie usage on `/termos` from the footer and login screen, and `apps/api/.env.example` clearly documents `ALLOWED_USER_EMAILS`.

**Acceptance Criteria**

4. WHEN visiting `/termos` THEN the system SHALL render Terms & Conditions, the Ordem Paranormal Community License v1.0 notice, and the strictly-necessary session cookie disclosure inside `EvidenceBoardShell`, with links from `LicenseDisclaimerFooter` and `LandingHero`.
5. WHEN inspecting `apps/api/.env.example` THEN the file SHALL include a note explaining that `ALLOWED_USER_EMAILS` is unset in production so all Google emails are accepted normally unless configured.

**Independent test:** Vitest test for `/termos` page, footer/login links, and `Select-String` check on `apps/api/.env.example`.

### S3: Loading/Error Boundaries, Alt Text & Mobile Responsiveness (P1)

App Router loading/error boundaries match the Evidence Board aesthetic, all images have meaningful `alt` attributes, and mobile viewports (`360px–768px`) render cleanly without horizontal overflow.

**Acceptance Criteria**

6. WHEN rendering `loading.tsx`, `error.tsx`, or `global-error.tsx` THEN the system SHALL display clear Portuguese loading/error states with recovery actions matching the Evidence Board aesthetic.
7. WHEN inspecting all `<img>` and `<Image>` elements in `apps/web/app` THEN every image SHALL provide a non-empty `alt` attribute (with fallback when dynamic text is absent), and `apps/web` `format:check`, `lint`, `typecheck`, `test`, and `build` SHALL exit `0`.

**Independent test:** Vitest tests for `loading.tsx`, `error.tsx`, `global-error.tsx`, plus `apps/web` deterministic verification ladder (`format:check`, `lint`, `typecheck`, `test`, `build`).

## Observable

| Surface | Element | Copy | Action / State |
| --- | --- | --- | --- |
| `/termos` | Terms & Cookies dossier | Termos de Uso, Licença OP v1.0, Cookie de sessão | Link back to `/` |
| `/loading` | Loading dossier | Carregando dossiê... | Animated indicator (reduced-motion safe) |
| `/error` | Error dossier | Erro inesperado ao carregar | Retry button + link to `/` |
