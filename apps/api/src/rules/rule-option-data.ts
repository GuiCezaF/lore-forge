import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

export const RULE_OPTION_DATA_SCHEMA_VERSION = 1;

export const RULE_OPTION_ELEMENTS = [
  'blood',
  'death',
  'knowledge',
  'energy',
  'fear',
  'mundane',
] as const;

export type RuleOptionElement = (typeof RULE_OPTION_ELEMENTS)[number];

export interface RitualOptionData {
  schemaVersion: 1;
  circle: 1 | 2 | 3 | 4;
  baseCostPe: 1 | 3 | 6 | 10;
  elements: RuleOptionElement[];
  execution: string;
  range: string;
  target: string;
  duration: string;
  resistance: string;
  description: string;
  discente: string;
  verdadeiro: string;
  requiresPath99Slug: string | null;
}

export interface PowerOptionData {
  schemaVersion: 1;
  powerKind: string;
  element: RuleOptionElement | null;
  prerequisites: string[];
  description: string;
  affinityDescription: string;
}

const elementSchema = z.enum(RULE_OPTION_ELEMENTS, 'Elemento inválido');

const ritualOptionDataSchema = z.strictObject(
  {
    schemaVersion: z.literal(
      RULE_OPTION_DATA_SCHEMA_VERSION,
      'Versão dos dados de ritual deve ser 1',
    ),
    circle: z.union(
      [z.literal(1), z.literal(2), z.literal(3), z.literal(4)],
      'Círculo deve ser um inteiro entre 1 e 4',
    ),
    baseCostPe: z.union(
      [z.literal(1), z.literal(3), z.literal(6), z.literal(10)],
      'Custo base em PE deve ser 1, 3, 6 ou 10',
    ),
    elements: z
      .array(elementSchema, 'Elementos devem ser uma lista')
      .max(5, 'Elementos devem ter no máximo 5 itens')
      .default([]),
    execution: z.string().trim().max(120).default(''),
    range: z.string().trim().max(120).default(''),
    target: z.string().trim().max(200).default(''),
    duration: z.string().trim().max(120).default(''),
    resistance: z.string().trim().max(120).default(''),
    description: z.string().trim().max(4000).default(''),
    discente: z.string().trim().max(4000).default(''),
    verdadeiro: z.string().trim().max(4000).default(''),
    requiresPath99Slug: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .nullable()
      .default(null),
  },
  'Dados de ritual inválidos',
);

const powerOptionDataSchema = z.strictObject(
  {
    schemaVersion: z.literal(
      RULE_OPTION_DATA_SCHEMA_VERSION,
      'Versão dos dados de poder deve ser 1',
    ),
    powerKind: z.string().trim().max(120).default(''),
    element: elementSchema.nullable().default(null),
    prerequisites: z
      .array(
        z.string().trim().min(1).max(120),
        'Pré-requisitos devem ser uma lista',
      )
      .default([]),
    description: z.string().trim().max(4000).default(''),
    affinityDescription: z.string().trim().max(4000).default(''),
  },
  'Dados de poder inválidos',
);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unwrapParsed<T>(
  result: { success: true; data: T } | { success: false; error: z.ZodError },
  label: string,
): T {
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const path = firstIssue?.path.join('.') || 'data';
    const message = firstIssue?.message ?? `${label} inválidos`;
    throw new BadRequestException(`${path}: ${message}`);
  }
  return result.data;
}

export function parseRitualOptionData(input: unknown): RitualOptionData {
  return unwrapParsed(
    ritualOptionDataSchema.safeParse(input),
    'Dados de ritual',
  );
}

export function parsePowerOptionData(input: unknown): PowerOptionData {
  return unwrapParsed(powerOptionDataSchema.safeParse(input), 'Dados de poder');
}

export function normalizeRitualOptionData(
  input: unknown,
): RitualOptionData | null {
  if (
    input === null ||
    input === undefined ||
    (isPlainRecord(input) && Object.keys(input).length === 0)
  ) {
    return null;
  }
  return parseRitualOptionData(input);
}

export function normalizePowerOptionData(
  input: unknown,
): PowerOptionData | null {
  if (
    input === null ||
    input === undefined ||
    (isPlainRecord(input) && Object.keys(input).length === 0)
  ) {
    return null;
  }
  return parsePowerOptionData(input);
}
