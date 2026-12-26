# LoreForge workflows

LoreForge uses a single Campaign GM and invitation-only Campaign Players. Anonymous spectators never become campaign members.

## Interface and navigation

Every public and authenticated screen follows the **Quadro de Investigação (Mesa de Evidências)** design system: framed dark board surfaces, an investigation-board navbar (`Início`, `Campanhas`, `Fichas`, `Ameaças`, `Equipamentos`), multi-page physical dossier folders for Characters, NPCs, Monsters, and Equipment (zero raw JSON), a connected SVG-thread Campaign Creation Board, one-click **Jogar** buttons, accessible focus states, and mobile-first responsive layouts. `/home` is the canonical evidence board linking to Campaigns, Characters, Monsters, and Items; legacy `/jogador` and `/mestre` routes redirect to `/characters` and `/campaigns`.

## Guided Character Creation

Players create a draft through the guided steps, selecting identity, origin, class, attributes, skills, powers, and NEX. The API validates the final build against the sheet's Ruleset Version and calculates derived values itself. A draft remains available after validation errors so the player can correct it before explicitly finalizing the sheet.

## Live Character Editing

Permanent Sheet Data is edited in a staged Character Edit Draft. The currently published sheet remains in use until the draft passes validation and the player explicitly publishes it. Conflicting or invalid drafts report field-level feedback and cannot overwrite the published sheet until resolved. Campaign State is separate: a player can update the live resources of their own Active Campaign Character, and the server clamps them to the calculated maxima.

## Campaign Hub

Each campaign has a Hub at `/campaigns/:campaignId` gathering campaign editing, Player invitations, the Campaign Character roster, NPC attachment, campaign Clues, Spectator Access, and launch links to the live Play Session and Clue Board. Players attach their Active Campaign Character from the Hub after accepting an invitation.

## Campaign Character Attachment and Lifecycle

After accepting an invitation, a player attaches one finalized sheet as their Active Campaign Character. Attachment is permanent to that campaign. Leaving or removal makes the active character inactive while retaining its campaign history. On return, the sheet may be reactivated; attaching a replacement archives the previous active character. Copying a sheet to another campaign carries only Permanent Sheet Data, never Campaign State, rituals, inventory, or history.

## Structured Bestiary

The Campaign GM or sheet owner creates Monsters and Threats through a structured editor instead of raw JSON. VD, element, creature type, size, attributes, defenses, HP and bloodied values, movement, senses, disturbing presence, skills, rollable attacks, abilities, and fear enigma are validated by the API. System Monsters are read-only references; User Monsters belong to their owner; Campaign Monsters are available inside their campaign. Monster instances added to an encounter are independent snapshots.

## Create NPC → Add to Campaign

The Campaign GM creates an NPC Sheet independently, then attaches that same sheet once to a campaign. An attached NPC cannot move to another campaign. Narrative NPCs remain sheets; threat NPCs have GM-controlled live state. NPC Sheets are archived for history instead of being detached or deleted from their campaign.

## Player Invitations and capacity

The Campaign GM invites a player using their LoreForge code. A pending invitation reserves capacity, and a campaign can have at most nine Campaign Players. Accepting adds membership only; it never creates or attaches a character. Declining, cancellation, and expiration release the reserved slot.

## Spectator Access

The Campaign GM can create a shareable spectator link. It anonymously publishes only the campaign name, description, and optional cover; it never reveals members, characters, Campaign State, invitations, private notes, or controls. Rotating or revoking the link invalidates its previous token immediately.

## Live Play Session and Dice

The Campaign GM starts and ends a live Play Session for a campaign. While active, REST and Socket.IO keep Campaign State, the feed, encounters, and clues synchronized for connected members; spectator tokens are rejected. The chronological feed supports table chat, `/r` formulas such as `/r 2d20+5`, one-click attribute, skill, and attack rolls, and GM-only secret rolls. The API computes and persists every result with the Ordem Paranormal RPG 1.3 dice engine. Ending a session requires native confirmation and preserves the feed as history.

## Encounters and Initiative

Inside an active Play Session, the Campaign GM starts an encounter and adds PC, threat NPC, or monster-instance combatants. Each monster instance is independent and receives a sequential label such as `#1`. HP is hidden from Players by default; the GM can reveal a combatant's numeric HP and conditions. The GM rolls initiative, advances or rewinds turns, and executes NPC or monster attacks that are persisted as feed entries. The API sends Players a safe projection that omits GM notes, fear enigma, attacks, and hidden HP values.

## Campaign Clues and Clue Board

The Campaign GM creates a Text Clue with structured content and a Clue Style, or an Image Clue with a required accessible description and optional transcription. Image bytes are normalized before storage in the environment's private R2 bucket and are loaded only through the authenticated Campaign Clue route. Changing modality or selecting a replacement remains local until the GM explicitly saves. Each Clue also has a private GM label and private GM notes that are never delivered to Players.

The GM grants custody from the Play Session sheet panel, which refreshes the recipient's inventory and emits a real-time clue alert. Custody changes and revocation cascades are transactional so inventory, alerts, and Clue Board state remain consistent. Delivered clues can be published to the campaign Clue Board for all campaign members; Players never receive private labels or notes.

## End-to-End Verification

The Cypress suite in `apps/web/cypress/e2e` contains `public-boundary.cy.ts` for the anonymous spectator boundary and `live-tabletop-flow.cy.ts` for the complete GM/Player loop: campaign creation, structured Monster creation, Player Character finalization, invitation and attachment, live Play Session chat and dice, GM secret roll, encounter and initiative with monster attack, Text Clue custody and Clue Board publication, Player visibility checks, and confirmed session end. It runs against live local `apps/api` (`NODE_ENV=test`) and `apps/web`.

LoreForge is an unofficial tool and follows the Ordem Paranormal Community License v1.0.
