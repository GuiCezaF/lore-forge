import { describe, expect, it } from "vitest";
import {
  addAbilityRow,
  addAttackRow,
  addSkillRow,
  buildMonsterPayload,
  createEmptyMonsterForm,
  isValidBoundedDiceFormula,
  monsterToFormValues,
  normalizeMonsterThreatData,
  removeAbilityRow,
  removeAttackRow,
  removeSkillRow,
  toggleSecondaryElement,
  updateAbilityRow,
  updateAttackRow,
  updateSkillRow,
  validateMonsterForm,
} from "./monster-form";
import type { Monster } from "@/app/types/entities";

describe("monster-form", () => {
  it("normalizes legacy monster data and validates structured form rules", () => {
    const fromEmpty = normalizeMonsterThreatData({});
    expect(fromEmpty).toEqual({
      vd: 20,
      element: "blood",
      secondaryElements: [],
      creatureType: "Criatura",
      size: "medium",
      defense: 10,
      hp: { max: 20, bloodied: 10 },
      presenceDisturbance: null,
      senses: "",
      movement: "9m",
      resistances: "",
      vulnerabilities: "",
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
    });

    const fromLegacyHp = normalizeMonsterThreatData({ hp: 45 });
    expect(fromLegacyHp.hp).toEqual({ max: 45, bloodied: 22 });
    expect(fromLegacyHp.element).toBe("blood");
    expect(fromLegacyHp.movement).toBe("9m");

    const fromInvalidHp = normalizeMonsterThreatData({ hp: -10 });
    expect(fromInvalidHp.hp).toEqual({ max: 20, bloodied: 10 });

    const fromPartial = normalizeMonsterThreatData({
      vd: 80,
      element: "death",
      creatureType: "Cadáver Rastejante",
      hp: { max: 100, bloodied: 150 },
      fearEnigma: "   ",
      attributes: { agility: 3 },
    });
    expect(fromPartial.vd).toBe(80);
    expect(fromPartial.element).toBe("death");
    expect(fromPartial.creatureType).toBe("Cadáver Rastejante");
    expect(fromPartial.hp).toEqual({ max: 100, bloodied: 50 });
    expect(fromPartial.fearEnigma).toBeNull();
    expect(fromPartial.attributes).toEqual({
      agility: 3,
      strength: 1,
      intellect: 1,
      presence: 1,
      vigor: 1,
    });

    expect(isValidBoundedDiceFormula("2d8+4")).toBe(true);
    expect(isValidBoundedDiceFormula("4d6")).toBe(true);
    expect(isValidBoundedDiceFormula("1d10+2d6+5")).toBe(true);
    expect(isValidBoundedDiceFormula("10")).toBe(true);
    expect(isValidBoundedDiceFormula("100d1000-10000")).toBe(true);
    expect(isValidBoundedDiceFormula("")).toBe(false);
    expect(isValidBoundedDiceFormula("0d6")).toBe(false);
    expect(isValidBoundedDiceFormula("1d1")).toBe(false);
    expect(isValidBoundedDiceFormula("200d6")).toBe(false);
    expect(isValidBoundedDiceFormula("+2d6")).toBe(false);
    expect(isValidBoundedDiceFormula("2 d 6")).toBe(false);
    expect(
      isValidBoundedDiceFormula("1d4+1d4+1d4+1d4+1d4+1d4+1d4+1d4+1d4+1d4+1d4"),
    ).toBe(false);
    expect(isValidBoundedDiceFormula("alert(1)")).toBe(false);

    const legacyMonster: Monster = {
      id: "11111111-1111-4111-8111-111111111111",
      ownerUserId: "user-1",
      campaignId: null,
      scope: "user",
      name: "Zumbi Antigo",
      description: "Registro legado",
      data: { hp: 45 },
      imageAssetId: null,
      locked: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    const mapped = monsterToFormValues(legacyMonster);
    expect(mapped.hpMax).toBe("45");
    expect(mapped.hpBloodied).toBe("22");
    expect(mapped.element).toBe("blood");

    const invalidForm = createEmptyMonsterForm("campaign", "");
    invalidForm.name = "   ";
    invalidForm.description = "a".repeat(4001);
    invalidForm.imageAssetId = "not-a-uuid";
    invalidForm.hpMax = "20";
    invalidForm.hpBloodied = "25";
    invalidForm.presenceEnabled = true;
    invalidForm.presenceDamageFormula = "200d6";
    invalidForm.skills = [
      { slug: "Furtividade", bonus: "10" },
      { slug: "furtividade", bonus: "5" },
    ];
    invalidForm.attacks = [
      {
        id: "atk-dup",
        name: "Garra",
        attackAttribute: "strength",
        attackBonus: "5",
        damageFormula: "bad!",
        criticalRange: "20",
        criticalMultiplier: "2",
        damageType: "Cortante",
        notes: "",
      },
      {
        id: "atk-dup",
        name: "Mordida",
        attackAttribute: "strength",
        attackBonus: "5",
        damageFormula: "2d6",
        criticalRange: "20",
        criticalMultiplier: "2",
        damageType: "Perfurante",
        notes: "",
      },
    ];
    invalidForm.abilities = [
      {
        id: "ab-dup",
        name: "Aura",
        actionType: "passive",
        description: "Texto",
      },
      {
        id: "ab-dup",
        name: "Rugido",
        actionType: "standard",
        description: "Texto",
      },
    ];

    const errorCodes = validateMonsterForm(invalidForm).map(
      (error) => error.code,
    );
    expect(errorCodes).toContain("nameRequired");
    expect(errorCodes).toContain("campaignRequired");
    expect(errorCodes).toContain("descriptionLimit");
    expect(errorCodes).toContain("invalidImageAssetId");
    expect(errorCodes).toContain("bloodiedExceedsMax");
    expect(errorCodes).toContain("invalidPresenceDice");
    expect(errorCodes).toContain("duplicateSkillSlug");
    expect(errorCodes).toContain("duplicateAttackId");
    expect(errorCodes).toContain("invalidAttackDice");
    expect(errorCodes).toContain("duplicateAbilityId");

    let dynamic = createEmptyMonsterForm("user");
    dynamic.name = "  Aberração de Sangue  ";
    dynamic.fearEnigma = "   ";
    dynamic.skills = addSkillRow(dynamic.skills);
    dynamic.skills = updateSkillRow(dynamic.skills, 0, {
      slug: "Percepção",
      bonus: "12",
    });
    dynamic.attacks = addAttackRow(dynamic.attacks);
    dynamic.attacks = updateAttackRow(dynamic.attacks, 0, {
      name: "Garra",
      damageFormula: "2d8+4",
    });
    dynamic.abilities = addAbilityRow(dynamic.abilities);
    dynamic.abilities = updateAbilityRow(dynamic.abilities, 0, {
      name: "Frenesi",
      description: "Ataca novamente.",
    });

    expect(validateMonsterForm(dynamic)).toEqual([]);
    const payload = buildMonsterPayload(dynamic);
    expect(payload.scope).toBe("user");
    expect(payload.campaignId).toBeNull();
    expect(payload.name).toBe("Aberração de Sangue");
    expect(payload.data.fearEnigma).toBeNull();
    expect(payload.data.skills).toEqual([{ slug: "Percepção", bonus: 12 }]);
    expect(payload.data.attacks).toHaveLength(1);
    expect(payload.data.abilities).toHaveLength(1);

    dynamic = {
      ...dynamic,
      skills: removeSkillRow(dynamic.skills, 0),
      attacks: removeAttackRow(dynamic.attacks, 0),
      abilities: removeAbilityRow(dynamic.abilities, 0),
    };
    expect(dynamic.skills).toEqual([]);
    expect(dynamic.attacks).toEqual([]);
    expect(dynamic.abilities).toEqual([]);
  });

  it("normalizes, toggles and persists secondaryElements deduplicated against element", () => {
    const legacy = normalizeMonsterThreatData({});
    expect(legacy.secondaryElements).toEqual([]);

    const normalized = normalizeMonsterThreatData({
      element: "blood",
      secondaryElements: [
        "blood",
        "death",
        "death",
        "knowledge",
        "invalid",
        42,
      ],
    });
    expect(normalized.element).toBe("blood");
    expect(normalized.secondaryElements).toEqual(["death", "knowledge"]);

    const form = createEmptyMonsterForm("user");
    expect(form.secondaryElements).toEqual([]);
    form.name = "Arauto de Cinzas";
    form.element = "blood";
    expect(toggleSecondaryElement(form, "blood")).toEqual([]);
    form.secondaryElements = toggleSecondaryElement(form, "death");
    form.secondaryElements = toggleSecondaryElement(form, "death");
    expect(form.secondaryElements).toEqual([]);
    form.secondaryElements = toggleSecondaryElement(form, "death");
    form.secondaryElements = [
      ...toggleSecondaryElement(form, "knowledge"),
      "death",
      "blood",
    ];

    const payload = buildMonsterPayload(form);
    expect(payload.data.element).toBe("blood");
    expect(payload.data.secondaryElements).toEqual(["death", "knowledge"]);

    const mapped = monsterToFormValues({
      id: "22222222-2222-4222-8222-222222222222",
      ownerUserId: "user-1",
      campaignId: null,
      scope: "user",
      name: "Arauto de Cinzas",
      description: "Registro v1.3",
      data: {
        element: "death",
        secondaryElements: ["blood", "energy", "blood"],
      },
      imageAssetId: null,
      locked: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(mapped.secondaryElements).toEqual(["blood", "energy"]);
  });
});
