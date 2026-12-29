import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

export const MONSTER_ELEMENTS = [
  'blood',
  'death',
  'knowledge',
  'energy',
  'fear',
  'mundane',
] as const;

export type MonsterElement = (typeof MONSTER_ELEMENTS)[number];

export const MONSTER_SIZES = [
  'tiny',
  'small',
  'medium',
  'large',
  'huge',
  'colossal',
] as const;

export type MonsterSize = (typeof MONSTER_SIZES)[number];

export const MONSTER_ATTRIBUTES = [
  'agility',
  'strength',
  'intellect',
  'presence',
  'vigor',
] as const;

export type MonsterAttribute = (typeof MONSTER_ATTRIBUTES)[number];

export const MONSTER_ACTION_TYPES = [
  'passive',
  'free',
  'standard',
  'movement',
  'reaction',
  'full',
] as const;

export type MonsterActionType = (typeof MONSTER_ACTION_TYPES)[number];

export interface MonsterHp {
  max: number;
  bloodied: number;
}

export interface MonsterPresenceDisturbance {
  dt: number;
  damageFormula: string;
  immunityNex: number | null;
}

export interface MonsterAttributes {
  agility: number;
  strength: number;
  intellect: number;
  presence: number;
  vigor: number;
}

export interface MonsterSkill {
  slug: string;
  bonus: number;
}

export interface MonsterAttack {
  id: string;
  name: string;
  attackAttribute: MonsterAttribute;
  attackBonus: number;
  damageFormula: string;
  criticalRange: number;
  criticalMultiplier: number;
  damageType: string;
  notes: string;
}

export interface MonsterAbility {
  id: string;
  name: string;
  actionType: MonsterActionType;
  description: string;
}

export interface MonsterThreatData {
  vd: number;
  element: MonsterElement;
  secondaryElements: MonsterElement[];
  creatureType: string;
  size: MonsterSize;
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
}

export const MONSTER_LIMITS = {
  vdMin: 0,
  vdMax: 999,
  defaultVd: 20,
  defenseMin: 0,
  defenseMax: 200,
  defaultDefense: 10,
  hpMaxMin: 1,
  hpMaxMax: 100000,
  defaultHpMax: 20,
  defaultHpBloodied: 10,
  dtMin: 0,
  dtMax: 100,
  immunityNexMin: 5,
  immunityNexMax: 99,
  attributeMin: -5,
  attributeMax: 20,
  defaultAttribute: 1,
  creatureTypeMin: 1,
  creatureTypeMax: 120,
  defaultCreatureType: 'Criatura',
  movementMin: 1,
  movementMax: 120,
  defaultMovement: '9m',
  shortTextMax: 500,
  skillsMax: 40,
  skillSlugMin: 1,
  skillSlugMax: 80,
  bonusMin: -50,
  bonusMax: 100,
  attacksMax: 20,
  entryIdMin: 1,
  entryIdMax: 64,
  entryNameMin: 1,
  entryNameMax: 120,
  criticalRangeMin: 1,
  criticalRangeMax: 20,
  criticalMultiplierMin: 2,
  criticalMultiplierMax: 6,
  damageTypeMin: 1,
  damageTypeMax: 80,
  notesMax: 1000,
  abilitiesMax: 30,
  descriptionMax: 4000,
  fearEnigmaMax: 4000,
  diceFormulaMaxLength: 60,
  diceFormulaMaxTerms: 10,
  diceCountMin: 1,
  diceCountMax: 100,
  diceSidesMin: 2,
  diceSidesMax: 1000,
  diceFlatMin: 0,
  diceFlatMax: 10000,
} as const;

const DICE_TERM_PATTERN = /^([0-9]+)([dD]([0-9]+))?$/;

/**
 * Validates an additive/subtractive dice expression without regex backtracking
 * or dynamic evaluation.
 */
export function isValidBoundedDiceFormula(raw: string): boolean {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > MONSTER_LIMITS.diceFormulaMaxLength
  ) {
    return false;
  }

  const terms: string[] = [];
  let termStart = 0;

  for (let index = 0; index < trimmed.length; index += 1) {
    const ch = trimmed[index];
    if (ch === '+' || ch === '-') {
      const part = trimmed.slice(termStart, index).trim();
      if (part.length === 0) {
        return false;
      }
      terms.push(part);
      termStart = index + 1;
    }
  }

  const lastPart = trimmed.slice(termStart).trim();
  if (lastPart.length === 0) {
    return false;
  }
  terms.push(lastPart);

  if (terms.length > MONSTER_LIMITS.diceFormulaMaxTerms) {
    return false;
  }

  for (const term of terms) {
    const match = DICE_TERM_PATTERN.exec(term);
    if (!match) {
      return false;
    }
    const firstNumberText = match[1];
    const sidesText = match[3];

    if (sidesText !== undefined) {
      const count = Number(firstNumberText);
      const sides = Number(sidesText);
      if (
        !Number.isInteger(count) ||
        !Number.isInteger(sides) ||
        count < MONSTER_LIMITS.diceCountMin ||
        count > MONSTER_LIMITS.diceCountMax ||
        sides < MONSTER_LIMITS.diceSidesMin ||
        sides > MONSTER_LIMITS.diceSidesMax
      ) {
        return false;
      }
    } else {
      const flatValue = Number(firstNumberText);
      if (
        !Number.isInteger(flatValue) ||
        flatValue < MONSTER_LIMITS.diceFlatMin ||
        flatValue > MONSTER_LIMITS.diceFlatMax
      ) {
        return false;
      }
    }
  }

  return true;
}

const boundedDiceFormulaSchema = z
  .string()
  .trim()
  .min(1, 'Formula de dano e obrigatoria')
  .max(
    MONSTER_LIMITS.diceFormulaMaxLength,
    `Formula deve ter no maximo ${MONSTER_LIMITS.diceFormulaMaxLength} caracteres`,
  )
  .refine(isValidBoundedDiceFormula, {
    message: 'Formula de dados invalida',
  });

const attributeValueSchema = z
  .number()
  .int()
  .min(MONSTER_LIMITS.attributeMin)
  .max(MONSTER_LIMITS.attributeMax);

const hpSchema = z
  .strictObject({
    max: z
      .number()
      .int()
      .min(MONSTER_LIMITS.hpMaxMin)
      .max(MONSTER_LIMITS.hpMaxMax),
    bloodied: z.number().int().min(0).max(MONSTER_LIMITS.hpMaxMax),
  })
  .refine((hp) => hp.bloodied <= hp.max, {
    message: 'hp.bloodied must be less than or equal to hp.max',
    path: ['bloodied'],
  });

const presenceDisturbanceSchema = z.strictObject({
  dt: z.number().int().min(MONSTER_LIMITS.dtMin).max(MONSTER_LIMITS.dtMax),
  damageFormula: boundedDiceFormulaSchema,
  immunityNex: z
    .number()
    .int()
    .min(MONSTER_LIMITS.immunityNexMin)
    .max(MONSTER_LIMITS.immunityNexMax)
    .nullable(),
});

const skillSchema = z.strictObject({
  slug: z
    .string()
    .trim()
    .min(MONSTER_LIMITS.skillSlugMin)
    .max(MONSTER_LIMITS.skillSlugMax),
  bonus: z
    .number()
    .int()
    .min(MONSTER_LIMITS.bonusMin)
    .max(MONSTER_LIMITS.bonusMax),
});

const attackSchema = z.strictObject({
  id: z
    .string()
    .trim()
    .min(MONSTER_LIMITS.entryIdMin)
    .max(MONSTER_LIMITS.entryIdMax),
  name: z
    .string()
    .trim()
    .min(MONSTER_LIMITS.entryNameMin)
    .max(MONSTER_LIMITS.entryNameMax),
  attackAttribute: z.enum(MONSTER_ATTRIBUTES),
  attackBonus: z
    .number()
    .int()
    .min(MONSTER_LIMITS.bonusMin)
    .max(MONSTER_LIMITS.bonusMax),
  damageFormula: boundedDiceFormulaSchema,
  criticalRange: z
    .number()
    .int()
    .min(MONSTER_LIMITS.criticalRangeMin)
    .max(MONSTER_LIMITS.criticalRangeMax),
  criticalMultiplier: z
    .number()
    .int()
    .min(MONSTER_LIMITS.criticalMultiplierMin)
    .max(MONSTER_LIMITS.criticalMultiplierMax),
  damageType: z
    .string()
    .trim()
    .min(MONSTER_LIMITS.damageTypeMin)
    .max(MONSTER_LIMITS.damageTypeMax),
  notes: z.string().trim().max(MONSTER_LIMITS.notesMax),
});

const abilitySchema = z.strictObject({
  id: z
    .string()
    .trim()
    .min(MONSTER_LIMITS.entryIdMin)
    .max(MONSTER_LIMITS.entryIdMax),
  name: z
    .string()
    .trim()
    .min(MONSTER_LIMITS.entryNameMin)
    .max(MONSTER_LIMITS.entryNameMax),
  actionType: z.enum(MONSTER_ACTION_TYPES),
  description: z.string().trim().min(1).max(MONSTER_LIMITS.descriptionMax),
});

const fearEnigmaSchema = z
  .string()
  .trim()
  .max(MONSTER_LIMITS.fearEnigmaMax)
  .transform((value) => (value.length === 0 ? null : value))
  .nullable();

const monsterThreatDataSchema = z
  .strictObject({
    vd: z.number().int().min(MONSTER_LIMITS.vdMin).max(MONSTER_LIMITS.vdMax),
    element: z.enum(MONSTER_ELEMENTS),
    secondaryElements: z
      .array(z.enum(MONSTER_ELEMENTS), 'Elementos secundários inválidos')
      .max(5, 'Elementos secundários devem ter no máximo 5 itens')
      .optional()
      .default([]),
    creatureType: z
      .string()
      .trim()
      .min(MONSTER_LIMITS.creatureTypeMin)
      .max(MONSTER_LIMITS.creatureTypeMax),
    size: z.enum(MONSTER_SIZES),
    defense: z
      .number()
      .int()
      .min(MONSTER_LIMITS.defenseMin)
      .max(MONSTER_LIMITS.defenseMax),
    hp: hpSchema,
    presenceDisturbance: presenceDisturbanceSchema.nullable(),
    senses: z.string().trim().max(MONSTER_LIMITS.shortTextMax),
    movement: z
      .string()
      .trim()
      .min(MONSTER_LIMITS.movementMin)
      .max(MONSTER_LIMITS.movementMax),
    resistances: z.string().trim().max(MONSTER_LIMITS.shortTextMax),
    vulnerabilities: z.string().trim().max(MONSTER_LIMITS.shortTextMax),
    attributes: z.strictObject({
      agility: attributeValueSchema,
      strength: attributeValueSchema,
      intellect: attributeValueSchema,
      presence: attributeValueSchema,
      vigor: attributeValueSchema,
    }),
    skills: z.array(skillSchema).max(MONSTER_LIMITS.skillsMax),
    attacks: z.array(attackSchema).max(MONSTER_LIMITS.attacksMax),
    abilities: z.array(abilitySchema).max(MONSTER_LIMITS.abilitiesMax),
    fearEnigma: fearEnigmaSchema,
  })
  .superRefine((data, context) => {
    const seenSkillSlugs = new Set<string>();
    for (const [index, skill] of data.skills.entries()) {
      const normalized = skill.slug.toLowerCase();
      if (seenSkillSlugs.has(normalized)) {
        context.addIssue({
          code: 'custom',
          path: ['skills', index, 'slug'],
          message: `Duplicate skill slug: ${skill.slug}`,
        });
      }
      seenSkillSlugs.add(normalized);
    }

    const seenAttackIds = new Set<string>();
    for (const [index, attack] of data.attacks.entries()) {
      if (seenAttackIds.has(attack.id)) {
        context.addIssue({
          code: 'custom',
          path: ['attacks', index, 'id'],
          message: `Duplicate attack id: ${attack.id}`,
        });
      }
      seenAttackIds.add(attack.id);
    }

    const seenAbilityIds = new Set<string>();
    for (const [index, ability] of data.abilities.entries()) {
      if (seenAbilityIds.has(ability.id)) {
        context.addIssue({
          code: 'custom',
          path: ['abilities', index, 'id'],
          message: `Duplicate ability id: ${ability.id}`,
        });
      }
      seenAbilityIds.add(ability.id);
    }
  });

export function createDefaultMonsterThreatData(): MonsterThreatData {
  return {
    vd: MONSTER_LIMITS.defaultVd,
    element: 'blood',
    secondaryElements: [],
    creatureType: MONSTER_LIMITS.defaultCreatureType,
    size: 'medium',
    defense: MONSTER_LIMITS.defaultDefense,
    hp: {
      max: MONSTER_LIMITS.defaultHpMax,
      bloodied: MONSTER_LIMITS.defaultHpBloodied,
    },
    presenceDisturbance: null,
    senses: '',
    movement: MONSTER_LIMITS.defaultMovement,
    resistances: '',
    vulnerabilities: '',
    attributes: {
      agility: MONSTER_LIMITS.defaultAttribute,
      strength: MONSTER_LIMITS.defaultAttribute,
      intellect: MONSTER_LIMITS.defaultAttribute,
      presence: MONSTER_LIMITS.defaultAttribute,
      vigor: MONSTER_LIMITS.defaultAttribute,
    },
    skills: [],
    attacks: [],
    abilities: [],
    fearEnigma: null,
  };
}

export function validateMonsterThreatData(raw: unknown): MonsterThreatData {
  const result = monsterThreatDataSchema.safeParse(raw);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const path = firstIssue?.path.join('.') || 'data';
    const message = firstIssue?.message ?? 'Invalid monster threat data';
    throw new BadRequestException(`${path}: ${message}`);
  }
  return {
    ...result.data,
    secondaryElements: normalizeSecondaryElements(
      result.data.secondaryElements,
      result.data.element,
    ),
  };
}

function normalizeSecondaryElements(
  values: readonly MonsterElement[],
  element: MonsterElement,
): MonsterElement[] {
  const seen = new Set<MonsterElement>([element]);
  const normalized: MonsterElement[] = [];
  for (const value of values) {
    if (seen.has(value)) continue;
    seen.add(value);
    normalized.push(value);
  }
  return normalized;
}

function normalizeSecondaryElementList(raw: unknown): MonsterElement[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (value): value is MonsterElement =>
      typeof value === 'string' &&
      (MONSTER_ELEMENTS as readonly string[]).includes(value),
  );
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeIntInRange(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return fallback;
  }
  if (value < min || value > max) {
    return fallback;
  }
  return value;
}

function normalizeEnum<T extends readonly string[]>(
  value: unknown,
  allowed: T,
  fallback: T[number],
): T[number] {
  if (
    typeof value === 'string' &&
    (allowed as readonly string[]).includes(value)
  ) {
    return value;
  }
  return fallback;
}

function normalizeTrimmedString(
  value: unknown,
  min: number,
  max: number,
  fallback: string,
): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    return fallback;
  }
  return trimmed;
}

function normalizeHp(rawHp: unknown): MonsterHp {
  if (typeof rawHp === 'number') {
    if (
      Number.isInteger(rawHp) &&
      rawHp >= MONSTER_LIMITS.hpMaxMin &&
      rawHp <= MONSTER_LIMITS.hpMaxMax
    ) {
      return {
        max: rawHp,
        bloodied: Math.floor(rawHp / 2),
      };
    }
    return {
      max: MONSTER_LIMITS.defaultHpMax,
      bloodied: MONSTER_LIMITS.defaultHpBloodied,
    };
  }

  if (isPlainRecord(rawHp)) {
    const max = normalizeIntInRange(
      rawHp.max,
      MONSTER_LIMITS.hpMaxMin,
      MONSTER_LIMITS.hpMaxMax,
      MONSTER_LIMITS.defaultHpMax,
    );
    const bloodiedFallback = Math.floor(max / 2);
    const bloodied = normalizeIntInRange(
      rawHp.bloodied,
      0,
      max,
      bloodiedFallback,
    );
    return { max, bloodied };
  }

  return {
    max: MONSTER_LIMITS.defaultHpMax,
    bloodied: MONSTER_LIMITS.defaultHpBloodied,
  };
}

function normalizePresenceDisturbance(
  rawValue: unknown,
): MonsterPresenceDisturbance | null {
  const result = presenceDisturbanceSchema.safeParse(rawValue);
  return result.success ? result.data : null;
}

function normalizeSkills(rawValue: unknown): MonsterSkill[] {
  if (!Array.isArray(rawValue)) {
    return [];
  }
  const seenSlugs = new Set<string>();
  const skills: MonsterSkill[] = [];
  for (const item of rawValue) {
    if (skills.length >= MONSTER_LIMITS.skillsMax) {
      break;
    }
    const parsed = skillSchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    const key = parsed.data.slug.toLowerCase();
    if (seenSlugs.has(key)) {
      continue;
    }
    seenSlugs.add(key);
    skills.push(parsed.data);
  }
  return skills;
}

function normalizeAttacks(rawValue: unknown): MonsterAttack[] {
  if (!Array.isArray(rawValue)) {
    return [];
  }
  const seenIds = new Set<string>();
  const attacks: MonsterAttack[] = [];
  for (const item of rawValue) {
    if (attacks.length >= MONSTER_LIMITS.attacksMax) {
      break;
    }
    const parsed = attackSchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    if (seenIds.has(parsed.data.id)) {
      continue;
    }
    seenIds.add(parsed.data.id);
    attacks.push(parsed.data);
  }
  return attacks;
}

function normalizeAbilities(rawValue: unknown): MonsterAbility[] {
  if (!Array.isArray(rawValue)) {
    return [];
  }
  const seenIds = new Set<string>();
  const abilities: MonsterAbility[] = [];
  for (const item of rawValue) {
    if (abilities.length >= MONSTER_LIMITS.abilitiesMax) {
      break;
    }
    const parsed = abilitySchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    if (seenIds.has(parsed.data.id)) {
      continue;
    }
    seenIds.add(parsed.data.id);
    abilities.push(parsed.data);
  }
  return abilities;
}

/**
 * Safely converts legacy empty, partial, or numeric-HP monster JSONB rows
 * into the canonical Ordem Paranormal RPG 1.3 MonsterThreatData contract.
 */
export function normalizeMonsterThreatData(raw: unknown): MonsterThreatData {
  const defaults = createDefaultMonsterThreatData();
  if (!isPlainRecord(raw)) {
    return defaults;
  }

  const rawAttributes = isPlainRecord(raw.attributes) ? raw.attributes : {};
  const element = normalizeEnum(
    raw.element,
    MONSTER_ELEMENTS,
    defaults.element,
  );
  const fearEnigma =
    typeof raw.fearEnigma === 'string' &&
    raw.fearEnigma.trim().length > 0 &&
    raw.fearEnigma.trim().length <= MONSTER_LIMITS.fearEnigmaMax
      ? raw.fearEnigma.trim()
      : null;

  return {
    vd: normalizeIntInRange(
      raw.vd,
      MONSTER_LIMITS.vdMin,
      MONSTER_LIMITS.vdMax,
      defaults.vd,
    ),
    element,
    secondaryElements: normalizeSecondaryElements(
      normalizeSecondaryElementList(raw.secondaryElements),
      element,
    ),
    creatureType: normalizeTrimmedString(
      raw.creatureType,
      MONSTER_LIMITS.creatureTypeMin,
      MONSTER_LIMITS.creatureTypeMax,
      defaults.creatureType,
    ),
    size: normalizeEnum(raw.size, MONSTER_SIZES, defaults.size),
    defense: normalizeIntInRange(
      raw.defense,
      MONSTER_LIMITS.defenseMin,
      MONSTER_LIMITS.defenseMax,
      defaults.defense,
    ),
    hp: normalizeHp(raw.hp),
    presenceDisturbance: normalizePresenceDisturbance(raw.presenceDisturbance),
    senses: normalizeTrimmedString(
      raw.senses,
      0,
      MONSTER_LIMITS.shortTextMax,
      defaults.senses,
    ),
    movement: normalizeTrimmedString(
      raw.movement,
      MONSTER_LIMITS.movementMin,
      MONSTER_LIMITS.movementMax,
      defaults.movement,
    ),
    resistances: normalizeTrimmedString(
      raw.resistances,
      0,
      MONSTER_LIMITS.shortTextMax,
      defaults.resistances,
    ),
    vulnerabilities: normalizeTrimmedString(
      raw.vulnerabilities,
      0,
      MONSTER_LIMITS.shortTextMax,
      defaults.vulnerabilities,
    ),
    attributes: {
      agility: normalizeIntInRange(
        rawAttributes.agility,
        MONSTER_LIMITS.attributeMin,
        MONSTER_LIMITS.attributeMax,
        defaults.attributes.agility,
      ),
      strength: normalizeIntInRange(
        rawAttributes.strength,
        MONSTER_LIMITS.attributeMin,
        MONSTER_LIMITS.attributeMax,
        defaults.attributes.strength,
      ),
      intellect: normalizeIntInRange(
        rawAttributes.intellect,
        MONSTER_LIMITS.attributeMin,
        MONSTER_LIMITS.attributeMax,
        defaults.attributes.intellect,
      ),
      presence: normalizeIntInRange(
        rawAttributes.presence,
        MONSTER_LIMITS.attributeMin,
        MONSTER_LIMITS.attributeMax,
        defaults.attributes.presence,
      ),
      vigor: normalizeIntInRange(
        rawAttributes.vigor,
        MONSTER_LIMITS.attributeMin,
        MONSTER_LIMITS.attributeMax,
        defaults.attributes.vigor,
      ),
    },
    skills: normalizeSkills(raw.skills),
    attacks: normalizeAttacks(raw.attacks),
    abilities: normalizeAbilities(raw.abilities),
    fearEnigma,
  };
}
