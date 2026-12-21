"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  dangerButtonClassName,
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  secondaryButtonClassName,
  selectClassName,
  textareaClassName,
} from "@/app/components/app-ui";
import type {
  MonsterAbilityActionType,
  MonsterAttackAttribute,
} from "@/app/types/entities";
import {
  MONSTER_ACTION_TYPES,
  MONSTER_ATTRIBUTES,
  type MonsterFormValues,
  addAbilityRow,
  addAttackRow,
  addSkillRow,
  removeAbilityRow,
  removeAttackRow,
  removeSkillRow,
  updateAbilityRow,
  updateAttackRow,
  updateSkillRow,
} from "./monster-form";

type MonsterEditorListsSectionProps = {
  values: MonsterFormValues;
  invalidFieldIds: ReadonlySet<string>;
  onUpdateField: <K extends keyof MonsterFormValues>(
    field: K,
    nextValue: MonsterFormValues[K],
  ) => void;
};

export function MonsterEditorListsSection({
  values,
  invalidFieldIds,
  onUpdateField,
}: MonsterEditorListsSectionProps) {
  const t = useTranslations("monsters");

  return (
    <>
      <fieldset className="space-y-3 rounded-sm border border-rule p-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-[0.16em] text-muted">
          {t("editor.skillsLegend")}
        </legend>

        {values.skills.length === 0 ? (
          <p className="text-sm text-muted">{t("editor.noSkills")}</p>
        ) : (
          <div className="space-y-3">
            {values.skills.map((skill, index) => {
              const rowNumber = index + 1;
              const slugId = `monster-skill-slug-${index}`;
              const bonusId = `monster-skill-bonus-${index}`;
              return (
                <div
                  key={`skill-${index}`}
                  className="grid items-end gap-3 rounded-sm border border-rule bg-dossier p-3 sm:grid-cols-[1fr_8rem_auto]"
                >
                  <label htmlFor={slugId} className={fieldLabelClassName}>
                    <span className={fieldCaptionClassName}>
                      {t("editor.skillName", { index: rowNumber })}
                    </span>
                    <input
                      id={slugId}
                      type="text"
                      aria-invalid={invalidFieldIds.has(slugId)}
                      value={skill.slug}
                      onChange={(event) =>
                        onUpdateField(
                          "skills",
                          updateSkillRow(values.skills, index, {
                            slug: event.target.value,
                          }),
                        )
                      }
                      className={inputClassName}
                    />
                  </label>
                  <label htmlFor={bonusId} className={fieldLabelClassName}>
                    <span className={fieldCaptionClassName}>
                      {t("editor.skillBonus", { index: rowNumber })}
                    </span>
                    <input
                      id={bonusId}
                      type="number"
                      min={-50}
                      max={100}
                      aria-invalid={invalidFieldIds.has(bonusId)}
                      value={skill.bonus}
                      onChange={(event) =>
                        onUpdateField(
                          "skills",
                          updateSkillRow(values.skills, index, {
                            bonus: event.target.value,
                          }),
                        )
                      }
                      className={inputClassName}
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={t("editor.removeSkill", { index: rowNumber })}
                    onClick={() =>
                      onUpdateField(
                        "skills",
                        removeSkillRow(values.skills, index),
                      )
                    }
                    className={dangerButtonClassName}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <button
          id="monster-add-skill"
          type="button"
          onClick={() => onUpdateField("skills", addSkillRow(values.skills))}
          className={secondaryButtonClassName}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("editor.addSkill")}
        </button>
      </fieldset>

      <fieldset className="space-y-3 rounded-sm border border-rule p-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-[0.16em] text-muted">
          {t("editor.attacksLegend")}
        </legend>

        {values.attacks.length === 0 ? (
          <p className="text-sm text-muted">{t("editor.noAttacks")}</p>
        ) : (
          <div className="space-y-3">
            {values.attacks.map((attack, index) => {
              const rowNumber = index + 1;
              const nameId = `monster-attack-name-${index}`;
              const attrId = `monster-attack-attr-${index}`;
              const bonusId = `monster-attack-bonus-${index}`;
              const damageId = `monster-attack-damage-${index}`;
              const critRangeId = `monster-attack-crit-range-${index}`;
              const critMultId = `monster-attack-crit-mult-${index}`;
              const typeId = `monster-attack-type-${index}`;
              const notesId = `monster-attack-notes-${index}`;
              return (
                <div
                  key={attack.id}
                  className="space-y-3 rounded-sm border border-rule bg-dossier p-3"
                >
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label
                      htmlFor={nameId}
                      className={`${fieldLabelClassName} sm:col-span-2`}
                    >
                      <span className={fieldCaptionClassName}>
                        {t("editor.attackName", { index: rowNumber })}
                      </span>
                      <input
                        id={nameId}
                        type="text"
                        aria-invalid={invalidFieldIds.has(nameId)}
                        value={attack.name}
                        onChange={(event) =>
                          onUpdateField(
                            "attacks",
                            updateAttackRow(values.attacks, index, {
                              name: event.target.value,
                            }),
                          )
                        }
                        className={inputClassName}
                      />
                    </label>

                    <label htmlFor={attrId} className={fieldLabelClassName}>
                      <span className={fieldCaptionClassName}>
                        {t("editor.attackAttribute", { index: rowNumber })}
                      </span>
                      <select
                        id={attrId}
                        value={attack.attackAttribute}
                        onChange={(event) =>
                          onUpdateField(
                            "attacks",
                            updateAttackRow(values.attacks, index, {
                              attackAttribute: event.target
                                .value as MonsterAttackAttribute,
                            }),
                          )
                        }
                        className={selectClassName}
                      >
                        {MONSTER_ATTRIBUTES.map((attr) => (
                          <option key={attr} value={attr}>
                            {t(`attributes.${attr}`)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label htmlFor={bonusId} className={fieldLabelClassName}>
                      <span className={fieldCaptionClassName}>
                        {t("editor.attackBonus", { index: rowNumber })}
                      </span>
                      <input
                        id={bonusId}
                        type="number"
                        min={-50}
                        max={100}
                        aria-invalid={invalidFieldIds.has(bonusId)}
                        value={attack.attackBonus}
                        onChange={(event) =>
                          onUpdateField(
                            "attacks",
                            updateAttackRow(values.attacks, index, {
                              attackBonus: event.target.value,
                            }),
                          )
                        }
                        className={inputClassName}
                      />
                    </label>

                    <label htmlFor={damageId} className={fieldLabelClassName}>
                      <span className={fieldCaptionClassName}>
                        {t("editor.attackDamage", { index: rowNumber })}
                      </span>
                      <input
                        id={damageId}
                        type="text"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        aria-invalid={invalidFieldIds.has(damageId)}
                        value={attack.damageFormula}
                        onChange={(event) =>
                          onUpdateField(
                            "attacks",
                            updateAttackRow(values.attacks, index, {
                              damageFormula: event.target.value,
                            }),
                          )
                        }
                        className={inputClassName}
                      />
                    </label>

                    <label
                      htmlFor={critRangeId}
                      className={fieldLabelClassName}
                    >
                      <span className={fieldCaptionClassName}>
                        {t("editor.attackCriticalRange", { index: rowNumber })}
                      </span>
                      <input
                        id={critRangeId}
                        type="number"
                        min={1}
                        max={20}
                        aria-invalid={invalidFieldIds.has(critRangeId)}
                        value={attack.criticalRange}
                        onChange={(event) =>
                          onUpdateField(
                            "attacks",
                            updateAttackRow(values.attacks, index, {
                              criticalRange: event.target.value,
                            }),
                          )
                        }
                        className={inputClassName}
                      />
                    </label>

                    <label htmlFor={critMultId} className={fieldLabelClassName}>
                      <span className={fieldCaptionClassName}>
                        {t("editor.attackCriticalMultiplier", {
                          index: rowNumber,
                        })}
                      </span>
                      <input
                        id={critMultId}
                        type="number"
                        min={2}
                        max={6}
                        aria-invalid={invalidFieldIds.has(critMultId)}
                        value={attack.criticalMultiplier}
                        onChange={(event) =>
                          onUpdateField(
                            "attacks",
                            updateAttackRow(values.attacks, index, {
                              criticalMultiplier: event.target.value,
                            }),
                          )
                        }
                        className={inputClassName}
                      />
                    </label>

                    <label htmlFor={typeId} className={fieldLabelClassName}>
                      <span className={fieldCaptionClassName}>
                        {t("editor.attackDamageType", { index: rowNumber })}
                      </span>
                      <input
                        id={typeId}
                        type="text"
                        aria-invalid={invalidFieldIds.has(typeId)}
                        value={attack.damageType}
                        onChange={(event) =>
                          onUpdateField(
                            "attacks",
                            updateAttackRow(values.attacks, index, {
                              damageType: event.target.value,
                            }),
                          )
                        }
                        className={inputClassName}
                      />
                    </label>

                    <label
                      htmlFor={notesId}
                      className={`${fieldLabelClassName} sm:col-span-2 lg:col-span-3`}
                    >
                      <span className={fieldCaptionClassName}>
                        {t("editor.attackNotes", { index: rowNumber })}
                      </span>
                      <input
                        id={notesId}
                        type="text"
                        value={attack.notes}
                        onChange={(event) =>
                          onUpdateField(
                            "attacks",
                            updateAttackRow(values.attacks, index, {
                              notes: event.target.value,
                            }),
                          )
                        }
                        className={inputClassName}
                      />
                    </label>

                    <div className="flex items-end justify-end">
                      <button
                        type="button"
                        aria-label={t("editor.removeAttack", {
                          index: rowNumber,
                        })}
                        onClick={() =>
                          onUpdateField(
                            "attacks",
                            removeAttackRow(values.attacks, index),
                          )
                        }
                        className={dangerButtonClassName}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <button
          id="monster-add-attack"
          type="button"
          onClick={() => onUpdateField("attacks", addAttackRow(values.attacks))}
          className={secondaryButtonClassName}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("editor.addAttack")}
        </button>
      </fieldset>

      <fieldset className="space-y-3 rounded-sm border border-rule p-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-[0.16em] text-muted">
          {t("editor.abilitiesLegend")}
        </legend>

        {values.abilities.length === 0 ? (
          <p className="text-sm text-muted">{t("editor.noAbilities")}</p>
        ) : (
          <div className="space-y-3">
            {values.abilities.map((ability, index) => {
              const rowNumber = index + 1;
              const nameId = `monster-ability-name-${index}`;
              const actionId = `monster-ability-action-${index}`;
              const descId = `monster-ability-description-${index}`;
              return (
                <div
                  key={ability.id}
                  className="space-y-3 rounded-sm border border-rule bg-dossier p-3"
                >
                  <div className="grid gap-3 sm:grid-cols-[1fr_12rem_auto]">
                    <label htmlFor={nameId} className={fieldLabelClassName}>
                      <span className={fieldCaptionClassName}>
                        {t("editor.abilityName", { index: rowNumber })}
                      </span>
                      <input
                        id={nameId}
                        type="text"
                        aria-invalid={invalidFieldIds.has(nameId)}
                        value={ability.name}
                        onChange={(event) =>
                          onUpdateField(
                            "abilities",
                            updateAbilityRow(values.abilities, index, {
                              name: event.target.value,
                            }),
                          )
                        }
                        className={inputClassName}
                      />
                    </label>

                    <label htmlFor={actionId} className={fieldLabelClassName}>
                      <span className={fieldCaptionClassName}>
                        {t("editor.abilityActionType", { index: rowNumber })}
                      </span>
                      <select
                        id={actionId}
                        value={ability.actionType}
                        onChange={(event) =>
                          onUpdateField(
                            "abilities",
                            updateAbilityRow(values.abilities, index, {
                              actionType: event.target
                                .value as MonsterAbilityActionType,
                            }),
                          )
                        }
                        className={selectClassName}
                      >
                        {MONSTER_ACTION_TYPES.map((actionType) => (
                          <option key={actionType} value={actionType}>
                            {t(`actionTypes.${actionType}`)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="flex items-end justify-end">
                      <button
                        type="button"
                        aria-label={t("editor.removeAbility", {
                          index: rowNumber,
                        })}
                        onClick={() =>
                          onUpdateField(
                            "abilities",
                            removeAbilityRow(values.abilities, index),
                          )
                        }
                        className={dangerButtonClassName}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <label htmlFor={descId} className={fieldLabelClassName}>
                    <span className={fieldCaptionClassName}>
                      {t("editor.abilityDescription", { index: rowNumber })}
                    </span>
                    <textarea
                      id={descId}
                      aria-invalid={invalidFieldIds.has(descId)}
                      value={ability.description}
                      onChange={(event) =>
                        onUpdateField(
                          "abilities",
                          updateAbilityRow(values.abilities, index, {
                            description: event.target.value,
                          }),
                        )
                      }
                      className={textareaClassName}
                    />
                  </label>
                </div>
              );
            })}
          </div>
        )}

        <button
          id="monster-add-ability"
          type="button"
          onClick={() =>
            onUpdateField("abilities", addAbilityRow(values.abilities))
          }
          className={secondaryButtonClassName}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("editor.addAbility")}
        </button>
      </fieldset>
    </>
  );
}
