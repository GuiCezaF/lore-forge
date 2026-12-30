import type {
  CreatureSize,
  MonsterAbility,
  MonsterAbilityActionType,
  MonsterAttack,
  MonsterAttackAttribute,
  MonsterThreatData,
  ParanormalElement,
} from "@/app/types/entities";

export const PARANORMAL_ELEMENTS: readonly ParanormalElement[] = [
  "blood",
  "death",
  "knowledge",
  "energy",
  "fear",
  "mundane",
];

export const CREATURE_SIZES: readonly CreatureSize[] = [
  "tiny",
  "small",
  "medium",
  "large",
  "huge",
  "colossal",
];

export const MONSTER_ATTRIBUTES: readonly MonsterAttackAttribute[] = [
  "agility",
  "strength",
  "intellect",
  "presence",
  "vigor",
];

export const MONSTER_ACTION_TYPES: readonly MonsterAbilityActionType[] = [
  "passive",
  "free",
  "standard",
  "movement",
  "reaction",
  "full",
];

export const MONSTER_FORM_LIMITS = {
  vdMax: 999,
  defenseMax: 200,
  hpMax: 100000,
  attributeMin: -5,
  attributeMax: 20,
  presenceDtMax: 100,
  immunityNexMin: 5,
  immunityNexMax: 99,
  skillsMax: 40,
  attacksMax: 20,
  abilitiesMax: 30,
  bonusMin: -50,
  bonusMax: 100,
  critRangeMin: 1,
  critRangeMax: 20,
  critMultMin: 2,
  critMultMax: 6,
  descriptionMax: 4000,
  fearEnigmaMax: 4000,
  diceMaxLength: 60,
  diceMaxTerms: 10,
  diceCountMax: 100,
  diceSidesMin: 2,
  diceSidesMax: 1000,
  diceFlatMax: 10000,
  defaultVd: 20,
  defaultDefense: 10,
  defaultHpMax: 20,
  defaultHpBloodied: 10,
  defaultAttribute: 1,
  defaultCreatureType: "Criatura",
  defaultMovement: "9m",
  defaultDamageType: "Cortante",
  defaultCriticalRange: 20,
  defaultCriticalMultiplier: 2,
} as const;

const DICE_TERM_PATTERN = /^([0-9]+)([dD]([0-9]+))?$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIntegerInRange(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

function normalizeInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  return isIntegerInRange(value, min, max) ? value : fallback;
}

function normalizeEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" &&
    (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function normalizeBoundedString(
  value: unknown,
  fallback: string,
  maxLength: number,
  allowEmpty: boolean,
): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!allowEmpty && trimmed.length === 0) return fallback;
  return trimmed.slice(0, maxLength);
}

export function createRowId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `row-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function isValidBoundedDiceFormula(formula: string): boolean {
  if (typeof formula !== "string") {
    return false;
  }
  const trimmed = formula.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > MONSTER_FORM_LIMITS.diceMaxLength
  ) {
    return false;
  }

  const terms: string[] = [];
  let termStart = 0;

  for (let index = 0; index < trimmed.length; index += 1) {
    const ch = trimmed[index];
    if (ch === "+" || ch === "-") {
      const part = trimmed.slice(termStart, index).trim();
      if (part.length === 0) return false;
      terms.push(part);
      termStart = index + 1;
    }
  }

  const lastPart = trimmed.slice(termStart).trim();
  if (lastPart.length === 0) return false;
  terms.push(lastPart);

  if (terms.length > MONSTER_FORM_LIMITS.diceMaxTerms) {
    return false;
  }

  for (const term of terms) {
    const match = DICE_TERM_PATTERN.exec(term);
    if (!match) return false;

    const firstNumberText = match[1];
    const sidesText = match[3];
    if (sidesText !== undefined) {
      const count = Number(firstNumberText);
      const sides = Number(sidesText);
      if (
        !isIntegerInRange(count, 1, MONSTER_FORM_LIMITS.diceCountMax) ||
        !isIntegerInRange(
          sides,
          MONSTER_FORM_LIMITS.diceSidesMin,
          MONSTER_FORM_LIMITS.diceSidesMax,
        )
      ) {
        return false;
      }
    } else {
      const flat = Number(firstNumberText);
      if (!isIntegerInRange(flat, 0, MONSTER_FORM_LIMITS.diceFlatMax)) {
        return false;
      }
    }
  }

  return true;
}

export function createDefaultMonsterThreatData(): MonsterThreatData {
  const L = MONSTER_FORM_LIMITS;
  return {
    vd: L.defaultVd,
    element: "blood",
    secondaryElements: [],
    creatureType: L.defaultCreatureType,
    size: "medium",
    defense: L.defaultDefense,
    hp: { max: L.defaultHpMax, bloodied: L.defaultHpBloodied },
    presenceDisturbance: null,
    senses: "",
    movement: L.defaultMovement,
    resistances: "",
    vulnerabilities: "",
    attributes: {
      agility: L.defaultAttribute,
      strength: L.defaultAttribute,
      intellect: L.defaultAttribute,
      presence: L.defaultAttribute,
      vigor: L.defaultAttribute,
    },
    skills: [],
    attacks: [],
    abilities: [],
    fearEnigma: null,
  };
}

function normalizeHp(rawHp: unknown): MonsterThreatData["hp"] {
  const L = MONSTER_FORM_LIMITS;
  if (typeof rawHp === "number") {
    if (isIntegerInRange(rawHp, 1, L.hpMax)) {
      return { max: rawHp, bloodied: Math.floor(rawHp / 2) };
    }
    return { max: L.defaultHpMax, bloodied: L.defaultHpBloodied };
  }
  if (isRecord(rawHp)) {
    const max = normalizeInt(rawHp.max, 1, L.hpMax, L.defaultHpMax);
    const bloodied = normalizeInt(rawHp.bloodied, 0, max, Math.floor(max / 2));
    return { max, bloodied };
  }
  return { max: L.defaultHpMax, bloodied: L.defaultHpBloodied };
}

function normalizePresence(
  rawPresence: unknown,
): MonsterThreatData["presenceDisturbance"] {
  const L = MONSTER_FORM_LIMITS;
  if (!isRecord(rawPresence)) return null;
  const dt = normalizeInt(rawPresence.dt, 0, L.presenceDtMax, 15);
  const damageFormula =
    typeof rawPresence.damageFormula === "string" &&
    isValidBoundedDiceFormula(rawPresence.damageFormula)
      ? rawPresence.damageFormula.trim()
      : "1d6";
  const immunityNex =
    rawPresence.immunityNex === null || rawPresence.immunityNex === undefined
      ? null
      : isIntegerInRange(
            rawPresence.immunityNex,
            L.immunityNexMin,
            L.immunityNexMax,
          )
        ? rawPresence.immunityNex
        : null;
  return { dt, damageFormula, immunityNex };
}

export function normalizeMonsterThreatData(raw: unknown): MonsterThreatData {
  const L = MONSTER_FORM_LIMITS;
  const defaults = createDefaultMonsterThreatData();
  if (!isRecord(raw)) return defaults;

  const rawAttrs = isRecord(raw.attributes) ? raw.attributes : {};
  const rawSkills = Array.isArray(raw.skills) ? raw.skills : [];
  const rawAttacks = Array.isArray(raw.attacks) ? raw.attacks : [];
  const rawAbilities = Array.isArray(raw.abilities) ? raw.abilities : [];

  const skills = rawSkills
    .filter(isRecord)
    .slice(0, L.skillsMax)
    .map((skill) => ({
      slug: normalizeBoundedString(skill.slug, "", 80, true),
      bonus: normalizeInt(skill.bonus, L.bonusMin, L.bonusMax, 0),
    }))
    .filter((skill) => skill.slug.length > 0);

  const attacks: MonsterAttack[] = rawAttacks
    .filter(isRecord)
    .slice(0, L.attacksMax)
    .map((attack) => ({
      id: normalizeBoundedString(attack.id, createRowId(), 64, false),
      name: normalizeBoundedString(attack.name, "Ataque", 120, false),
      attackAttribute: normalizeEnum(
        attack.attackAttribute,
        MONSTER_ATTRIBUTES,
        "strength",
      ),
      attackBonus: normalizeInt(attack.attackBonus, L.bonusMin, L.bonusMax, 0),
      damageFormula:
        typeof attack.damageFormula === "string" &&
        isValidBoundedDiceFormula(attack.damageFormula)
          ? attack.damageFormula.trim()
          : "1d6",
      criticalRange: normalizeInt(
        attack.criticalRange,
        L.critRangeMin,
        L.critRangeMax,
        L.defaultCriticalRange,
      ),
      criticalMultiplier: normalizeInt(
        attack.criticalMultiplier,
        L.critMultMin,
        L.critMultMax,
        L.defaultCriticalMultiplier,
      ),
      damageType: normalizeBoundedString(
        attack.damageType,
        L.defaultDamageType,
        80,
        false,
      ),
      notes: normalizeBoundedString(attack.notes, "", 1000, true),
    }));

  const abilities: MonsterAbility[] = rawAbilities
    .filter(isRecord)
    .slice(0, L.abilitiesMax)
    .map((ability) => ({
      id: normalizeBoundedString(ability.id, createRowId(), 64, false),
      name: normalizeBoundedString(ability.name, "Habilidade", 120, false),
      actionType: normalizeEnum(
        ability.actionType,
        MONSTER_ACTION_TYPES,
        "standard",
      ),
      description: normalizeBoundedString(
        ability.description,
        "Sem descrição.",
        4000,
        false,
      ),
    }));

  const fearEnigma =
    typeof raw.fearEnigma === "string" && raw.fearEnigma.trim().length > 0
      ? raw.fearEnigma.trim().slice(0, L.fearEnigmaMax)
      : null;

  const element = normalizeEnum(
    raw.element,
    PARANORMAL_ELEMENTS,
    defaults.element,
  );
  const secondaryElements: ParanormalElement[] = [];
  if (Array.isArray(raw.secondaryElements)) {
    for (const entry of raw.secondaryElements) {
      const match = PARANORMAL_ELEMENTS.find(
        (candidate) => candidate === entry,
      );
      if (!match || match === element) continue;
      if (!secondaryElements.includes(match)) {
        secondaryElements.push(match);
      }
    }
  }

  return {
    vd: normalizeInt(raw.vd, 0, L.vdMax, defaults.vd),
    element,
    secondaryElements,
    creatureType: normalizeBoundedString(
      raw.creatureType,
      defaults.creatureType,
      120,
      false,
    ),
    size: normalizeEnum(raw.size, CREATURE_SIZES, defaults.size),
    defense: normalizeInt(raw.defense, 0, L.defenseMax, defaults.defense),
    hp: normalizeHp(raw.hp),
    presenceDisturbance: normalizePresence(raw.presenceDisturbance),
    senses: normalizeBoundedString(raw.senses, "", 500, true),
    movement: normalizeBoundedString(
      raw.movement,
      defaults.movement,
      120,
      false,
    ),
    resistances: normalizeBoundedString(raw.resistances, "", 500, true),
    vulnerabilities: normalizeBoundedString(raw.vulnerabilities, "", 500, true),
    attributes: {
      agility: normalizeInt(
        rawAttrs.agility,
        L.attributeMin,
        L.attributeMax,
        L.defaultAttribute,
      ),
      strength: normalizeInt(
        rawAttrs.strength,
        L.attributeMin,
        L.attributeMax,
        L.defaultAttribute,
      ),
      intellect: normalizeInt(
        rawAttrs.intellect,
        L.attributeMin,
        L.attributeMax,
        L.defaultAttribute,
      ),
      presence: normalizeInt(
        rawAttrs.presence,
        L.attributeMin,
        L.attributeMax,
        L.defaultAttribute,
      ),
      vigor: normalizeInt(
        rawAttrs.vigor,
        L.attributeMin,
        L.attributeMax,
        L.defaultAttribute,
      ),
    },
    skills,
    attacks,
    abilities,
    fearEnigma,
  };
}
