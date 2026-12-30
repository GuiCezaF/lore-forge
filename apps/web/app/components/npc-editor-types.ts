export type NpcResistanceKind = "resistance" | "vulnerability" | "immunity";

export type NpcSize =
  "tiny" | "small" | "medium" | "large" | "huge" | "colossal";

export type NpcAttack = {
  name: string;
  test: string;
  damage: string;
  range: string;
  critical: string;
  effect: string;
};

export type NpcResistance = {
  damageType: string;
  value: number;
  kind: NpcResistanceKind;
};

export type NpcAbility = {
  name: string;
  actionCost: string;
  description: string;
};

export type NpcStatBlockValues = {
  threatLevel: number;
  hp: number;
  defense: number;
  fortitude: number;
  reflex: number;
  will: number;
  perception: number;
  movement: number;
  size: NpcSize;
  senses: string;
  notes: string;
  attacks: NpcAttack[];
  resistances: NpcResistance[];
  abilities: NpcAbility[];
};

export type NpcEditorValues = {
  name: string;
  prestigePoints: number;
  concept: string;
  appearance: string;
  personality: string;
  history: string;
  objective: string;
  playerNotes: string;
  npcMode: "narrative" | "threat";
  imageAssetId: string;
  agility: number;
  strength: number;
  intellect: number;
  presence: number;
  vigor: number;
  npcStatBlock: NpcStatBlockValues;
};

export type RawNpcStatBlockResponse = {
  statBlock?: Partial<{
    threatLevel: number;
    hp: number;
    defense: number;
    fortitude: number;
    reflex: number;
    will: number;
    perception: number;
    movement: number;
    size: string | null;
    senses: string | null;
    notes: string | null;
  }> | null;
  attacks?: Array<Partial<Record<keyof NpcAttack, string | null>>>;
  resistances?: Array<{
    damageType?: string | null;
    type?: string | null;
    value?: number | string | null;
    kind?: string | null;
  }>;
  abilities?: Array<Partial<Record<keyof NpcAbility, string | null>>>;
};

export type RawNpcCharacterResponse = {
  id?: string;
  name?: string | null;
  prestigePoints?: number | null;
  concept?: string | null;
  appearance?: string | null;
  personality?: string | null;
  history?: string | null;
  objective?: string | null;
  playerNotes?: string | null;
  npcMode?: string | null;
  imageAssetId?: string | null;
  agility?: number;
  strength?: number;
  intellect?: number;
  presence?: number;
  vigor?: number;
  attributes?: Partial<
    Record<"agility" | "strength" | "intellect" | "presence" | "vigor", number>
  >;
  npcStatBlock?: RawNpcStatBlockResponse | Partial<NpcStatBlockValues>;
};

export const NPC_ATTRIBUTE_KEYS = [
  "agility",
  "strength",
  "intellect",
  "presence",
  "vigor",
] as const;

export const NPC_STAT_NUMBER_KEYS = [
  "threatLevel",
  "hp",
  "defense",
  "fortitude",
  "reflex",
  "will",
  "perception",
  "movement",
] as const;

export const NPC_NARRATIVE_FIELDS = [
  "concept",
  "appearance",
  "personality",
  "history",
  "objective",
  "playerNotes",
] as const;

export const NPC_SIZE_OPTIONS: readonly NpcSize[] = [
  "tiny",
  "small",
  "medium",
  "large",
  "huge",
  "colossal",
];

export const NPC_RESISTANCE_KINDS: readonly NpcResistanceKind[] = [
  "resistance",
  "vulnerability",
  "immunity",
];

export const NPC_DRAFT_STORAGE_KEY = "lore-forge:npc-sheet-draft:v1";

export const DEFAULT_NPC_VALUES: NpcEditorValues = {
  name: "",
  prestigePoints: 0,
  concept: "",
  appearance: "",
  personality: "",
  history: "",
  objective: "",
  playerNotes: "",
  npcMode: "narrative",
  imageAssetId: "",
  agility: 1,
  strength: 1,
  intellect: 1,
  presence: 1,
  vigor: 1,
  npcStatBlock: {
    threatLevel: 0,
    hp: 1,
    defense: 10,
    fortitude: 0,
    reflex: 0,
    will: 0,
    perception: 0,
    movement: 9,
    size: "medium",
    senses: "",
    notes: "",
    attacks: [],
    resistances: [],
    abilities: [],
  },
};

function toSize(value: string | null | undefined): NpcSize {
  if (
    value === "tiny" ||
    value === "small" ||
    value === "medium" ||
    value === "large" ||
    value === "huge" ||
    value === "colossal"
  ) {
    return value;
  }
  return "medium";
}

function toResistanceKind(value: string | null | undefined): NpcResistanceKind {
  if (
    value === "vulnerability" ||
    value === "immunity" ||
    value === "resistance"
  ) {
    return value;
  }
  return "resistance";
}

function isNestedStatBlock(
  value: RawNpcStatBlockResponse | Partial<NpcStatBlockValues> | undefined,
): value is RawNpcStatBlockResponse {
  return Boolean(value && "statBlock" in value);
}

export function normalizeNpcStatBlock(
  input?: RawNpcStatBlockResponse | Partial<NpcStatBlockValues>,
): NpcStatBlockValues {
  const base = DEFAULT_NPC_VALUES.npcStatBlock;
  if (!input) return { ...base, attacks: [], resistances: [], abilities: [] };

  const block = isNestedStatBlock(input) ? (input.statBlock ?? {}) : input;
  const rawAttacks = input.attacks ?? [];
  const rawResistances = input.resistances ?? [];
  const rawAbilities = input.abilities ?? [];

  return {
    threatLevel: block.threatLevel ?? base.threatLevel,
    hp: block.hp ?? base.hp,
    defense: block.defense ?? base.defense,
    fortitude: block.fortitude ?? base.fortitude,
    reflex: block.reflex ?? base.reflex,
    will: block.will ?? base.will,
    perception: block.perception ?? base.perception,
    movement: block.movement ?? base.movement,
    size: toSize(block.size),
    senses: block.senses ?? "",
    notes: block.notes ?? "",
    attacks: rawAttacks.map((entry) => ({
      name: entry.name ?? "",
      test: entry.test ?? "",
      damage: entry.damage ?? "",
      range: entry.range ?? "",
      critical: entry.critical ?? "",
      effect: entry.effect ?? "",
    })),
    resistances: rawResistances.map((entry) => {
      const damageType =
        "damageType" in entry && typeof entry.damageType === "string"
          ? entry.damageType
          : "type" in entry && typeof entry.type === "string"
            ? entry.type
            : "";
      const parsedValue =
        typeof entry.value === "string"
          ? Number(entry.value)
          : (entry.value ?? 0);
      return {
        damageType,
        value: Number.isNaN(parsedValue) ? 0 : parsedValue,
        kind: toResistanceKind(entry.kind),
      };
    }),
    abilities: rawAbilities.map((entry) => ({
      name: entry.name ?? "",
      actionCost: entry.actionCost ?? "",
      description: entry.description ?? "",
    })),
  };
}

export function normalizeNpcValues(
  raw?: RawNpcCharacterResponse,
  statBlockOverride?: RawNpcStatBlockResponse | null,
): NpcEditorValues {
  if (!raw) {
    return {
      ...DEFAULT_NPC_VALUES,
      npcStatBlock: normalizeNpcStatBlock(statBlockOverride ?? undefined),
    };
  }
  const attrs = raw.attributes;
  return {
    name: raw.name ?? "",
    prestigePoints:
      typeof raw.prestigePoints === "number" &&
      Number.isFinite(raw.prestigePoints)
        ? Math.max(0, Math.trunc(raw.prestigePoints))
        : DEFAULT_NPC_VALUES.prestigePoints,
    concept: raw.concept ?? "",
    appearance: raw.appearance ?? "",
    personality: raw.personality ?? "",
    history: raw.history ?? "",
    objective: raw.objective ?? "",
    playerNotes: raw.playerNotes ?? "",
    npcMode: raw.npcMode === "threat" ? "threat" : "narrative",
    imageAssetId: raw.imageAssetId ?? "",
    agility: attrs?.agility ?? raw.agility ?? DEFAULT_NPC_VALUES.agility,
    strength: attrs?.strength ?? raw.strength ?? DEFAULT_NPC_VALUES.strength,
    intellect:
      attrs?.intellect ?? raw.intellect ?? DEFAULT_NPC_VALUES.intellect,
    presence: attrs?.presence ?? raw.presence ?? DEFAULT_NPC_VALUES.presence,
    vigor: attrs?.vigor ?? raw.vigor ?? DEFAULT_NPC_VALUES.vigor,
    npcStatBlock: normalizeNpcStatBlock(
      statBlockOverride ?? raw.npcStatBlock ?? undefined,
    ),
  };
}

export type NpcValidationIssue =
  | { key: "nameRequired" }
  | {
      key: "statNonNegativeInt";
      field: (typeof NPC_STAT_NUMBER_KEYS)[number];
    }
  | { key: "attackNameRequired" }
  | { key: "resistanceTypeRequired" }
  | { key: "resistanceValueInt" }
  | { key: "abilityNameRequired" }
  | { key: "abilityDescriptionRequired" };

export function validateNpcValues(
  values: NpcEditorValues,
): NpcValidationIssue[] {
  const issues: NpcValidationIssue[] = [];
  if (!values.name.trim()) {
    issues.push({ key: "nameRequired" });
  }
  if (values.npcMode !== "threat") {
    return issues;
  }
  const statBlock = values.npcStatBlock;
  for (const field of NPC_STAT_NUMBER_KEYS) {
    const num = statBlock[field];
    if (!Number.isInteger(num) || num < 0) {
      issues.push({ key: "statNonNegativeInt", field });
    }
  }
  if (statBlock.attacks.some((entry) => !entry.name.trim())) {
    issues.push({ key: "attackNameRequired" });
  }
  if (statBlock.resistances.some((entry) => !entry.damageType.trim())) {
    issues.push({ key: "resistanceTypeRequired" });
  }
  if (statBlock.resistances.some((entry) => !Number.isInteger(entry.value))) {
    issues.push({ key: "resistanceValueInt" });
  }
  if (statBlock.abilities.some((entry) => !entry.name.trim())) {
    issues.push({ key: "abilityNameRequired" });
  }
  if (statBlock.abilities.some((entry) => !entry.description.trim())) {
    issues.push({ key: "abilityDescriptionRequired" });
  }
  return issues;
}
