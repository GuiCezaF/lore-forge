import { BadRequestException } from '@nestjs/common';
import {
  ITEM_ELEMENTS,
  ITEM_EQUIPMENT_TYPES,
  ITEM_LIMITS,
  createDefaultItemEquipmentData,
  normalizeItemEquipmentData,
  parseItemEquipmentData,
} from './item-equipment-data';

function buildWeaponStats(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    proficiency: 'Armas simples',
    grip: 'Uma mão',
    range: 'Corpo a corpo',
    damageFormula: '1d8+2',
    damageType: 'Cortante',
    criticalThreshold: 20,
    criticalMultiplier: 2,
    ...overrides,
  };
}

function buildStructuredItem(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    schemaVersion: 1,
    equipmentType: 'weapon',
    category: 1,
    weapon: buildWeaponStats(),
    effects: [
      {
        name: 'Fio marcado',
        summary: 'Deixa um rastro discreto no alvo atingido.',
      },
    ],
    notes: 'Item de demonstração original.',
    ...overrides,
  };
}

describe('ItemEquipmentData validator and normalizer', () => {
  it('validates every equipment type', () => {
    for (const equipmentType of ITEM_EQUIPMENT_TYPES) {
      const parsed = parseItemEquipmentData(
        buildStructuredItem({
          equipmentType,
          category: 0,
          effects: [],
          notes: '',
        }),
      );
      expect(parsed.equipmentType).toBe(equipmentType);
    }

    expect(() =>
      parseItemEquipmentData(
        buildStructuredItem({ equipmentType: 'artifact' }),
      ),
    ).toThrow('Tipo de equipamento inválido');
  });

  it('validates all category values and rejects out-of-range categories', () => {
    for (const category of [0, 1, 2, 3, 4] as const) {
      expect(
        parseItemEquipmentData(buildStructuredItem({ category })).category,
      ).toBe(category);
    }

    for (const category of [-1, 5, 1.5]) {
      expect(() =>
        parseItemEquipmentData(buildStructuredItem({ category })),
      ).toThrow('Categoria deve ser um número inteiro entre 0 e 4');
    }
  });

  it('validates weapon protection and paranormal sections', () => {
    expect(parseItemEquipmentData(buildStructuredItem()).weapon).toEqual({
      proficiency: 'Armas simples',
      grip: 'Uma mão',
      range: 'Corpo a corpo',
      damageFormula: '1d8+2',
      damageType: 'Cortante',
      criticalThreshold: 20,
      criticalMultiplier: 2,
    });

    const protection = parseItemEquipmentData(
      buildStructuredItem({
        equipmentType: 'protection',
        category: 2,
        protection: {
          defenseBonus: 5,
          penalty: -2,
          notes: 'Pesada, mas resistente.',
        },
      }),
    ).protection;
    expect(protection).toEqual({
      defenseBonus: 5,
      penalty: -2,
      notes: 'Pesada, mas resistente.',
    });

    for (const element of ITEM_ELEMENTS) {
      const parsed = parseItemEquipmentData(
        buildStructuredItem({
          equipmentType: 'paranormal',
          category: 3,
          paranormal: {
            element,
            costPe: 4,
            activation: 'Ação padrão',
            sideEffect: 'O usuário ouve um zumbido breve.',
          },
        }),
      );
      expect(parsed.paranormal?.element).toBe(element);
    }

    expect(() =>
      parseItemEquipmentData(
        buildStructuredItem({
          equipmentType: 'paranormal',
          paranormal: {
            element: 'chaos',
            costPe: 4,
            activation: 'Ação padrão',
            sideEffect: '',
          },
        }),
      ),
    ).toThrow('Elemento paranormal inválido');
  });

  it('validates effects bounds and marks blank notes with defaults', () => {
    const effects = Array.from(
      { length: ITEM_LIMITS.effectsMax },
      (_, index) => ({
        name: `Efeito ${index}`,
        summary: `Resumo ${index}`,
      }),
    );
    expect(
      parseItemEquipmentData(buildStructuredItem({ effects })).effects,
    ).toHaveLength(ITEM_LIMITS.effectsMax);

    expect(() =>
      parseItemEquipmentData(
        buildStructuredItem({
          effects: [
            ...effects,
            { name: 'Excesso', summary: 'Ultrapassa o limite.' },
          ],
        }),
      ),
    ).toThrow(`Efeitos devem ter no máximo ${ITEM_LIMITS.effectsMax} itens`);

    expect(() =>
      parseItemEquipmentData(
        buildStructuredItem({ notes: 'n'.repeat(ITEM_LIMITS.notesMax + 1) }),
      ),
    ).toThrow(`Notas deve ter no máximo ${ITEM_LIMITS.notesMax} caracteres`);
  });

  it('enforces weapon and protection numeric and formula bounds', () => {
    const invalidCases: unknown[] = [
      buildStructuredItem({
        weapon: buildWeaponStats({ criticalThreshold: 0 }),
      }),
      buildStructuredItem({
        weapon: buildWeaponStats({ criticalThreshold: 21 }),
      }),
      buildStructuredItem({
        weapon: buildWeaponStats({ criticalMultiplier: 1 }),
      }),
      buildStructuredItem({
        weapon: buildWeaponStats({ criticalMultiplier: 7 }),
      }),
      buildStructuredItem({
        weapon: buildWeaponStats({ damageFormula: '200d6' }),
      }),
      buildStructuredItem({
        equipmentType: 'protection',
        protection: { defenseBonus: -1, penalty: 0, notes: '' },
      }),
      buildStructuredItem({
        equipmentType: 'protection',
        protection: { defenseBonus: 51, penalty: 0, notes: '' },
      }),
      buildStructuredItem({
        equipmentType: 'protection',
        protection: { defenseBonus: 1, penalty: -21, notes: '' },
      }),
      buildStructuredItem({
        equipmentType: 'protection',
        protection: { defenseBonus: 1, penalty: 1, notes: '' },
      }),
      buildStructuredItem({
        equipmentType: 'paranormal',
        paranormal: {
          element: 'blood',
          costPe: -1,
          activation: 'Livre',
          sideEffect: '',
        },
      }),
      buildStructuredItem({
        equipmentType: 'paranormal',
        paranormal: {
          element: 'blood',
          costPe: 51,
          activation: 'Livre',
          sideEffect: '',
        },
      }),
      buildStructuredItem({ schemaVersion: 2 }),
      buildStructuredItem({ unknownField: true }),
    ];

    for (const invalid of invalidCases) {
      expect(() => parseItemEquipmentData(invalid)).toThrow();
    }
  });

  it('accepts an empty object as the default general category zero item', () => {
    const expected = createDefaultItemEquipmentData();
    expect(expected).toEqual({
      schemaVersion: 1,
      equipmentType: 'general',
      category: 0,
      effects: [],
      notes: '',
    });
    expect(parseItemEquipmentData({})).toEqual(expected);
  });

  it('normalizes legacy empty and partial records safely', () => {
    const expectedDefaults = createDefaultItemEquipmentData();
    expect(normalizeItemEquipmentData({})).toEqual(expectedDefaults);
    expect(normalizeItemEquipmentData(null)).toEqual(expectedDefaults);
    expect(normalizeItemEquipmentData(undefined)).toEqual(expectedDefaults);

    expect(
      normalizeItemEquipmentData({
        equipmentType: 'protection',
        category: 2,
        protection: {
          defenseBonus: 3,
          penalty: -1,
          notes: '  Reforçada  ',
        },
      }),
    ).toEqual({
      ...expectedDefaults,
      equipmentType: 'protection',
      category: 2,
      protection: {
        defenseBonus: 3,
        penalty: -1,
        notes: 'Reforçada',
      },
    });

    expect(
      normalizeItemEquipmentData({
        equipmentType: 'invalid',
        category: 9,
        weapon: { damageFormula: '200d6' },
        effects: [
          { name: '  Efeito válido  ', summary: '  Resumo  ' },
          { name: '', summary: 'Inválido' },
        ],
        notes: 'n'.repeat(ITEM_LIMITS.notesMax + 1),
      }),
    ).toEqual({
      schemaVersion: 1,
      equipmentType: 'general',
      category: 0,
      effects: [{ name: 'Efeito válido', summary: 'Resumo' }],
      notes: '',
    });
  });

  it('accepts modification and curse types with optional weapon and modification fields', () => {
    expect(ITEM_EQUIPMENT_TYPES).toContain('modification');
    expect(ITEM_EQUIPMENT_TYPES).toContain('curse');

    const weapon = parseItemEquipmentData(
      buildStructuredItem({
        equipmentType: 'weapon',
        weapon: buildWeaponStats({
          secondaryDamageFormula: '1d6',
          properties: ['Versátil', 'Ligeira'],
        }),
      }),
    ).weapon;
    expect(weapon?.secondaryDamageFormula).toBe('1d6');
    expect(weapon?.properties).toEqual(['Versátil', 'Ligeira']);

    const modification = parseItemEquipmentData(
      buildStructuredItem({
        equipmentType: 'modification',
        weapon: undefined,
        modification: {
          targetTypes: ['weapon', 'protection'],
          categoryDelta: 1,
          element: 'blood',
          prerequisites: ['Grau 1 em Ocultismo'],
        },
      }),
    );
    expect(modification.modification).toEqual({
      targetTypes: ['weapon', 'protection'],
      categoryDelta: 1,
      element: 'blood',
      prerequisites: ['Grau 1 em Ocultismo'],
    });

    const curse = parseItemEquipmentData(
      buildStructuredItem({
        equipmentType: 'curse',
        weapon: undefined,
        modification: {
          targetTypes: ['weapon'],
          categoryDelta: 2,
          prerequisites: [],
        },
      }),
    );
    expect(curse.equipmentType).toBe('curse');
    expect(curse.modification?.element).toBeUndefined();
    expect(curse.modification?.prerequisites).toEqual([]);
  });

  it('rejects invalid equipmentType, secondaryDamageFormula, properties and modification data', () => {
    const invalidCases: unknown[] = [
      buildStructuredItem({ equipmentType: 'unknown-type' }),
      buildStructuredItem({
        weapon: buildWeaponStats({ secondaryDamageFormula: '200d6' }),
      }),
      buildStructuredItem({
        weapon: buildWeaponStats({
          properties: Array.from({ length: 9 }, (_, index) => `Prop ${index}`),
        }),
      }),
      buildStructuredItem({
        weapon: buildWeaponStats({ properties: ['x'.repeat(41)] }),
      }),
      buildStructuredItem({
        equipmentType: 'modification',
        weapon: undefined,
        modification: {
          targetTypes: ['weapon'],
          categoryDelta: 1.5,
          prerequisites: [],
        },
      }),
      buildStructuredItem({
        equipmentType: 'curse',
        weapon: undefined,
        modification: {
          targetTypes: ['weapon'],
          categoryDelta: 1,
          element: 'chaos',
          prerequisites: [],
        },
      }),
    ];

    for (const invalid of invalidCases) {
      expect(() => parseItemEquipmentData(invalid)).toThrow(
        BadRequestException,
      );
    }
  });
});
