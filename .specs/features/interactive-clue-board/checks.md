# Interactive Clue Board checks

Profile: light
Plan: `.specs/features/interactive-clue-board/plan.md`

15 checks in 4 slices · 4 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Board Snapshot, Spatial Coordinates & Private Clue Pinning · 6 files · 64 KB · ~16k

**C1** - `GET /campaigns/:campaignId/clue-board` returns `200` with `{ clues, notes, connections }`, including `positionX`/`positionY`/`updatedAt`/`publishedByUserId` on pinned clues and strictly omitting `gmLabel`, `privateNotes`, and `clueCustodyEvents` (AC 1)
Proof: `Set-Location apps/api; node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "lists clue board entries without gm-private fields"`

**C2** - `POST /campaigns/:campaignId/clue-board` accepts optional `positionX`/`positionY`, auto-slots non-overlapping coordinates when omitted, emits `clue-board:updated` with `action: "published"` and `actorUserId`, returns `201`, rejects duplicate/archived with `409`, and rejects non-holder players with `403` (AC 2)
Proof: `Set-Location apps/api; node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "publishes clues to clue board with grant authorization"`

**C3** - `PATCH /campaigns/:campaignId/clue-board/:clueId/position` allows any campaign member or GM to move a pinned clue within `[-5000, 5000]` (`200`, emits `action: "moved"`), and rejects out-of-range coordinates or unknown fields with `400` (AC 3)
Proof: `Set-Location apps/api; node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json test/clue-board-interactive.e2e-spec.ts -t "moves pinned clue coordinates collaboratively with bounds validation"`

**C4** - All `Clue Board` REST endpoints return `401` when unauthenticated or using a `Spectator Access` token, `404` anti-oracle for missing/deleted/outsider campaigns before `403`, and `400` on malformed UUIDs (AC 4)
Proof: `Set-Location apps/api; node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json test/clue-board-interactive.e2e-spec.ts -t "enforces clue board auth spectator and anti-oracle guards"`

### S2 - Collaborative Post-it Notes, Authorship & Color Validation · 4 files · 44 KB · ~11k

**C5** - `POST /campaigns/:campaignId/clue-board/notes` creates a Post-it (`1..300` trimmed chars, lowercase `#rrggbb` colors, `201`, emits `action: "note-created"`), and returns `409` when exceeding `150` notes in the campaign (AC 5)
Proof: `Set-Location apps/api; node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json test/clue-board-interactive.e2e-spec.ts -t "creates post-it notes with hex validation and campaign cap"`

**C6** - Non-author `Campaign Player` can move another user's Post-it via `PATCH .../notes/:noteId` with position-only payload (`200`), and receives `403` when attempting to edit `text`/`paperColor`/`textColor` or `DELETE` it (AC 6)
Proof: `Set-Location apps/api; node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json test/clue-board-interactive.e2e-spec.ts -t "enforces post-it authorship rules while allowing collaborative moves"`

**C7** - Post-it author or `Campaign GM` edits text/colors (`200`) or deletes the note (`204`, cascading its threads), while invalid hex colors, empty/>300 text, or out-of-range coordinates return `400` (AC 7)
Proof: `Set-Location apps/api; node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json test/clue-board-interactive.e2e-spec.ts -t "updates and deletes post-it notes for author and gm"`

### S3 - Undirected SVG Connections, GM Clear & Revocation Cascades · 4 files · 48 KB · ~12k

**C8** - `POST /campaigns/:campaignId/clue-board/connections` supports `clue ↔ clue`, `clue ↔ note`, and `note ↔ note` (`201`, emits `action: "connection-created"`), rejects self-loops and invalid colors/labels with `400`, missing/archived endpoints with `404`, and duplicate pairs (including reversed order) or >`300` threads with `409` (AC 8)
Proof: `Set-Location apps/api; node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json test/clue-board-interactive.e2e-spec.ts -t "manages undirected board connections across clues and notes"`

**C9** - `PATCH .../connections/:connectionId` updates `label`/`threadColor`/`labelTextColor` (`200`) and `DELETE .../connections/:connectionId` cuts the thread (`204`), emitting `clue-board:updated` (AC 9)
Proof: `Set-Location apps/api; node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json test/clue-board-interactive.e2e-spec.ts -t "manages undirected board connections across clues and notes"`

**C10** - `POST /campaigns/:campaignId/clue-board/clear` deletes only scoped notes/connections without touching pinned clues or `Clue Grants` (`200`, emits `action: "cleared"`), and returns `403` for `Campaign Players` (AC 10)
Proof: `Set-Location apps/api; node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json test/clue-board-interactive.e2e-spec.ts -t "allows gm to clear board notes and connections safely"`

**C11** - Unpinning, reclaiming, transferring, archiving, or deactivating a holding character removes that pinned clue and all threads attached to it inside the same DB transaction while preserving all Post-its and emitting `clue-board:updated` (AC 11)
Proof: `Set-Location apps/api; node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json test/clue-board.e2e-spec.ts -t "cascades clue board removal transactionally on revocation events"`

### S4 - Play Workspace Entry, Chalkboard Modal & Live E2E · 10 files · 112 KB · ~28k

**C12** - `PlaySessionHeader` shows live clue/Post-it counts and highlights unread remote `clue-board:updated` events when the modal is closed (ignoring own mutations and clearing on open); `PlayClueBoardPanel` renders a compact summary and quick-launch button (AC 12)
Proof: `Set-Location apps/web; node ./node_modules/vitest/vitest.mjs run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "shows board counts and unread badge"`

**C13** - `?tab=clue-board` or clicking header/panel triggers opens `ClueBoardModal` as a near-fullscreen native `<dialog>` with `Escape` and close-button dismissal without disrupting the active session underneath (AC 13)
Proof: `Set-Location apps/web; node ./node_modules/vitest/vitest.mjs run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "opens chalkboard modal from header and query param"`

**C14** - Inside `ClueBoardModal`, users view `Text Clue` excerpts and `Image Clue` thumbnails, open full `PlayClueDialog` inspection, drag items to persist `(x, y)`, zoom/Fit All, create/edit/color/delete Post-its (author/GM only), link pushpins, edit/color/cut threads, and run GM-confirmed clear (AC 14)
Proof: `Set-Location apps/web; node ./node_modules/vitest/vitest.mjs run "app/(protected)/campaigns/[campaignId]/play/clue-board-helpers.test.ts" "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "manages chalkboard notes threads colors and drag"`

**C15** - Live tabletop Cypress E2E delivers a clue, opens the chalkboard modal from the header, pins the clue, creates a colored Post-it, ties a labeled colored thread, verifies real-time shared board and clue inspection as the player, and ends the session (AC 15)
Proof: `powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\guice\.gemini\antigravity-cli\brain\c89a637d-775b-472d-b3c2-2e9cabd62aeb\scratch\run-isolated-cypress.ps1 --spec "live-tabletop-flow.cy.ts"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /campaigns/:campaignId/clue-board` statuses (4) | `200` C1 · `400` C4 · `401` C4 · `404` C4 | - |
| `POST /campaigns/:campaignId/clue-board` statuses (6) | `201` C2 · `400` C4 · `401` C4 · `403` C2 · `404` C4 · `409` C2 | - |
| `PATCH /campaigns/:campaignId/clue-board/:clueId/position` statuses (4) | `200` C3 · `400` C3 · `401` C4 · `404` C4 | - |
| `DELETE /campaigns/:campaignId/clue-board/:clueId` statuses (5) | `204` C11 · `400` C4 · `401` C4 · `403` C2 · `404` C4 | - |
| `POST /campaigns/:campaignId/clue-board/notes` statuses (5) | `201` C5 · `400` C7 · `401` C4 · `404` C4 · `409` C5 | - |
| `PATCH /campaigns/:campaignId/clue-board/notes/:noteId` statuses (5) | `200` C6 · `400` C7 · `401` C4 · `403` C6 · `404` C4 | - |
| `DELETE /campaigns/:campaignId/clue-board/notes/:noteId` statuses (5) | `204` C7 · `400` C4 · `401` C4 · `403` C6 · `404` C4 | - |
| `POST /campaigns/:campaignId/clue-board/connections` statuses (5) | `201` C8 · `400` C8 · `401` C4 · `404` C8 · `409` C8 | - |
| `PATCH /campaigns/:campaignId/clue-board/connections/:connectionId` statuses (4) | `200` C9 · `400` C8 · `401` C4 · `404` C4 | - |
| `DELETE /campaigns/:campaignId/clue-board/connections/:connectionId` statuses (4) | `204` C9 · `400` C4 · `401` C4 · `404` C4 | - |
| `POST /campaigns/:campaignId/clue-board/clear` statuses (5) | `200` C10 · `400` C4 · `401` C4 · `403` C10 · `404` C4 | - |
| `GET /campaigns/:campaignId/clue-board/:clueId/image` statuses (5) | `200` C1 · `304` C1 · `400` C4 · `401` C4 · `404` C4 | - |
| `WS /play-sessions` outcomes (3) | `101` C2 · `401` C4 · `404` C4 | - |
| `Landing` one-way doors (4) | door 1 C1, C5, C7 · door 2 C8, C11 · door 3 C2, C12 · door 4 C1 | - |

- Claims naming a status code, route, or WebSocket event: C1–C15 — each has a proof crossing the live NestJS HTTP/Socket.IO, Vitest RTL, or Cypress browser boundary

## Swept

Where each unwritten requirement landed. All nine, one line each, every time.

- validation: C3, C5, C7, C8 (strict `#rrggbb` hex, finite `[-5000, 5000]` coords, trimmed `1..300` text, `1..60` label, unknown-key rejection)
- failure modes: C2, C5, C8 (duplicate publish `409`, `150`-note / `300`-thread caps `409`, missing/archived endpoint `404`)
- idempotency: C2, C8 (unique `(campaign_id, clue_id)` and canonical undirected `(campaign_id, pair_key)`)
- authorization: C1, C2, C4, C6, C10 (GM/holder publish-remove, author/GM Post-it edit-delete, GM-only clear, spectator `401`, outsider `404`)
- concurrency: C3, C8, C11 (canonical `pair_key` unique index, `ON DELETE CASCADE`, snapshot resync instead of blind delta overwrite)
- data lifecycle: C10, C11 (campaign-persistent board across sessions, GM bulk clear, transactional revocation cascades keeping Post-its)
- dependency failure: n/a - reuses PostgreSQL, in-memory R2 test double, and in-process Socket.IO; transaction rollbacks suppress post-commit emits
- state transitions: C2, C10, C11, C12, C13 (closed modal <-> open modal, unread badge clearing, pin/link/cut/clear/revoke)
- observability: n/a - no new metrics or tracing requested; existing NestJS logging and `clue-board:updated` action events apply

## Handoff

Size, with the arithmetic, written after the checks exist and before any code.

Under the budget — single orchestrator implementation pass with Maestri `Prisma` (design), `Lupa` (audit), and `Escriba` (commits):

- S1 (`0017_interactive_clue_board.sql`, `schema.ts`, `clue-board.validation.ts`, `clue-board.dto.ts`, `clue-board.service.ts`, `clue-board.controller.ts` ~64 KB) = 64 KB (~16k)
- S2 (Post-it CRUD + auth/color validation ~44 KB) = 44 KB (~11k)
- S3 (Connection CRUD + clear + cascade verification ~48 KB) = 48 KB (~12k)
- S4 (Modal CSS + 6 focused play-board components + hook/page/i18n/tests ~112 KB) = 112 KB (~28k)
- Total: ~67k tokens, comfortably under the 150k budget
