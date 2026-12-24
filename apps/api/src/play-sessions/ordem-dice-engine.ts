import { BadRequestException } from '@nestjs/common';
import { randomInt } from 'node:crypto';

export type OrdemAttribute =
  | 'agility'
  | 'strength'
  | 'intellect'
  | 'presence'
  | 'vigor';
export type TrainingDegree = 'untrained' | 'trained' | 'veteran' | 'expert';
export type DiceRng = (min: number, max: number) => number;

export const ORDEM_ATTRIBUTES: readonly OrdemAttribute[] = [
  'agility',
  'strength',
  'intellect',
  'presence',
  'vigor',
];

export const TRAINING_BONUSES: Record<TrainingDegree, number> = {
  untrained: 0,
  trained: 5,
  veteran: 10,
  expert: 15,
};

export const TRAINING_DEGREES: readonly TrainingDegree[] = [
  'untrained',
  'trained',
  'veteran',
  'expert',
];

/**
 * Canonical Ordem Paranormal RPG 1.3 skill-to-attribute base mapping. The
 * catalog tables store only `slug` and `name`, so this pure map keeps the dice
 * engine self-contained and free of database access.
 */
export const ORDEM_SKILL_ATTRIBUTES = {
  atletismo: 'strength',
  luta: 'strength',
  acrobacia: 'agility',
  crime: 'agility',
  furtividade: 'agility',
  iniciativa: 'agility',
  pilotagem: 'agility',
  pontaria: 'agility',
  reflexos: 'agility',
  atualidades: 'intellect',
  ciencia: 'intellect',
  investigacao: 'intellect',
  medicina: 'intellect',
  ocultismo: 'intellect',
  profissao: 'intellect',
  sobrevivencia: 'intellect',
  tatica: 'intellect',
  tecnologia: 'intellect',
  adestramento: 'presence',
  artes: 'presence',
  diplomacia: 'presence',
  enganacao: 'presence',
  intimidacao: 'presence',
  intuicao: 'presence',
  percepcao: 'presence',
  religiao: 'presence',
  vontade: 'presence',
  fortitude: 'vigor',
} as const satisfies Record<string, OrdemAttribute>;

export type OrdemSkillSlug = keyof typeof ORDEM_SKILL_ATTRIBUTES;
export const ORDEM_SKILL_SLUGS = Object.keys(
  ORDEM_SKILL_ATTRIBUTES,
) as OrdemSkillSlug[];

export const DEFAULT_CRITICAL_RANGE = 20;
export const DEFAULT_CRITICAL_MULTIPLIER = 2;

export const DICE_FORMULA_LIMITS = {
  maxLength: 60,
  maxTerms: 10,
  diceCountMin: 1,
  diceCountMax: 100,
  diceSidesMin: 2,
  diceSidesMax: 1000,
  totalDiceMax: 200,
  flatMin: 0,
  flatMax: 10000,
  bonusDiceMin: 0,
  bonusDiceMax: 10,
  flatModifierMin: -100,
  flatModifierMax: 100,
  criticalRangeMin: 1,
  criticalRangeMax: 20,
  criticalMultiplierMin: 2,
  criticalMultiplierMax: 6,
} as const;

export interface CheckDieResult {
  value: number;
  kept: boolean;
}

export interface OrdemCheckInput {
  baseAttribute: number;
  bonusDice?: number;
  penaltyDice?: number;
  training?: TrainingDegree;
  flatModifier?: number;
  criticalRange?: number;
  rng?: DiceRng;
}

export interface OrdemCheckResult {
  mode: 'highest' | 'lowest';
  effectivePool: number;
  dice: CheckDieResult[];
  keptValue: number;
  training: TrainingDegree;
  trainingBonus: number;
  flatModifier: number;
  total: number;
  criticalRange: number;
  isCritical: boolean;
}

export interface FormulaTermResult {
  sign: 1 | -1;
  expression: string;
  dice: number[];
  sides: number | null;
  subtotal: number;
}

export interface FormulaRollResult {
  formula: string;
  terms: FormulaTermResult[];
  total: number;
  criticalMultiplier: number;
}

interface ParsedFormulaTerm {
  sign: 1 | -1;
  count: number | null;
  sides: number | null;
  flat: number | null;
}

const DEFAULT_RNG: DiceRng = (min, max) => randomInt(min, max + 1);
const DICE_TERM_PATTERN = /^(\d+)(?:[dD](\d+))?$/;
const D20_SIDES = 20;

function invalidFormulaSyntax(): BadRequestException {
  return new BadRequestException('Sintaxe da fórmula de dados inválida');
}

function rollDie(rng: DiceRng, sides: number): number {
  const value = rng(1, sides);
  if (!Number.isInteger(value) || value < 1 || value > sides) {
    throw new Error('RNG returned an out-of-range die value');
  }
  return value;
}

function assertIntegerInRange(
  value: number,
  min: number,
  max: number,
  message: string,
): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new BadRequestException(message);
  }
}

export function isOrdemAttribute(value: unknown): value is OrdemAttribute {
  return (
    typeof value === 'string' &&
    (ORDEM_ATTRIBUTES as readonly string[]).includes(value)
  );
}

export function isTrainingDegree(value: unknown): value is TrainingDegree {
  return (
    typeof value === 'string' &&
    (TRAINING_DEGREES as readonly string[]).includes(value)
  );
}

export function isOrdemSkillSlug(value: unknown): value is OrdemSkillSlug {
  return (
    typeof value === 'string' &&
    (ORDEM_SKILL_SLUGS as readonly string[]).includes(value)
  );
}

export function getSkillAttribute(
  skillSlug: string,
): OrdemAttribute | undefined {
  if (!isOrdemSkillSlug(skillSlug)) {
    return undefined;
  }
  return ORDEM_SKILL_ATTRIBUTES[skillSlug];
}

export function getTrainingBonus(degree: TrainingDegree): number {
  return TRAINING_BONUSES[degree];
}

/**
 * Rolls an Ordem Paranormal RPG 1.3 d20 pool.
 *
 * `A = baseAttribute + bonusDice - penaltyDice`. With `A >= 1` the pool rolls
 * `A` d20s keeping the highest; with `A <= 0` it rolls `2 + |A|` d20s keeping
 * the lowest. Training and flat modifiers are added after the kept die.
 */
export function rollOrdemCheck(input: OrdemCheckInput): OrdemCheckResult {
  const {
    baseAttribute,
    bonusDice = 0,
    penaltyDice = 0,
    training = 'untrained',
    flatModifier = 0,
    criticalRange = DEFAULT_CRITICAL_RANGE,
    rng = DEFAULT_RNG,
  } = input;

  assertIntegerInRange(
    input.baseAttribute,
    -20,
    20,
    'O atributo base deve ser um inteiro entre -20 e 20',
  );
  assertIntegerInRange(
    bonusDice,
    DICE_FORMULA_LIMITS.bonusDiceMin,
    DICE_FORMULA_LIMITS.bonusDiceMax,
    'Os dados de bônus devem ser um inteiro entre 0 e 10',
  );
  assertIntegerInRange(
    penaltyDice,
    DICE_FORMULA_LIMITS.bonusDiceMin,
    DICE_FORMULA_LIMITS.bonusDiceMax,
    'Os dados de penalidade devem ser um inteiro entre 0 e 10',
  );
  assertIntegerInRange(
    flatModifier,
    DICE_FORMULA_LIMITS.flatModifierMin,
    DICE_FORMULA_LIMITS.flatModifierMax,
    'O modificador fixo deve ser um inteiro entre -100 e 100',
  );
  assertIntegerInRange(
    criticalRange,
    DICE_FORMULA_LIMITS.criticalRangeMin,
    DICE_FORMULA_LIMITS.criticalRangeMax,
    'A margem de crítico deve ser um inteiro entre 1 e 20',
  );
  if (!isTrainingDegree(training)) {
    throw new BadRequestException('Grau de treinamento inválido');
  }

  const effectivePool = baseAttribute + bonusDice - penaltyDice;
  const mode: 'highest' | 'lowest' = effectivePool >= 1 ? 'highest' : 'lowest';
  const diceCount =
    effectivePool >= 1 ? effectivePool : 2 + Math.abs(effectivePool);
  const values = Array.from({ length: diceCount }, () =>
    rollDie(rng, D20_SIDES),
  );
  const keptValue =
    mode === 'highest' ? Math.max(...values) : Math.min(...values);
  let keptAssigned = false;
  const dice: CheckDieResult[] = values.map((value) => {
    const kept = !keptAssigned && value === keptValue;
    if (kept) {
      keptAssigned = true;
    }
    return { value, kept };
  });

  const trainingBonus = getTrainingBonus(training);
  const total = keptValue + trainingBonus + flatModifier;

  return {
    mode,
    effectivePool,
    dice,
    keptValue,
    training,
    trainingBonus,
    flatModifier,
    total,
    criticalRange,
    isCritical: keptValue >= criticalRange,
  };
}

function parseFormulaTerm(segment: string): ParsedFormulaTerm {
  const match = DICE_TERM_PATTERN.exec(segment);
  if (!match) {
    throw invalidFormulaSyntax();
  }
  const firstNumber = Number(match[1]);
  const sidesText = match[2];
  if (sidesText !== undefined) {
    const sides = Number(sidesText);
    if (
      !Number.isInteger(firstNumber) ||
      firstNumber < DICE_FORMULA_LIMITS.diceCountMin ||
      firstNumber > DICE_FORMULA_LIMITS.diceCountMax
    ) {
      throw new BadRequestException(
        'A quantidade de dados deve estar entre 1 e 100',
      );
    }
    if (
      !Number.isInteger(sides) ||
      sides < DICE_FORMULA_LIMITS.diceSidesMin ||
      sides > DICE_FORMULA_LIMITS.diceSidesMax
    ) {
      throw new BadRequestException(
        'A quantidade de lados do dado deve estar entre 2 e 1000',
      );
    }
    return { sign: 1, count: firstNumber, sides, flat: null };
  }
  if (
    !Number.isInteger(firstNumber) ||
    firstNumber < DICE_FORMULA_LIMITS.flatMin ||
    firstNumber > DICE_FORMULA_LIMITS.flatMax
  ) {
    throw new BadRequestException('O valor fixo deve estar entre 0 e 10000');
  }
  return { sign: 1, count: null, sides: null, flat: firstNumber };
}

function parseFormulaTerms(expression: string): ParsedFormulaTerm[] {
  const terms: ParsedFormulaTerm[] = [];
  let index = 0;
  let sign: 1 | -1 = 1;
  if (expression[0] === '+' || expression[0] === '-') {
    sign = expression[0] === '-' ? -1 : 1;
    index = 1;
  }
  while (index < expression.length) {
    let next = index;
    while (
      next < expression.length &&
      expression[next] !== '+' &&
      expression[next] !== '-'
    ) {
      next += 1;
    }
    const segment = expression.slice(index, next).trim();
    if (!segment) {
      throw invalidFormulaSyntax();
    }
    terms.push({ ...parseFormulaTerm(segment), sign });
    if (terms.length > DICE_FORMULA_LIMITS.maxTerms) {
      throw new BadRequestException(
        'A fórmula de dados deve ter no máximo 10 termos',
      );
    }
    if (next < expression.length) {
      sign = expression[next] === '-' ? -1 : 1;
      index = next + 1;
      if (index >= expression.length) {
        throw invalidFormulaSyntax();
      }
    } else {
      index = next;
    }
  }
  if (!terms.length) {
    throw invalidFormulaSyntax();
  }
  return terms;
}

/**
 * Evaluates a bounded additive/subtractive dice formula without dynamic code
 * evaluation. Supports an optional leading `/r ` prefix, integer terms and
 * `NdS` terms. A `criticalMultiplier` multiplies dice counts only.
 */
export function evaluateDiceFormula(
  raw: string,
  options: { rng?: DiceRng; criticalMultiplier?: number } = {},
): FormulaRollResult {
  if (typeof raw !== 'string') {
    throw new BadRequestException('A fórmula de dados é obrigatória');
  }
  const hasExplicitMultiplier = options.criticalMultiplier !== undefined;
  const criticalMultiplier = options.criticalMultiplier ?? 1;
  if (hasExplicitMultiplier) {
    assertIntegerInRange(
      criticalMultiplier,
      DICE_FORMULA_LIMITS.criticalMultiplierMin,
      DICE_FORMULA_LIMITS.criticalMultiplierMax,
      'O multiplicador de crítico deve ser um inteiro entre 2 e 6',
    );
  }
  const expression = raw
    .trim()
    .replace(/^\/r(?=\s|$)/i, '')
    .trim();
  if (!expression) {
    throw new BadRequestException('A fórmula de dados é obrigatória');
  }
  if (expression.length > DICE_FORMULA_LIMITS.maxLength) {
    throw new BadRequestException(
      'A fórmula de dados deve ter no máximo 60 caracteres',
    );
  }

  const terms = parseFormulaTerms(expression);
  const totalDice = terms.reduce(
    (sum, term) =>
      sum + (term.count === null ? 0 : term.count * criticalMultiplier),
    0,
  );
  if (totalDice > DICE_FORMULA_LIMITS.totalDiceMax) {
    throw new BadRequestException(
      'A fórmula de dados excede o limite de 200 dados',
    );
  }

  const rng = options.rng ?? DEFAULT_RNG;
  const rolledTerms: FormulaTermResult[] = terms.map((term) => {
    if (term.count !== null && term.sides !== null) {
      const count = term.count * criticalMultiplier;
      const dice = Array.from({ length: count }, () =>
        rollDie(rng, term.sides as number),
      );
      const subtotal = term.sign * dice.reduce((sum, die) => sum + die, 0);
      return {
        sign: term.sign,
        expression: `${count}d${term.sides}`,
        dice,
        sides: term.sides,
        subtotal,
      };
    }
    const flat = term.flat ?? 0;
    return {
      sign: term.sign,
      expression: String(flat),
      dice: [],
      sides: null,
      subtotal: term.sign * flat,
    };
  });

  return {
    formula: expression,
    terms: rolledTerms,
    total: rolledTerms.reduce((sum, term) => sum + term.subtotal, 0),
    criticalMultiplier,
  };
}
