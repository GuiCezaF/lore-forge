# LoreForge

LoreForge is a private web-based virtual tabletop for Ordem Paranormal RPG. It supports one Campaign GM, invitation-only Campaign Players, authoritative character sheets, Campaign State, NPC Sheets, and anonymous spectator links.

The API is authoritative for rules, permissions, persistence, and game calculations. The web application communicates with it only through REST/OpenAPI and WebSocket contracts.

## Delivered features

- The **Quadro de Investigação (Mesa de Evidências)** design system across public and authenticated screens, anchored by `/home`, with canonical navigation and redirects from legacy `/jogador` and `/mestre` routes.
- Google OAuth authentication and secure JWT sessions, plus non-production test-profile bypasses for end-to-end verification.
- Guided player-character creation with server-side rules validation, Character Edit Drafts with conflict feedback, and separate Campaign State.
- A single-GM campaign model with a Campaign Hub for invitations, active Campaign Character lifecycle, campaign editing, NPC attachment, Clue management, spectator access, and Play Session entry.
- A structured Monster and Threat bestiary editor and a structured Equipment/Item dossier editor (weapons, protections, general items, paranormal artifacts, ammunition, and accessories) with validated Ordem Paranormal RPG 1.3 data, zero raw JSON editing, and system, user, and campaign scopes with campaign cloning.
- Multi-page physical investigation dossiers (`DossierBookShell`) for Characters, NPCs, Monsters, and Equipment, plus a connected SVG-thread Campaign Creation Board with one-click **Jogar** session launch and an AD-007 navigation bar across protected routes.
- An idempotent, license-compliant demo seed script (`pnpm run db:seed:demo` in `apps/api`) populating original sample campaigns, characters, NPCs, monsters, structured items, and clues.
- Independently created NPC Sheets that a GM attaches once to a campaign, supporting narrative sheets and threat NPCs.
- Revocable anonymous spectator links exposing only published campaign details.
- A live Play Session over REST and Socket.IO with real-time Campaign State, chronological chat and dice feed, `/r` formulas, one-click attribute, skill, and attack rolls, and GM-only secret rolls computed by the authoritative Ordem Paranormal RPG 1.3 dice engine.
- An Encounter tracker for PCs, threat NPCs, and independent monster instances with initiative, turn advancement, attack rolls, GM notes, and hidden-by-default HP with a safe Player projection.
- Private image storage served through authenticated API routes.
- Text and Image Campaign Clues with private labels and notes, authorized image delivery, Clue Board publishing, real-time clue alerts, and transactional custody and revocation cascades.
- A Cypress end-to-end suite covering the public spectator boundary and the complete GM/Player live tabletop flow.

2D tactical maps (PixiJS), visual node-graph clue boards (React Flow), and other future tabletop features are not part of the delivered scope.

## Local setup

The applications are independent and have separate lockfiles. Create a private Cloudflare R2 bucket for development and configure `R2_*` in `apps/api/.env`, then start local infrastructure:

```bash
docker compose -f docker-compose.local.yml up -d
```

Then install and run each application in a separate terminal:

```bash
cd apps/api
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm db:seed:demo
pnpm start:dev
```

```bash
cd apps/web
pnpm install --frozen-lockfile
pnpm dev
```

| Service | URL |
| --- | --- |
| Web | http://localhost:3001 |
| API | http://localhost:3000 |
| Swagger | http://localhost:3000/api/docs |

Image storage is never emulated locally. Development and production use separate private R2 buckets, separate credentials, and separate API tokens. Grant each token only `Object Read & Write` for its corresponding bucket; never reuse the production token in development or CI. Automated tests select the in-memory R2 adapter and use fictitious `R2_*` values.

The adapter follows Cloudflare's [S3 API integration](https://developers.cloudflare.com/r2/get-started/s3/) and [R2 token authentication](https://developers.cloudflare.com/r2/api/tokens/) guidance, including the account endpoint and `auto` region.

## Verification

API integration tests require a dedicated, migrated PostgreSQL database whose name ends in `_test`; never point `DATABASE_URL` at a development or production database.

```bash
cd apps/api
pnpm format:check
pnpm typecheck
pnpm build
pnpm test --runInBand
pnpm db:migrate
pnpm test:e2e --runInBand
```

```bash
cd apps/web
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

See [the workflow guide](docs/workflows.md) for the supported user flows.

## License and disclaimer

LoreForge follows the [Ordem Paranormal Community License v1.0](https://ordemparanormal.com.br/licenca). It is an unofficial tool and is not affiliated with, partnered with, or endorsed by Rafael "Cellbit" Lange or Jambô Editora.
