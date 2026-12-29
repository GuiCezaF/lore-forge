import { BadRequestException } from '@nestjs/common';
import {
  normalizePowerOptionData,
  normalizeRitualOptionData,
  parsePowerOptionData,
  parseRitualOptionData,
} from './rule-option-data';

describe('rule option data', () => {
  it('normalizes legacy empty objects safely to null', () => {
    expect(normalizeRitualOptionData({})).toBeNull();
    expect(normalizePowerOptionData({})).toBeNull();
    expect(normalizeRitualOptionData(null)).toBeNull();
    expect(normalizePowerOptionData(undefined)).toBeNull();
  });

  it('parses valid ritual and power payloads with defaults', () => {
    expect(
      parseRitualOptionData({
        schemaVersion: 1,
        circle: 2,
        baseCostPe: 3,
        elements: ['blood', 'death'],
        execution: 'Ação padrão',
        range: 'Médio',
        target: '1 ser',
        duration: 'Instantânea',
        resistance: 'Vontade',
        description: 'Descrição sintética.',
        discente: 'Efeito discente sintético.',
        verdadeiro: 'Efeito verdadeiro sintético.',
        requiresPath99Slug: 'flagelador',
      }),
    ).toEqual({
      schemaVersion: 1,
      circle: 2,
      baseCostPe: 3,
      elements: ['blood', 'death'],
      execution: 'Ação padrão',
      range: 'Médio',
      target: '1 ser',
      duration: 'Instantânea',
      resistance: 'Vontade',
      description: 'Descrição sintética.',
      discente: 'Efeito discente sintético.',
      verdadeiro: 'Efeito verdadeiro sintético.',
      requiresPath99Slug: 'flagelador',
    });

    expect(
      parsePowerOptionData({
        schemaVersion: 1,
        powerKind: 'paranormal',
        element: 'knowledge',
        prerequisites: ['Grau 1 em Ocultismo'],
        description: 'Poder sintético.',
        affinityDescription: 'Afinidade sintética.',
      }),
    ).toEqual({
      schemaVersion: 1,
      powerKind: 'paranormal',
      element: 'knowledge',
      prerequisites: ['Grau 1 em Ocultismo'],
      description: 'Poder sintético.',
      affinityDescription: 'Afinidade sintética.',
    });

    expect(
      parseRitualOptionData({ schemaVersion: 1, circle: 1, baseCostPe: 1 }),
    ).toMatchObject({
      schemaVersion: 1,
      circle: 1,
      baseCostPe: 1,
      elements: [],
      requiresPath99Slug: null,
    });
  });

  it('rejects invalid ritual and power payloads', () => {
    const invalidRitualPayloads: unknown[] = [
      { schemaVersion: 2, circle: 1, baseCostPe: 1 },
      { schemaVersion: 1, circle: 5, baseCostPe: 1 },
      { schemaVersion: 1, circle: 1, baseCostPe: 2 },
      { schemaVersion: 1, circle: 1, baseCostPe: 1, elements: ['chaos'] },
      { schemaVersion: 1, circle: 1, baseCostPe: 1, unknownField: true },
    ];
    for (const payload of invalidRitualPayloads) {
      expect(() => parseRitualOptionData(payload)).toThrow(BadRequestException);
    }

    const invalidPowerPayloads: unknown[] = [
      { schemaVersion: 2 },
      { schemaVersion: 1, element: 'chaos' },
      { schemaVersion: 1, unknownField: true },
    ];
    for (const payload of invalidPowerPayloads) {
      expect(() => parsePowerOptionData(payload)).toThrow(BadRequestException);
    }
  });
});
