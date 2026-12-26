import type {
  Item,
  ItemCategory,
  ItemEffectEntry,
  ItemEquipmentData,
  ItemEquipmentType,
  ParanormalElement,
} from "@/app/types/entities";

export type EditableItemScope = "user" | "campaign";

export const ITEM_EQUIPMENT_TYPE_OPTIONS: readonly {
  value: ItemEquipmentType;
  label: string;
}[] = [
  { value: "weapon", label: "Arma" },
  { value: "protection", label: "Proteção" },
  { value: "general", label: "Geral" },
  { value: "paranormal", label: "Paranormal" },
  { value: "ammunition", label: "Munição" },
  { value: "accessory", label: "Acessório" },
];

export const ITEM_CATEGORY_OPTIONS: readonly {
  value: ItemCategory;
  label: string;
}[] = [
  { value: 0, label: "Categoria 0" },
  { value: 1, label: "Categoria I" },
  { value: 2, label: "Categoria II" },
  { value: 3, label: "Categoria III" },
  { value: 4, label: "Categoria IV" },
];

export const ITEM_ELEMENT_OPTIONS: readonly {
  value: ParanormalElement;
  label: string;
}[] = [
  { value: "blood", label: "Sangue" },
  { value: "death", label: "Morte" },
  { value: "knowledge", label: "Conhecimento" },
  { value: "energy", label: "Energia" },
  { value: "fear", label: "Medo" },
  { value: "mundane", label: "Mundano" },
];

export const ITEM_MAX_EFFECTS = 12;

export type ItemFormValues = {
  scope: EditableItemScope;
  campaignId: string;
  name: string;
  space: string;
  description: string;
  equipmentType: ItemEquipmentType;
  category: ItemCategory;
  weaponProficiency: string;
  weaponGrip: string;
  weaponRange: string;
  weaponDamageFormula: string;
  weaponDamageType: string;
  weaponCriticalThreshold: string;
  weaponCriticalMultiplier: string;
  protectionDefenseBonus: string;
  protectionPenalty: string;
  protectionNotes: string;
  paranormalElement: ParanormalElement;
  paranormalCostPe: string;
  paranormalActivation: string;
  paranormalSideEffect: string;
  effects: ItemEffectEntry[];
  notes: string;
};

export type ItemFormValidationError = {
  fieldId: string;
  pageIndex: 0 | 1 | 2;
  message: string;
};

export type ItemWritePayload = {
  scope?: EditableItemScope;
  kind?: "item";
  campaignId?: string | null;
  name: string;
  space: number;
  description: string | null;
  data: ItemEquipmentData;
};

const EQUIPMENT_TYPE_LABEL = new Map<ItemEquipmentType, string>(
  ITEM_EQUIPMENT_TYPE_OPTIONS.map((option) => [option.value, option.label]),
);

const ELEMENT_LABEL = new Map<ParanormalElement, string>(
  ITEM_ELEMENT_OPTIONS.map((option) => [option.value, option.label]),
);

const DICE_FORMULA_PATTERN =
  /^\s*(\d+d\d+|\d+)(\s*[+-]\s*(\d+d\d+|\d+)){0,9}\s*$/i;

export function getEquipmentTypeLabel(type: ItemEquipmentType): string {
  return EQUIPMENT_TYPE_LABEL.get(type) ?? "Geral";
}

export function getCategoryLabel(category: ItemCategory): string {
  const labels = ["0", "I", "II", "III", "IV"] as const;
  return `Cat. ${labels[category] ?? "0"}`;
}

export function getElementLabel(element: ParanormalElement): string {
  return ELEMENT_LABEL.get(element) ?? "Mundano";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asInteger(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value)
    ? value
    : fallback;
}

function normalizeEquipmentType(value: unknown): ItemEquipmentType {
  const match = ITEM_EQUIPMENT_TYPE_OPTIONS.find(
    (option) => option.value === value,
  );
  return match ? match.value : "general";
}

function normalizeCategory(value: unknown): ItemCategory {
  if (value === 0 || value === 1 || value === 2 || value === 3 || value === 4) {
    return value;
  }
  return 0;
}

function normalizeElement(value: unknown): ParanormalElement {
  const match = ITEM_ELEMENT_OPTIONS.find((option) => option.value === value);
  return match ? match.value : "mundane";
}

export function normalizeItemEquipmentData(raw: unknown): ItemEquipmentData {
  if (!isRecord(raw)) {
    return {
      schemaVersion: 1,
      equipmentType: "general",
      category: 0,
      effects: [],
      notes: "",
    };
  }

  const effects: ItemEffectEntry[] = [];
  if (Array.isArray(raw.effects)) {
    for (const entry of raw.effects.slice(0, ITEM_MAX_EFFECTS)) {
      if (
        isRecord(entry) &&
        typeof entry.name === "string" &&
        typeof entry.summary === "string"
      ) {
        effects.push({ name: entry.name, summary: entry.summary });
      }
    }
  }

  const normalized: ItemEquipmentData = {
    schemaVersion: 1,
    equipmentType: normalizeEquipmentType(raw.equipmentType),
    category: normalizeCategory(raw.category),
    effects,
    notes: asString(raw.notes),
  };

  if (isRecord(raw.weapon)) {
    normalized.weapon = {
      proficiency: asString(raw.weapon.proficiency, "Simples"),
      grip: asString(raw.weapon.grip, "Uma mão"),
      range: asString(raw.weapon.range, "Corpo a corpo"),
      damageFormula: asString(raw.weapon.damageFormula, "1d6"),
      damageType: asString(raw.weapon.damageType, "Balístico"),
      criticalThreshold: asInteger(raw.weapon.criticalThreshold, 20),
      criticalMultiplier: asInteger(raw.weapon.criticalMultiplier, 2),
    };
  }

  if (isRecord(raw.protection)) {
    normalized.protection = {
      defenseBonus: asInteger(raw.protection.defenseBonus, 0),
      penalty: asInteger(raw.protection.penalty, 0),
      notes: asString(raw.protection.notes),
    };
  }

  if (isRecord(raw.paranormal)) {
    normalized.paranormal = {
      element: normalizeElement(raw.paranormal.element),
      costPe: asInteger(raw.paranormal.costPe, 0),
      activation: asString(raw.paranormal.activation),
      sideEffect: asString(raw.paranormal.sideEffect),
    };
  }

  return normalized;
}

export function createEmptyItemForm(
  scope: EditableItemScope = "user",
): ItemFormValues {
  return {
    scope,
    campaignId: "",
    name: "",
    space: "1",
    description: "",
    equipmentType: "general",
    category: 0,
    weaponProficiency: "Simples",
    weaponGrip: "Uma mão",
    weaponRange: "Curto",
    weaponDamageFormula: "1d6",
    weaponDamageType: "Balístico",
    weaponCriticalThreshold: "20",
    weaponCriticalMultiplier: "2",
    protectionDefenseBonus: "5",
    protectionPenalty: "0",
    protectionNotes: "",
    paranormalElement: "fear",
    paranormalCostPe: "2",
    paranormalActivation: "Padrão",
    paranormalSideEffect: "",
    effects: [],
    notes: "",
  };
}

export function itemToFormValues(item: Item): ItemFormValues {
  const data = normalizeItemEquipmentData(item.data);
  const base = createEmptyItemForm(
    item.scope === "campaign" ? "campaign" : "user",
  );
  return {
    ...base,
    campaignId: item.campaignId ?? "",
    name: item.name,
    space: String(item.space ?? 0),
    description: item.description ?? "",
    equipmentType: data.equipmentType,
    category: data.category,
    weaponProficiency: data.weapon?.proficiency ?? base.weaponProficiency,
    weaponGrip: data.weapon?.grip ?? base.weaponGrip,
    weaponRange: data.weapon?.range ?? base.weaponRange,
    weaponDamageFormula: data.weapon?.damageFormula ?? base.weaponDamageFormula,
    weaponDamageType: data.weapon?.damageType ?? base.weaponDamageType,
    weaponCriticalThreshold: String(
      data.weapon?.criticalThreshold ?? base.weaponCriticalThreshold,
    ),
    weaponCriticalMultiplier: String(
      data.weapon?.criticalMultiplier ?? base.weaponCriticalMultiplier,
    ),
    protectionDefenseBonus: String(
      data.protection?.defenseBonus ?? base.protectionDefenseBonus,
    ),
    protectionPenalty: String(
      data.protection?.penalty ?? base.protectionPenalty,
    ),
    protectionNotes: data.protection?.notes ?? "",
    paranormalElement: data.paranormal?.element ?? base.paranormalElement,
    paranormalCostPe: String(data.paranormal?.costPe ?? base.paranormalCostPe),
    paranormalActivation:
      data.paranormal?.activation ?? base.paranormalActivation,
    paranormalSideEffect: data.paranormal?.sideEffect ?? "",
    effects: data.effects.map((entry) => ({ ...entry })),
    notes: data.notes,
  };
}

function parseIntStrict(value: string): number | null {
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function validateItemForm(
  values: ItemFormValues,
): ItemFormValidationError[] {
  const errors: ItemFormValidationError[] = [];

  if (!values.name.trim()) {
    errors.push({
      fieldId: "item-name",
      pageIndex: 0,
      message: "Informe o nome do equipamento.",
    });
  } else if (values.name.trim().length > 200) {
    errors.push({
      fieldId: "item-name",
      pageIndex: 0,
      message: "O nome deve ter no máximo 200 caracteres.",
    });
  }

  if (values.scope === "campaign" && !values.campaignId) {
    errors.push({
      fieldId: "item-campaign",
      pageIndex: 0,
      message: "Selecione a campanha dona do equipamento.",
    });
  }

  const space = parseIntStrict(values.space);
  if (space === null || space < 0 || space > 9999) {
    errors.push({
      fieldId: "item-space",
      pageIndex: 0,
      message: "Espaço deve ser um inteiro entre 0 e 9999.",
    });
  }

  if (values.equipmentType === "weapon") {
    if (!values.weaponProficiency.trim()) {
      errors.push({
        fieldId: "item-weapon-proficiency",
        pageIndex: 1,
        message: "Informe a proficiência da arma.",
      });
    }
    if (!values.weaponGrip.trim()) {
      errors.push({
        fieldId: "item-weapon-grip",
        pageIndex: 1,
        message: "Informe a empunhadura.",
      });
    }
    if (!values.weaponRange.trim()) {
      errors.push({
        fieldId: "item-weapon-range",
        pageIndex: 1,
        message: "Informe o alcance.",
      });
    }
    if (!DICE_FORMULA_PATTERN.test(values.weaponDamageFormula)) {
      errors.push({
        fieldId: "item-weapon-damage",
        pageIndex: 1,
        message: "Fórmula de dano inválida (ex.: 1d8, 2d6+2).",
      });
    }
    if (!values.weaponDamageType.trim()) {
      errors.push({
        fieldId: "item-weapon-damage-type",
        pageIndex: 1,
        message: "Informe o tipo de dano.",
      });
    }
    const threshold = parseIntStrict(values.weaponCriticalThreshold);
    if (threshold === null || threshold < 1 || threshold > 20) {
      errors.push({
        fieldId: "item-weapon-crit-threshold",
        pageIndex: 1,
        message: "Margem de crítico deve estar entre 1 e 20.",
      });
    }
    const multiplier = parseIntStrict(values.weaponCriticalMultiplier);
    if (multiplier === null || multiplier < 2 || multiplier > 6) {
      errors.push({
        fieldId: "item-weapon-crit-multiplier",
        pageIndex: 1,
        message: "Multiplicador de crítico deve estar entre 2 e 6.",
      });
    }
  }

  if (values.equipmentType === "protection") {
    const defenseBonus = parseIntStrict(values.protectionDefenseBonus);
    if (defenseBonus === null || defenseBonus < 0 || defenseBonus > 50) {
      errors.push({
        fieldId: "item-protection-defense",
        pageIndex: 1,
        message: "Bônus de defesa deve estar entre 0 e 50.",
      });
    }
    const penalty = parseIntStrict(values.protectionPenalty);
    if (penalty === null || penalty < -20 || penalty > 0) {
      errors.push({
        fieldId: "item-protection-penalty",
        pageIndex: 1,
        message: "Penalidade deve estar entre -20 e 0.",
      });
    }
  }

  if (values.equipmentType === "paranormal") {
    const costPe = parseIntStrict(values.paranormalCostPe);
    if (costPe === null || costPe < 0 || costPe > 50) {
      errors.push({
        fieldId: "item-paranormal-cost",
        pageIndex: 1,
        message: "Custo em PE deve estar entre 0 e 50.",
      });
    }
  }

  values.effects.forEach((effect, index) => {
    if (!effect.name.trim() || !effect.summary.trim()) {
      errors.push({
        fieldId: `item-effect-name-${index}`,
        pageIndex: 2,
        message: `Efeito #${index + 1} precisa de nome e resumo.`,
      });
    }
  });

  if (values.notes.trim().length > 1000) {
    errors.push({
      fieldId: "item-notes",
      pageIndex: 2,
      message: "Notas operacionais devem ter no máximo 1000 caracteres.",
    });
  }

  return errors;
}

export function buildItemPayload(
  values: ItemFormValues,
  options: { isEdit: boolean },
): ItemWritePayload {
  const data: ItemEquipmentData = {
    schemaVersion: 1,
    equipmentType: values.equipmentType,
    category: values.category,
    effects: values.effects.map((entry) => ({
      name: entry.name.trim(),
      summary: entry.summary.trim(),
    })),
    notes: values.notes.trim(),
  };

  if (values.equipmentType === "weapon") {
    data.weapon = {
      proficiency: values.weaponProficiency.trim(),
      grip: values.weaponGrip.trim(),
      range: values.weaponRange.trim(),
      damageFormula: values.weaponDamageFormula.trim(),
      damageType: values.weaponDamageType.trim(),
      criticalThreshold: Number.parseInt(values.weaponCriticalThreshold, 10),
      criticalMultiplier: Number.parseInt(values.weaponCriticalMultiplier, 10),
    };
  }

  if (values.equipmentType === "protection") {
    data.protection = {
      defenseBonus: Number.parseInt(values.protectionDefenseBonus, 10),
      penalty: Number.parseInt(values.protectionPenalty, 10),
      notes: values.protectionNotes.trim(),
    };
  }

  if (values.equipmentType === "paranormal") {
    data.paranormal = {
      element: values.paranormalElement,
      costPe: Number.parseInt(values.paranormalCostPe, 10),
      activation: values.paranormalActivation.trim(),
      sideEffect: values.paranormalSideEffect.trim(),
    };
  }

  const base: ItemWritePayload = {
    name: values.name.trim(),
    space: Number.parseInt(values.space, 10),
    description: values.description.trim() || null,
    data,
  };

  if (!options.isEdit) {
    base.scope = values.scope;
    base.kind = "item";
    base.campaignId =
      values.scope === "campaign" ? values.campaignId || null : null;
  }

  return base;
}
