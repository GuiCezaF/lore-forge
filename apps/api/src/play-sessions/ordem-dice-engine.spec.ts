import { BadRequestException } from '@nestjs/common';
import {
  ORDEM_SKILL_ATTRIBUTES,
  ORDEM_SKILL_SLUGS,
  TRAINING_BONUSES,
  evaluateDiceFormula,
  getSkillAttribute,
  rollOrdemCheck,
  type OrdemAttribute,
} from './ordem-dice-engine';

function sequenceRng(values: number[]) {
  let index = 0;
  return (min: number, max: number): number => {
    const value = values[index];
    if (value === undefined) {
      throw new Error('RNG sequence exhausted');
    }
    index += 1;
    if (value < min || value > max) {
      throw new Error(`RNG value ${value} outside ${min}..${max}`);
    }
    return value;
  };
}

function constantRng(value: number) {
  return (min: number, max: number): number => {
    if (value < min || value > max) {
      throw new Error(`RNG value ${value} outside ${min}..${max}`);
    }
    return value;
  };
}

describe('ordem-dice-engine', () => {
  it('rolls A d20 and keeps highest when A >= 1', () => {
    const result = rollOrdemCheck({
      baseAttribute: 2,
      bonusDice: 2,
      penaltyDice: 1,
      training: 'trained',
      flatModifier: 3,
      rng: sequenceRng([4, 17, 9]),
    });

    expect(result.effectivePool).toBe(3);
    expect(result.mode).toBe('highest');
    expect(result.dice).toEqual([
      { value: 4, kept: false },
      { value: 17, kept: true },
      { value: 9, kept: false },
    ]);
    expect(result.keptValue).toBe(17);
    expect(result.trainingBonus).toBe(5);
    expect(result).toMatchObject({
      training: 'trained',
      flatModifier: 3,
      total: 25,
    });
  });

  it('rolls 2 plus abs A d20 and keeps lowest when A <= 0', () => {
    const result = rollOrdemCheck({
      baseAttribute: 1,
      bonusDice: 0,
      penaltyDice: 3,
      training: 'veteran',
      flatModifier: 2,
      rng: sequenceRng([15, 7, 11, 6]),
    });

    expect(result.effectivePool).toBe(-2);
    expect(result.mode).toBe('lowest');
    expect(result.dice).toEqual([
      { value: 15, kept: false },
      { value: 7, kept: false },
      { value: 11, kept: false },
      { value: 6, kept: true },
    ]);
    expect(result.keptValue).toBe(6);
    expect(result.trainingBonus).toBe(10);
    expect(result.total).toBe(18);

    const zeroPool = rollOrdemCheck({
      baseAttribute: 0,
      rng: sequenceRng([9, 12]),
    });
    expect(zeroPool.effectivePool).toBe(0);
    expect(zeroPool.mode).toBe('lowest');
    expect(zeroPool.dice).toEqual([
      { value: 9, kept: true },
      { value: 12, kept: false },
    ]);
  });

  it('maps training bonuses and all 28 skills', () => {
    expect(TRAINING_BONUSES).toEqual({
      untrained: 0,
      trained: 5,
      veteran: 10,
      expert: 15,
    });

    for (const [degree, bonus] of Object.entries(TRAINING_BONUSES)) {
      const result = rollOrdemCheck({
        baseAttribute: 1,
        training: degree as keyof typeof TRAINING_BONUSES,
        rng: constantRng(10),
      });
      expect(result.trainingBonus).toBe(bonus);
      expect(result.total).toBe(10 + bonus);
    }

    const expected: Record<string, OrdemAttribute> = {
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
    };

    expect(ORDEM_SKILL_SLUGS).toHaveLength(28);
    expect(Object.keys(expected).sort()).toEqual([...ORDEM_SKILL_SLUGS].sort());
    for (const [slug, attribute] of Object.entries(expected)) {
      expect(
        ORDEM_SKILL_ATTRIBUTES[slug as keyof typeof ORDEM_SKILL_ATTRIBUTES],
      ).toBe(attribute);
      expect(getSkillAttribute(slug)).toBe(attribute);
    }
    expect(getSkillAttribute('unknown-skill')).toBeUndefined();
  });

  it('evaluates bounded free dice formulas deterministically', () => {
    const result = evaluateDiceFormula('/r 2d6 + 1d4 - 3 + 2', {
      rng: sequenceRng([2, 6, 3, 4]),
    });

    expect(result.formula).toBe('2d6 + 1d4 - 3 + 2');
    expect(result.total).toBe(2 + 6 + 3 - 3 + 2);
    expect(result.criticalMultiplier).toBe(1);
    expect(result.terms).toEqual([
      {
        sign: 1,
        expression: '2d6',
        dice: [2, 6],
        sides: 6,
        subtotal: 8,
      },
      {
        sign: 1,
        expression: '1d4',
        dice: [3],
        sides: 4,
        subtotal: 3,
      },
      {
        sign: -1,
        expression: '3',
        dice: [],
        sides: null,
        subtotal: -3,
      },
      {
        sign: 1,
        expression: '2',
        dice: [],
        sides: null,
        subtotal: 2,
      },
    ]);

    const flat = evaluateDiceFormula('10');
    expect(flat.total).toBe(10);
    expect(flat.terms[0]?.dice).toEqual([]);

    const leadingMinus = evaluateDiceFormula('-1d20 + 5', {
      rng: constantRng(11),
    });
    expect(leadingMinus.total).toBe(-6);

    expect(evaluateDiceFormula('1d20').formula).toBe('1d20');
    expect(
      evaluateDiceFormula('/R 1d20 + 1', { rng: constantRng(10) }).total,
    ).toBe(11);
    expect(() =>
      evaluateDiceFormula('1d20 +', { rng: constantRng(1) }),
    ).toThrow(BadRequestException);
    expect(() =>
      evaluateDiceFormula('1d20 + * 2', { rng: constantRng(1) }),
    ).toThrow(BadRequestException);
  });

  it('rejects invalid and abusive formulas in Portuguese', () => {
    const cases: Array<{ formula: string; expectedFragment: string }> = [
      { formula: '   ', expectedFragment: 'obrigatória' },
      { formula: `${'1d20 + '.repeat(9)}1`, expectedFragment: '60' },
      {
        formula: Array.from({ length: 11 }, () => '1d4').join('+'),
        expectedFragment: '10 termos',
      },
      { formula: '0d20', expectedFragment: 'quantidade de dados' },
      { formula: '101d20', expectedFragment: 'quantidade de dados' },
      { formula: '1d1', expectedFragment: 'lados' },
      { formula: '1d1001', expectedFragment: 'lados' },
      {
        formula: '100d20+100d20+1d20',
        expectedFragment: '200 dados',
      },
      { formula: '10001', expectedFragment: 'valor fixo' },
      { formula: '1d20++2', expectedFragment: 'Sintaxe' },
      { formula: '2*3', expectedFragment: 'Sintaxe' },
      { formula: '1d20+', expectedFragment: 'Sintaxe' },
      { formula: 'abc', expectedFragment: 'Sintaxe' },
    ];

    for (const { formula, expectedFragment } of cases) {
      let caught: unknown;
      try {
        evaluateDiceFormula(formula, { rng: constantRng(1) });
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(BadRequestException);
      const message = (caught as BadRequestException).message;
      expect(message).toContain(expectedFragment);
    }

    expect(() =>
      evaluateDiceFormula('100d20', { rng: constantRng(1) }),
    ).not.toThrow();
    expect(() =>
      evaluateDiceFormula('1d1000 + 10000', { rng: constantRng(1) }),
    ).not.toThrow();
  });

  it('flags critical checks and multiplies damage dice only', () => {
    const critical = rollOrdemCheck({
      baseAttribute: 1,
      rng: constantRng(20),
    });
    expect(critical.isCritical).toBe(true);

    const customRange = rollOrdemCheck({
      baseAttribute: 1,
      criticalRange: 19,
      rng: constantRng(19),
    });
    expect(customRange.isCritical).toBe(true);
    expect(customRange.criticalRange).toBe(19);

    const notCritical = rollOrdemCheck({
      baseAttribute: 1,
      criticalRange: 20,
      rng: constantRng(19),
    });
    expect(notCritical.isCritical).toBe(false);

    const multiplied = evaluateDiceFormula('2d6 + 3', {
      criticalMultiplier: 3,
      rng: sequenceRng([1, 2, 3, 4, 5, 6]),
    });
    expect(multiplied.criticalMultiplier).toBe(3);
    expect(multiplied.terms[0]).toEqual({
      sign: 1,
      expression: '6d6',
      dice: [1, 2, 3, 4, 5, 6],
      sides: 6,
      subtotal: 21,
    });
    expect(multiplied.terms[1]).toEqual({
      sign: 1,
      expression: '3',
      dice: [],
      sides: null,
      subtotal: 3,
    });
    expect(multiplied.total).toBe(24);

    expect(() => evaluateDiceFormula('1d6', { criticalMultiplier: 1 })).toThrow(
      BadRequestException,
    );
    expect(() => evaluateDiceFormula('1d6', { criticalMultiplier: 7 })).toThrow(
      BadRequestException,
    );
  });
});
