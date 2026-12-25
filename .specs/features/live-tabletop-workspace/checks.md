# Live Tabletop Workspace checks

Profile: light
Plan: `.specs/features/live-tabletop-workspace/plan.md`

23 checks in 5 slices · 4 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Session Connection, Presence, Lifecycle & Reconnection · 5 files · 28 KB · ~7k

**C1** - `GET /api/play-session-token` returns `200` with `{ token }` and headers `Cache-Control: no-store` and `Vary: Cookie` when `lf_access` cookie is present, and returns `401` without a token when absent (AC 1)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run app/api/play-session-token/route.test.ts -t "returns access token with no-store headers"`

**C2** - Opening `/campaigns/[campaignId]/play` hydrates hub/session/feed/encounter/clue-board via `apiFetch`, connects via `createPlaySessionSocket` (zero `localStorage`/`sessionStorage` token writes), emits `session:join`, and renders online presence chips in `PlaySessionHeader` (AC 2)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "hydrates workspace and renders online presence"`

**C3** - Socket disconnect and reconnect displays a reconnecting notice in the centralized `aria-live="polite"` region, emits `session:join` again, and resyncs feed, encounter, campaign state, and `Clue Board` (AC 3)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "resyncs workspace state after reconnect"`

**C4** - `Campaign GM` starts an idle session via `POST /campaigns/:campaignId/play-sessions` and ends an active session after confirming inside a native `<dialog>`, preserving historical feed entries (AC 4)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "lets gm start and end session with confirmation dialog"`

**C5** - `Campaign Player` does not see GM start/end buttons; receiving `session:revoked` shows a `role="alert"` disconnection notice and stops automatic reconnection (AC 5)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "hides gm controls from player and handles revocation"`

**C6** - `CampaignLaunchpad` displays active/idle session stamp and links to `/campaigns/${campaign.id}/play` and `/campaigns/${campaign.id}/play?tab=clue-board` (AC 6)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/page.test.tsx" -t "links launchpad to live play session and clue board"`

### S2 - Session Feed, `/r` Commands, 1-Click Rolls & GM Secret Toggle · 2 files · 24 KB · ~6k

**C7** - Submitting `/r 2d8+4` sends `POST .../rolls` (`mode: "formula"`, `formula: "2d8+4"`), submitting plain text sends `POST .../chat`, and `400`/`409` responses render the Portuguese error inline via `role="alert"` (AC 7)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "submits formula roll command chat and surfaces errors"`

**C8** - `dice-roll` feed entries display actor name, timestamp, total, individual kept vs dropped dice, training bonus/flat modifier, critical stamp when `isCritical` is true, and damage breakdown when present (AC 8)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "renders kept dropped dice critical and damage details"`

**C9** - Loading older feed history calls `GET .../feed?beforeSequence=<cursor>` and prepends older entries without duplicating existing `sequence` numbers (AC 9)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "paginates older feed entries without duplicates"`

**C10** - `Rolagem secreta (GM)` toggle renders strictly for `viewerRole === "gm"`, sends `visibility: "gm-only"`, and renders a classified seal on `gm-only` feed entries; players never see the toggle (AC 10)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "restricts secret roll toggle to gm"`

**C11** - Incoming `session:feed-entry` WebSocket events append once in chronological order, deduplicating by `id`/`sequence` (AC 11)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "deduplicates realtime feed entries"`

### S3 - Live `Campaign State`, Rituals, Inventory & 1-Click Sheet Rolls · 2 files · 28 KB · ~7k

**C12** - Clicking attribute or skill buttons sends `POST .../rolls` with `mode: "attribute"` or `"skill"`, `characterId`, `bonusDice`, `penaltyDice`, and `flatModifier` (AC 12)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "triggers one click attribute and skill rolls"`

**C13** - Adjusting `PV`/`SAN`/`PE` or conditions calls `PATCH /characters/:characterId/campaign-state`, applies `campaign:state-updated` live updates, and shows high-contrast warnings when `current / max < 0.25` (or `0`) (AC 13)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "updates campaign state and flags resources below 25 percent"`

**C14** - Managing `Campaign Rituals` calls `PUT`/`DELETE /characters/:characterId/campaign-state/rituals/:slug`; granted clues in inventory can be opened in `PlayClueDialog` or published to the `Clue Board` (AC 14)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "manages rituals and granted inventory clues"`

**C15** - `Campaign GM` switches between attached active PCs and threat NPCs, sees GM-private notes, and delivers a `Campaign Clue` via `PUT .../custody` (`deliver`) (AC 15)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "lets gm switch sheets and deliver clues"`

### S4 - Encounter Tracker, Isolated Monster Instances & Player-Safe View · 1 file · 28 KB · ~7k

**C16** - `Campaign GM` starts/clears an encounter, adds PC/threat NPC/two independent Monster instances (`#1`, `#2`), rolls initiative, cycles turns (`next`/`previous`), updates HP/conditions/`isHpVisibleToPlayers`, and removes combatants (AC 16)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "lets gm manage encounter monster instances and turns"`

**C17** - Clicking a threat attack button triggers `POST .../encounter/combatants/:combatantId/attack` with `attackId` and chosen `visibility` (`table` or `gm-only`) (AC 17)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "rolls monster and npc attacks with visibility"`

**C18** - `Campaign Player` sees round, turn highlight, initiative order, conditions, and `Oculto` when `currentHp` is `null`, with zero GM mutation controls, `gmNotes`, `abilities`, `fearEnigma`, `resistances`, `vulnerabilities`, or `attacks` (AC 18)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "hides private threat fields and hidden hp for players"`

**C19** - Incoming `encounter:updated` events (including `null` when cleared) replace the rendered encounter state immediately (AC 19)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "updates encounter live from websocket events"`

### S5 - Live Clue Alerts, Private Text/Image Reader & Shared `Clue Board` · 3 files · 28 KB · ~7k

**C20** - Receiving `clue:granted` displays a dramatic arrival banner (no `gmLabel` or custody trail) with `Abrir pista`; receiving `clue:reclaimed` notifies the user, refreshes granted clues, and closes the reader if that clue is open (AC 20)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "shows clue arrival alert and handles reclaim"`

**C21** - `PlayClueDialog` and `GrantedClueReader` use native `<dialog>` (`showModal()`, `aria-labelledby`, `overscroll-behavior: contain`) and render both `Text Clues` (`ClueDocument`) and `Image Clues` (`ClueImagePreview` via authenticated private API URLs) (AC 21)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "opens text and private image clues in native dialog"`

**C22** - `PlayClueBoardPanel` lists published clues without `gmLabel`/`privateNotes`/custody trail, lets GM or active grant holder call `POST`/`DELETE /campaigns/:campaignId/clue-board*`, and syncs on `clue-board:updated` (AC 22)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "publishes removes and syncs shared clue board"`

**C23** - Mobile view provides keyboard-accessible tabbed navigation (`Feed`, `Ficha`, `Combate`, `Quadro`) respecting `aria-pressed`, `?tab=clue-board` initial selection, `:focus-visible`, `prefers-reduced-motion`, and `AD-007` investigation board styling (AC 23)
Proof: `Set-Location apps/web; rtk proxy corepack.cmd pnpm@11.8.0 exec vitest run "app/(protected)/campaigns/[campaignId]/play/page.test.tsx" -t "switches mobile tabs and applies initial tab query"`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /api/play-session-token` statuses (2) | `200` C1 · `401` C1 | - |
| `PAGE /campaigns/[campaignId]/play` statuses (3) | `200` C2 · `401` C5 · `404` C2 | - |
| `PAGE /campaigns/[campaignId]` statuses (3) | `200` C6 · `401` C6 · `404` C6 | - |
| `PAGE /characters/[characterId]/clues/[clueId]` statuses (2) | `200` C21 · `404` C21 | - |
| `WS /play-sessions` outcomes (3) | `101` C2 · `401` C5 · `404` C5 | - |
| Socket events handled (10) | `session:started` C4 · `session:ended` C4 · `session:presence` C2 · `session:feed-entry` C11 · `campaign:state-updated` C13 · `encounter:updated` C19 · `clue:granted` C20 · `clue:reclaimed` C20 · `clue-board:updated` C22 · `session:revoked` C5 | - |
| Mobile workspace tabs (4) | `feed` C23 · `sheet` C23 · `encounter` C23 · `clue-board` C23 | - |
| Clue kinds rendered in reader (2) | `text` C21 · `image` C21 | - |
| `Landing` one-way doors (4) | door 1 C1, C2, C3 · door 2 C2, C23 · door 3 C20, C21 · door 4 C6 | - |

- All claims in C1–C23 execute against real React components / route handlers in Vitest + RTL with only `apiFetch` and `createPlaySessionSocket` mocked.

## Swept

Where each unwritten requirement landed. All nine, one line each, every time.

- validation: C7 (inline `role="alert"` surfacing `400`/`409` Portuguese API errors from `/r` and chat)
- failure modes: C3, C5, C7 (reconnect recovery notice, `session:revoked` alert stopping reconnect loop, inline API errors)
- idempotency: C9, C11 (`beforeSequence` pagination and `session:feed-entry` deduplication by `id`/`sequence`)
- authorization: C1, C5, C10, C15, C18, C22 (`no-store` cookie bridge, GM-only controls hidden from players, `gm-only` toggle restricted to GM, hidden HP and private fields omitted for players, no `gmLabel` on board/alerts)
- concurrency: C3, C11, C19 (full resync after reconnect, dedup on concurrent WS + HTTP response, authoritative `encounter:updated` replacement)
- data lifecycle: C4, C14, C20 (ended session preserves feed, clue reclaim closes open reader and refreshes inventory)
- dependency failure: C3, C5 (socket disconnect notice, token fetch `401` handling without Web Storage persistence)
- state transitions: C4, C13, C19, C23 (idle <-> active <-> ended session, normal -> low/critical `< 25%` resource alert, encounter active <-> null, mobile tab switching)
- observability: C3, C5 (centralized `aria-live="polite"` status region and `role="alert"` errors)

## Handoff

Size, with the arithmetic, written after the checks exist and before any code.

Under the budget — one builder (`Bigorna`), no ask:

- S1 (`route.ts` + `api-url.ts` + `play-session-socket.ts` + `play-session-header.tsx` + `campaign-launchpad.tsx` ~28 KB) = 28 KB (~7k)
- S2 (`play-feed-panel.tsx` + `use-play-session.ts` dice/feed logic ~24 KB) = 24 KB (~6k)
- S3 (`play-sheet-panel.tsx` + `play-workspace-types.ts` ~28 KB) = 28 KB (~7k)
- S4 (`play-encounter-panel.tsx` ~28 KB) = 28 KB (~7k)
- S5 (`play-clue-board-panel.tsx` + `play-clue-dialog.tsx` + `granted-clue-reader.tsx` ~28 KB) = 28 KB (~7k)
- Tests (`route.test.ts` + `play/page.test.tsx` + hub `page.test.tsx` ~36 KB) = 36 KB (~9k)
- Total: ~43k tokens, well under the 150k budget — single builder (`Bigorna`) on the Maestri canvas
