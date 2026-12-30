import type { Patent } from "@/lib/ordem-patents";
import type {
  PowerOptionData,
  RitualOptionData,
  RuleOptionElement,
} from "@/lib/rule-option-data";

export type { PowerOptionData, RitualOptionData, RuleOptionElement };

export const attributeKeys = [
  "agility",
  "strength",
  "intellect",
  "presence",
  "vigor",
] as const;

export const derivedLabels = {
  maxHp: "maxHp",
  maxSan: "maxSan",
  maxEp: "maxEp",
  epLimit: "epLimit",
  defense: "defense",
  dodge: "dodge",
  block: "block",
  movement: "movement",
  carryCapacity: "carryCapacity",
} as const;

export const CAMPAIGN_STATE_POLL_INTERVAL_MS = 3_000;
export const LOW_RESOURCE_PERCENTAGE = 25;

export const resourceDefinitions = [
  {
    currentKey: "currentHp",
    maximumKey: "maxHp",
    colorClass: "bg-[#b91c1c]",
    label: "PV",
  },
  {
    currentKey: "currentSan",
    maximumKey: "maxSan",
    colorClass: "bg-[#2563eb]",
    label: "SAN",
  },
  {
    currentKey: "currentEp",
    maximumKey: "maxEp",
    colorClass: "bg-[#d97706]",
    label: "PE",
  },
] as const;

export type CharacterTabKey = "sheet" | "build" | "description" | "campaign";
export type Attributes = Record<(typeof attributeKeys)[number], number>;
export type Skill = { name: string; degree: "trained" | "veteran" | "expert" };
export type Power = { name: string; rank: number };
export type Derived = Record<keyof typeof derivedLabels, number | null>;

export type Permissions = {
  canCopy: boolean;
  canViewCampaignState: boolean;
  canEditPermanentData: boolean;
  canEditPlayState: boolean;
  canManageRituals: boolean;
  canManageInventory: boolean;
  isCampaignGm?: boolean;
};

export type Character = {
  id: string;
  sourceCharacterId: string | null;
  name: string;
  kind: "pc" | "npc";
  status: string;
  campaignId: string | null;
  campaignName: string | null;
  nex: number;
  prestigePoints: number;
  patent: Patent;
  origin: string | null;
  characterClass: string | null;
  path: string | null;
  concept: string | null;
  gender: string | null;
  age: number | null;
  appearance: string | null;
  personality: string | null;
  history: string | null;
  objective: string | null;
  playerNotes: string | null;
  imageAssetId: string | null;
  updatedAt: string;
  attributes: Attributes;
  skills: Skill[];
  powers: Power[];
  derived: Derived;
  permissions: Permissions;
  hasEditDraft: boolean;
};

export type Conflict = {
  code: string;
  field: string;
  optionId?: string;
  message: string;
};

export type EditDraft = Omit<
  Character,
  | "id"
  | "kind"
  | "status"
  | "campaignId"
  | "campaignName"
  | "permissions"
  | "hasEditDraft"
  | "derived"
> & {
  id: string;
  characterId: string;
  rulesetVersion: string;
  derived: Derived;
  conflicts: Conflict[];
  updatedAt: string;
};

export type PlayState = {
  currentHp: number | null;
  maxHp: number | null;
  currentSan: number | null;
  maxSan: number | null;
  currentEp: number | null;
  maxEp: number | null;
  conditions: string;
  temporaryEffects: string;
  gmNotes: string | null;
  prestigePoints: number;
  patent: Patent;
  updatedAt: string;
  rituals: Array<{ slug: string; name: string; rank: number; maxRank: number }>;
};

export type RulesCatalog = {
  nex: { min: number; max: number; step: number };
  origins: Array<{ slug: string; name: string }>;
  classes: Array<{
    slug: string;
    name: string;
    paths: Array<{ slug: string; name: string }>;
  }>;
  skills: Array<{ slug: string; name: string }>;
  powers: Array<{
    slug: string;
    name: string;
    maxRank: number;
    data?: PowerOptionData | null;
  }>;
  rituals: Array<{
    slug: string;
    name: string;
    minNex: number;
    maxRank: number;
    requiredClassSlug: string | null;
    data?: RitualOptionData | null;
  }>;
};

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export function getDraftPayload(draft: EditDraft) {
  return {
    name: draft.name,
    concept: draft.concept,
    gender: draft.gender,
    age: draft.age,
    appearance: draft.appearance,
    personality: draft.personality,
    history: draft.history,
    objective: draft.objective,
    playerNotes: draft.playerNotes,
    origin: draft.origin,
    characterClass: draft.characterClass,
    path: draft.path,
    nex: draft.nex,
    prestigePoints: draft.prestigePoints,
    ...draft.attributes,
    imageAssetId: draft.imageAssetId,
    skills: draft.skills,
    selections: draft.powers.map((power) => ({ category: "power", ...power })),
  };
}
