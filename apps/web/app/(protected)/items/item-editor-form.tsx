"use client";

import { BookOpen, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { DossierBookShell } from "@/app/components/dossier-book-shell";
import type {
  ItemCategory,
  ItemEquipmentType,
  ParanormalElement,
} from "@/app/types/entities";
import {
  type EditableItemScope,
  ITEM_CATEGORY_OPTIONS,
  ITEM_ELEMENT_OPTIONS,
  ITEM_EQUIPMENT_TYPE_OPTIONS,
  ITEM_MAX_EFFECTS,
  type ItemFormValidationError,
  type ItemFormValues,
  type ItemWritePayload,
  buildItemPayload,
  getCategoryLabel,
  getElementLabel,
  getEquipmentTypeLabel,
  validateItemForm,
} from "./item-form";

type CampaignOption = {
  id: string;
  ownerUserId: string | null;
  name: string;
};

type ItemEditorFormProps = {
  mode: "create" | "edit";
  initialValues: ItemFormValues;
  ownedCampaigns: readonly CampaignOption[];
  isSaving: boolean;
  isDeleting: boolean;
  onSubmit: (payload: ItemWritePayload) => Promise<void>;
  onDelete?: () => Promise<void>;
  onCancel?: () => void;
  onSwitchToRead?: () => void;
};

export function ItemEditorForm({
  mode,
  initialValues,
  ownedCampaigns,
  isSaving,
  isDeleting,
  onSubmit,
  onDelete,
  onCancel,
  onSwitchToRead,
}: ItemEditorFormProps) {
  const isEdit = mode === "edit";
  const [values, setValues] = useState<ItemFormValues>(initialValues);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [validationErrors, setValidationErrors] = useState<
    ItemFormValidationError[]
  >([]);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const pageErrors = [
    validationErrors.filter((error) => error.pageIndex === 0),
    validationErrors.filter((error) => error.pageIndex === 1),
    validationErrors.filter((error) => error.pageIndex === 2),
  ];

  const invalidIds = new Set(validationErrors.map((error) => error.fieldId));

  function updateField<K extends keyof ItemFormValues>(
    field: K,
    nextValue: ItemFormValues[K],
  ) {
    setValues((current) => ({ ...current, [field]: nextValue }));
  }

  function addEffectRow() {
    if (values.effects.length >= ITEM_MAX_EFFECTS) return;
    updateField("effects", [...values.effects, { name: "", summary: "" }]);
  }

  function updateEffectRow(
    index: number,
    patch: { name?: string; summary?: string },
  ) {
    updateField(
      "effects",
      values.effects.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...patch } : entry,
      ),
    );
  }

  function removeEffectRow(index: number) {
    updateField(
      "effects",
      values.effects.filter((_, entryIndex) => entryIndex !== index),
    );
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateItemForm(values);
    if (errors.length > 0) {
      setValidationErrors(errors);
      setActivePageIndex(errors[0].pageIndex);
      window.setTimeout(() => {
        document.getElementById(errors[0].fieldId)?.focus();
      }, 0);
      return;
    }

    setValidationErrors([]);
    await onSubmit(buildItemPayload(values, { isEdit }));
  }

  const pages = [
    {
      id: "item-identity",
      number: "01",
      label: "Identificação & Classificação",
      errorCount: pageErrors[0].length,
    },
    {
      id: "item-specs",
      number: "02",
      label: "Especificações Técnicas",
      errorCount: pageErrors[1].length,
    },
    {
      id: "item-effects",
      number: "03",
      label: "Efeitos, Notas & Revisão",
      errorCount: pageErrors[2].length,
    },
  ] as const;

  const summaryPanel = (
    <div className="space-y-3">
      <div className="border-b border-[#5f5349] pb-2">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#7a1622]">
          Resumo do Dossiê
        </p>
        <p className="font-display text-lg font-bold text-[#1f1719]">
          {values.name.trim() || "Equipamento sem nome"}
        </p>
      </div>
      <dl className="space-y-2 text-xs text-[#1f1719]">
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Tipo</dt>
          <dd className="font-bold">
            {getEquipmentTypeLabel(values.equipmentType)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Categoria</dt>
          <dd className="font-bold">{getCategoryLabel(values.category)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Espaço</dt>
          <dd className="font-bold">{values.space || "0"}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Efeitos</dt>
          <dd className="font-bold">{values.effects.length}</dd>
        </div>
      </dl>

      {validationErrors.length > 0 ? (
        <div
          role="alert"
          className="rounded-sm border-2 border-[#9d1d2b] bg-[#f2e9e8] p-3 text-xs text-[#7a1622]"
        >
          <p className="font-bold">
            {validationErrors.length} pendência(s) encontrada(s)
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {validationErrors.map((error) => (
              <li key={error.fieldId}>
                <button
                  type="button"
                  className="text-left underline underline-offset-2"
                  onClick={() => setActivePageIndex(error.pageIndex)}
                >
                  Pág. 0{error.pageIndex + 1}: {error.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );

  return (
    <form noValidate onSubmit={(event) => void handleFormSubmit(event)}>
      <DossierBookShell
        code={isEdit ? "Dossiê · Revisão" : "Dossiê · Registro"}
        title={isEdit ? "Editar Equipamento" : "Novo Dossiê de Equipamento"}
        subtitle="Preencha os registros estruturados do equipamento em cada página."
        stampLabel={isEdit ? "Revisão" : "Registro"}
        headerActions={
          onSwitchToRead ? (
            <button
              type="button"
              onClick={onSwitchToRead}
              className="dossier-paper__nav-btn px-3 py-1.5 text-xs uppercase tracking-[0.08em]"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ler dossiê</span>
            </button>
          ) : null
        }
        pages={pages}
        activePageIndex={activePageIndex}
        onPageChange={setActivePageIndex}
        summaryPanel={summaryPanel}
        navigationLabels={{
          previous: "Página anterior",
          next: "Próxima página",
          pageListLabel: "Páginas do dossiê de equipamento",
        }}
        secondaryActions={
          onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="dossier-paper__nav-btn px-3 py-2 text-xs uppercase tracking-[0.08em]"
            >
              Cancelar
            </button>
          ) : null
        }
        primaryAction={
          <button
            type="submit"
            disabled={isSaving}
            className="evidence-stamp-button min-h-11 px-5 py-2 text-sm uppercase tracking-[0.08em]"
          >
            {isSaving
              ? "Salvando…"
              : isEdit
                ? "Salvar Dossiê"
                : "Criar Equipamento"}
          </button>
        }
      >
        {activePageIndex === 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label
              htmlFor="item-name"
              className="block space-y-1.5 sm:col-span-2"
            >
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#4f4144]">
                Nome do equipamento *
              </span>
              <input
                id="item-name"
                type="text"
                required
                aria-invalid={invalidIds.has("item-name")}
                value={values.name}
                onChange={(event) => updateField("name", event.target.value)}
                placeholder="Ex.: Revólver de Serviço"
                className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
              />
            </label>

            {!isEdit ? (
              <label htmlFor="item-scope" className="block space-y-1.5">
                <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#4f4144]">
                  Escopo
                </span>
                <select
                  id="item-scope"
                  value={values.scope}
                  onChange={(event) => {
                    const nextScope = event.target.value as EditableItemScope;
                    setValues((current) => ({
                      ...current,
                      scope: nextScope,
                      campaignId:
                        nextScope === "campaign" ? current.campaignId : "",
                    }));
                  }}
                  className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
                >
                  <option value="user">Pessoal</option>
                  {ownedCampaigns.length > 0 ? (
                    <option value="campaign">Campanha própria</option>
                  ) : null}
                </select>
              </label>
            ) : null}

            {!isEdit && values.scope === "campaign" ? (
              <label htmlFor="item-campaign" className="block space-y-1.5">
                <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#4f4144]">
                  Campanha *
                </span>
                <select
                  id="item-campaign"
                  aria-invalid={invalidIds.has("item-campaign")}
                  value={values.campaignId}
                  onChange={(event) =>
                    updateField("campaignId", event.target.value)
                  }
                  className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
                >
                  <option value="">Selecione a campanha…</option>
                  {ownedCampaigns.map((campaign) => (
                    <option key={campaign.id} value={campaign.id}>
                      {campaign.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <label htmlFor="item-equipment-type" className="block space-y-1.5">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#4f4144]">
                Tipo de equipamento
              </span>
              <select
                id="item-equipment-type"
                value={values.equipmentType}
                onChange={(event) =>
                  updateField(
                    "equipmentType",
                    event.target.value as ItemEquipmentType,
                  )
                }
                className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
              >
                {ITEM_EQUIPMENT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="item-category" className="block space-y-1.5">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#4f4144]">
                Categoria (0–IV)
              </span>
              <select
                id="item-category"
                value={values.category}
                onChange={(event) =>
                  updateField(
                    "category",
                    Number.parseInt(event.target.value, 10) as ItemCategory,
                  )
                }
                className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
              >
                {ITEM_CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="item-space" className="block space-y-1.5">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#4f4144]">
                Espaço ocupado *
              </span>
              <input
                id="item-space"
                type="number"
                min={0}
                max={9999}
                aria-invalid={invalidIds.has("item-space")}
                value={values.space}
                onChange={(event) => updateField("space", event.target.value)}
                className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
              />
            </label>

            <label
              htmlFor="item-description"
              className="block space-y-1.5 sm:col-span-2"
            >
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#4f4144]">
                Descrição visual e contexto
              </span>
              <textarea
                id="item-description"
                rows={4}
                value={values.description}
                onChange={(event) =>
                  updateField("description", event.target.value)
                }
                placeholder="Descreva aparência, origem e sinais relevantes…"
                className="min-h-24 w-full rounded-sm border px-3 py-2 text-sm"
              />
            </label>
          </div>
        ) : null}

        {activePageIndex === 1 ? (
          <div className="space-y-4">
            {values.equipmentType === "weapon" ? (
              <fieldset className="grid gap-4 rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4 sm:grid-cols-2">
                <legend className="px-2 font-mono text-xs font-bold uppercase tracking-[0.14em]">
                  Ficha Técnica de Arma
                </legend>
                <label
                  htmlFor="item-weapon-proficiency"
                  className="block space-y-1"
                >
                  <span className="font-mono text-xs uppercase text-[#4f4144]">
                    Proficiência *
                  </span>
                  <input
                    id="item-weapon-proficiency"
                    type="text"
                    aria-invalid={invalidIds.has("item-weapon-proficiency")}
                    value={values.weaponProficiency}
                    onChange={(event) =>
                      updateField("weaponProficiency", event.target.value)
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
                      updateField("weaponGrip", event.target.value)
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
                      updateField("weaponRange", event.target.value)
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
                      updateField("weaponDamageFormula", event.target.value)
                    }
                    className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
                  />
                </label>
                <label
                  htmlFor="item-weapon-damage-type"
                  className="block space-y-1"
                >
                  <span className="font-mono text-xs uppercase text-[#4f4144]">
                    Tipo de dano *
                  </span>
                  <input
                    id="item-weapon-damage-type"
                    type="text"
                    aria-invalid={invalidIds.has("item-weapon-damage-type")}
                    value={values.weaponDamageType}
                    onChange={(event) =>
                      updateField("weaponDamageType", event.target.value)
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
                      aria-invalid={invalidIds.has(
                        "item-weapon-crit-threshold",
                      )}
                      value={values.weaponCriticalThreshold}
                      onChange={(event) =>
                        updateField(
                          "weaponCriticalThreshold",
                          event.target.value,
                        )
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
                      aria-invalid={invalidIds.has(
                        "item-weapon-crit-multiplier",
                      )}
                      value={values.weaponCriticalMultiplier}
                      onChange={(event) =>
                        updateField(
                          "weaponCriticalMultiplier",
                          event.target.value,
                        )
                      }
                      className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
                    />
                  </label>
                </div>
              </fieldset>
            ) : null}

            {values.equipmentType === "protection" ? (
              <fieldset className="grid gap-4 rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4 sm:grid-cols-2">
                <legend className="px-2 font-mono text-xs font-bold uppercase tracking-[0.14em]">
                  Ficha Técnica de Proteção
                </legend>
                <label
                  htmlFor="item-protection-defense"
                  className="block space-y-1"
                >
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
                      updateField("protectionDefenseBonus", event.target.value)
                    }
                    className="min-h-11 w-full rounded-sm border px-3 py-2 text-sm"
                  />
                </label>
                <label
                  htmlFor="item-protection-penalty"
                  className="block space-y-1"
                >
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
                      updateField("protectionPenalty", event.target.value)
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
                      updateField("protectionNotes", event.target.value)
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
                <label
                  htmlFor="item-paranormal-element"
                  className="block space-y-1"
                >
                  <span className="font-mono text-xs uppercase text-[#4f4144]">
                    Elemento
                  </span>
                  <select
                    id="item-paranormal-element"
                    value={values.paranormalElement}
                    onChange={(event) =>
                      updateField(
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
                <label
                  htmlFor="item-paranormal-cost"
                  className="block space-y-1"
                >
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
                      updateField("paranormalCostPe", event.target.value)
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
                      updateField("paranormalActivation", event.target.value)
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
                      updateField("paranormalSideEffect", event.target.value)
                    }
                    className="min-h-20 w-full rounded-sm border px-3 py-2 text-sm"
                  />
                </label>
              </fieldset>
            ) : null}

            {values.equipmentType === "general" ||
            values.equipmentType === "ammunition" ||
            values.equipmentType === "accessory" ? (
              <div className="rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4 text-sm text-[#1f1719]">
                <p className="font-bold">
                  Equipamento do tipo{" "}
                  {getEquipmentTypeLabel(values.equipmentType)}
                </p>
                <p className="mt-1 text-[#4f4144]">
                  Este tipo não exige bloco de combate ou paranormal. Use a
                  página 03 para registrar efeitos especiais, bônus em perícias
                  e notas de uso em campo.
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        {activePageIndex === 2 ? (
          <div className="space-y-5">
            <fieldset className="space-y-3 rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4">
              <legend className="px-2 font-mono text-xs font-bold uppercase tracking-[0.14em]">
                Efeitos & Propriedades ({values.effects.length}/
                {ITEM_MAX_EFFECTS})
              </legend>

              {values.effects.length === 0 ? (
                <p className="text-sm text-[#4f4144]">
                  Nenhum efeito especial registrado.
                </p>
              ) : (
                <div className="space-y-3">
                  {values.effects.map((effect, index) => (
                    <div
                      key={`effect-${index}`}
                      className="grid gap-3 rounded-sm border border-[#9e8f86] bg-white/80 p-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end"
                    >
                      <label
                        htmlFor={`item-effect-name-${index}`}
                        className="block space-y-1"
                      >
                        <span className="font-mono text-[10px] font-bold uppercase text-[#4f4144]">
                          Nome do efeito #{index + 1}
                        </span>
                        <input
                          id={`item-effect-name-${index}`}
                          type="text"
                          value={effect.name}
                          onChange={(event) =>
                            updateEffectRow(index, { name: event.target.value })
                          }
                          className="min-h-10 w-full rounded-sm border px-3 py-1.5 text-sm"
                        />
                      </label>
                      <label
                        htmlFor={`item-effect-summary-${index}`}
                        className="block space-y-1"
                      >
                        <span className="font-mono text-[10px] font-bold uppercase text-[#4f4144]">
                          Resumo
                        </span>
                        <input
                          id={`item-effect-summary-${index}`}
                          type="text"
                          value={effect.summary}
                          onChange={(event) =>
                            updateEffectRow(index, {
                              summary: event.target.value,
                            })
                          }
                          className="min-h-10 w-full rounded-sm border px-3 py-1.5 text-sm"
                        />
                      </label>
                      <button
                        type="button"
                        aria-label={`Remover efeito ${index + 1}`}
                        onClick={() => removeEffectRow(index)}
                        className="dossier-paper__nav-btn min-h-10 px-3 text-xs text-[#7a1622]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={values.effects.length >= ITEM_MAX_EFFECTS}
                onClick={addEffectRow}
                className="dossier-paper__nav-btn min-h-10 px-3 text-xs uppercase tracking-[0.08em]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Adicionar efeito
              </button>
            </fieldset>

            <label htmlFor="item-notes" className="block space-y-1.5">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#4f4144]">
                Notas operacionais
              </span>
              <textarea
                id="item-notes"
                rows={4}
                aria-invalid={invalidIds.has("item-notes")}
                value={values.notes}
                onChange={(event) => updateField("notes", event.target.value)}
                placeholder="Restrições, manutenção, uso narrativo…"
                className="min-h-24 w-full rounded-sm border px-3 py-2 text-sm"
              />
            </label>

            <section className="rounded-sm border border-[#766758] bg-white/70 p-4 text-sm">
              <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#7a1622]">
                Conferência Final
              </h3>
              <p className="mt-1">
                <strong>{values.name || "Sem nome"}</strong> ·{" "}
                {getEquipmentTypeLabel(values.equipmentType)} ·{" "}
                {getCategoryLabel(values.category)} · {values.space || "0"}{" "}
                espaço(s)
              </p>
              {values.equipmentType === "weapon" ? (
                <p className="mt-1 text-[#4f4144]">
                  Dano {values.weaponDamageFormula} ({values.weaponDamageType})
                  · Crítico {values.weaponCriticalThreshold}/x
                  {values.weaponCriticalMultiplier}
                </p>
              ) : null}
              {values.equipmentType === "paranormal" ? (
                <p className="mt-1 text-[#4f4144]">
                  Elemento {getElementLabel(values.paranormalElement)} ·{" "}
                  {values.paranormalCostPe} PE
                </p>
              ) : null}
            </section>

            {isEdit && onDelete ? (
              <div className="border-t border-[#9e8f86] pt-4">
                {isConfirmingDelete ? (
                  <div className="space-y-2 rounded-sm border-2 border-[#9d1d2b] bg-white p-3">
                    <p className="text-sm font-bold text-[#7a1622]">
                      Confirmar exclusão definitiva de “{values.name}”?
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void onDelete()}
                        className="evidence-stamp-button min-h-10 px-4 text-xs uppercase"
                      >
                        {isDeleting ? "Excluindo…" : "Confirmar exclusão"}
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setIsConfirmingDelete(false)}
                        className="dossier-paper__nav-btn min-h-10 px-4 text-xs"
                      >
                        Manter item
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsConfirmingDelete(true)}
                    className="dossier-paper__nav-btn min-h-10 px-4 text-xs text-[#7a1622]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Excluir dossiê
                  </button>
                )}
              </div>
            ) : null}
          </div>
        ) : null}
      </DossierBookShell>
    </form>
  );
}
