"use client";

import { useTranslations } from "next-intl";
import {
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  selectClassName,
  textareaClassName,
} from "@/app/components/app-ui";
import type { EditableMonsterScope, MonsterFormValues } from "./monster-form";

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
      </div>
    </fieldset>
  );
}
