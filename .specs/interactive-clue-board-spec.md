# LoreForge — Interactive Modal `Clue Board` (*Quadro de Investigação / Lousa*) Spec

## Problem Statement

LoreForge's current `Clue Board` inside the live `Play Session` workspace is not an actual investigation board: it renders as a cramped vertical list tucked into a corner panel of the session grid, where published `Campaign Clues` appear only as stacked rows with "read" and "remove" buttons.

During investigative paranormal horror sessions, players and the `Campaign GM` cannot experience the table's central investigation ritual:

- There is no shared visual chalkboard/corkboard space where every participant in the session can open the board and see `Campaign Clues` physically pinned across a 2D surface.
- Players cannot stick quick Post-it annotations onto the board to record theories, timestamps, suspects, or open questions alongside pinned evidence.
- Players cannot tie investigation threads between clues and notes to map relationships visually, nor color-code threads, thread labels, and Post-it notes (for instance, by paranormal element, suspect faction, or urgency).
- Because the board lives inside a tiny side panel, long lists of discovered clues become hard to scan, and there is no ambient indicator at the top of the `Play Session` alerting participants when a teammate adds a new clue, note, or connection while they are focused on combat or dice rolls.

## Solution

Transform the campaign `Clue Board` into a **campaign-persistent, real-time collaborative Investigation Chalkboard Modal (*Lousa / Quadro de Investigação*)** aligned with LoreForge's approved *Quadro de Investigação (Mesa de Evidências)* aesthetic (`AD-007`):

1. **Prominent Session Entry & Live Activity Indicator**: Replace the cramped corner list in the `Play Session` workspace with a prominent header button displaying live counts of pinned `Campaign Clues` and Post-its (plus a subtle unread-update highlight whenever remote changes arrive while the viewer's modal is closed), paired with a compact summary/quick-launch card in the tabletop grid and preserved 1-click "pin to board" shortcuts inside `Campaign Inventory`. Navigating with `?tab=clue-board` (such as from the Campaign Hub) automatically opens the board modal.
2. **Near-Fullscreen Expandable Chalkboard Canvas (Zero New Dependencies)**: Open the `Clue Board` inside an accessible native `<dialog>` modal occupying near-fullscreen viewport space, framed as a dark charred-wood and metal-bracketed investigation board. Implement a lightweight, GPU-accelerated HTML + SVG 2D canvas supporting smooth 60fps card dragging, background drag-to-pan, `+` / `-` and wheel/pinch zoom, and a one-click **"Enquadrar tudo"** (*Fit All*) camera control.
3. **Physical Pinned Clue Previews & Full Reader**: Render each published `Image Clue` as a pinned photo/polaroid card with its private authenticated thumbnail and `Clue Title`, and each `Text Clue` as a pinned paper clipping showing its `Clue Title`, `Clue Style` stamp, and a 3–4 line plain-text excerpt. Clicking **"Inspecionar"** (or double-clicking a card) opens the full `Clue Style` document or high-resolution private image/transcription reader overlay without cluttering the canvas.
4. **Collaborative Post-its, Yarn Connections & Total Color Control**: Allow any `Campaign Player` or the `Campaign GM` to create Post-it notes (concise plain text up to 300 characters with discreet author attribution), drag any pinned clue or Post-it to new `(x, y)` coordinates, and connect any two board items (`Campaign Clue ↔ Campaign Clue`, `Campaign Clue ↔ Post-it`, or `Post-it ↔ Post-it`) with curved SVG threads pulled directly from item pushpins (with optional short thread labels). Provide full `#RRGGBB` color pickers paired with quick paranormal palette swatches for **Post-it paper color**, **Post-it text color**, **thread color**, and **thread label text color**.
5. **Authoritative Real-Time Sync, Granular Permissions & Safe Revocation Cascades**: Persist the entire board state (clue positions, Post-its, threads, labels, and custom colors) at the campaign level across sessions, broadcast every mutation live over Socket.IO, restrict Post-it text/style edits and deletion to the Post-it author or `Campaign GM`, preserve `Clue Grant` publishing authorization and GM secrecy, give the `Campaign GM` an optional confirmed board-notes/threads reset action, and ensure that unpinning or revoking a `Campaign Clue` transactionally cuts only threads attached to that clue while keeping all Post-its intact.

## User Stories

### Entry Points, Tabletop Presence & Persistence

1. As a `Campaign Player` or `Campaign GM` in the `Play Session` workspace, I want a prominent button in the session header to open the `Clue Board` modal, so that anyone at the table can pull up the investigation chalkboard with one click at any moment.
2. As a `Campaign Player` or `Campaign GM`, I want the header `Clue Board` button to display live counts of pinned `Campaign Clues` and Post-its, so that I always know how much evidence is on the board even while the modal is closed.
3. As a `Campaign Player` or `Campaign GM`, I want the header `Clue Board` button to show a subtle visual unread highlight whenever another participant pins/removes a clue, adds/edits a Post-it, moves items, or changes a thread while my modal is closed—clearing automatically once I open the modal—so that I notice collaborative discoveries without intrusive popups.
4. As a `Campaign Player` or `Campaign GM`, I want the former corner list panel in the `Play Session` grid to become a compact summary and quick-launch card for the `Clue Board` modal, so that the main tabletop screen stays clean for the session feed, character sheet, and encounter tracker.
5. As a `Campaign Player` or `Campaign GM` clicking "Abrir Quadro de Pistas" from the Campaign Hub (or loading the play workspace with `?tab=clue-board`), I want the `Clue Board` modal to open automatically upon arrival, so that deep links take me straight into the chalkboard.
6. As a `Campaign Player` or `Campaign GM`, I want all pinned `Campaign Clues`, `(x, y)` coordinates, Post-its, threads, labels, and custom colors to persist on the campaign across ended and newly started `Play Sessions` (and remain usable even when no `Play Session` is currently active), so that a multi-session investigation builds continuously over the entire campaign.

### Modal Chalkboard Canvas, Pan & Zoom

7. As a `Campaign Player` or `Campaign GM`, I want the `Clue Board` modal to open in a near-fullscreen native modal dialog styled after LoreForge's dark framed investigation board (charcoal chalkboard surface, dark wood/iron frame, metallic corner brackets, subtle atmospheric lighting, and tactile pushpins), so that investigating feels like standing in front of an actual paranormal case board.
8. As a `Campaign Player` or `Campaign GM`, I want to close the `Clue Board` modal via a clear close button or the `Escape` key without losing my session connection, feed state, or encounter state underneath, so that switching between combat/rolls and investigation is effortless.
9. As a `Campaign Player` or `Campaign GM`, I want to pan across an expandable 2D chalkboard by dragging empty background space with mouse or touch, so that the group never runs out of room as clues and Post-its accumulate.
10. As a `Campaign Player` or `Campaign GM`, I want to zoom in and out of the chalkboard using on-screen `+` / `-` buttons as well as mouse wheel or touch pinch within comfortable bounds, so that I can inspect dense clusters or view the entire case map from afar.
11. As a `Campaign Player` or `Campaign GM`, I want an **"Enquadrar tudo"** (*Fit All*) button in the board toolbar that centers and scales my local camera to frame every pinned clue and Post-it currently on the board, so that I can immediately orient myself if items were placed far apart.
12. As a `Campaign Player` or `Campaign GM`, I want camera pan and zoom to remain local to my own viewport while item `(x, y)` positions on the board are shared globally, so that two players can inspect different corners of the same chalkboard simultaneously without hijacking each other's camera.

### Pinned `Campaign Clues` & Inspection

13. As a `Campaign Player` holding an active `Clue Grant` on my `Active Campaign Character`, I want to pin that `Campaign Clue` onto the `Clue Board` either from the `+ Colar Pista` toolbar menu inside the board modal or via the 1-click shortcut inside my `Campaign Inventory` panel, so that I can deliberately reveal my discovery to the rest of the party.
14. As a `Campaign GM`, I want to pin any non-archived `Campaign Clue` of the campaign onto the `Clue Board` (even without assigning a `Clue Grant` to a single character), so that I can place shared scene evidence directly onto the chalkboard.
15. As a `Campaign Player` or `Campaign GM`, I want a newly pinned `Campaign Clue` added from inside the modal to land near the center of my current viewport with automatic anti-overlap offsetting (and near the board origin with anti-overlap offsetting when published from outside the modal), so that cards never stack invisibly at the exact same pixel.
16. As a `Campaign Player` or `Campaign GM`, I want each pinned `Image Clue` on the chalkboard to render as a physical pinned photo/polaroid card displaying its private authenticated image preview and player-visible `Clue Title` (or generic Portuguese fallback), so that visual clues are recognizable at a glance on the board.
17. As a `Campaign Player` or `Campaign GM`, I want each pinned `Text Clue` on the chalkboard to render as a physical pinned paper clipping with pushpin/tape, its player-visible `Clue Title` (or fallback), its `Clue Style` stamp, and a 3–4 line plain-text excerpt derived from its authored content, so that players can scan text evidence directly on the board.
18. As a `Campaign Player` or `Campaign GM`, I want to click **"Inspecionar"** (or double-click) on any pinned `Campaign Clue` card to open its full reader overlay (`ClueDocument` rendered in its `Clue Style`, or `ClueImagePreview` with full image, `altText`, and optional `transcription`) above the chalkboard, so that long documents and fine details remain completely legible.
19. As a `Campaign Player` holding the active `Clue Grant` (or the original publisher / `Campaign GM`), I want to unpin a `Campaign Clue` from the `Clue Board`, while preventing other players who do not hold that clue's grant from removing it, so that clue custody rules remain respected.
20. As a `Campaign GM`, I want `GM Clue Label`, GM-private notes, and `Clue Custody Event` history to never be transmitted in `Clue Board` payloads or WebSocket events, so that secret GM metadata is never leaked to players.

### Collaborative Spatial Movement

21. As any `Campaign Player` or `Campaign GM`, I want to drag any pinned `Campaign Clue` or Post-it to a new `(x, y)` position on the chalkboard with immediate 60fps visual feedback and automatic server persistence on drop, so that the whole party can collaboratively cluster suspects, timelines, and locations together.
22. As a connected `Campaign Player` or `Campaign GM`, I want items moved by another participant to update to their new `(x, y)` coordinates in real time on my chalkboard, with attached SVG threads stretching smoothly to follow, so that everyone sees the exact same shared arrangement.

### Post-it Annotations & Authorship Rules

23. As any `Campaign Player` or `Campaign GM`, I want to click **`+ Novo Post-it`** in the board toolbar to stick a new Post-it note at the center of my current viewport and immediately type into it, so that capturing theories during dialogue is frictionless.
24. As a `Campaign Player` or `Campaign GM`, I want each Post-it to hold concise plain text (up to 300 characters) and display a discreet signature line indicating who wrote it (the author's name or *Mestre*), so that annotations remain readable and accountable at a glance.
25. As the author of a Post-it or the `Campaign GM`, I want to edit the text or colors of my Post-it or delete it from the chalkboard, so that I can refine or clean up my notes as the investigation evolves.
26. As a `Campaign Player` viewing a Post-it created by another player or the `Campaign GM`, I want to be able to move that Post-it on the board and connect threads to it, while being prevented (both in UI and by backend authorization) from editing its text/colors or deleting it, so that teammates cannot accidentally overwrite or erase each other's notes.

### Investigation Threads (*Fios*) & Labels

27. As any `Campaign Player` or `Campaign GM`, I want to create a curved investigation thread between any two board items—`Campaign Clue ↔ Campaign Clue`, `Campaign Clue ↔ Post-it`, or `Post-it ↔ Post-it`—either by dragging from an item's pushpin to another item or by clicking the origin pushpin and then clicking the destination item, so that linking works fluidly across mouse, touch, and keyboard.
28. As a `Campaign Player` or `Campaign GM`, I want the board to prevent connecting an item to itself or creating duplicate threads between the exact same pair of items, so that the graph stays clean and unambiguous.
29. As any `Campaign Player` or `Campaign GM`, I want to click an existing thread (or its midpoint badge/handle) to open a compact popover where I can add or edit an optional short label (up to 60 characters, such as `"mesmo símbolo"`, `"contradiz"`, or `"suspeito"`), change thread/label colors, or click **"Cortar fio"** to delete the connection, so that relationships between clues carry clear investigative meaning.

### Total Color Customization (Post-its, Text & Threads)

30. As a `Campaign Player` or `Campaign GM` creating or editing my Post-it, I want both quick paranormal palette swatches (aged amber, kraft paper, faded crimson, archive slate, chalk-on-dark) AND a free `#RRGGBB` color picker for the **Post-it paper background color** and for the **Post-it text color**, so that I have complete creative control over how notes are color-coded.
31. As any `Campaign Player` or `Campaign GM` creating or editing an investigation thread, I want both quick paranormal palette swatches (Blood crimson, Knowledge gold, Energy violet, Death ash, chalk white, emerald) AND a free `#RRGGBB` color picker for the **thread color** and for the **thread label text color**, so that different lines of inquiry stand out visually across the chalkboard.

### Cascades, GM Moderation, Accessibility & Security

32. As a `Campaign GM`, when I reclaim a `Clue Grant`, archive a `Campaign Clue`, or when a holding `Campaign Character` stops being `active` (or when an authorized user unpins a clue), I want the `Campaign Clue` and any threads connected to it to be removed from the `Clue Board` within the same database transaction while all Post-its remain intact on the board, so that revoked clues never leak without destroying player-written notes.
33. As a `Campaign GM`, I want an optional moderation control in the board toolbar—guarded by an explicit confirmation step—to clear all Post-its and threads (or clear threads only) without revoking any `Campaign Clues` or `Clue Grants`, so that I can reset a cluttered chalkboard between case arcs if the group asks.
34. As a user with `prefers-reduced-motion: reduce` enabled or navigating by keyboard, I want accessible controls to inspect clues, create/edit Post-its, connect/cut threads via pushpin click-to-link, pan/zoom via toolbar buttons, and bypass non-essential motion transitions while keeping WCAG AA chrome readability, so that the board remains usable for every player.
35. As a security-conscious `Campaign GM`, I want outsiders and anonymous `Spectator Access` visitors to be completely blocked (`404` anti-oracle / `401` / WebSocket rejection) from reading or mutating any `Clue Board` clues, Post-its, coordinates, images, or threads, and all user-supplied colors, coordinates, and strings strictly validated server-side, so that private campaign state and browser security can never be compromised.

## Implementation Decisions

### Architectural & Dependency Boundaries

- Preserve strict separation between the NestJS backend and the Next.js App Router frontend with zero shared code, communicating solely through REST/OpenAPI endpoints and the existing `/play-sessions` Socket.IO namespace.
- Introduce **zero new third-party frontend or backend packages**. Build the interactive chalkboard canvas natively in React using standard HTML elements, CSS 3D transforms (`translate3d` + `scale`), Pointer Events (`pointerdown` / `pointermove` / `pointerup` with `setPointerCapture`), and an overlaid `<svg>` layer rendering quadratic Bézier yarn curves anchored directly to item pushpin coordinates.
- Keep all runtime UI copy strictly in Brazilian Portuguese (`next-intl` message catalog) while keeping code, database columns, DTOs, and REST/WebSocket identifiers in English.

### Persistence & Domain Schema Evolution

- Evolve the campaign `Clue Board` persistence model from a flat entry list into a unified campaign-scoped board state consisting of three persisted collections:
  1. **Pinned Clue Entries** (extending existing clue board entries):
     - Retain `(id, campaignId, clueId, publishedByUserId, publishedByRole, grantCharacterId, publishedAt)` and unique `(campaignId, clueId)`.
     - Add integer or double-precision canvas coordinates `positionX` and `positionY` (defaulting deterministically when omitted) plus `updatedAt`.
  2. **Board Post-it Notes** (new campaign-scoped table):
     - Columns: `id` (UUID PK), `campaignId` (FK `campaigns.id` `ON DELETE CASCADE`), `authorUserId` (FK `users.id` `ON DELETE CASCADE`), `authorRole` (`'gm' | 'player'`), `text` (trimmed non-empty plain text, `1..300` chars), `paperColor` (`#RRGGBB`), `textColor` (`#RRGGBB`), `positionX`, `positionY`, `createdAt`, `updatedAt`.
  3. **Board Connections / Threads** (new campaign-scoped table):
     - Endpoints reference board nodes polymorphically via explicit typed columns or a normalized node reference (`sourceKind: 'clue' | 'note'`, `sourceClueId` nullable FK to `clue_board_entries.id` `ON DELETE CASCADE`, `sourceNoteId` nullable FK to board notes `id` `ON DELETE CASCADE`, and symmetrical `targetKind`, `targetClueId`, `targetNoteId` with `ON DELETE CASCADE`).
     - Enforce database check constraints ensuring each endpoint sets exactly the FK matching its kind (`clue` vs `note`), prohibiting self-connections (`source != target`), and canonicalizing undirected node pairs (ordered by `(kind, targetUuid)`) with a unique index per `campaignId` so duplicate threads between the same two items are impossible even under concurrent requests.
     - Store `label` (nullable trimmed plain text, `1..60` chars, or `null` when empty), `threadColor` (`#RRGGBB`), `labelTextColor` (`#RRGGBB`), `createdByUserId` (FK `users.id` `ON DELETE SET NULL`), `createdAt`, `updatedAt`.
- Because `sourceClueId` / `targetClueId` reference the campaign's pinned clue board entry row with `ON DELETE CASCADE`, every existing revocation path (manual unpin, `Clue Grant` reclaim, `Campaign Clue` archive, character leaving `active` status, or campaign deletion) automatically deletes all threads attached to that pinned clue inside the exact same transaction while leaving all Post-it rows untouched.

### Validation, Safety Bounds & Anti-Abuse Limits

- **Strict Hex Color Invariant**: Validate `paperColor`, `textColor`, `threadColor`, and `labelTextColor` on the backend against `/^#[0-9a-fA-F]{6}$/` (normalizing to lowercase `#rrggbb`). Reject named CSS colors, `rgb()`, `url()`, semicolons, or arbitrary style strings with `400 Bad Request` so inline color styles can never become a CSS injection vector.
- **Coordinate Bounds**: Clamp or validate `positionX` and `positionY` as finite numbers within `[-5000, 5000]` (rounded to integer pixels) to prevent NaN/Infinity corruption or off-galaxy coordinate griefing.
- **Per-Campaign Resource Caps**: Enforce reasonable upper bounds per campaign on creation (`150` Post-its maximum and `300` threads maximum per campaign, returning `409 Conflict` with a clear Portuguese error message when exceeded) alongside existing rate limiting.
- **Anti-Oracle Campaign Access**: Reuse the existing campaign membership check (`ownerUserId === userId` for `Campaign GM`, or row in `campaign_members` for `Campaign Player`; otherwise `404 Not Found` before any `403 Forbidden` role/authorship check). Reject `Spectator Access` tokens across all REST and WebSocket board surfaces.

### Authorization Matrix

| Operation | `Campaign GM` | `Campaign Player` (Grant Holder / Note Author) | Other `Campaign Player` in Campaign |
| --- | --- | --- | --- |
| Read board snapshot & private board clue images | Allowed | Allowed | Allowed |
| Pin (`publish`) `Campaign Clue` | Any active campaign clue | Only clue held via active `Clue Grant` on own `Active Campaign Character` | `403 Forbidden` |
| Unpin (`remove`) `Campaign Clue` | Any pinned clue | Own published clue or currently held active `Clue Grant` | `403 Forbidden` |
| Move (`positionX`, `positionY`) of any pinned clue or Post-it | Allowed | Allowed | Allowed |
| Create Post-it note | Allowed | Allowed | Allowed |
| Edit Post-it (`text`, `paperColor`, `textColor`) or Delete Post-it | Any Post-it | Own authored Post-it (`authorUserId === userId`) | `403 Forbidden` |
| Create, edit (`label`, `threadColor`, `labelTextColor`), or cut thread | Allowed | Allowed | Allowed |
| Bulk clear board Post-its / threads | Allowed | `403 Forbidden` | `403 Forbidden` |

### REST/OpenAPI & WebSocket Contracts

- **Unified Board Snapshot Shape** (decision-rich contract shape):

```ts
type HexColor = `#${string}`; // strictly /^#[0-9a-f]{6}$/
type BoardNodeRef =
  | { kind: 'clue'; id: string } // id = clueId
  | { kind: 'note'; id: string }; // id = noteId

interface ClueBoardClueNodeDto extends ClueBoardEntryDto {
  positionX: number;
  positionY: number;
}

interface ClueBoardNoteDto {
  id: string;
  authorUserId: string;
  authorName: string;
  authorRole: 'gm' | 'player';
  text: string;
  paperColor: HexColor;
  textColor: HexColor;
  positionX: number;
  positionY: number;
  createdAt: string;
  updatedAt: string;
}

interface ClueBoardConnectionDto {
  id: string;
  source: BoardNodeRef;
  target: BoardNodeRef;
  label: string | null;
  threadColor: HexColor;
  labelTextColor: HexColor;
  createdAt: string;
  updatedAt: string;
}

interface ClueBoardSnapshotDto {
  clues: ClueBoardClueNodeDto[];
  notes: ClueBoardNoteDto[];
  connections: ClueBoardConnectionDto[];
}
```

- **REST Endpoints under `/campaigns/:campaignId/clue-board`** (all documented in OpenAPI/Swagger):
  - Read full board snapshot (`clues`, `notes`, `connections`), keeping private `Image Clue` binary delivery on `GET /campaigns/:campaignId/clue-board/:clueId/image` with `ETag` / `If-None-Match` and `Cache-Control: private, no-cache`.
  - Pin `Campaign Clue` (`POST` accepting `{ clueId, positionX?, positionY? }`; if coordinates are omitted—such as when pinning from `Campaign Inventory`—compute a deterministic non-overlapping slot relative to existing board items) and update clue position (`PATCH` `:clueId/position` with `{ positionX, positionY }`) and unpin (`DELETE` `:clueId`).
  - Post-it CRUD: create (`POST` `notes` with `{ text, paperColor, textColor, positionX, positionY }`), update (`PATCH` `notes/:noteId` supporting author/GM `text`/`paperColor`/`textColor` edits and any-member `positionX`/`positionY` updates—enforcing `403` if a non-author player sends `text` or color fields), and delete (`DELETE` `notes/:noteId`).
  - Connection CRUD: create (`POST` `connections` with `{ source, target, label?, threadColor?, labelTextColor? }`, verifying both referenced nodes currently exist on the campaign's board), update (`PATCH` `connections/:connectionId` with `{ label?, threadColor?, labelTextColor? }`), and delete (`DELETE` `connections/:connectionId`).
  - GM moderation clear (`POST` `clear` or `DELETE` `notes` / `connections` scoped action accepting `{ scope: 'notes-and-connections' | 'connections-only' }`, strictly `Campaign GM` only).
- **Real-Time Broadcasts**:
  - Emit `clue-board:updated` to the campaign's Socket.IO room after every committed board mutation (pin, unpin, revocation cascade, position move, Post-it create/update/delete, connection create/update/delete, and GM clear), carrying `{ campaignId, action, actorUserId }` so connected clients resync the board snapshot (avoiding out-of-order delta drift while ignoring active local drag jitter) and trigger the subtle unread indicator on the session header button for viewers whose board modal is currently closed (excluding mutations initiated by the viewer themselves).

### Canvas UX, Visual Design & Accessibility

- **Session Workspace Integration**:
  - Add a primary **"Quadro de Investigação"** button to the `Play Session` header showing live counts (e.g., clues and notes) and an unread activity badge/pulse when remote `clue-board:updated` events arrive while the modal is closed.
  - Replace the long inline list in the `Play Session` board grid slot with a compact pinned-dossier summary card showing counts, recent pinned clue titles, and an **"Abrir Lousa"** trigger button.
  - When `?tab=clue-board` is present in the URL, initialize the board modal in the open state and sync URL query state cleanly on open/close.
- **Chalkboard Modal & Camera**:
  - Use a native `<dialog>` (`showModal()`) styled with the `AD-007` framed dark board surface (`#040405` / `#080709`, `#1d1718` frame, metallic corner brackets, subtle radial lamp glow, `overscroll-behavior: contain`).
  - Top toolbar inside the modal provides: **`+ Colar Pista`** (selector of available unpinned clues for the current viewer), **`+ Novo Post-it`**, zoom `-` / percentage / `+`, **"Enquadrar tudo"**, GM-only **"Limpar lousa"** (opening an inline confirmation prompt), and **"Fechar"**.
  - Dragging empty canvas pans `(panX, panY)`; dragging a card's body updates its local `(x, y)` optimistically at 60fps and persists via `PATCH` on `pointerup`.
- **Card & Thread Rendering**:
  - **Text Clue Card**: Pinned clipping card (~240–260px wide) with top red pushpin interactive anchor, `Clue Style` badge, `Clue Title`, 3–4 line plain-text excerpt extracted recursively from TipTap JSON nodes, **"Inspecionar"** button (plus double-click handler) opening the existing clue reader dialog layered cleanly above the board modal, and **"Retirar"** button when authorized.
  - **Image Clue Card**: Pinned polaroid/photo frame card displaying the authenticated image thumbnail (`loading="lazy"`), `Clue Title`, **"Inspecionar"** button (opening full image + `altText` + `transcription`), and **"Retirar"** button when authorized.
  - **Post-it Card**: Slightly tilted tactile note sheet (~210–230px wide) with top pushpin anchor, inline background `paperColor` and `textColor`, author footer, inline edit toggle + color pickers (swatches + `<input type="color">`) + delete button visible only to the note's author or `Campaign GM`.
  - **SVG Yarn Threads**: Quadratic Bézier curve with subtle gravity sag connecting the top-center pushpin coordinates of `source` and `target`, styled with `threadColor` stroke and drop shadow, an interactive hit-area path (`stroke-width >= 16px` transparent overlay for easy mouse/touch clicking), and an optional midpoint pill/tag displaying `label` in `labelTextColor` (or a small midpoint knot handle when unlabeled) that opens the thread edit/color/cut popover on click.
  - **Linking Interaction**: Clicking a card's pushpin enters "linking from `<node>`" mode (highlighting valid target cards and showing a live preview thread following the pointer, cancellable via `Escape` or clicking empty canvas) AND dragging directly from one pushpin onto another card completes the link on release—supporting mouse drag, touch tap-to-Tap, and keyboard `Enter`/`Space` navigation with one unified state machine.

## Testing Decisions

- **What makes a good test**: Test external, user- and client-observable behavior at the highest practical boundary—HTTP status codes, response DTO shapes, database transaction invariants, Socket.IO room deliveries, authorization rejections, rendered Brazilian Portuguese UI, keyboard/pointer interactions, and live browser flows—never internal helper names, private state structures, or CSS class trivia.
- **Testing Seams & Prior Art**:
  1. **Backend HTTP + Socket.IO E2E Seam** (extending the existing `Clue Board` NestJS E2E test suite booting the real application against a migrated PostgreSQL `_test` database with `supertest`, real `socket.io-client` recorders, and in-memory R2 storage):
     - Covers full snapshot retrieval (`clues`, `notes`, `connections`) with coordinates and private image streaming;
     - Covers clue pinning with explicit vs auto-assigned coordinates, position updates by any campaign member, and `GM Clue Label` / custody secrecy;
     - Covers Post-it creation by `Campaign GM` and `Campaign Players`, collaborative position moving by non-authors, `403` rejection when a non-author `Campaign Player` attempts to edit Post-it text/colors or delete another member's Post-it, and `Campaign GM` moderation override + bulk clear;
     - Covers thread creation across all three combinations (`clue ↔ clue`, `clue ↔ note`, `note ↔ note`), self-loop and duplicate-pair rejection, label and `#RRGGBB` color updates, invalid hex color / out-of-range coordinate `400` validation, and thread cutting;
     - Covers transactional revocation cascades (reclaiming a `Clue Grant`, archiving a `Campaign Clue`, or deactivating a holding character removes the pinned clue and its attached threads while preserving all Post-its) and real-time `clue-board:updated` Socket.IO broadcasts (plus outsider `404` and `Spectator Access` rejection).
  2. **Frontend Play Workspace & Chalkboard Modal Integration Seam** (extending the existing `Play Session` Vitest + React Testing Library integration suite, mocking only the `apiFetch` HTTP boundary and Socket.IO client factory):
     - Covers header button live counters, unread remote-update highlight while closed (clearing when opened), and automatic modal opening via `?tab=clue-board`;
     - Covers rendering `Text Clue` excerpts and `Image Clue` thumbnails inside the chalkboard modal and opening the full clue inspection reader;
     - Covers pinning a clue from the modal toolbar and from `Campaign Inventory`, dragging an item to persist new `(x, y)` coordinates on pointer release, zoom/`Enquadrar tudo` controls, creating/editing/coloring a Post-it (with edit/delete hidden for non-author players and shown for author/GM), linking two items via pushpin click/drag, editing thread label/colors, cutting a thread, and GM bulk-clear confirmation.
  3. **Critical Flow Cypress E2E Seam** (updating and extending the existing live tabletop Cypress E2E suite against live local `apps/api` and `apps/web`):
     - Verifies the end-to-end `Campaign GM` + `Campaign Player` investigation loop in Brazilian Portuguese: delivering a `Campaign Clue`, opening the Investigation Chalkboard Modal from the session header, pinning the clue, adding a custom-colored Post-it, linking the clue and Post-it with a custom-colored labeled thread, verifying the other participant sees the shared board state and full clue inspection in real time, and confirming session end.

## Out of Scope

- Freehand brush drawing or arbitrary pen strokes directly on the chalkboard surface.
- Uploading raw uncatalogued images directly onto the `Clue Board` bypassing the `Campaign Clue` / private R2 pipeline.
- Real-time multi-user cursor presence trails (`cursor x, y` streaming at 60Hz over WebSocket).
- Automatic graph auto-layout algorithms (force-directed / Dagre / hierarchical re-arrangement that would overwrite players' manual spatial organization).
- Exposing the `Clue Board` to anonymous visitors via `Spectator Access`.
- Introducing external canvas/graph libraries (such as React Flow or PixiJS) for the `Clue Board`.

## Further Notes

- Execution of this spec in the repository must follow LoreForge's mandatory workflow gates: specification planning and validation via `tlc-spec-lean` (`profile: light`, `budget: 150k`) and pre-commit deterministic verification plus code review via `the-judge`.
- Respect architectural decisions `AD-001` through `AD-010`, keeping existing `Clue Style` document reader CSS untouched (`AD-003`) so parchment and newspaper clues render identically when inspected from the chalkboard.
- Maintain strict compliance with the **Ordem Paranormal Community License v1.0** (generic permitted terminology only, zero official logos or copyrighted canon names, and visible unofficial disclaimer).
