"use client";

import { BookOpen, Trash2 } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  HazardBanner,
  StampBadge,
  dangerButtonClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/app/components/app-ui";
import { DossierBookShell } from "@/app/components/dossier-book-shell";
import type { MonsterAttackAttribute } from "@/app/types/entities";
import { MonsterEditorIdentitySection } from "./monster-editor-identity-section";
import { MonsterEditorListsSection } from "./monster-editor-lists-section";
import { MonsterEditorStatsSection } from "./monster-editor-stats-section";
import {
  type EditableMonsterScope,
  type MonsterFormValidationError,
  type MonsterFormValues,
  type MonsterWritePayload,
  buildMonsterPayload,
  validateMonsterForm,
} from "./monster-form";

type CampaignOption = {
  id: string;
  ownerUserId: string | null;
  name: string;
};

type MonsterEditorFormProps = {
  mode: "create" | "edit";
  initialValues: MonsterFormValues;
  ownedCampaigns: readonly CampaignOption[];
  isSaving: boolean;
  isDeleting: boolean;
  onSubmit: (payload: MonsterWritePayload) => Promise<void>;
  onDelete?: () => Promise<void>;
  onCancel?: () => void;
  onSwitchToRead?: () => void;
};

function getMonsterErrorPageIndex(fieldId: string): 0 | 1 | 2 {
  if (
    fieldId.startsWith("monster-name") ||
    fieldId.startsWith("monster-scope") ||
    fieldId.startsWith("monster-campaign") ||
    fieldId.startsWith("monster-element") ||
    fieldId.startsWith("monster-type") ||
    fieldId.startsWith("monster-size") ||
    fieldId.startsWith("monster-vd") ||
    fieldId.startsWith("monster-description")
  ) {
    return 0;
  }
  if (
    fieldId.startsWith("monster-skill") ||
    fieldId.startsWith("monster-attack") ||
    fieldId.startsWith("monster-ability")
  ) {
    return 2;
  }
  return 1;
}

export function MonsterEditorForm({
  mode,
  initialValues,
  ownedCampaigns,
  isSaving,
  isDeleting,
  onSubmit,
  onDelete,
  onCancel,
  onSwitchToRead,
}: MonsterEditorFormProps) {
  const t = useTranslations("monsters");
  const isEdit = mode === "edit";
  const [values, setValues] = useState<MonsterFormValues>(initialValues);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [validationErrors, setValidationErrors] = useState<
    MonsterFormValidationError[]
  >([]);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const errorSummaryRef = useRef<HTMLDivElement | null>(null);

  const invalidFieldIds = new Set(
    validationErrors.map((error) => error.fieldId),
  );

  const errorCounts = [0, 0, 0, 0];
  for (const error of validationErrors) {
    errorCounts[getMonsterErrorPageIndex(error.fieldId)] += 1;
  }

  function updateField<K extends keyof MonsterFormValues>(
    field: K,
    nextValue: MonsterFormValues[K],
  ) {
    setValues((current) => ({ ...current, [field]: nextValue }));
  }

  function updateScope(scope: EditableMonsterScope) {
    setValues((current) => ({
      ...current,
      scope,
      campaignId: scope === "campaign" ? current.campaignId : "",
    }));
  }

  function updateAttribute(attr: MonsterAttackAttribute, nextValue: string) {
    setValues((current) => ({
      ...current,
      attributes: { ...current.attributes, [attr]: nextValue },
    }));
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateMonsterForm(values);
    if (errors.length > 0) {
      setValidationErrors(errors);
      const firstPage = getMonsterErrorPageIndex(errors[0].fieldId);
      setActivePageIndex(firstPage);
      window.setTimeout(() => {
        const firstInvalidElement = document.getElementById(errors[0].fieldId);
        if (firstInvalidElement) {
          firstInvalidElement.focus();
        } else {
          errorSummaryRef.current?.focus();
        }
      }, 0);
      return;
    }

    setValidationErrors([]);
    await onSubmit(buildMonsterPayload(values, { isEdit }));
  }

  const pages = [
    {
      id: "monster-identity",
      number: "01",
      label: "Identificação & Classificação",
      errorCount: errorCounts[0],
    },
    {
      id: "monster-stats",
      number: "02",
      label: "Atributos, Defesa & Vitais",
      errorCount: errorCounts[1],
    },
    {
      id: "monster-lists",
      number: "03",
      label: "Perícias, Ataques & Habilidades",
      errorCount: errorCounts[2],
    },
    {
      id: "monster-review",
      number: "04",
      label: "Revisão & Registro",
      errorCount: errorCounts[3],
    },
  ] as const;

  const summaryPanel = (
    <div className="space-y-3">
      <div className="border-b border-[#5f5349] pb-2">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#7a1622]">
          Ficha de Ameaça
        </p>
        <p className="font-display text-lg font-bold text-[#1f1719]">
          {values.name.trim() || "Ameaça sem nome"}
        </p>
      </div>
      <dl className="space-y-1.5 text-xs text-[#1f1719]">
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">VD</dt>
          <dd className="font-bold">{values.vd || "0"}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Defesa</dt>
          <dd className="font-bold">{values.defense || "0"}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">PV Máx.</dt>
          <dd className="font-bold">{values.hpMax || "0"}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Ataques</dt>
          <dd className="font-bold">{values.attacks.length}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Habilidades</dt>
          <dd className="font-bold">{values.abilities.length}</dd>
        </div>
      </dl>

      {validationErrors.length > 0 ? (
        <div ref={errorSummaryRef} tabIndex={-1}>
          <HazardBanner tone="error" title={t("validationSummaryTitle")}>
            <ul className="list-disc space-y-1 pl-4">
              {validationErrors.map((error) => (
                <li key={error.code}>
                  <button
                    type="button"
                    className="text-left underline underline-offset-2"
                    onClick={() =>
                      setActivePageIndex(
                        getMonsterErrorPageIndex(error.fieldId),
                      )
                    }
                  >
                    {t(`validation.${error.code}`)}
                  </button>
                </li>
              ))}
            </ul>
          </HazardBanner>
        </div>
      ) : null}
    </div>
  );

  return (
    <form
      noValidate
      onSubmit={(event) => void handleFormSubmit(event)}
      aria-labelledby="monster-editor-heading"
    >
      <h3 id="monster-editor-heading" className="visually-hidden">
        {isEdit ? t("editor.editTitle") : t("editor.createTitle")}
      </h3>

      <DossierBookShell
        code={isEdit ? "Dossiê · Ameaça" : "Dossiê · Nova Ameaça"}
        title={isEdit ? t("editor.editTitle") : t("editor.createTitle")}
        subtitle={
          isEdit ? t("editor.editDescription") : t("editor.createDescription")
        }
        badge={
          <StampBadge variant="classified">{t("editableBadge")}</StampBadge>
        }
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
          pageListLabel: "Páginas do dossiê de ameaça",
        }}
        secondaryActions={
          onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className={secondaryButtonClassName}
            >
              {t("editor.cancel")}
            </button>
          ) : null
        }
        primaryAction={
          <button
            type="submit"
            disabled={isSaving}
            className={primaryButtonClassName}
          >
            {isSaving
              ? t("editor.saving")
              : isEdit
                ? t("editor.saveSubmit")
                : t("editor.createSubmit")}
          </button>
        }
      >
        <div hidden={activePageIndex !== 0}>
          <MonsterEditorIdentitySection
            isEdit={isEdit}
            values={values}
            ownedCampaigns={ownedCampaigns}
            invalidFieldIds={invalidFieldIds}
            onUpdateField={updateField}
            onScopeChange={updateScope}
          />
        </div>

        <div hidden={activePageIndex !== 1}>
          <MonsterEditorStatsSection
            values={values}
            invalidFieldIds={invalidFieldIds}
            onUpdateField={updateField}
            onUpdateAttribute={updateAttribute}
          />
        </div>

        <div hidden={activePageIndex !== 2} className="space-y-4">
          <MonsterEditorListsSection
            values={values}
            invalidFieldIds={invalidFieldIds}
            onUpdateField={updateField}
          />
        </div>

        <div hidden={activePageIndex !== 3} className="space-y-4">
          <section className="space-y-2 rounded-sm border border-[#766758] bg-[#e6dcd8] p-4 text-sm">
            <h4 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#7a1622]">
              Conferência do Dossiê de Ameaça
            </h4>
            <p>
              <strong>{values.name || "Sem nome"}</strong> · VD {values.vd} ·{" "}
              {values.creatureType || "Criatura"}
            </p>
            <p className="text-[#4f4144]">
              Defesa {values.defense} · PV {values.hpMax} (machucado{" "}
              {values.hpBloodied}) · {values.attacks.length} ataque(s) ·{" "}
              {values.abilities.length} habilidade(s)
            </p>
            {values.fearEnigma ? (
              <p className="text-[#4f4144]">
                <strong>Enigma do Medo:</strong> {values.fearEnigma}
              </p>
            ) : null}
          </section>

          {isEdit && onDelete && isConfirmingDelete ? (
            <div className="space-y-3">
              <HazardBanner tone="error" title={t("editor.deleteConfirmTitle")}>
                {t("editor.deleteConfirmBody", { name: values.name })}
              </HazardBanner>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void onDelete()}
                  className={dangerButtonClassName}
                >
                  {isDeleting
                    ? t("editor.deleting")
                    : t("editor.confirmDelete")}
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsConfirmingDelete(false)}
                  className={secondaryButtonClassName}
                >
                  {t("editor.cancel")}
                </button>
              </div>
            </div>
          ) : null}

          {isEdit && onDelete && !isConfirmingDelete ? (
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setIsConfirmingDelete(true)}
              className={dangerButtonClassName}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {t("editor.delete")}
            </button>
          ) : null}
        </div>
      </DossierBookShell>
    </form>
  );
}
