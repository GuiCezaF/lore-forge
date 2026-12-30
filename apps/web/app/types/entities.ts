export type CharacterKind = "pc" | "npc";
export type EntityScope = "system" | "user" | "campaign";
export type ItemKind = "item" | "document";

export type Character = {
  id: string;
  campaignId: string;
  ownerUserId: string | null;
  kind: CharacterKind;
  name: string;
  description?: string | null;
  data: Record<string, unknown>;
  imageAssetId?: string | null;
  frozenAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ItemEquipmentType =
  | "weapon"
  | "protection"
  | "general"
  | "paranormal"
  | "ammunition"
  | "accessory"
  | "modification"
  | "curse";

export type ItemCategory = 0 | 1 | 2 | 3 | 4;

export type ItemWeaponStats = {
  proficiency: string;
  grip: string;
  range: string;
  damageFormula: string;
  damageType: string;
  criticalThreshold: number;
  criticalMultiplier: number;
  secondaryDamageFormula?: string;
  properties?: string[];
};

export type ItemProtectionStats = {
  defenseBonus: number;
  penalty: number;
  notes: string;
};

export type ItemParanormalStats = {
  element: ParanormalElement;
  costPe: number;
  activation: string;
  sideEffect: string;
};

export type ItemModificationStats = {
  targetTypes: string[];
  categoryDelta: number;
  element?: ParanormalElement;
  prerequisites: string[];
};

export type ItemEffectEntry = {
  name: string;
  summary: string;
};

export type ItemEquipmentData = {
  schemaVersion: 1;
  equipmentType: ItemEquipmentType;
  category: ItemCategory;
  weapon?: ItemWeaponStats;
  protection?: ItemProtectionStats;
  paranormal?: ItemParanormalStats;
  modification?: ItemModificationStats;
  effects: ItemEffectEntry[];
  notes: string;
};

export type Item = {
  id: string;
  ownerUserId: string | null;
  campaignId: string | null;
  sourceItemId?: string | null;
  scope: EntityScope;
  kind: ItemKind;
  name: string;
  description?: string | null;
  space: number;
  data: ItemEquipmentData | Record<string, unknown>;
  imageAssetId?: string | null;
  locked: boolean;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ParanormalElement =
  "blood" | "death" | "knowledge" | "energy" | "fear" | "mundane";

export type CreatureSize =
  "tiny" | "small" | "medium" | "large" | "huge" | "colossal";

export type MonsterAttackAttribute =
  "agility" | "strength" | "intellect" | "presence" | "vigor";

export type MonsterAbilityActionType =
  "passive" | "free" | "standard" | "movement" | "reaction" | "full";

export type MonsterAttributes = Record<MonsterAttackAttribute, number>;

export type MonsterHp = {
  max: number;
  bloodied: number;
};

export type MonsterPresenceDisturbance = {
  dt: number;
  damageFormula: string;
  immunityNex: number | null;
};

export type MonsterSkill = {
  slug: string;
  bonus: number;
};

export type MonsterAttack = {
  id: string;
  name: string;
  attackAttribute: MonsterAttackAttribute;
  attackBonus: number;
  damageFormula: string;
  criticalRange: number;
  criticalMultiplier: number;
  damageType: string;
  notes: string;
};

export type MonsterAbility = {
  id: string;
  name: string;
  actionType: MonsterAbilityActionType;
  description: string;
};

export type MonsterThreatData = {
  vd: number;
  element: ParanormalElement;
  secondaryElements: ParanormalElement[];
  creatureType: string;
  size: CreatureSize;
  defense: number;
  hp: MonsterHp;
  presenceDisturbance: MonsterPresenceDisturbance | null;
  senses: string;
  movement: string;
  resistances: string;
  vulnerabilities: string;
  attributes: MonsterAttributes;
  skills: MonsterSkill[];
  attacks: MonsterAttack[];
  abilities: MonsterAbility[];
  fearEnigma: string | null;
};

export type Monster = {
  id: string;
  ownerUserId: string | null;
  campaignId: string | null;
  sourceMonsterId?: string | null;
  scope: EntityScope;
  name: string;
  description?: string | null;
  data: MonsterThreatData | Record<string, unknown>;
  imageAssetId?: string | null;
  locked: boolean;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};
