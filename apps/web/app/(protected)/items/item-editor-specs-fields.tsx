"use client";

import type { ParanormalElement } from "@/app/types/entities";
import {
  ITEM_ELEMENT_OPTIONS,
  ITEM_MAX_MODIFICATION_PREREQUISITES,
  ITEM_MAX_MODIFICATION_TARGETS,
  ITEM_MAX_WEAPON_PROPERTIES,
  type ItemFormValues,
  getEquipmentTypeLabel,
} from "./item-form";

type ItemEditorSpecsFieldsProps = {
  values: ItemFormValues;
  invalidIds: ReadonlySet<string>;
  onUpdateField: <K extends keyof ItemFormValues>(
    field: K,
    nextValue: ItemFormValues[K],
  ) => void;
};

export function ItemEditorSpecsFields({
  values,
  invalidIds,
  onUpdateField,
}: ItemEditorSpecsFieldsProps) {
  return (
    <div className="space-y-4">
      {values.equipmentType === "weapon" ? (
        <fieldset className="grid gap-4 rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4 sm:grid-cols-2">
          <legend className="px-2 font-mono text-xs font-bold uppercase tracking-[0.14em]">
            Ficha Técnica de Arma
          </legend>
          <label htmlFor="item-weapon-proficiency" className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Proficiência *
            </span>
            <input
              id="item-weapon-proficiency"
              type="text"
              aria-invalid={invalidIds.has("item-weapon-proficiency")}
              value={values.weaponProficiency}
              onChange={(event) =>
                onUpdateField("weaponProficiency", event.target.value)
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
          <label htmlFor="item-weapon-grip" className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Empunhadura *
            </span>
            <input
              id="item-weapon-grip"
              type="text"
              aria-invalid={invalidIds.has("item-weapon-grip")}
              value={values.weaponGrip}
              onChange={(event) =>
                onUpdateField("weaponGrip", event.target.value)
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
          <label htmlFor="item-weapon-range" className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Alcance *
            </span>
            <input
              id="item-weapon-range"
              type="text"
              aria-invalid={invalidIds.has("item-weapon-range")}
              value={values.weaponRange}
              onChange={(event) =>
                onUpdateField("weaponRange", event.target.value)
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
          <label htmlFor="item-weapon-damage" className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Fórmula de dano *
            </span>
            <input
              id="item-weapon-damage"
              type="text"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={invalidIds.has("item-weapon-damage")}
              value={values.weaponDamageFormula}
              onChange={(event) =>
                onUpdateField("weaponDamageFormula", event.target.value)
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
          <label
            htmlFor="item-weapon-secondary-damage"
            className="block space-y-1"
          >
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Dano versátil (opcional)
            </span>
            <input
              id="item-weapon-secondary-damage"
              type="text"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={invalidIds.has("item-weapon-secondary-damage")}
              aria-describedby="item-weapon-secondary-damage-hint"
              value={values.weaponSecondaryDamageFormula}
              onChange={(event) =>
                onUpdateField(
                  "weaponSecondaryDamageFormula",
                  event.target.value,
                )
              }
              placeholder="Ex.: 1d8+2"
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
            <span
              id="item-weapon-secondary-damage-hint"
              className="block text-[11px] text-[#4f4144]"
            >
              Fórmula usada quando a arma é empunhada com duas mãos.
            </span>
          </label>
          <label htmlFor="item-weapon-damage-type" className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Tipo de dano *
            </span>
            <input
              id="item-weapon-damage-type"
              type="text"
              aria-invalid={invalidIds.has("item-weapon-damage-type")}
              value={values.weaponDamageType}
              onChange={(event) =>
                onUpdateField("weaponDamageType", event.target.value)
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label
              htmlFor="item-weapon-crit-threshold"
              className="block space-y-1"
            >
              <span className="font-mono text-xs uppercase text-[#4f4144]">
                Crítico
              </span>
              <input
                id="item-weapon-crit-threshold"
                type="number"
                min={1}
                max={20}
                aria-invalid={invalidIds.has("item-weapon-crit-threshold")}
                value={values.weaponCriticalThreshold}
                onChange={(event) =>
                  onUpdateField("weaponCriticalThreshold", event.target.value)
                }
                className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
              />
            </label>
            <label
              htmlFor="item-weapon-crit-multiplier"
              className="block space-y-1"
            >
              <span className="font-mono text-xs uppercase text-[#4f4144]">
                Mult.
              </span>
              <input
                id="item-weapon-crit-multiplier"
                type="number"
                min={2}
                max={6}
                aria-invalid={invalidIds.has("item-weapon-crit-multiplier")}
                value={values.weaponCriticalMultiplier}
                onChange={(event) =>
                  onUpdateField("weaponCriticalMultiplier", event.target.value)
                }
                className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label
            htmlFor="item-weapon-properties"
            className="block space-y-1 sm:col-span-2"
          >
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Propriedades da arma (separadas por vírgula)
            </span>
            <input
              id="item-weapon-properties"
              type="text"
              aria-invalid={invalidIds.has("item-weapon-properties")}
              aria-describedby="item-weapon-properties-hint"
              value={values.weaponProperties}
              onChange={(event) =>
                onUpdateField("weaponProperties", event.target.value)
              }
              placeholder="Ex.: Versátil, Duas mãos, Pesada"
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
            <span
              id="item-weapon-properties-hint"
              className="block text-[11px] text-[#4f4144]"
            >
              Até {ITEM_MAX_WEAPON_PROPERTIES} propriedades, com no máximo 40
              caracteres cada.
            </span>
          </label>
        </fieldset>
      ) : null}

      {values.equipmentType === "protection" ? (
        <fieldset className="grid gap-4 rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4 sm:grid-cols-2">
          <legend className="px-2 font-mono text-xs font-bold uppercase tracking-[0.14em]">
            Ficha Técnica de Proteção
          </legend>
          <label htmlFor="item-protection-defense" className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Bônus de defesa (0–50)
            </span>
            <input
              id="item-protection-defense"
              type="number"
              min={0}
              max={50}
              aria-invalid={invalidIds.has("item-protection-defense")}
              value={values.protectionDefenseBonus}
              onChange={(event) =>
                onUpdateField("protectionDefenseBonus", event.target.value)
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
          <label htmlFor="item-protection-penalty" className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Penalidade (-20–0)
            </span>
            <input
              id="item-protection-penalty"
              type="number"
              min={-20}
              max={0}
              aria-invalid={invalidIds.has("item-protection-penalty")}
              value={values.protectionPenalty}
              onChange={(event) =>
                onUpdateField("protectionPenalty", event.target.value)
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
          <label
            htmlFor="item-protection-notes"
            className="block space-y-1 sm:col-span-2"
          >
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Observações de blindagem / resistência
            </span>
            <textarea
              id="item-protection-notes"
              rows={3}
              value={values.protectionNotes}
              onChange={(event) =>
                onUpdateField("protectionNotes", event.target.value)
              }
              className="min-h-20 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
        </fieldset>
      ) : null}

      {values.equipmentType === "paranormal" ? (
        <fieldset className="grid gap-4 rounded-sm border border-[#7a1622] bg-[#e6dcd8] p-4 sm:grid-cols-2">
          <legend className="px-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#7a1622]">
            Ficha Paranormal
          </legend>
          <label htmlFor="item-paranormal-element" className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Elemento
            </span>
            <select
              id="item-paranormal-element"
              value={values.paranormalElement}
              onChange={(event) =>
                onUpdateField(
                  "paranormalElement",
                  event.target.value as ParanormalElement,
                )
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            >
              {ITEM_ELEMENT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor="item-paranormal-cost" className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Custo em PE (0–50)
            </span>
            <input
              id="item-paranormal-cost"
              type="number"
              min={0}
              max={50}
              aria-invalid={invalidIds.has("item-paranormal-cost")}
              value={values.paranormalCostPe}
              onChange={(event) =>
                onUpdateField("paranormalCostPe", event.target.value)
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
          <label
            htmlFor="item-paranormal-activation"
            className="block space-y-1 sm:col-span-2"
          >
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Ativação
            </span>
            <input
              id="item-paranormal-activation"
              type="text"
              value={values.paranormalActivation}
              onChange={(event) =>
                onUpdateField("paranormalActivation", event.target.value)
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
          <label
            htmlFor="item-paranormal-side-effect"
            className="block space-y-1 sm:col-span-2"
          >
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Efeito colateral / preço
            </span>
            <textarea
              id="item-paranormal-side-effect"
              rows={3}
              value={values.paranormalSideEffect}
              onChange={(event) =>
                onUpdateField("paranormalSideEffect", event.target.value)
              }
              className="min-h-20 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
        </fieldset>
      ) : null}

      {values.equipmentType === "modification" ||
      values.equipmentType === "curse" ? (
        <fieldset className="grid gap-4 rounded-sm border border-[#7a1622] bg-[#e6dcd8] p-4 sm:grid-cols-2">
          <legend className="px-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#7a1622]">
            {values.equipmentType === "curse"
              ? "Ficha de Maldição"
              : "Ficha de Modificação"}
          </legend>
          <label
            htmlFor="item-modification-targets"
            className="block space-y-1 sm:col-span-2"
          >
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Tipos-alvo (separados por vírgula)
            </span>
            <input
              id="item-modification-targets"
              type="text"
              aria-invalid={invalidIds.has("item-modification-targets")}
              aria-describedby="item-modification-targets-hint"
              value={values.modificationTargetTypes}
              onChange={(event) =>
                onUpdateField("modificationTargetTypes", event.target.value)
              }
              placeholder="Ex.: Arma, Proteção"
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
            <span
              id="item-modification-targets-hint"
              className="block text-[11px] text-[#4f4144]"
            >
              Até {ITEM_MAX_MODIFICATION_TARGETS} tipos-alvo, com no máximo 80
              caracteres cada.
            </span>
          </label>
          <label htmlFor="item-modification-delta" className="block space-y-1">
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Delta de categoria (-4 a 4)
            </span>
            <input
              id="item-modification-delta"
              type="number"
              min={-4}
              max={4}
              aria-invalid={invalidIds.has("item-modification-delta")}
              value={values.modificationCategoryDelta}
              onChange={(event) =>
                onUpdateField("modificationCategoryDelta", event.target.value)
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            />
          </label>
          <label
            htmlFor="item-modification-element"
            className="block space-y-1"
          >
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Elemento (opcional)
            </span>
            <select
              id="item-modification-element"
              value={values.modificationElement}
              onChange={(event) =>
                onUpdateField(
                  "modificationElement",
                  event.target.value as "" | ParanormalElement,
                )
              }
              className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
            >
              <option value="">Nenhum</option>
              {ITEM_ELEMENT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label
            htmlFor="item-modification-prerequisites"
            className="block space-y-1 sm:col-span-2"
          >
            <span className="font-mono text-xs uppercase text-[#4f4144]">
              Pré-requisitos (um por linha)
            </span>
            <textarea
              id="item-modification-prerequisites"
              rows={3}
              aria-invalid={invalidIds.has("item-modification-prerequisites")}
              aria-describedby="item-modification-prerequisites-hint"
              value={values.modificationPrerequisites}
              onChange={(event) =>
                onUpdateField("modificationPrerequisites", event.target.value)
              }
              placeholder="Ex.: Força 2&#10;Treinado em Armas"
              className="min-h-20 w-full rounded-sm border px-3 py-2 text-sm"
            />
            <span
              id="item-modification-prerequisites-hint"
              className="block text-[11px] text-[#4f4144]"
            >
              Até {ITEM_MAX_MODIFICATION_PREREQUISITES} pré-requisitos, com no
              máximo 120 caracteres cada.
            </span>
          </label>
        </fieldset>
      ) : null}

      {values.equipmentType === "general" ||
      values.equipmentType === "ammunition" ||
      values.equipmentType === "accessory" ? (
        <div className="rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4 text-sm text-[#1f1719]">
          <p className="font-bold">
            Equipamento do tipo {getEquipmentTypeLabel(values.equipmentType)}
          </p>
          <p className="mt-1 text-[#4f4144]">
            Este tipo não exige bloco de combate ou paranormal. Use a página 03
            para registrar efeitos especiais, bônus em perícias e notas de uso
            em campo.
          </p>
        </div>
      ) : null}
    </div>
  );
}
