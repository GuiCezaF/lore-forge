"use client";

import { useTranslations } from "next-intl";
import {
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  selectClassName,
  textareaClassName,
} from "@/app/components/app-ui";
import {
  PARANORMAL_ELEMENTS,
  type EditableMonsterScope,
  type MonsterFormValues,
  toggleSecondaryElement,
} from "./monster-form";

type CampaignOption = {
  id: string;
  ownerUserId: string | null;
  name: string;
};

type MonsterEditorIdentitySectionProps = {
  isEdit: boolean;
  values: MonsterFormValues;
  ownedCampaigns: readonly CampaignOption[];
  invalidFieldIds: ReadonlySet<string>;
  onUpdateField: <K extends keyof MonsterFormValues>(
    field: K,
    nextValue: MonsterFormValues[K],
  ) => void;
  onScopeChange: (scope: EditableMonsterScope) => void;
};

export function MonsterEditorIdentitySection({
  isEdit,
  values,
  ownedCampaigns,
  invalidFieldIds,
  onUpdateField,
  onScopeChange,
}: MonsterEditorIdentitySectionProps) {
  const t = useTranslations("monsters");

  return (
    <fieldset className="space-y-4 rounded-sm border border-rule p-4">
      <legend className="px-2 font-mono text-xs uppercase tracking-[0.16em] text-muted">
        {t("editor.identityLegend")}
      </legend>

      <div className="grid gap-4 sm:grid-cols-2">
        <label
          htmlFor="monster-name"
          className={`${fieldLabelClassName} sm:col-span-2`}
        >
          <span className={fieldCaptionClassName}>{t("editor.name")}</span>
          <input
            id="monster-name"
            name="name"
            type="text"
            required
            aria-invalid={invalidFieldIds.has("monster-name")}
            value={values.name}
            onChange={(event) => onUpdateField("name", event.target.value)}
            className={inputClassName}
          />
        </label>

        <label htmlFor="monster-scope" className={fieldLabelClassName}>
          <span className={fieldCaptionClassName}>{t("editor.scope")}</span>
          <select
            id="monster-scope"
            name="scope"
            disabled={isEdit}
            value={values.scope}
            onChange={(event) =>
              onScopeChange(event.target.value as EditableMonsterScope)
            }
            className={selectClassName}
          >
            <option value="user">{t("scopes.user")}</option>
            <option value="campaign">{t("scopes.campaign")}</option>
          </select>
        </label>

        {values.scope === "campaign" ? (
          <label htmlFor="monster-campaign" className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>
              {t("editor.campaign")}
            </span>
            <select
              id="monster-campaign"
              name="campaignId"
              disabled={isEdit}
              required
              aria-invalid={invalidFieldIds.has("monster-campaign")}
              value={values.campaignId}
              onChange={(event) =>
                onUpdateField("campaignId", event.target.value)
              }
              className={selectClassName}
            >
              <option value="">{t("editor.selectCampaign")}</option>
              {ownedCampaigns.map((campaign) => (
                <option key={campaign.id} value={campaign.id}>
                  {campaign.name}
                </option>
              ))}
            </select>
            {ownedCampaigns.length === 0 ? (
              <span className="block text-xs text-hazard">
                {t("editor.noOwnedCampaigns")}
              </span>
            ) : null}
          </label>
        ) : null}

        <label
          htmlFor="monster-description"
          className={`${fieldLabelClassName} sm:col-span-2`}
        >
          <span className={fieldCaptionClassName}>
            {t("editor.description")}
          </span>
          <textarea
            id="monster-description"
            name="description"
            maxLength={4000}
            aria-invalid={invalidFieldIds.has("monster-description")}
            value={values.description}
            onChange={(event) =>
              onUpdateField("description", event.target.value)
            }
            className={textareaClassName}
          />
        </label>

        <label
          htmlFor="monster-image-asset-id"
          className={`${fieldLabelClassName} sm:col-span-2`}
        >
          <span className={fieldCaptionClassName}>
            {t("editor.imageAssetId")}
          </span>
          <input
            id="monster-image-asset-id"
            name="imageAssetId"
            type="text"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={invalidFieldIds.has("monster-image-asset-id")}
            value={values.imageAssetId}
            onChange={(event) =>
              onUpdateField("imageAssetId", event.target.value)
            }
            className={inputClassName}
          />
        </label>

        <div className="space-y-2 border-t border-rule pt-4 sm:col-span-2">
          <p
            id="monster-secondary-elements-label"
            className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-muted"
          >
            {t("editor.secondaryElements")}
          </p>
          <div
            role="group"
            aria-labelledby="monster-secondary-elements-label"
            className="flex flex-wrap gap-2"
          >
            {PARANORMAL_ELEMENTS.filter(
              (element) => element !== values.element,
            ).map((element) => {
              const isSelected = values.secondaryElements.includes(element);
              return (
                <button
                  key={element}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={t(`elements.${element}`)}
                  onClick={() =>
                    onUpdateField(
                      "secondaryElements",
                      toggleSecondaryElement(values, element),
                    )
                  }
                  className={`min-h-11 rounded-sm border px-3 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5b023] ${
                    isSelected
                      ? "border-[#9d1d2b] bg-[#f2e9e8] text-[#1f1719]"
                      : "border-rule bg-dossier text-paper hover:border-paper"
                  }`}
                >
                  {t(`elements.${element}`)}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted">
            {t("editor.secondaryElementsHint")}
          </p>
        </div>
      </div>
    </fieldset>
  );
}
