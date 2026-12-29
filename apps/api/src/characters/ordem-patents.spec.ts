import { computePatent, summarizePatentInventoryLimits } from './ordem-patents';

describe('ordem patents', () => {
  it('maps prestigePoints to the Tabela 3.1 tiers', () => {
    const cases = [
      {
        points: 0,
        slug: 'recruta',
        creditLimit: 'low',
        limitsByCategory: { 1: 2, 2: 0, 3: 0, 4: 0 },
      },
      {
        points: 20,
        slug: 'operador',
        creditLimit: 'medium',
        limitsByCategory: { 1: 3, 2: 1, 3: 0, 4: 0 },
      },
      {
        points: 50,
        slug: 'agente-especial',
        creditLimit: 'medium',
        limitsByCategory: { 1: 3, 2: 2, 3: 1, 4: 0 },
      },
      {
        points: 100,
        slug: 'oficial-de-operacoes',
        creditLimit: 'high',
        limitsByCategory: { 1: 3, 2: 3, 3: 2, 4: 1 },
      },
      {
        points: 200,
        slug: 'agente-de-elite',
        creditLimit: 'unlimited',
        limitsByCategory: { 1: 3, 2: 3, 3: 3, 4: 2 },
      },
    ] as const;

    for (const entry of cases) {
      expect(computePatent(entry.points)).toMatchObject({
        slug: entry.slug,
        minPrestigePoints: entry.points,
        creditLimit: entry.creditLimit,
        limitsByCategory: entry.limitsByCategory,
      });
    }
    expect(computePatent(19).slug).toBe('recruta');
    expect(computePatent(49).slug).toBe('operador');
    expect(computePatent(199).slug).toBe('oficial-de-operacoes');
  });

  it('raises the credit limit one tier for magnata without exceeding unlimited', () => {
    expect(computePatent(0, 'magnata').creditLimit).toBe('medium');
    expect(computePatent(20, 'magnata').creditLimit).toBe('high');
    expect(computePatent(50, 'magnata').creditLimit).toBe('high');
    expect(computePatent(100, 'magnata').creditLimit).toBe('unlimited');
    expect(computePatent(200, 'magnata').creditLimit).toBe('unlimited');
    expect(computePatent(0, 'artista').creditLimit).toBe('low');
  });

  it('summarizes patent inventory usage without blocking excess', () => {
    const patent = computePatent(0);
    expect(
      summarizePatentInventoryLimits(patent, [
        { category: 1, quantity: 2 },
        { category: 0, quantity: 5 },
        { category: 2, quantity: 1 },
      ]),
    ).toEqual({
      usedByCategory: { 1: 2, 2: 1, 3: 0, 4: 0 },
      exceededCategories: [2],
      isOverPatentLimit: true,
    });
  });
});
