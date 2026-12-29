import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { isValidBoundedDiceFormula } from '../monsters/monster-threat-data';

export const ITEM_SCHEMA_VERSION = 1;
export const ITEM_CATEGORIES = [0, 1, 2, 3, 4] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const ITEM_EQUIPMENT_TYPES = [
  'weapon',
  'protection',
  'general',
  'paranormal',
  'ammunition',
  'accessory',
  'modification',
  'curse',
] as const;

export type ItemEquipmentType = (typeof ITEM_EQUIPMENT_TYPES)[number];

export const ITEM_ELEMENTS = [
  'blood',
  'death',
  'knowledge',
  'energy',
  'fear',
  'mundane',
] as const;

export type ItemElement = (typeof ITEM_ELEMENTS)[number];

export interface ItemWeaponStats {
  proficiency: string;
  grip: string;
  range: string;
  damageFormula: string;
  damageType: string;
  criticalThreshold: number;
  criticalMultiplier: number;
  secondaryDamageFormula?: string;
  properties?: string[];
}

export interface ItemProtectionStats {
  defenseBonus: number;
  penalty: number;
  notes: string;
}

export interface ItemParanormalStats {
  element: ItemElement;
  costPe: number;
  activation: string;
  sideEffect: string;
}

export interface ItemEffectEntry {
  name: string;
  summary: string;
}

export interface ItemModificationStats {
  targetTypes: string[];
  categoryDelta: number;
  element?: ItemElement;
  prerequisites: string[];
}

export interface ItemEquipmentData {
  schemaVersion: 1;
  equipmentType: ItemEquipmentType;
  category: ItemCategory;
  weapon?: ItemWeaponStats;
  protection?: ItemProtectionStats;
  paranormal?: ItemParanormalStats;
  modification?: ItemModificationStats;
  effects: ItemEffectEntry[];
  notes: string;
}

export const ITEM_LIMITS = {
  schemaVersion: ITEM_SCHEMA_VERSION,
  categoryMin: 0,
  categoryMax: 4,
  defaultCategory: 0,
  defaultEquipmentType: 'general',
  weaponProficiencyMax: 120,
  weaponGripMax: 80,
  weaponRangeMax: 120,
  weaponDamageTypeMax: 80,
  diceFormulaMaxLength: 60,
  criticalThresholdMin: 1,
  criticalThresholdMax: 20,
  criticalMultiplierMin: 2,
  criticalMultiplierMax: 6,
  defenseBonusMin: 0,
  defenseBonusMax: 50,
  penaltyMin: -20,
  penaltyMax: 0,
  protectionNotesMax: 1000,
  costPeMin: 0,
  costPeMax: 50,
  activationMax: 500,
  sideEffectMax: 1000,
  effectsMax: 12,
  effectNameMax: 120,
  effectSummaryMax: 1000,
  weaponPropertiesMax: 8,
  weaponPropertyMaxLength: 40,
  modificationTargetTypesMax: 12,
  modificationTargetTypeMax: 80,
  modificationPrerequisitesMax: 12,
  modificationPrerequisiteMax: 120,
  modificationCategoryDeltaMin: -4,
  modificationCategoryDeltaMax: 4,
  notesMax: 1000,
} as const;

function requiredTextSchema(label: string, maxLength: number) {
  return z
    .string(`${label} deve ser um texto`)
    .trim()
    .min(1, `${label} é obrigatório`)
    .max(maxLength, `${label} deve ter no máximo ${maxLength} caracteres`);
}

function limitedTextSchema(label: string, maxLength: number) {
  return z
    .string(`${label} deve ser um texto`)
    .trim()
    .max(maxLength, `${label} deve ter no máximo ${maxLength} caracteres`);
}

function integerRangeSchema(label: string, min: number, max: number) {
  const message = `${label} deve ser um número inteiro entre ${min} e ${max}`;
  return z
    .number(`${label} deve ser um número inteiro`)
    .int(message)
    .min(min, message)
    .max(max, message);
}

const categorySchema = z.union(
  [z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)],
  'Categoria deve ser um número inteiro entre 0 e 4',
);

const boundedDiceFormulaSchema = limitedTextSchema(
  'Fórmula de dano',
  ITEM_LIMITS.diceFormulaMaxLength,
)
  .min(1, 'Fórmula de dano é obrigatória')
  .refine(isValidBoundedDiceFormula, {
    message: 'Fórmula de dano inválida',
  });

const weaponSchema = z.strictObject(
  {
    proficiency: requiredTextSchema(
      'Proficiência',
      ITEM_LIMITS.weaponProficiencyMax,
    ),
    grip: requiredTextSchema('Empunhadura', ITEM_LIMITS.weaponGripMax),
    range: requiredTextSchema('Alcance', ITEM_LIMITS.weaponRangeMax),
    damageFormula: boundedDiceFormulaSchema,
    damageType: requiredTextSchema(
      'Tipo de dano',
      ITEM_LIMITS.weaponDamageTypeMax,
    ),
    criticalThreshold: integerRangeSchema(
      'Margem de crítico',
      ITEM_LIMITS.criticalThresholdMin,
      ITEM_LIMITS.criticalThresholdMax,
    ),
    criticalMultiplier: integerRangeSchema(
      'Multiplicador de crítico',
      ITEM_LIMITS.criticalMultiplierMin,
      ITEM_LIMITS.criticalMultiplierMax,
    ),
    secondaryDamageFormula: boundedDiceFormulaSchema.optional(),
    properties: z
      .array(
        requiredTextSchema(
          'Propriedade da arma',
          ITEM_LIMITS.weaponPropertyMaxLength,
        ),
        'Propriedades da arma devem ser uma lista',
      )
      .max(
        ITEM_LIMITS.weaponPropertiesMax,
        `Propriedades da arma devem ter no máximo ${ITEM_LIMITS.weaponPropertiesMax} itens`,
      )
      .optional(),
  },
  'Dados de arma inválidos',
);

const protectionSchema = z.strictObject(
  {
    defenseBonus: integerRangeSchema(
      'Bônus de defesa',
      ITEM_LIMITS.defenseBonusMin,
      ITEM_LIMITS.defenseBonusMax,
    ),
    penalty: integerRangeSchema(
      'Penalidade',
      ITEM_LIMITS.penaltyMin,
      ITEM_LIMITS.penaltyMax,
    ),
    notes: limitedTextSchema(
      'Notas de proteção',
      ITEM_LIMITS.protectionNotesMax,
    ),
  },
  'Dados de proteção inválidos',
);

const paranormalSchema = z.strictObject(
  {
    element: z.enum(ITEM_ELEMENTS, 'Elemento paranormal inválido'),
    costPe: integerRangeSchema(
      'Custo em PE',
      ITEM_LIMITS.costPeMin,
      ITEM_LIMITS.costPeMax,
    ),
    activation: limitedTextSchema('Ativação', ITEM_LIMITS.activationMax),
    sideEffect: limitedTextSchema(
      'Efeito colateral',
      ITEM_LIMITS.sideEffectMax,
    ),
  },
  'Dados paranormais inválidos',
);

const effectSchema = z.strictObject(
  {
    name: requiredTextSchema('Nome do efeito', ITEM_LIMITS.effectNameMax),
    summary: requiredTextSchema(
      'Resumo do efeito',
      ITEM_LIMITS.effectSummaryMax,
    ),
  },
  'Efeito de equipamento inválido',
);

const modificationSchema = z.strictObject(
  {
    targetTypes: z
      .array(
        requiredTextSchema(
          'Tipo-alvo da modificação',
          ITEM_LIMITS.modificationTargetTypeMax,
        ),
        'Tipos-alvo devem ser uma lista',
      )
      .max(
        ITEM_LIMITS.modificationTargetTypesMax,
        `Tipos-alvo devem ter no máximo ${ITEM_LIMITS.modificationTargetTypesMax} itens`,
      )
      .default([]),
    categoryDelta: integerRangeSchema(
      'Delta de categoria',
      ITEM_LIMITS.modificationCategoryDeltaMin,
      ITEM_LIMITS.modificationCategoryDeltaMax,
    ),
    element: z
      .enum(ITEM_ELEMENTS, 'Elemento da modificação inválido')
      .optional(),
    prerequisites: z
      .array(
        limitedTextSchema(
          'Pré-requisito',
          ITEM_LIMITS.modificationPrerequisiteMax,
        ),
        'Pré-requisitos devem ser uma lista',
      )
      .max(
        ITEM_LIMITS.modificationPrerequisitesMax,
        `Pré-requisitos devem ter no máximo ${ITEM_LIMITS.modificationPrerequisitesMax} itens`,
      )
      .default([]),
  },
  'Dados de modificação inválidos',
);

const itemEquipmentDataSchema = z.strictObject(
  {
    schemaVersion: z.literal(
      ITEM_SCHEMA_VERSION,
      'Versão do esquema de equipamento deve ser 1',
    ),
    equipmentType: z.enum(ITEM_EQUIPMENT_TYPES, 'Tipo de equipamento inválido'),
    category: categorySchema,
    weapon: weaponSchema.optional(),
    protection: protectionSchema.optional(),
    paranormal: paranormalSchema.optional(),
    modification: modificationSchema.optional(),
    effects: z
      .array(effectSchema, 'Efeitos devem ser uma lista')
      .max(
        ITEM_LIMITS.effectsMax,
        `Efeitos devem ter no máximo ${ITEM_LIMITS.effectsMax} itens`,
      ),
    notes: limitedTextSchema('Notas', ITEM_LIMITS.notesMax),
  },
  'Dados de equipamento inválidos',
);

export function createDefaultItemEquipmentData(): ItemEquipmentData {
  return {
    schemaVersion: ITEM_SCHEMA_VERSION,
    equipmentType: ITEM_LIMITS.defaultEquipmentType,
    category: ITEM_LIMITS.defaultCategory,
    effects: [],
    notes: '',
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseItemEquipmentData(input: unknown): ItemEquipmentData {
  const candidate =
    isPlainRecord(input) && Object.keys(input).length === 0
      ? createDefaultItemEquipmentData()
      : input;
  const result = itemEquipmentDataSchema.safeParse(candidate);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const path = firstIssue?.path.join('.') || 'data';
    const message = firstIssue?.message ?? 'Dados de equipamento inválidos';
    throw new BadRequestException(`${path}: ${message}`);
  }
  return result.data;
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

function normalizeCategory(value: unknown): ItemCategory {
  if (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    (ITEM_CATEGORIES as readonly number[]).includes(value)
  ) {
    return value as ItemCategory;
  }
  return ITEM_LIMITS.defaultCategory;
}

function normalizeNotes(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  return trimmed.length <= ITEM_LIMITS.notesMax ? trimmed : '';
}

function normalizeOptionalSection<T>(
  schema: z.ZodType<T>,
  value: unknown,
): T | undefined {
  if (value === undefined) {
    return undefined;
  }
  const result = schema.safeParse(value);
  return result.success ? result.data : undefined;
}

function normalizeEffects(rawValue: unknown): ItemEffectEntry[] {
  if (!Array.isArray(rawValue)) {
    return [];
  }
  const effects: ItemEffectEntry[] = [];
  for (const item of rawValue) {
    if (effects.length >= ITEM_LIMITS.effectsMax) {
      break;
    }
    const parsed = effectSchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    effects.push(parsed.data);
  }
  return effects;
}

export function normalizeItemEquipmentData(raw: unknown): ItemEquipmentData {
  if (!isPlainRecord(raw)) {
    return createDefaultItemEquipmentData();
  }

  const data: ItemEquipmentData = {
    schemaVersion: ITEM_SCHEMA_VERSION,
    equipmentType: normalizeEnum(
      raw.equipmentType,
      ITEM_EQUIPMENT_TYPES,
      ITEM_LIMITS.defaultEquipmentType,
    ),
    category: normalizeCategory(raw.category),
    effects: normalizeEffects(raw.effects),
    notes: normalizeNotes(raw.notes),
  };

  const weapon = normalizeOptionalSection(weaponSchema, raw.weapon);
  if (weapon) {
    data.weapon = weapon;
  }
  const protection = normalizeOptionalSection(protectionSchema, raw.protection);
  if (protection) {
    data.protection = protection;
  }
  const paranormal = normalizeOptionalSection(paranormalSchema, raw.paranormal);
  if (paranormal) {
    data.paranormal = paranormal;
  }
  const modification = normalizeOptionalSection(
    modificationSchema,
    raw.modification,
  );
  if (modification) {
    data.modification = modification;
  }

  return data;
}
