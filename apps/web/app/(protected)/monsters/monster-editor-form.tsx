"use client";

import { Trash2 } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  HazardBanner,
  PageSection,
  StampBadge,
  dangerButtonClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/app/components/app-ui";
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
};

export function MonsterEditorForm({
  mode,
  initialValues,
  ownedCampaigns,
  isSaving,
  isDeleting,
  onSubmit,
  onDelete,
  onCancel,
}: MonsterEditorFormProps) {
  const t = useTranslations("monsters");
  const isEdit = mode === "edit";
  const [values, setValues] = useState<MonsterFormValues>(initialValues);
  const [validationErrors, setValidationErrors] = useState<
    MonsterFormValidationError[]
  >([]);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const errorSummaryRef = useRef<HTMLDivElement | null>(null);

  const invalidFieldIds = new Set(
    validationErrors.map((error) => error.fieldId),
  );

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
      const firstInvalidElement = document.getElementById(errors[0].fieldId);
      if (firstInvalidElement) {
        firstInvalidElement.focus();
      } else {
        errorSummaryRef.current?.focus();
      }
      return;
    }

    setValidationErrors([]);
    await onSubmit(buildMonsterPayload(values, { isEdit }));
  }

  return (
    <PageSection
      title={isEdit ? t("editor.editTitle") : t("editor.createTitle")}
      description={
        isEdit ? t("editor.editDescription") : t("editor.createDescription")
      }
      actions={
        <StampBadge variant="classified">{t("editableBadge")}</StampBadge>
      }
    >
      <form
        noValidate
        onSubmit={(event) => void handleFormSubmit(event)}
        aria-labelledby="monster-editor-heading"
        className="space-y-6 p-5 sm:p-6"
      >
        <h3 id="monster-editor-heading" className="visually-hidden">
          {isEdit ? t("editor.editTitle") : t("editor.createTitle")}
        </h3>

        {validationErrors.length > 0 ? (
          <div ref={errorSummaryRef} tabIndex={-1}>
            <HazardBanner tone="error" title={t("validationSummaryTitle")}>
              <ul className="list-disc space-y-1 pl-4">
                {validationErrors.map((error) => (
                  <li key={error.code}>{t(`validation.${error.code}`)}</li>
                ))}
              </ul>
            </HazardBanner>
          </div>
        ) : null}

        <MonsterEditorIdentitySection
          isEdit={isEdit}
          values={values}
          ownedCampaigns={ownedCampaigns}
          invalidFieldIds={invalidFieldIds}
          onUpdateField={updateField}
          onScopeChange={updateScope}
        />

        <MonsterEditorStatsSection
          values={values}
          invalidFieldIds={invalidFieldIds}
          onUpdateField={updateField}
          onUpdateAttribute={updateAttribute}
        />

        <MonsterEditorListsSection
          values={values}
          invalidFieldIds={invalidFieldIds}
          onUpdateField={updateField}
        />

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
                {isDeleting ? t("editor.deleting") : t("editor.confirmDelete")}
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
          <div className="flex flex-wrap gap-3">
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
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className={secondaryButtonClassName}
              >
                {t("editor.cancel")}
              </button>
            ) : null}
          </div>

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
      </form>
    </PageSection>
  );
}
