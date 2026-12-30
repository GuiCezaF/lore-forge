export const RULE_OPTION_ELEMENTS = [
  "blood",
  "death",
  "knowledge",
  "energy",
  "fear",
  "mundane",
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

export const RULE_OPTION_ELEMENT_LABELS: Record<RuleOptionElement, string> = {
  blood: "Sangue",
  death: "Morte",
  knowledge: "Conhecimento",
  energy: "Energia",
  fear: "Medo",
  mundane: "Mundano",
};

export function getRuleOptionElementLabel(element: string): string {
  if (element === "blood") return RULE_OPTION_ELEMENT_LABELS.blood;
  if (element === "death") return RULE_OPTION_ELEMENT_LABELS.death;
  if (element === "knowledge") return RULE_OPTION_ELEMENT_LABELS.knowledge;
  if (element === "energy") return RULE_OPTION_ELEMENT_LABELS.energy;
  if (element === "fear") return RULE_OPTION_ELEMENT_LABELS.fear;
  return RULE_OPTION_ELEMENT_LABELS.mundane;
}

export const RITUAL_CIRCLE_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: "1º Círculo",
  2: "2º Círculo",
  3: "3º Círculo",
  4: "4º Círculo",
};

export const RITUAL_BASE_COST_PE: Record<1 | 2 | 3 | 4, 1 | 3 | 6 | 10> = {
  1: 1,
  2: 3,
  3: 6,
  4: 10,
};

export function inferRitualCircleFromNex(minNex: number): 1 | 2 | 3 | 4 {
  if (minNex >= 85) return 4;
  if (minNex >= 55) return 3;
  if (minNex >= 25) return 2;
  return 1;
}
