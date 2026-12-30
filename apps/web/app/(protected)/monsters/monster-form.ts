import type {
  CreatureSize,
  Monster,
  MonsterAbilityActionType,
  MonsterAttackAttribute,
  MonsterThreatData,
  ParanormalElement,
} from "@/app/types/entities";
import {
  CREATURE_SIZES,
  MONSTER_ACTION_TYPES,
  MONSTER_ATTRIBUTES,
  MONSTER_FORM_LIMITS,
  PARANORMAL_ELEMENTS,
  createDefaultMonsterThreatData,
  createRowId,
  isValidBoundedDiceFormula,
  normalizeMonsterThreatData,
} from "./monster-threat-normalizer";

export {
  CREATURE_SIZES,
  MONSTER_ACTION_TYPES,
  MONSTER_ATTRIBUTES,
  PARANORMAL_ELEMENTS,
  createDefaultMonsterThreatData,
  isValidBoundedDiceFormula,
  normalizeMonsterThreatData,
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type EditableMonsterScope = "user" | "campaign";

export type MonsterSkillFormRow = {
  slug: string;
  bonus: string;
};

export type MonsterAttackFormRow = {
  id: string;
  name: string;
  attackAttribute: MonsterAttackAttribute;
  attackBonus: string;
  damageFormula: string;
  criticalRange: string;
  criticalMultiplier: string;
  damageType: string;
  notes: string;
};

export type MonsterAbilityFormRow = {
  id: string;
  name: string;
  actionType: MonsterAbilityActionType;
  description: string;
};

export type MonsterFormValues = {
  scope: EditableMonsterScope;
  campaignId: string;
  name: string;
  description: string;
  imageAssetId: string;
  vd: string;
  element: ParanormalElement;
  secondaryElements: ParanormalElement[];
  creatureType: string;
  size: CreatureSize;
  defense: string;
  hpMax: string;
  hpBloodied: string;
  presenceEnabled: boolean;
  presenceDt: string;
  presenceDamageFormula: string;
  presenceImmunityNex: string;
  senses: string;
  movement: string;
  resistances: string;
  vulnerabilities: string;
  attributes: Record<MonsterAttackAttribute, string>;
  skills: MonsterSkillFormRow[];
  attacks: MonsterAttackFormRow[];
  abilities: MonsterAbilityFormRow[];
  fearEnigma: string;
};

export type MonsterValidationCode =
  | "nameRequired"
  | "campaignRequired"
  | "descriptionLimit"
  | "invalidImageAssetId"
  | "vdRange"
  | "creatureTypeRequired"
  | "defenseRange"
  | "hpMaxRange"
  | "hpBloodiedRange"
  | "bloodiedExceedsMax"
  | "movementRequired"
  | "textTooLong"
  | "attributeRange"
  | "presenceDtRange"
  | "invalidPresenceDice"
  | "presenceImmunityRange"
  | "skillsLimit"
  | "skillSlugRequired"
  | "duplicateSkillSlug"
  | "skillBonusRange"
  | "attacksLimit"
  | "attackNameRequired"
  | "duplicateAttackId"
  | "attackBonusRange"
  | "invalidAttackDice"
  | "attackCriticalRange"
  | "attackCriticalMultiplier"
  | "attackDamageTypeRequired"
  | "attackNotesLimit"
  | "abilitiesLimit"
  | "abilityNameRequired"
  | "duplicateAbilityId"
  | "abilityDescriptionRequired"
  | "fearEnigmaLimit";

export type MonsterFormValidationError = {
  code: MonsterValidationCode;
  fieldId: string;
};

export type MonsterWritePayload = {
  scope?: EditableMonsterScope;
  campaignId?: string | null;
  name: string;
  description: string;
  imageAssetId: string | null;
  data: MonsterThreatData;
};

function parseStrictInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function createEmptyMonsterForm(
  scope: EditableMonsterScope = "user",
  campaignId = "",
): MonsterFormValues {
  const defaults = createDefaultMonsterThreatData();
  return {
    scope,
    campaignId: scope === "campaign" ? campaignId : "",
    name: "",
    description: "",
    imageAssetId: "",
    vd: String(defaults.vd),
    element: defaults.element,
    secondaryElements: defaults.secondaryElements,
    creatureType: defaults.creatureType,
    size: defaults.size,
    defense: String(defaults.defense),
    hpMax: String(defaults.hp.max),
    hpBloodied: String(defaults.hp.bloodied),
    presenceEnabled: false,
    presenceDt: "15",
    presenceDamageFormula: "2d6",
    presenceImmunityNex: "",
    senses: defaults.senses,
    movement: defaults.movement,
    resistances: defaults.resistances,
    vulnerabilities: defaults.vulnerabilities,
    attributes: {
      agility: String(defaults.attributes.agility),
      strength: String(defaults.attributes.strength),
      intellect: String(defaults.attributes.intellect),
      presence: String(defaults.attributes.presence),
      vigor: String(defaults.attributes.vigor),
    },
    skills: [],
    attacks: [],
    abilities: [],
    fearEnigma: "",
  };
}

export function monsterToFormValues(monster: Monster): MonsterFormValues {
  const threat = normalizeMonsterThreatData(monster.data);
  const scope: EditableMonsterScope =
    monster.scope === "campaign" ? "campaign" : "user";

  return {
    scope,
    campaignId: scope === "campaign" ? (monster.campaignId ?? "") : "",
    name: monster.name ?? "",
    description: monster.description ?? "",
    imageAssetId: monster.imageAssetId ?? "",
    vd: String(threat.vd),
    element: threat.element,
    secondaryElements: threat.secondaryElements,
    creatureType: threat.creatureType,
    size: threat.size,
    defense: String(threat.defense),
    hpMax: String(threat.hp.max),
    hpBloodied: String(threat.hp.bloodied),
    presenceEnabled: threat.presenceDisturbance !== null,
    presenceDt: threat.presenceDisturbance
      ? String(threat.presenceDisturbance.dt)
      : "15",
    presenceDamageFormula: threat.presenceDisturbance
      ? threat.presenceDisturbance.damageFormula
      : "2d6",
    presenceImmunityNex:
      threat.presenceDisturbance?.immunityNex != null
        ? String(threat.presenceDisturbance.immunityNex)
        : "",
    senses: threat.senses,
    movement: threat.movement,
    resistances: threat.resistances,
    vulnerabilities: threat.vulnerabilities,
    attributes: {
      agility: String(threat.attributes.agility),
      strength: String(threat.attributes.strength),
      intellect: String(threat.attributes.intellect),
      presence: String(threat.attributes.presence),
      vigor: String(threat.attributes.vigor),
    },
    skills: threat.skills.map((skill) => ({
      slug: skill.slug,
      bonus: String(skill.bonus),
    })),
    attacks: threat.attacks.map((attack) => ({
      id: attack.id,
      name: attack.name,
      attackAttribute: attack.attackAttribute,
      attackBonus: String(attack.attackBonus),
      damageFormula: attack.damageFormula,
      criticalRange: String(attack.criticalRange),
      criticalMultiplier: String(attack.criticalMultiplier),
      damageType: attack.damageType,
      notes: attack.notes,
    })),
    abilities: threat.abilities.map((ability) => ({
      id: ability.id,
      name: ability.name,
      actionType: ability.actionType,
      description: ability.description,
    })),
    fearEnigma: threat.fearEnigma ?? "",
  };
}

export function validateMonsterForm(
  values: MonsterFormValues,
): MonsterFormValidationError[] {
  const L = MONSTER_FORM_LIMITS;
  const errors: MonsterFormValidationError[] = [];
  const pushUnique = (code: MonsterValidationCode, fieldId: string) => {
    if (!errors.some((entry) => entry.code === code)) {
      errors.push({ code, fieldId });
    }
  };

  if (values.name.trim().length === 0) {
    pushUnique("nameRequired", "monster-name");
  }
  if (values.scope === "campaign" && values.campaignId.trim().length === 0) {
    pushUnique("campaignRequired", "monster-campaign");
  }
  if (values.description.trim().length > L.descriptionMax) {
    pushUnique("descriptionLimit", "monster-description");
  }
  const trimmedImageAssetId = values.imageAssetId.trim();
  if (
    trimmedImageAssetId.length > 0 &&
    !UUID_PATTERN.test(trimmedImageAssetId)
  ) {
    pushUnique("invalidImageAssetId", "monster-image-asset-id");
  }

  const vd = parseStrictInt(values.vd);
  if (vd === null || vd < 0 || vd > L.vdMax) {
    pushUnique("vdRange", "monster-vd");
  }

  const creatureType = values.creatureType.trim();
  if (creatureType.length === 0 || creatureType.length > 120) {
    pushUnique("creatureTypeRequired", "monster-creature-type");
  }

  const defense = parseStrictInt(values.defense);
  if (defense === null || defense < 0 || defense > L.defenseMax) {
    pushUnique("defenseRange", "monster-defense");
  }

  const hpMax = parseStrictInt(values.hpMax);
  if (hpMax === null || hpMax < 1 || hpMax > L.hpMax) {
    pushUnique("hpMaxRange", "monster-hp-max");
  }

  const hpBloodied = parseStrictInt(values.hpBloodied);
  if (hpBloodied === null || hpBloodied < 0) {
    pushUnique("hpBloodiedRange", "monster-hp-bloodied");
  } else if (hpMax !== null && hpMax >= 1 && hpBloodied > hpMax) {
    pushUnique("bloodiedExceedsMax", "monster-hp-bloodied");
  }

  const movement = values.movement.trim();
  if (movement.length === 0 || movement.length > 120) {
    pushUnique("movementRequired", "monster-movement");
  }

  if (
    values.senses.trim().length > 500 ||
    values.resistances.trim().length > 500 ||
    values.vulnerabilities.trim().length > 500
  ) {
    pushUnique("textTooLong", "monster-senses");
  }

  for (const key of MONSTER_ATTRIBUTES) {
    const parsed = parseStrictInt(values.attributes[key]);
    if (parsed === null || parsed < L.attributeMin || parsed > L.attributeMax) {
      pushUnique("attributeRange", `monster-attr-${key}`);
    }
  }

  if (values.presenceEnabled) {
    const dt = parseStrictInt(values.presenceDt);
    if (dt === null || dt < 0 || dt > L.presenceDtMax) {
      pushUnique("presenceDtRange", "monster-presence-dt");
    }
    if (!isValidBoundedDiceFormula(values.presenceDamageFormula)) {
      pushUnique("invalidPresenceDice", "monster-presence-damage");
    }
    if (values.presenceImmunityNex.trim().length > 0) {
      const immunity = parseStrictInt(values.presenceImmunityNex);
      if (
        immunity === null ||
        immunity < L.immunityNexMin ||
        immunity > L.immunityNexMax
      ) {
        pushUnique("presenceImmunityRange", "monster-presence-immunity");
      }
    }
  }

  if (values.skills.length > L.skillsMax) {
    pushUnique("skillsLimit", "monster-add-skill");
  }
  const seenSkillSlugs = new Set<string>();
  values.skills.forEach((skill, index) => {
    const slug = skill.slug.trim();
    if (slug.length === 0 || slug.length > 80) {
      pushUnique("skillSlugRequired", `monster-skill-slug-${index}`);
    } else {
      const normalized = slug.toLowerCase();
      if (seenSkillSlugs.has(normalized)) {
        pushUnique("duplicateSkillSlug", `monster-skill-slug-${index}`);
      }
      seenSkillSlugs.add(normalized);
    }
    const bonus = parseStrictInt(skill.bonus);
    if (bonus === null || bonus < L.bonusMin || bonus > L.bonusMax) {
      pushUnique("skillBonusRange", `monster-skill-bonus-${index}`);
    }
  });

  if (values.attacks.length > L.attacksMax) {
    pushUnique("attacksLimit", "monster-add-attack");
  }
  const seenAttackIds = new Set<string>();
  values.attacks.forEach((attack, index) => {
    const id = attack.id.trim();
    if (id.length === 0 || id.length > 64 || seenAttackIds.has(id)) {
      pushUnique("duplicateAttackId", `monster-attack-name-${index}`);
    }
    seenAttackIds.add(id);

    const name = attack.name.trim();
    if (name.length === 0 || name.length > 120) {
      pushUnique("attackNameRequired", `monster-attack-name-${index}`);
    }
    const bonus = parseStrictInt(attack.attackBonus);
    if (bonus === null || bonus < L.bonusMin || bonus > L.bonusMax) {
      pushUnique("attackBonusRange", `monster-attack-bonus-${index}`);
    }
    if (!isValidBoundedDiceFormula(attack.damageFormula)) {
      pushUnique("invalidAttackDice", `monster-attack-damage-${index}`);
    }
    const critRange = parseStrictInt(attack.criticalRange);
    if (
      critRange === null ||
      critRange < L.critRangeMin ||
      critRange > L.critRangeMax
    ) {
      pushUnique("attackCriticalRange", `monster-attack-crit-range-${index}`);
    }
    const critMult = parseStrictInt(attack.criticalMultiplier);
    if (
      critMult === null ||
      critMult < L.critMultMin ||
      critMult > L.critMultMax
    ) {
      pushUnique(
        "attackCriticalMultiplier",
        `monster-attack-crit-mult-${index}`,
      );
    }
    const damageType = attack.damageType.trim();
    if (damageType.length === 0 || damageType.length > 80) {
      pushUnique("attackDamageTypeRequired", `monster-attack-type-${index}`);
    }
    if (attack.notes.trim().length > 1000) {
      pushUnique("attackNotesLimit", `monster-attack-notes-${index}`);
    }
  });

  if (values.abilities.length > L.abilitiesMax) {
    pushUnique("abilitiesLimit", "monster-add-ability");
  }
  const seenAbilityIds = new Set<string>();
  values.abilities.forEach((ability, index) => {
    const id = ability.id.trim();
    if (id.length === 0 || id.length > 64 || seenAbilityIds.has(id)) {
      pushUnique("duplicateAbilityId", `monster-ability-name-${index}`);
    }
    seenAbilityIds.add(id);

    const name = ability.name.trim();
    if (name.length === 0 || name.length > 120) {
      pushUnique("abilityNameRequired", `monster-ability-name-${index}`);
    }
    const description = ability.description.trim();
    if (description.length === 0 || description.length > L.descriptionMax) {
      pushUnique(
        "abilityDescriptionRequired",
        `monster-ability-description-${index}`,
      );
    }
  });

  if (values.fearEnigma.trim().length > L.fearEnigmaMax) {
    pushUnique("fearEnigmaLimit", "monster-fear-enigma");
  }

  return errors;
}

export function toggleSecondaryElement(
  values: Pick<MonsterFormValues, "element" | "secondaryElements">,
  element: ParanormalElement,
): ParanormalElement[] {
  if (element === values.element) {
    return values.secondaryElements;
  }
  return values.secondaryElements.includes(element)
    ? values.secondaryElements.filter((entry) => entry !== element)
    : [...values.secondaryElements, element];
}

export function buildMonsterPayload(
  values: MonsterFormValues,
  options: { isEdit?: boolean } = {},
): MonsterWritePayload {
  const secondaryElements: ParanormalElement[] = [];
  for (const element of values.secondaryElements) {
    if (element === values.element) continue;
    if (!secondaryElements.includes(element)) {
      secondaryElements.push(element);
    }
  }

  const threatData: MonsterThreatData = {
    vd: Number(values.vd.trim()),
    element: values.element,
    secondaryElements,
    creatureType: values.creatureType.trim(),
    size: values.size,
    defense: Number(values.defense.trim()),
    hp: {
      max: Number(values.hpMax.trim()),
      bloodied: Number(values.hpBloodied.trim()),
    },
    presenceDisturbance: values.presenceEnabled
      ? {
          dt: Number(values.presenceDt.trim()),
          damageFormula: values.presenceDamageFormula.trim(),
          immunityNex: values.presenceImmunityNex.trim()
            ? Number(values.presenceImmunityNex.trim())
            : null,
        }
      : null,
    senses: values.senses.trim(),
    movement: values.movement.trim(),
    resistances: values.resistances.trim(),
    vulnerabilities: values.vulnerabilities.trim(),
    attributes: {
      agility: Number(values.attributes.agility.trim()),
      strength: Number(values.attributes.strength.trim()),
      intellect: Number(values.attributes.intellect.trim()),
      presence: Number(values.attributes.presence.trim()),
      vigor: Number(values.attributes.vigor.trim()),
    },
    skills: values.skills.map((skill) => ({
      slug: skill.slug.trim(),
      bonus: Number(skill.bonus.trim()),
    })),
    attacks: values.attacks.map((attack) => ({
      id: attack.id.trim(),
      name: attack.name.trim(),
      attackAttribute: attack.attackAttribute,
      attackBonus: Number(attack.attackBonus.trim()),
      damageFormula: attack.damageFormula.trim(),
      criticalRange: Number(attack.criticalRange.trim()),
      criticalMultiplier: Number(attack.criticalMultiplier.trim()),
      damageType: attack.damageType.trim(),
      notes: attack.notes.trim(),
    })),
    abilities: values.abilities.map((ability) => ({
      id: ability.id.trim(),
      name: ability.name.trim(),
      actionType: ability.actionType,
      description: ability.description.trim(),
    })),
    fearEnigma: values.fearEnigma.trim() ? values.fearEnigma.trim() : null,
  };

  const basePayload: MonsterWritePayload = {
    name: values.name.trim(),
    description: values.description.trim(),
    imageAssetId: values.imageAssetId.trim() || null,
    data: threatData,
  };

  if (options.isEdit) {
    return basePayload;
  }

  return {
    scope: values.scope,
    campaignId:
      values.scope === "campaign" ? values.campaignId.trim() || null : null,
    ...basePayload,
  };
}

export function addSkillRow(
  rows: readonly MonsterSkillFormRow[],
): MonsterSkillFormRow[] {
  return [...rows, { slug: "", bonus: "0" }];
}

export function updateSkillRow(
  rows: readonly MonsterSkillFormRow[],
  index: number,
  patch: Partial<MonsterSkillFormRow>,
): MonsterSkillFormRow[] {
  return rows.map((row, rowIndex) =>
    rowIndex === index ? { ...row, ...patch } : row,
  );
}

export function removeSkillRow(
  rows: readonly MonsterSkillFormRow[],
  index: number,
): MonsterSkillFormRow[] {
  return rows.filter((_, rowIndex) => rowIndex !== index);
}

export function addAttackRow(
  rows: readonly MonsterAttackFormRow[],
): MonsterAttackFormRow[] {
  return [
    ...rows,
    {
      id: createRowId(),
      name: "",
      attackAttribute: "strength",
      attackBonus: "0",
      damageFormula: "1d6",
      criticalRange: String(MONSTER_FORM_LIMITS.defaultCriticalRange),
      criticalMultiplier: String(MONSTER_FORM_LIMITS.defaultCriticalMultiplier),
      damageType: MONSTER_FORM_LIMITS.defaultDamageType,
      notes: "",
    },
  ];
}

export function updateAttackRow(
  rows: readonly MonsterAttackFormRow[],
  index: number,
  patch: Partial<MonsterAttackFormRow>,
): MonsterAttackFormRow[] {
  return rows.map((row, rowIndex) =>
    rowIndex === index ? { ...row, ...patch } : row,
  );
}

export function removeAttackRow(
  rows: readonly MonsterAttackFormRow[],
  index: number,
): MonsterAttackFormRow[] {
  return rows.filter((_, rowIndex) => rowIndex !== index);
}

export function addAbilityRow(
  rows: readonly MonsterAbilityFormRow[],
): MonsterAbilityFormRow[] {
  return [
    ...rows,
    {
      id: createRowId(),
      name: "",
      actionType: "standard",
      description: "",
    },
  ];
}

export function updateAbilityRow(
  rows: readonly MonsterAbilityFormRow[],
  index: number,
  patch: Partial<MonsterAbilityFormRow>,
): MonsterAbilityFormRow[] {
  return rows.map((row, rowIndex) =>
    rowIndex === index ? { ...row, ...patch } : row,
  );
}

export function removeAbilityRow(
  rows: readonly MonsterAbilityFormRow[],
  index: number,
): MonsterAbilityFormRow[] {
  return rows.filter((_, rowIndex) => rowIndex !== index);
}
