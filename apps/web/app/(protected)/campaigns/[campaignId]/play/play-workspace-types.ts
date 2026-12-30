import type { JSONContent } from "@tiptap/core";
import type { ClueStyle } from "@/app/components/clues/clue-types";
import type { PatentLimitsSummary } from "@/lib/ordem-patents";
import type { RitualOptionData } from "@/lib/rule-option-data";
import type {
  CampaignRitual,
  ClueAlertEvent,
  DiceRollResult,
  Encounter,
  EncounterCombatant,
  FeedEntry,
  PlaySessionSummary,
  PlayState,
} from "@/lib/play-session-socket";

export type PlayTab = "feed" | "sheet" | "encounter";

export const playTabs: readonly PlayTab[] = ["feed", "sheet", "encounter"];

export const LOW_RESOURCE_RATIO = 0.25;

export type PlayMember = {
  userId: string;
  shortCode: string;
  name: string;
  role: "player";
};

export type PlayHubCharacter = {
  id: string;
  ownerUserId: string | null;
  name: string;
  status: string;
};

export type PlayHubNpc = {
  id: string;
  name: string;
  npcMode: "narrative" | "threat" | null;
  status: string;
};

export type PlayCampaign = {
  id: string;
  ownerUserId: string | null;
  name: string;
  description: string | null;
  viewerRole: "gm" | "player";
  playSession: {
    status: "idle" | "active";
    activeSessionId: string | null;
  };
  members: PlayMember[];
  characters: PlayHubCharacter[];
  npcs?: PlayHubNpc[];
};

export type SheetCandidate = {
  id: string;
  name: string;
  kind: "pc" | "npc";
};

export type PlayCharacterPermissions = {
  canViewCampaignState: boolean;
  canEditPlayState: boolean;
  canManageRituals: boolean;
  canManageInventory: boolean;
};

export type PlayCharacter = {
  id: string;
  name: string;
  kind: "pc" | "npc";
  status: string;
  campaignId: string | null;
  nex: number;
  concept?: string | null;
  attributes: {
    agility: number;
    strength: number;
    intellect: number;
    presence: number;
    vigor: number;
  };
  skills: Array<{
    name: string;
    degree: "trained" | "veteran" | "expert";
  }>;
  permissions?: PlayCharacterPermissions;
};

export type PlayInventoryItem = {
  id: string;
  name: string;
  quantity: number;
  spacePerUnit: number;
  totalSpace: number;
  isEquipped: boolean;
  category: number;
  visibleNotes: string | null;
  gmNotes?: string | null;
};

export type PlayInventoryClue = {
  id: string;
  kind: "text" | "image";
  title: string;
  style: string | null;
  totalSpace: 0;
  updatedAt: string;
};

export type PlayInventory = {
  load: {
    capacity: number;
    used: number;
    excess: number;
    isOverloaded: boolean;
  };
  patent: PatentLimitsSummary;
  items: PlayInventoryItem[];
  clues: PlayInventoryClue[];
};

export type PlayRulesCatalog = {
  skills: Array<{ slug: string; name: string }>;
  rituals: Array<{
    slug: string;
    name: string;
    minNex: number;
    maxRank: number;
    requiredClassSlug: string | null;
    data?: RitualOptionData | null;
  }>;
};

export type GmClueSummary = {
  id: string;
  kind: "text" | "image";
  gmLabel: string;
  title: string | null;
  archivedAt?: string | null;
  custody?: {
    characterId: string | null;
    characterName: string | null;
    isDormant: boolean;
  };
};

export type BoardNodeRef = {
  kind: "clue" | "note";
  id: string;
};

export type ClueBoardEntry = {
  clueId: string;
  kind: "text" | "image";
  title: string | null;
  style: ClueStyle | null;
  content: JSONContent | null;
  altText: string | null;
  transcription: string | null;
  image: {
    mimeType: string;
    sizeBytes: number;
    width: number;
    height: number;
  } | null;
  publishedByUserId: string;
  publishedByRole: "gm" | "player";
  positionX: number;
  positionY: number;
  publishedAt: string;
  updatedAt: string;
};

export type ClueBoardNote = {
  id: string;
  authorUserId: string;
  authorName: string;
  authorRole: "gm" | "player";
  text: string;
  paperColor: string;
  textColor: string;
  positionX: number;
  positionY: number;
  createdAt: string;
  updatedAt: string;
};

export type ClueBoardConnection = {
  id: string;
  source: BoardNodeRef;
  target: BoardNodeRef;
  label: string | null;
  threadColor: string;
  labelTextColor: string;
  createdAt: string;
  updatedAt: string;
};

export type ClueBoardSnapshot = {
  clues: ClueBoardEntry[];
  notes: ClueBoardNote[];
  connections: ClueBoardConnection[];
};

export type CreateBoardNoteInput = {
  text: string;
  paperColor?: string;
  textColor?: string;
  positionX?: number;
  positionY?: number;
};

export type UpdateBoardNotePatch = {
  text?: string;
  paperColor?: string;
  textColor?: string;
  positionX?: number;
  positionY?: number;
};

export type CreateBoardConnectionInput = {
  source: BoardNodeRef;
  target: BoardNodeRef;
  label?: string | null;
  threadColor?: string;
  labelTextColor?: string;
};

export type UpdateBoardConnectionPatch = {
  label?: string | null;
  threadColor?: string;
  labelTextColor?: string;
};

export type ClearBoardScope = "notes-and-connections" | "connections-only";

export const EMPTY_CLUE_BOARD_SNAPSHOT: ClueBoardSnapshot = {
  clues: [],
  notes: [],
  connections: [],
};

export type GrantedClueDetail = {
  id: string;
  kind: "text" | "image";
  title: string | null;
  style: ClueStyle | null;
  content?: JSONContent | null;
  altText?: string | null;
  transcription?: string | null;
};

export type ClueDialogTarget =
  | {
      source: "inventory";
      characterId: string;
      clueId: string;
      fallbackTitle?: string;
    }
  | {
      source: "board";
      entry: ClueBoardEntry;
    };

export type MonsterOption = {
  id: string;
  name: string;
};

export type PlayStatePatch = Partial<
  Pick<
    PlayState,
    | "currentHp"
    | "currentSan"
    | "currentEp"
    | "conditions"
    | "temporaryEffects"
    | "gmNotes"
    | "prestigePoints"
  >
>;

export type SheetRollInput = {
  characterId: string;
  mode: "attribute" | "skill";
  attribute?: keyof PlayCharacter["attributes"];
  skillSlug?: string;
  bonusDice: number;
  penaltyDice: number;
  flatModifier: number;
};

export type FeedCommandInput = {
  text: string;
  visibility: "table" | "gm-only";
};

export type EncounterCombatantDraft = {
  sourceKind: "pc" | "npc" | "monster-instance";
  characterId?: string;
  monsterId?: string;
  label?: string;
};

export type EncounterCombatantPatch = {
  currentHp?: number;
  conditions?: string;
  isHpVisibleToPlayers?: boolean;
  initiative?: number | null;
  label?: string | null;
};

export type PlayFeedPayload = {
  items: FeedEntry[];
  nextBeforeSequence: number | null;
};

export type SessionListPayload = {
  items: PlaySessionSummary[];
  nextCursor: string | null;
};

export type ResourceKey = "hp" | "san" | "ep";

export type ResourceStatus = "low" | "critical" | null;

export function isPlayTab(value: string | null): value is PlayTab {
  return value !== null && playTabs.includes(value as PlayTab);
}

export function getResourceStatus(
  current: number | null,
  maximum: number | null,
): ResourceStatus {
  if (current === null || maximum === null) {
    return null;
  }
  if (current === 0) {
    return "critical";
  }
  if (maximum > 0 && current / maximum < LOW_RESOURCE_RATIO) {
    return "low";
  }
  return null;
}

export function mergeFeedEntries(
  current: readonly FeedEntry[],
  incoming: readonly FeedEntry[],
): FeedEntry[] {
  const seenIds = new Set<string>();
  const seenSequences = new Set<number>();
  const merged: FeedEntry[] = [];

  for (const entry of [...current, ...incoming]) {
    if (seenIds.has(entry.id) || seenSequences.has(entry.sequence)) {
      continue;
    }
    seenIds.add(entry.id);
    seenSequences.add(entry.sequence);
    merged.push(entry);
  }

  return merged.sort((left, right) => left.sequence - right.sequence);
}

export function collectSheetCandidates(
  campaign: PlayCampaign,
  userId: string | null,
): SheetCandidate[] {
  const activePcs = campaign.characters
    .filter((character) => character.status === "active")
    .map((character) => ({
      id: character.id,
      name: character.name,
      kind: "pc" as const,
      ownerUserId: character.ownerUserId,
    }));

  if (campaign.viewerRole === "gm") {
    const activeThreatNpcs = (campaign.npcs ?? [])
      .filter((npc) => npc.status === "active" && npc.npcMode === "threat")
      .map((npc) => ({
        id: npc.id,
        name: npc.name,
        kind: "npc" as const,
        ownerUserId: null,
      }));
    return [...activePcs, ...activeThreatNpcs].map(({ id, name, kind }) => ({
      id,
      name,
      kind,
    }));
  }

  const ownPcs = userId
    ? activePcs.filter((character) => character.ownerUserId === userId)
    : [];
  const selected = ownPcs.length > 0 ? ownPcs : activePcs;
  return selected.map(({ id, name, kind }) => ({ id, name, kind }));
}

export function formatCombatantName(combatant: EncounterCombatant): string {
  const label = combatant.label?.trim();
  if (!label) {
    return combatant.name;
  }
  if (combatant.name.includes(label)) {
    return combatant.name;
  }
  return `${combatant.name} ${label}`;
}

export function formatSigned(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

export type {
  CampaignRitual,
  ClueAlertEvent,
  DiceRollResult,
  Encounter,
  EncounterCombatant,
  FeedEntry,
  PlaySessionSummary,
  PlayState,
};

export type { RitualOptionData };
