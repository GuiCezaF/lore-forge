export type PatentCreditLimit = 'low' | 'medium' | 'high' | 'unlimited';
export type PatentCategory = 1 | 2 | 3 | 4;
export type PatentSlug =
  | 'recruta'
  | 'operador'
  | 'agente-especial'
  | 'oficial-de-operacoes'
  | 'agente-de-elite';

export interface Patent {
  slug: PatentSlug;
  name: string;
  minPrestigePoints: number;
  creditLimit: PatentCreditLimit;
  limitsByCategory: Record<PatentCategory, number>;
}

export interface PatentInventoryEntry {
  category: number;
  quantity: number;
}

export interface PatentLimitsSummary {
  usedByCategory: Record<PatentCategory, number>;
  exceededCategories: PatentCategory[];
  isOverPatentLimit: boolean;
}

interface PatentTier {
  slug: PatentSlug;
  name: string;
  minPrestigePoints: number;
  creditLimit: PatentCreditLimit;
  limitsByCategory: Record<PatentCategory, number>;
}

const PATENT_CREDIT_LIMITS: readonly PatentCreditLimit[] = [
  'low',
  'medium',
  'high',
  'unlimited',
];

const PATENT_TIERS: readonly PatentTier[] = [
  {
    slug: 'recruta',
    name: 'Recruta',
    minPrestigePoints: 0,
    creditLimit: 'low',
    limitsByCategory: { 1: 2, 2: 0, 3: 0, 4: 0 },
  },
  {
    slug: 'operador',
    name: 'Operador',
    minPrestigePoints: 20,
    creditLimit: 'medium',
    limitsByCategory: { 1: 3, 2: 1, 3: 0, 4: 0 },
  },
  {
    slug: 'agente-especial',
    name: 'Agente Especial',
    minPrestigePoints: 50,
    creditLimit: 'medium',
    limitsByCategory: { 1: 3, 2: 2, 3: 1, 4: 0 },
  },
  {
    slug: 'oficial-de-operacoes',
    name: 'Oficial de Operações',
    minPrestigePoints: 100,
    creditLimit: 'high',
    limitsByCategory: { 1: 3, 2: 3, 3: 2, 4: 1 },
  },
  {
    slug: 'agente-de-elite',
    name: 'Agente de Elite',
    minPrestigePoints: 200,
    creditLimit: 'unlimited',
    limitsByCategory: { 1: 3, 2: 3, 3: 3, 4: 2 },
  },
];

const MAGNATA_ORIGIN_SLUG = 'magnata';

function getCreditLimitWithOrigin(
  creditLimit: PatentCreditLimit,
  origin?: string | null,
): PatentCreditLimit {
  if (origin !== MAGNATA_ORIGIN_SLUG) return creditLimit;
  const currentIndex = PATENT_CREDIT_LIMITS.indexOf(creditLimit);
  const nextIndex = Math.min(currentIndex + 1, PATENT_CREDIT_LIMITS.length - 1);
  return PATENT_CREDIT_LIMITS[nextIndex];
}

export function computePatent(
  prestigePoints: number,
  origin?: string | null,
): Patent {
  const safePoints = Number.isFinite(prestigePoints)
    ? Math.max(0, Math.floor(prestigePoints))
    : 0;
  let tier = PATENT_TIERS[0];
  for (const candidate of PATENT_TIERS) {
    if (safePoints >= candidate.minPrestigePoints) tier = candidate;
  }
  return {
    slug: tier.slug,
    name: tier.name,
    minPrestigePoints: tier.minPrestigePoints,
    creditLimit: getCreditLimitWithOrigin(tier.creditLimit, origin),
    limitsByCategory: { ...tier.limitsByCategory },
  };
}

export function summarizePatentInventoryLimits(
  patent: Pick<Patent, 'limitsByCategory'>,
  entries: PatentInventoryEntry[],
): PatentLimitsSummary {
  const usedByCategory: Record<PatentCategory, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
  };
  for (const entry of entries) {
    if (
      entry.category === 1 ||
      entry.category === 2 ||
      entry.category === 3 ||
      entry.category === 4
    ) {
      usedByCategory[entry.category] += entry.quantity;
    }
  }
  const exceededCategories = ([1, 2, 3, 4] as const).filter(
    (category) => usedByCategory[category] > patent.limitsByCategory[category],
  );
  return {
    usedByCategory,
    exceededCategories,
    isOverPatentLimit: exceededCategories.length > 0,
  };
}
