import {
  MONSTER_ACTION_TYPES,
  MONSTER_ATTRIBUTES,
  MONSTER_ELEMENTS,
  MONSTER_SIZES,
  isValidBoundedDiceFormula,
  normalizeMonsterThreatData,
  validateMonsterThreatData,
  type MonsterThreatData,
} from './monster-threat-data';

function buildValidThreatData(
  overrides: Partial<MonsterThreatData> = {},
): MonsterThreatData {
  return {
    vd: 60,
    element: 'blood',
    secondaryElements: [],
    creatureType: 'Aberração',
    size: 'medium',
    defense: 22,
    hp: { max: 120, bloodied: 60 },
    presenceDisturbance: {
      dt: 20,
      damageFormula: '2d8+4',
      immunityNex: 50,
    },
    senses: 'Visão no escuro',
    movement: '12m',
    resistances: 'Corte 5',
    vulnerabilities: 'Morte',
    attributes: {
      agility: 3,
      strength: 4,
      intellect: 1,
      presence: 2,
      vigor: 4,
    },
    skills: [{ slug: 'luta', bonus: 10 }],
    attacks: [
      {
        id: 'atk-garras',
        name: 'Garras',
        attackAttribute: 'strength',
        attackBonus: 12,
        damageFormula: '2d6+5',
        criticalRange: 19,
        criticalMultiplier: 2,
        damageType: 'Cortante',
        notes: 'Alvo fica sangrando',
      },
    ],
    abilities: [
      {
        id: 'ab-investida',
        name: 'Investida Brutal',
        actionType: 'full',
        description: 'Avança em linha reta até o dobro do deslocamento.',
      },
    ],
    fearEnigma: 'A criatura recua diante do próprio reflexo.',
    ...overrides,
  };
}

describe('MonsterThreatData validator and normalizer', () => {
  it('validates all element enum values', () => {
    for (const element of MONSTER_ELEMENTS) {
      const result = validateMonsterThreatData(
        buildValidThreatData({ element }),
      );
      expect(result.element).toBe(element);
    }

    expect(() =>
      validateMonsterThreatData(
        buildValidThreatData({ element: 'chaos' as never }),
      ),
    ).toThrow();
    expect(() =>
      validateMonsterThreatData(buildValidThreatData({ element: '' as never })),
    ).toThrow();
  });

  it('validates all size enum values', () => {
    for (const size of MONSTER_SIZES) {
      const result = validateMonsterThreatData(buildValidThreatData({ size }));
      expect(result.size).toBe(size);
    }

    expect(() =>
      validateMonsterThreatData(
        buildValidThreatData({ size: 'gargantuan' as never }),
      ),
    ).toThrow();
    expect(() =>
      validateMonsterThreatData(buildValidThreatData({ size: '' as never })),
    ).toThrow();
  });

  it('validates all attackAttribute enum values', () => {
    const baseAttack = buildValidThreatData().attacks[0];
    for (const attackAttribute of MONSTER_ATTRIBUTES) {
      const result = validateMonsterThreatData(
        buildValidThreatData({
          attacks: [{ ...baseAttack, attackAttribute }],
        }),
      );
      expect(result.attacks[0]?.attackAttribute).toBe(attackAttribute);
    }

    expect(() =>
      validateMonsterThreatData(
        buildValidThreatData({
          attacks: [{ ...baseAttack, attackAttribute: 'charisma' as never }],
        }),
      ),
    ).toThrow();
  });

  it('validates all actionType enum values', () => {
    const baseAbility = buildValidThreatData().abilities[0];
    for (const actionType of MONSTER_ACTION_TYPES) {
      const result = validateMonsterThreatData(
        buildValidThreatData({
          abilities: [{ ...baseAbility, actionType }],
        }),
      );
      expect(result.abilities[0]?.actionType).toBe(actionType);
    }

    expect(() =>
      validateMonsterThreatData(
        buildValidThreatData({
          abilities: [{ ...baseAbility, actionType: 'bonus' as never }],
        }),
      ),
    ).toThrow();
  });

  it('enforces MonsterThreatData numeric string and array bounds', () => {
    const validMin = buildValidThreatData({
      vd: 0,
      creatureType: ' X ',
      defense: 0,
      hp: { max: 1, bloodied: 0 },
      presenceDisturbance: null,
      senses: '',
      movement: ' 1m ',
      resistances: '',
      vulnerabilities: '',
      attributes: {
        agility: -5,
        strength: -5,
        intellect: -5,
        presence: -5,
        vigor: -5,
      },
      skills: [],
      attacks: [],
      abilities: [],
      fearEnigma: null,
    });
    const parsedMin = validateMonsterThreatData(validMin);
    expect(parsedMin.creatureType).toBe('X');
    expect(parsedMin.movement).toBe('1m');
    expect(parsedMin.presenceDisturbance).toBeNull();

    const validMax = buildValidThreatData({
      vd: 999,
      creatureType: 'a'.repeat(120),
      defense: 200,
      hp: { max: 100000, bloodied: 100000 },
      presenceDisturbance: {
        dt: 100,
        damageFormula: '100d1000-10000',
        immunityNex: 99,
      },
      senses: 's'.repeat(500),
      movement: 'm'.repeat(120),
      resistances: 'r'.repeat(500),
      vulnerabilities: 'v'.repeat(500),
      attributes: {
        agility: 20,
        strength: 20,
        intellect: 20,
        presence: 20,
        vigor: 20,
      },
      skills: Array.from({ length: 40 }, (_, index) => ({
        slug: `skill-${index}`,
        bonus: index % 2 === 0 ? -50 : 100,
      })),
      attacks: Array.from({ length: 20 }, (_, index) => ({
        id: `atk-${index}`.padEnd(64, 'a').slice(0, 64),
        name: 'n'.repeat(120),
        attackAttribute: 'agility' as const,
        attackBonus: index % 2 === 0 ? -50 : 100,
        damageFormula: '2d8+4',
        criticalRange: index === 0 ? 1 : 20,
        criticalMultiplier: index === 0 ? 2 : 6,
        damageType: 'd'.repeat(80),
        notes: 't'.repeat(1000),
      })),
      abilities: Array.from({ length: 30 }, (_, index) => ({
        id: `ab-${index}`.padEnd(64, 'b').slice(0, 64),
        name: 'p'.repeat(120),
        actionType: 'passive' as const,
        description: 'q'.repeat(4000),
      })),
      fearEnigma: 'f'.repeat(4000),
    });
    expect(validateMonsterThreatData(validMax).vd).toBe(999);

    expect(
      validateMonsterThreatData(
        buildValidThreatData({
          presenceDisturbance: {
            dt: 0,
            damageFormula: '10',
            immunityNex: null,
          },
        }),
      ).presenceDisturbance?.immunityNex,
    ).toBeNull();
    expect(
      validateMonsterThreatData(
        buildValidThreatData({
          presenceDisturbance: {
            dt: 15,
            damageFormula: '4d6',
            immunityNex: 5,
          },
        }),
      ).presenceDisturbance?.immunityNex,
    ).toBe(5);

    const base = buildValidThreatData();
    const invalidCases: unknown[] = [
      { ...base, vd: -1 },
      { ...base, vd: 1000 },
      { ...base, vd: 1.5 },
      { ...base, defense: -1 },
      { ...base, defense: 201 },
      { ...base, hp: { max: 0, bloodied: 0 } },
      { ...base, hp: { max: 100001, bloodied: 50000 } },
      { ...base, hp: { max: 50, bloodied: -1 } },
      { ...base, hp: { max: 50, bloodied: 51 } },
      {
        ...base,
        presenceDisturbance: {
          dt: -1,
          damageFormula: '2d6',
          immunityNex: null,
        },
      },
      {
        ...base,
        presenceDisturbance: {
          dt: 101,
          damageFormula: '2d6',
          immunityNex: null,
        },
      },
      {
        ...base,
        presenceDisturbance: {
          dt: 20,
          damageFormula: '2d6',
          immunityNex: 4,
        },
      },
      {
        ...base,
        presenceDisturbance: {
          dt: 20,
          damageFormula: '2d6',
          immunityNex: 100,
        },
      },
      { ...base, creatureType: '   ' },
      { ...base, creatureType: 'a'.repeat(121) },
      { ...base, movement: '   ' },
      { ...base, movement: 'm'.repeat(121) },
      { ...base, senses: 's'.repeat(501) },
      { ...base, resistances: 'r'.repeat(501) },
      { ...base, vulnerabilities: 'v'.repeat(501) },
      { ...base, attributes: { ...base.attributes, agility: -6 } },
      { ...base, attributes: { ...base.attributes, strength: 21 } },
      { ...base, attributes: { ...base.attributes, intellect: 1.2 } },
      {
        ...base,
        skills: Array.from({ length: 41 }, (_, i) => ({
          slug: `s-${i}`,
          bonus: 0,
        })),
      },
      { ...base, skills: [{ slug: 'luta', bonus: -51 }] },
      { ...base, skills: [{ slug: 'luta', bonus: 101 }] },
      { ...base, skills: [{ slug: '   ', bonus: 5 }] },
      { ...base, skills: [{ slug: 'x'.repeat(81), bonus: 5 }] },
      {
        ...base,
        attacks: Array.from({ length: 21 }, (_, i) => ({
          ...base.attacks[0],
          id: `atk-${i}`,
        })),
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], id: 'x'.repeat(65) }],
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], name: '   ' }],
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], name: 'n'.repeat(121) }],
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], attackBonus: -51 }],
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], attackBonus: 101 }],
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], criticalRange: 0 }],
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], criticalRange: 21 }],
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], criticalMultiplier: 1 }],
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], criticalMultiplier: 7 }],
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], damageType: '   ' }],
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], damageType: 'd'.repeat(81) }],
      },
      {
        ...base,
        attacks: [{ ...base.attacks[0], notes: 't'.repeat(1001) }],
      },
      {
        ...base,
        abilities: Array.from({ length: 31 }, (_, i) => ({
          ...base.abilities[0],
          id: `ab-${i}`,
        })),
      },
      {
        ...base,
        abilities: [{ ...base.abilities[0], id: 'x'.repeat(65) }],
      },
      {
        ...base,
        abilities: [{ ...base.abilities[0], name: '   ' }],
      },
      {
        ...base,
        abilities: [{ ...base.abilities[0], description: '   ' }],
      },
      {
        ...base,
        abilities: [{ ...base.abilities[0], description: 'q'.repeat(4001) }],
      },
      { ...base, fearEnigma: 'f'.repeat(4001) },
    ];

    for (const invalid of invalidCases) {
      expect(() => validateMonsterThreatData(invalid)).toThrow();
    }
  });

  it('rejects duplicate keys and normalizes blank fearEnigma', () => {
    expect(() =>
      validateMonsterThreatData(
        buildValidThreatData({
          skills: [
            { slug: 'Luta', bonus: 5 },
            { slug: 'luta', bonus: 10 },
          ],
        }),
      ),
    ).toThrow();

    const baseAttack = buildValidThreatData().attacks[0];
    expect(() =>
      validateMonsterThreatData(
        buildValidThreatData({
          attacks: [
            { ...baseAttack, id: 'dup-atk' },
            { ...baseAttack, id: 'dup-atk', name: 'Mordida' },
          ],
        }),
      ),
    ).toThrow();

    const baseAbility = buildValidThreatData().abilities[0];
    expect(() =>
      validateMonsterThreatData(
        buildValidThreatData({
          abilities: [
            { ...baseAbility, id: 'dup-ab' },
            { ...baseAbility, id: 'dup-ab', name: 'Regeneração' },
          ],
        }),
      ),
    ).toThrow();

    expect(
      validateMonsterThreatData(buildValidThreatData({ fearEnigma: '' }))
        .fearEnigma,
    ).toBeNull();
    expect(
      validateMonsterThreatData(
        buildValidThreatData({ fearEnigma: '   \n\t  ' }),
      ).fearEnigma,
    ).toBeNull();
    expect(
      validateMonsterThreatData(
        buildValidThreatData({ fearEnigma: '  Segredo oculto  ' }),
      ).fearEnigma,
    ).toBe('Segredo oculto');
  });

  it('accepts and deduplicates secondaryElements against element', () => {
    const validated = validateMonsterThreatData(
      buildValidThreatData({
        element: 'blood',
        secondaryElements: ['blood', 'death', 'death', 'knowledge'],
      }),
    );
    expect(validated.secondaryElements).toEqual(['death', 'knowledge']);

    const legacyValidated = validateMonsterThreatData({
      ...buildValidThreatData(),
      element: 'energy',
      secondaryElements: undefined,
    });
    expect(legacyValidated.secondaryElements).toEqual([]);

    expect(normalizeMonsterThreatData({}).secondaryElements).toEqual([]);
    expect(
      normalizeMonsterThreatData({
        element: 'fear',
        secondaryElements: ['fear', 'energy', 'energy', 'chaos', 3],
      }).secondaryElements,
    ).toEqual(['energy']);
  });

  it('rejects invalid secondaryElements entries', () => {
    for (const secondaryElements of [
      ['chaos'],
      ['blood', 'invalid'],
      [1],
      'death',
    ]) {
      expect(() =>
        validateMonsterThreatData({
          ...buildValidThreatData(),
          secondaryElements,
        }),
      ).toThrow();
    }
  });

  it('validates boundedDiceFormula expressions', () => {
    const validFormulas = [
      '2d8+4',
      '4d6',
      '1d10+2d6+5',
      '10',
      '100d1000-10000',
    ];
    for (const formula of validFormulas) {
      expect(isValidBoundedDiceFormula(formula)).toBe(true);
    }

    const elevenTerms = Array.from({ length: 11 }, () => '1d4').join('+');
    const overSixtyChars =
      '100d1000+100d1000+100d1000+100d1000+100d1000+100d1000+100d1000';
    expect(overSixtyChars.length).toBeGreaterThan(60);

    const invalidFormulas = [
      '',
      '   ',
      '0d6',
      '1d1',
      '200d6',
      elevenTerms,
      overSixtyChars,
      'process.exit(1)',
      '2d6+eval(1)',
      '2d6+',
      '+2d6',
      '10001',
    ];
    for (const formula of invalidFormulas) {
      expect(isValidBoundedDiceFormula(formula)).toBe(false);
    }
  });

  it('normalizes legacy empty partial and numeric hp data', () => {
    const expectedDefaults: MonsterThreatData = {
      vd: 20,
      element: 'blood',
      secondaryElements: [],
      creatureType: 'Criatura',
      size: 'medium',
      defense: 10,
      hp: { max: 20, bloodied: 10 },
      presenceDisturbance: null,
      senses: '',
      movement: '9m',
      resistances: '',
      vulnerabilities: '',
      attributes: {
        agility: 1,
        strength: 1,
        intellect: 1,
        presence: 1,
        vigor: 1,
      },
      skills: [],
      attacks: [],
      abilities: [],
      fearEnigma: null,
    };

    expect(normalizeMonsterThreatData({})).toEqual(expectedDefaults);
    expect(normalizeMonsterThreatData(null)).toEqual(expectedDefaults);
    expect(normalizeMonsterThreatData(undefined)).toEqual(expectedDefaults);

    expect(normalizeMonsterThreatData({ vd: 80, element: 'death' })).toEqual({
      ...expectedDefaults,
      vd: 80,
      element: 'death',
    });

    expect(normalizeMonsterThreatData({ hp: 45 }).hp).toEqual({
      max: 45,
      bloodied: 22,
    });
    expect(normalizeMonsterThreatData({ hp: 0 }).hp).toEqual({
      max: 20,
      bloodied: 10,
    });
    expect(normalizeMonsterThreatData({ hp: -12 }).hp).toEqual({
      max: 20,
      bloodied: 10,
    });
    expect(normalizeMonsterThreatData({ hp: 'invalid' }).hp).toEqual({
      max: 20,
      bloodied: 10,
    });
    expect(normalizeMonsterThreatData({ hp: 12.5 }).hp).toEqual({
      max: 20,
      bloodied: 10,
    });
  });
});
