export type PatentCreditLimit = "low" | "medium" | "high" | "unlimited";

export type PatentCategory = 1 | 2 | 3 | 4;

export type PatentSlug =
  | "recruta"
  | "operador"
  | "agente-especial"
  | "oficial-de-operacoes"
  | "agente-de-elite";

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

export interface PatentTier extends Patent {
  label: string;
}

const PATENT_CREDIT_LIMITS: readonly PatentCreditLimit[] = [
  "low",
  "medium",
  "high",
  "unlimited",
];

const PATENT_CATEGORIES: readonly PatentCategory[] = [1, 2, 3, 4];

export const PATENT_PRESET_TIERS: readonly PatentTier[] = [
  {
    slug: "recruta",
    name: "Recruta",
    label: "Recruta 0",
    minPrestigePoints: 0,
    creditLimit: "low",
    limitsByCategory: { 1: 2, 2: 0, 3: 0, 4: 0 },
  },
  {
    slug: "operador",
    name: "Operador",
    label: "Operador 20",
    minPrestigePoints: 20,
    creditLimit: "medium",
    limitsByCategory: { 1: 3, 2: 1, 3: 0, 4: 0 },
  },
  {
    slug: "agente-especial",
    name: "Agente Especial",
    label: "Agente Especial 50",
    minPrestigePoints: 50,
    creditLimit: "medium",
    limitsByCategory: { 1: 3, 2: 2, 3: 1, 4: 0 },
  },
  {
    slug: "oficial-de-operacoes",
    name: "Oficial de Operações",
    label: "Oficial de Operações 100",
    minPrestigePoints: 100,
    creditLimit: "high",
    limitsByCategory: { 1: 3, 2: 3, 3: 2, 4: 1 },
  },
  {
    slug: "agente-de-elite",
    name: "Agente de Elite",
    label: "Agente de Elite 200",
    minPrestigePoints: 200,
    creditLimit: "unlimited",
    limitsByCategory: { 1: 3, 2: 3, 3: 3, 4: 2 },
  },
];

const PATENT_CREDIT_LIMIT_LABELS: Record<PatentCreditLimit, string> = {
  low: "Baixo",
  medium: "Médio",
  high: "Alto",
  unlimited: "Ilimitado",
};

const PATENT_CATEGORY_LABELS: Record<PatentCategory, string> = {
  1: "Cat. I",
  2: "Cat. II",
  3: "Cat. III",
  4: "Cat. IV",
};

const MAGNATA_ORIGIN_SLUG = "magnata";

export function getPatentCreditLimitLabel(limit: PatentCreditLimit): string {
  return PATENT_CREDIT_LIMIT_LABELS[limit];
}

export function getPatentCategoryLabel(category: PatentCategory): string {
  return PATENT_CATEGORY_LABELS[category];
}

export function formatCategoryBadge(category: number): string {
  if (category === 1 || category === 2 || category === 3 || category === 4) {
    return PATENT_CATEGORY_LABELS[category];
  }
  return "Cat. 0";
}

export function getPatentCategoryOptions(): readonly PatentCategory[] {
  return PATENT_CATEGORIES;
}

export function hasMagnataBonus(origin?: string | null): boolean {
  return origin === MAGNATA_ORIGIN_SLUG;
}

function getCreditLimitWithOrigin(
  creditLimit: PatentCreditLimit,
  origin?: string | null,
): PatentCreditLimit {
  if (!hasMagnataBonus(origin)) return creditLimit;
  const currentIndex = PATENT_CREDIT_LIMITS.indexOf(creditLimit);
  const nextIndex = Math.min(currentIndex + 1, PATENT_CREDIT_LIMITS.length - 1);
  return PATENT_CREDIT_LIMITS[nextIndex];
}

export function computePatentPreview(
  prestigePoints: number,
  origin?: string | null,
): Patent {
  const safePoints = Number.isFinite(prestigePoints)
    ? Math.max(0, Math.floor(prestigePoints))
    : 0;
  let tier: PatentTier = PATENT_PRESET_TIERS[0];
  for (const candidate of PATENT_PRESET_TIERS) {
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
  patent: Pick<Patent, "limitsByCategory">,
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
  const exceededCategories = PATENT_CATEGORIES.filter(
    (category) => usedByCategory[category] > patent.limitsByCategory[category],
  );
  return {
    usedByCategory,
    exceededCategories,
    isOverPatentLimit: exceededCategories.length > 0,
  };
}
