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
import {
  NPC_RESISTANCE_KINDS,
  type NpcAbility,
  type NpcAttack,
  type NpcResistance,
  type NpcResistanceKind,
  type NpcStatBlockValues,
} from "./npc-editor-types";

export function NpcEditorThreatLists({
  statBlock,
  onUpdateStatBlock,
}: {
  statBlock: NpcStatBlockValues;
  onUpdateStatBlock: (
    updater: (current: NpcStatBlockValues) => NpcStatBlockValues,
  ) => void;
}) {
  const t = useTranslations("npc");

  function updateAttack(index: number, patch: Partial<NpcAttack>) {
    onUpdateStatBlock((current) => ({
      ...current,
      attacks: current.attacks.map((entry, idx) =>
        idx === index ? { ...entry, ...patch } : entry,
      ),
    }));
  }

  function updateResistance(index: number, patch: Partial<NpcResistance>) {
    onUpdateStatBlock((current) => ({
      ...current,
      resistances: current.resistances.map((entry, idx) =>
        idx === index ? { ...entry, ...patch } : entry,
      ),
    }));
  }

  function updateAbility(index: number, patch: Partial<NpcAbility>) {
    onUpdateStatBlock((current) => ({
      ...current,
      abilities: current.abilities.map((entry, idx) =>
        idx === index ? { ...entry, ...patch } : entry,
      ),
    }));
  }

  return (
    <>
      <section className="space-y-3 border-t border-rule/60 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-paper">
            {t("attacks")}
          </h3>
          <button
            type="button"
            className={secondaryButtonClassName}
            onClick={() =>
              onUpdateStatBlock((current) => ({
                ...current,
                attacks: [
                  ...current.attacks,
                  {
                    name: "",
                    test: "",
                    damage: "",
                    range: "",
                    critical: "",
                    effect: "",
                  },
                ],
              }))
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t("addAttack")}
          </button>
        </div>
        {statBlock.attacks.length === 0 ? (
          <p className="text-xs text-muted">{t("emptyAttacks")}</p>
        ) : (
          <div className="space-y-3">
            {statBlock.attacks.map((attack, index) => (
              <div
                key={`attack-${index}`}
                className="grid gap-3 rounded-sm border border-rule bg-dossier/50 p-4 sm:grid-cols-3"
              >
                {(
                  [
                    ["name", `Nome do ataque ${index + 1}`],
                    ["test", t("field.test")],
                    ["damage", t("field.damage")],
                    ["range", t("field.range")],
                    ["critical", t("field.critical")],
                    ["effect", t("field.effect")],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className={fieldLabelClassName}>
                    <span className={fieldCaptionClassName}>{label}</span>
                    <input
                      type="text"
                      value={attack[key]}
                      onChange={(event) =>
                        updateAttack(index, { [key]: event.target.value })
                      }
                      className={inputClassName}
                    />
                  </label>
                ))}
                <div className="sm:col-span-3 flex justify-end">
                  <button
                    type="button"
                    className={dangerButtonClassName}
                    onClick={() =>
                      onUpdateStatBlock((current) => ({
                        ...current,
                        attacks: current.attacks.filter((_, i) => i !== index),
                      }))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("remove")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3 border-t border-rule/60 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-paper">
            {t("resistances")}
          </h3>
          <button
            type="button"
            className={secondaryButtonClassName}
            onClick={() =>
              onUpdateStatBlock((current) => ({
                ...current,
                resistances: [
                  ...current.resistances,
                  { damageType: "", value: 0, kind: "resistance" },
                ],
              }))
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t("addResistance")}
          </button>
        </div>
        {statBlock.resistances.length === 0 ? (
          <p className="text-xs text-muted">{t("emptyResistances")}</p>
        ) : (
          <div className="space-y-3">
            {statBlock.resistances.map((entry, index) => (
              <div
                key={`resistance-${index}`}
                className="grid gap-3 rounded-sm border border-rule bg-dossier/50 p-4 sm:grid-cols-[1fr_10rem_10rem_auto] sm:items-end"
              >
                <label className={fieldLabelClassName}>
                  <span className={fieldCaptionClassName}>
                    {`Tipo de dano da resistência ${index + 1}`}
                  </span>
                  <input
                    type="text"
                    value={entry.damageType}
                    onChange={(event) =>
                      updateResistance(index, {
                        damageType: event.target.value,
                      })
                    }
                    className={inputClassName}
                  />
                </label>
                <label className={fieldLabelClassName}>
                  <span className={fieldCaptionClassName}>
                    {`Categoria da resistência ${index + 1}`}
                  </span>
                  <select
                    value={entry.kind}
                    onChange={(event) =>
                      updateResistance(index, {
                        kind: event.target.value as NpcResistanceKind,
                      })
                    }
                    className={selectClassName}
                  >
                    {NPC_RESISTANCE_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {t(`resistanceKind.${kind}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={fieldLabelClassName}>
                  <span className={fieldCaptionClassName}>
                    {t("field.value")}
                  </span>
                  <input
                    type="number"
                    step={1}
                    value={entry.value}
                    onChange={(event) =>
                      updateResistance(index, {
                        value: Number(event.target.value),
                      })
                    }
                    className={inputClassName}
                  />
                </label>
                <button
                  type="button"
                  className={dangerButtonClassName}
                  onClick={() =>
                    onUpdateStatBlock((current) => ({
                      ...current,
                      resistances: current.resistances.filter(
                        (_, i) => i !== index,
                      ),
                    }))
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("remove")}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3 border-t border-rule/60 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-paper">
            {t("abilities")}
          </h3>
          <button
            type="button"
            className={secondaryButtonClassName}
            onClick={() =>
              onUpdateStatBlock((current) => ({
                ...current,
                abilities: [
                  ...current.abilities,
                  { name: "", actionCost: "", description: "" },
                ],
              }))
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t("addAbility")}
          </button>
        </div>
        {statBlock.abilities.length === 0 ? (
          <p className="text-xs text-muted">{t("emptyAbilities")}</p>
        ) : (
          <div className="space-y-3">
            {statBlock.abilities.map((ability, index) => (
              <div
                key={`ability-${index}`}
                className="grid gap-3 rounded-sm border border-rule bg-dossier/50 p-4 sm:grid-cols-2"
              >
                <label className={fieldLabelClassName}>
                  <span className={fieldCaptionClassName}>
                    {`Nome da habilidade ${index + 1}`}
                  </span>
                  <input
                    type="text"
                    value={ability.name}
                    onChange={(event) =>
                      updateAbility(index, { name: event.target.value })
                    }
                    className={inputClassName}
                  />
                </label>
                <label className={fieldLabelClassName}>
                  <span className={fieldCaptionClassName}>
                    {t("field.actionCost")}
                  </span>
                  <input
                    type="text"
                    value={ability.actionCost}
                    onChange={(event) =>
                      updateAbility(index, { actionCost: event.target.value })
                    }
                    className={inputClassName}
                  />
                </label>
                <label className={`${fieldLabelClassName} sm:col-span-2`}>
                  <span className={fieldCaptionClassName}>
                    {`Descrição da habilidade ${index + 1}`}
                  </span>
                  <textarea
                    value={ability.description}
                    onChange={(event) =>
                      updateAbility(index, { description: event.target.value })
                    }
                    className={textareaClassName}
                  />
                </label>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="button"
                    className={dangerButtonClassName}
                    onClick={() =>
                      onUpdateStatBlock((current) => ({
                        ...current,
                        abilities: current.abilities.filter(
                          (_, i) => i !== index,
                        ),
                      }))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("remove")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
