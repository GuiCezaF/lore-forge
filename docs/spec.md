# LoreForge — Play Session, Editors & Occult Tabloid Overhaul Spec

## Problem Statement

LoreForge already supports authentication, campaign membership via `Player Invitation`, authoritative `Campaign Character` sheets (base Ordem Paranormal RPG 1.3 `Ruleset Version`), staged `Character Edit Draft` workflows, `NPC Sheets`, `Campaign Inventory`, `Campaign Rituals`, private `Text Clues` and `Image Clues` with `Clue Grant` custody history, and `Spectator Access`.

However, a table cannot yet actually play a session inside LoreForge, and parts of the preparation flow remain unfinished:

- There is no live `Play Session` workspace or real-time synchronization. Active sheets rely on polling, and there is no authoritative dice roller, no session chat or roll log, no encounter or initiative tracker, no live clue delivery alerts, and no shared `Clue Board`.
- Monsters must currently be created and edited through a generic form requiring a raw JSON blob, which is error-prone and unusable during session preparation or live play.
- `NPC Sheet` creation is incomplete on the web side, and campaign administration lacks a single Campaign Hub uniting session entry, clues, members, invitations, attached characters, NPCs, and `Spectator Access`.
- The current visual identity uses a generic dark slate theme rather than a darker, sensationalist occult tabloid and confidential dossier aesthetic suited to investigative paranormal horror.

## Solution

Deliver the complete end-to-end LoreForge tabletop experience across three pillars:

1. **Theater-of-the-Mind Live `Play Session`**: A real-time WebSocket room per campaign where the `Campaign GM` and up to nine `Campaign Players` play together with synchronized `Campaign State` (`PV`, `SAN`, `PE`, conditions, temporary effects, and `Campaign Rituals`), an authoritative Ordem Paranormal RPG 1.3 dice engine (1-click attribute, skill, and attack rolls, free `/r` formulas, secret `Campaign GM` rolls, and a persisted chronological feed), an encounter and initiative tracker supporting `Active Campaign Characters`, threat `NPC Sheets`, and multiple isolated Monster instances with per-instance HP/conditions and 1-click attack rolls, live `Campaign Clue` delivery alerts, and a shared `Clue Board`.
2. **Structured Editors & Campaign Hub**: A structured Monster / Threat editor eliminating raw JSON, completed `NPC Sheet` creation and editing flows, polished `Campaign Character` creation and `Character Edit Draft` conflict resolution, and a dedicated Campaign Hub tying together `Play Session` entry, `Campaign Clues`, `Clue Board`, members, `Player Invitations`, attached PCs/NPCs, and `Spectator Access`.
3. **Visual Overhaul (*Quadro de Investigação / Mesa de Evidências*)**: Full restyling across every route built on a dark paranormal investigation board aesthetic (charred-wood/iron framed pitch-black board, subtle bloodstains and overhead lamp atmosphere, red yarn thread connections, stationary pinned papers/dossiers acting as tactile controls with pushpins, masking tape, edge-lift hover physics, and paper-tear route transitions respecting `prefers-reduced-motion`), paired with high-contrast dossier typography, blood-crimson accents, hazard amber alerts, and `CONFIDENCIAL` / `CLASSIFICADO` stamps, while preserving the mandatory Ordem Paranormal Community License v1.0 notice and Brazilian Portuguese runtime UI.

## User Stories

### Live `Play Session` & Presence

1. As a `Campaign GM`, I want to start a `Play Session` for my campaign, so that my `Campaign Players` can join a shared live tabletop room.
2. As a `Campaign GM`, I want to end an active `Play Session`, so that the table closes cleanly while preserving its historical roll and event feed.
3. As a `Campaign GM`, I want only one active `Play Session` to exist per campaign at a time, so that players never fragment across duplicate rooms.
4. As a `Campaign Player`, I want to join my campaign's active `Play Session` and see who else is currently connected, so that I know the table is ready to play.
5. As a `Campaign Player`, I want the `Play Session` to support at least four simultaneous players (and up to all nine `Campaign Players` plus the `Campaign GM`) without losing updates, so that a full table can play smoothly.
6. As a `Campaign Player` or `Campaign GM`, I want automatic reconnection recovery that reloads missed feed entries, current combat state, resources, and `Clue Board` state after a temporary disconnect, so that network drops do not break the session.
7. As a `Campaign GM`, I want users who are removed from the campaign or lose valid authentication to be disconnected immediately from the `Play Session`, so that private campaign data remains protected.
8. As an anonymous visitor using `Spectator Access`, I want to be blocked from joining private `Play Session` rooms or reading session feeds, characters, clues, or dice rolls, so that the `Published Campaign Content` boundary is never breached.

### Authoritative Dice Engine & Session Feed

9. As a `Campaign Player`, I want to trigger a 1-click attribute check from my `Active Campaign Character` sheet, so that I can roll quickly during play without typing formulas.
10. As a `Campaign Player`, I want to trigger a 1-click skill check from my `Active Campaign Character` sheet that resolves my attribute dice pool, training bonus (`+0`, `+5`, `+10`, or `+15`), and any situational modifier in Ordem Paranormal RPG 1.3 rules, so that every check is mechanically accurate.
11. As a `Campaign Player` or `Campaign GM`, I want an effective attribute of `1` or higher to roll that many `d20`s and keep the highest result, and an effective attribute of `0` or lower to roll `2 + |attribute|` `d20`s and keep the lowest result, so that base ruleset advantage and disadvantage are always enforced by the server.
12. As a `Campaign Player`, I want to apply temporary bonus or penalty dice and flat modifiers to a roll before submitting it, so that conditions and equipment effects can be accounted for during play.
13. As a `Campaign Player` or `Campaign GM`, I want to roll free dice formulas such as `/r 2d8+4` or `/r 1d100` from the session command bar, so that damage, sanity loss, rituals, and ad-hoc checks stay inside the tabletop log.
14. As a `Campaign Player` or `Campaign GM`, I want malformed, oversized, or dangerous dice expressions to be rejected with a clear Portuguese error message, so that invalid input cannot crash or abuse the server.
15. As a `Campaign GM`, I want a secret roll toggle so that my dice rolls are persisted and visible exclusively to me and never transmitted to `Campaign Players`, so that hidden checks remain confidential.
16. As a `Campaign Player` or `Campaign GM`, I want to send plain text chat messages into the `Play Session` feed, so that table dialogue and action declarations stay recorded alongside rolls and events.
17. As a `Campaign Player` or `Campaign GM`, I want the session feed to display every individual die result, which die was kept or dropped, the applied bonus/modifier, the final total, the actor name, and the timestamp in chronological order, so that every outcome is transparent and auditable.
18. As a `Campaign Player` or `Campaign GM`, I want the session feed to persist across page reloads and ended sessions with pagination, so that the group can review past events and rolls.

### Real-Time `Campaign State`

19. As a `Campaign Player`, I want to adjust my `Active Campaign Character`'s current `PV`, `SAN`, and `PE` inside the `Play Session` with server-side clamping to calculated maxima, so that damage, healing, sanity loss, and effort spending update immediately.
20. As a `Campaign Player` or `Campaign GM`, I want changes to `PV`, `SAN`, `PE`, conditions, and temporary effects to broadcast in real time to authorized participants in the `Play Session`, so that the table always sees current status without polling.
21. As a `Campaign Player` or `Campaign GM`, I want low resources (below 25% of maximum) to trigger clear high-contrast warning visuals on the live tracker, so that critical danger stands out instantly.
22. As a `Campaign Player`, I want to view and manage my `Campaign Rituals` during the `Play Session`, so that I can reference my learned rituals without leaving the table.
23. As a `Campaign GM`, I want to inspect every `Active Campaign Character`'s `Campaign State`, `Campaign Rituals`, and `Campaign Inventory`, while keeping GM-private notes invisible to `Campaign Players`, so that I can run the game smoothly without leaking secrets.
24. As a `Campaign GM`, I want to control threat `NPC Sheet` live resources (`PV`, `SAN`, `PE`, conditions) inside the `Play Session`, so that NPC allies and antagonists stay synchronized during scenes.

### Encounters, Initiative & Monster Instances

25. As a `Campaign GM`, I want to start, manage, and clear an encounter inside an active `Play Session`, so that structured combat flows inside the same tabletop workspace.
26. As a `Campaign GM`, I want to add `Active Campaign Characters`, attached threat `NPC Sheets`, and Monsters from my accessible catalog or campaign catalog into the encounter, so that I can assemble fights in seconds.
27. As a `Campaign GM`, I want to add multiple independent instances of the same Monster template (for example, `#1`, `#2`, `#3`), each with its own current HP, conditions, and initiative score, so that damaging one creature never mutates another instance or the original Monster template.
28. As a `Campaign GM`, I want combatant initiative values to be rolled authoritatively or edited manually and kept sorted in descending order with clear turn and round counters, so that turn order is effortless to track.
29. As a `Campaign GM`, I want buttons to advance to the next turn, step back if needed, and increment rounds automatically when cycling past the last combatant, so that combat pacing stays fast.
30. As a `Campaign GM`, I want to trigger 1-click attack and damage rolls directly from a Monster instance or threat `NPC Sheet` inside the encounter tracker, optionally as a secret roll, so that I do not have to switch tabs during combat.
31. As a `Campaign GM`, I want to apply damage, healing, and conditions to a Monster instance or remove defeated combatants from the encounter, so that enemy tracking remains accurate.
32. As a `Campaign Player`, I want to see the active turn, round number, participant initiative order, and player-visible combatant statuses without seeing hidden GM-only notes, exact monster HP pools when hidden, or unrevealed threat abilities, so that tension and mystery stay intact.

### Live `Campaign Clues` & Shared `Clue Board`

33. As a `Campaign Player`, I want to receive a dramatic real-time alert in the `Play Session` whenever the `Campaign GM` delivers or transfers a `Campaign Clue` to my `Active Campaign Character`, so that revelations land immediately during play.
34. As a `Campaign Player`, I want to open a granted `Text Clue` (rendered with its `Clue Style`) or `Image Clue` (served privately through authorized API delivery with its accessible description and optional transcription) directly from the `Play Session` or my `Campaign Inventory`, so that I can investigate without leaving the table.
35. As a `Campaign Player`, I want to publish a `Campaign Clue` held via my active `Clue Grant` onto the campaign's shared `Clue Board` and later remove it, so that I can deliberately share discoveries with other `Campaign Players`.
36. As a `Campaign GM`, I want to publish or remove any active `Campaign Clue` on the `Clue Board` and see updates reflected in real time for every connected participant, so that I can spotlight key findings when appropriate.
37. As a `Campaign GM`, I want any `Clue Board` publication for a `Campaign Clue` to be automatically removed whenever its `Clue Grant` is reclaimed, the clue is archived, or the holding character stops being active, so that revoked clues never leak on the board.
38. As a `Campaign GM`, I want `GM Clue Label` and `Clue Custody Event` records to remain strictly private and never appear in player alerts or on the `Clue Board`, so that secret labels and custody trails are never exposed.

### Structured Monster Editor, Sheets & Campaign Hub

39. As a `Campaign GM`, I want to create, edit, validate, and clone user-scoped and campaign-scoped Monsters using a structured Ordem Paranormal RPG 1.3 form (VD, element, creature type, size, attributes, HP/bloodied, defense, resistances, vulnerabilities, movement, senses, disturbing presence, skills, rollable attacks, abilities, and fear enigma) instead of raw JSON, so that I can prepare threats reliably and accurately.
40. As a `Campaign GM`, I want legacy Monsters whose structured data field is empty or partial to open safely in the structured editor with sensible defaults and clear validation feedback, so that existing records remain usable.
41. As a `Campaign GM`, I want a complete `NPC Sheet` creation and editing flow (both narrative and threat modes) accessible from the Campaign Hub and NPC management pages, so that I can prepare allies and antagonists cleanly without hitting stub pages.
42. As a `Campaign Player`, I want a cohesive, validated `Campaign Character` creation flow and clear `Character Edit Draft` conflict feedback when changing NEX, attributes, skills, or powers, so that my `Permanent Sheet Data` always stays valid under Ordem Paranormal RPG 1.3 rules.
43. As a `Campaign GM` or `Campaign Player`, I want a dedicated Campaign Hub page per campaign uniting quick entry to the `Play Session`, `Campaign Clues`, `Clue Board`, members, `Player Invitations`, attached PCs/NPCs, and `Spectator Access`, so that I do not have to hunt through a single overcrowded campaigns list page.

### Visual Identity (*Quadro de Investigação / Mesa de Evidências*)

44. As any LoreForge user, I want every screen (Landing, Home, Campaign Hub, Live `Play Session`, Characters, NPCs, Monsters, Clues, Items, Profile, Not Found, and `Spectator Access`) to share a cohesive dark paranormal investigation board visual system—framed charcoal/black board surfaces, pinned paper/dossier controls with pushpins and masking tape, red connection threads, tactile lifted-paper hover feedback, and paper-tear transitions where appropriate—so that the entire app feels atmospheric and consistent.
45. As a mobile or desktop user, I want the live `Play Session` and all editors to remain responsive and readable at WCAG AA contrast standards, with clear focus states and reduced-motion support, so that the sensationalist aesthetic never sacrifices usability.
46. As a user visiting public or authenticated screens, I want the interface strictly in Brazilian Portuguese and displaying the required Ordem Paranormal Community License v1.0 notice and unofficial disclaimer, so that the project remains compliant and consistent.

## Implementation Decisions

### Application & Communication Boundaries

- Keep the two applications strictly independent with zero shared source code: NestJS + Drizzle ORM + PostgreSQL + Cloudflare R2 on the backend, and Next.js App Router + Tailwind CSS v4 + TipTap on the frontend.
- Communicate exclusively through REST/OpenAPI contracts and Socket.IO WebSockets. The backend remains the sole authority for rules, dice randomness, permissions, clamping, persistence, and room membership.
- Preserve existing architectural invariants: single `Campaign GM` (owner) per campaign, maximum nine `Campaign Players` via `Player Invitation`, immutable base Ordem Paranormal RPG 1.3 `Ruleset Version`, Brazilian Portuguese runtime UI with English code/contracts, and private `Image Clue` delivery exclusively through authenticated API routes over private R2 storage (never public or presigned URLs).

### `Play Session` & Persisted Feed Model

- A campaign can have at most one `Play Session` in `active` status at any time (enforced at the database level via partial unique constraint); ended sessions remain stored with `ended` status and timestamps for history.
- Session feed entries are append-only persisted records linked to a `Play Session`, categorized by kind (`chat`, `dice-roll`, `clue-event`, `combat-event`), storing structured JSON payloads, actor references, timestamps, and `visibility: 'table' | 'gm-only'`.
- Server queries and WebSocket broadcasts filter `gm-only` entries strictly to the `Campaign GM`. `Campaign Players` can never read or subscribe to `gm-only` records even by guessing entry identifiers.

### Authoritative Ordem Paranormal RPG 1.3 Dice Engine

- Use server-side CSPRNG (`crypto.randomInt`) wrapped behind an injectable randomness provider so unit tests can run deterministically.
- Attribute/skill pool resolution follows base Ordem Paranormal RPG 1.3:
  - Let `A = baseAttribute + bonusDice - penaltyDice`.
  - If `A >= 1`, roll `A` dice of `d20` and select `max(results)`.
  - If `A <= 0`, roll `2 + Math.abs(A)` dice of `d20` and select `min(results)`.
  - Add training bonus (`0` untrained, `5` trained, `10` veteran, `15` expert) and flat situational modifier.
- Free formula rolling (`/r <expr>`) uses a strict bounded recursive-descent parser supporting additive/subtractive terms of integers and `NdS` dice groups with hard safety limits (`1 <= N <= 100`, `2 <= S <= 1000`, maximum total dice terms per request) and zero dynamic code evaluation (`eval`/`Function` forbidden).
- Both 1-click sheet/attack rolls and free formula rolls persist a `dice-roll` entry in the `Play Session` feed and emit the filtered event over WebSocket.

### Encounters, Combatants & Monster Instance Isolation

- An encounter state belongs to an active `Play Session` and tracks `round`, `activeCombatantId`, and an ordered list of combatants.
- Each combatant references one of three sources:
  - `pc` (linked to an `Active Campaign Character` for live resource projection);
  - `npc` (linked to an attached threat `NPC Sheet`);
  - `monster-instance` (an isolated JSONB snapshot created from a Monster template at spawn time, carrying an instance label such as `#1`/`#2`, `currentHp`, `maxHp`, `defense`, `conditions`, `isHpVisibleToPlayers`, and copied rollable `attacks`).
- Mutating a `monster-instance` (HP, conditions, label, or removal) never modifies the source Monster catalog record or sibling instances spawned from the same template.
- Combatants are sorted by initiative descending with deterministic tie-breaking (highest agility/dexterity or insertion order) and manual GM override support. Advancing past the last combatant wraps to the first and increments `round`.
- Player-facing encounter projections strip GM-only notes, unrevealed monster abilities, and hidden HP values when `isHpVisibleToPlayers` is false.

### `Clue Board` Consistency & Live Clue Events

- A `Clue Board` publication is unique per `(campaignId, clueId)` and references the active `Clue Grant` that authorized it.
- Authorization rules:
  - Only the owner of the `Active Campaign Character` holding the active `Clue Grant`, or the `Campaign GM`, may publish a clue to the `Clue Board`.
  - Only that same owner or the `Campaign GM` may remove their publication.
  - `Campaign Clue` payloads exposed via the `Clue Board` omit `GM Clue Label`, `Clue Custody Event` history, and GM-private notes.
- Invariant enforcement: within the same database transaction as reclaiming a `Clue Grant`, archiving a `Campaign Clue`, or changing a holding character out of `active` status, delete any corresponding `Clue Board` publication and subsequently broadcast a board-removal event to the campaign's `Play Session` room.
- Delivering or transferring a `Clue Grant` persists a `clue-event` record (respecting clue privacy so other players do not see private clue contents unless published to the `Clue Board`) and emits a targeted real-time alert to the recipient player's socket(s) and the `Campaign GM`.

### Structured Monster Threat Data Shape

Decision-rich shape stored inside the Monster JSONB `data` column and strictly validated on create/update/clone (with safe normalization when loading legacy `{}` objects):

```ts
type ParanormalElement =
  | 'blood'
  | 'death'
  | 'knowledge'
  | 'energy'
  | 'fear'
  | 'mundane';

interface MonsterThreatData {
  vd: number;
  element: ParanormalElement;
  creatureType: string;
  size: 'tiny' | 'small' | 'medium' | 'large' | 'huge' | 'colossal';
  defense: number;
  hp: {
    max: number;
    bloodied: number;
  };
  presenceDisturbance: {
    dt: number;
    damageFormula: string;
    immunityNex: number | null;
  } | null;
  senses: string;
  movement: string;
  resistances: string;
  vulnerabilities: string;
  attributes: {
    agility: number;
    strength: number;
    intellect: number;
    presence: number;
    vigor: number;
  };
  skills: Array<{
    slug: string;
    bonus: number;
  }>;
  attacks: Array<{
    id: string;
    name: string;
    attackAttribute: 'agility' | 'strength' | 'intellect' | 'presence' | 'vigor';
    attackBonus: number;
    damageFormula: string;
    criticalRange: number;
    criticalMultiplier: number;
    damageType: string;
    notes: string;
  }>;
  abilities: Array<{
    id: string;
    name: string;
    actionType: 'passive' | 'free' | 'standard' | 'movement' | 'reaction' | 'full';
    description: string;
  }>;
  fearEnigma: string | null;
}
```

System-scoped Monsters remain immutable; modifying one requires cloning to `user` or `campaign` scope. Campaign-scoped Monsters can only be created, updated, or deleted by the `Campaign GM`.

### WebSocket Authentication & Room Isolation

- Integrate NestJS WebSocket Gateway backed by Socket.IO under a dedicated session namespace.
- Authenticate every socket handshake using the existing session cookie / JWT verification service (reusing access-token revocation checks). Reject unauthenticated handshakes and `Spectator Access` tokens immediately.
- On room join, verify the authenticated user is either the `Campaign GM` (campaign owner) or an active `Campaign Player`. Place the `Campaign GM` in an additional GM-only sub-room for secret rolls, GM notes, and private encounter projections, and each user in a user-scoped sub-room for targeted private clue alerts.
- Broadcast changes to `Campaign State`, `Play Session` lifecycle, encounter/initiative, dice/chat feed, `Clue Grant` alerts, and `Clue Board` updates from application services after database transactions commit.
- On campaign member removal or session logout/token invalidation, disconnect the affected sockets from the campaign room.

### Design System (*Quadro de Investigação / Mesa de Evidências*)

- **Canonical Reference**: `/home` (`apps/web/app/components/evidence-desk.tsx` and `.evidence-*` / `.prototype-evidence*` rules in `apps/web/app/evidence-board.css`).
- **Board & Atmosphere**: Pitch-black/charcoal room backdrop (`#040405` / `#050506`), dark framed investigation board (`#080709` surface, `#1d1718` border with metallic corner brackets), subtle swinging overhead lamp (`evidence-board-lamp`), faint occult sigil watermark, restrained bloodstains/drips (`horror-blood-pulse`, `horror-blood-drip`), and red investigation threads (`evidence-board-thread`) highlighting active relationships on hover/focus.
- **Pinned Paper Controls & Tactile Motion**: Navigation cards and key panels are styled as physical papers/dossiers pinned with red pushpins and masking tape—without inner pill buttons, since the entire paper sheet acts as the clickable link with prominent section headings (`Campanhas`, `Fichas`, `Ameaças`, `Equipamentos`), stamps, and subtle dossier footers. On `/home`, the main board plaque displays **LoreForge** (`Caso aberto`) while the top bar hides the redundant brand and `Início` link (retaining full top-bar navigation on inner routes). Papers remain stationary at rest (no idle swaying); on hover/focus they tilt forward from the pushpin (`perspective(520px) rotateX(16deg)`), curl their bottom corners with separated shadows underneath, and on primary navigation click tear into two jagged halves (`paper-tear-half--top` / `--bottom`) before routing—always respecting `prefers-reduced-motion: reduce` and modifier-key clicks.
- **Typography & Tokens**: Retain WCAG AA pressroom tokens (`--void`, `--ink`, `--dossier`, `--rule`, `--paper`, `--muted`, `--blood`, `--blood-deep`, `--hazard`, `--hazard-deep`) alongside pinned-paper surfaces (`#c7bcb5`, `#c2c0bf`, `#bda9ab`, `#aeb3b5`) for dark-ink readable paper cards; reserve aged parchment/newspaper `Clue Styles` strictly for clue document readers and clippings.
- **UI Convergence**: New Stages (`live-tabletop-workspace`) and final restyling (`full-restyling-and-e2e`) MUST apply this investigation-board aesthetic across 100% of screens, adapting dense forms, tables, and live tabletop workspaces into framed dark boards with pinned dossier panels and tactile paper interactions.

## Testing Decisions

- **What makes a good test**: Assert external observable behavior (HTTP status codes, response payloads, database persistence invariants, WebSocket event delivery and room secrecy, rendered Portuguese UI text, user interactions, and state transitions) rather than internal method names, private helpers, or CSS implementation trivia.
- **Testing Seams (highest practical boundaries)**:
  1. **Backend HTTP + Socket.IO E2E Seam**: Full NestJS application booted against a real migrated PostgreSQL `_test` database with `supertest`, real Socket.IO client connections (simulating `Campaign GM`, multiple `Campaign Players`, an unauthorized outsider, and a spectator token), and the existing in-memory R2 storage double. Modeled on the existing Campaign Clues E2E suite. Covers: `Play Session` lifecycle, room authorization & revocation, 4+ concurrent player broadcasts, secret `gm-only` isolation, `Campaign State` clamping/broadcast, encounter/initiative & `monster-instance` isolation, live clue alerts, `Clue Board` authorization and transactional revocation cascade, and structured Monster CRUD/validation.
  2. **Pure Ruleset / Dice Engine Seam**: Deterministic pure unit tests with an injected RNG sequence for Ordem Paranormal RPG 1.3 `Nd20` advantage/disadvantage (`A >= 1` vs `A <= 0`), training bonuses, crit detection, and bounded free-formula parsing (including rejection of malformed/abusive expressions). Modeled on the existing Ordem ruleset unit specs.
  3. **Frontend Workspace Integration Seam**: Vitest + React Testing Library tests mocking only the network/WebSocket transport adapter (`apiFetch` and Socket.IO client factory). Modeled on the existing ClueWorkspace and Characters page tests. Covers: structured Monster Editor validation & legacy normalization, `NPC Sheet` creation/edit flow, Campaign Hub navigation, live `Play Session` rolls/secret toggle/combat tracker/`Clue Board`/clue alert interactions, and error/reconnection states.
  4. **Critical Flow Cypress E2E Seam**: End-to-end browser verification in Brazilian Portuguese covering `Campaign GM` + `Campaign Player` tabletop flow (starting a `Play Session`, joining, rolling dice, adding a Monster instance to combat, delivering a clue, publishing to the `Clue Board`, and ending the session), alongside the existing public/spectator boundary spec.

## Out of Scope

- 2D tactical battle maps, grids, draggable tokens, lighting, or fog of war (PixiJS canvas).
- Visual node-graph / corkboard string connections for the `Clue Board` (React Flow).
- Live voice/video chat, WebRTC, or ambient soundboards.
- Real-time `Spectator Access` streaming of `Play Session` feeds, combat trackers, or character sheets.
- Supplement rulesets beyond base **Ordem Paranormal RPG 1.3** (e.g., *Sobrevivendo ao Horror*).
- Co-GMs, multiple GMs per campaign, or increasing the cap beyond nine `Campaign Players`.
- Multi-language runtime UI beyond Brazilian Portuguese.
- Automatic migration of existing `apps/web` state management to Zustand/TanStack Query unless needed for a specific feature slice.

## Further Notes

- Every stage implementing this spec follows the repository's mandatory workflow gates: planning, proof-backed checks, build, and independent verification via `tlc-spec-lean`, and pre-commit deterministic verification plus code review via `the-judge`.
- Break down execution in sequential stages as documented in `docs/roadmap.md`.
- Keep all copyrighted Ordem Paranormal canon names, official logos, and visual identity out of source code, seed data, and UI assets, complying strictly with the **Ordem Paranormal Community License v1.0**.
