"use client";

import { Copy, Lock, Shield, Skull, Sparkles, Swords } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslations } from "next-intl";
import {
  HazardBanner,
  PageSection,
  StampBadge,
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  primaryButtonClassName,
  selectClassName,
} from "@/app/components/app-ui";
import type { Monster } from "@/app/types/entities";
import {
  MONSTER_ATTRIBUTES,
  type EditableMonsterScope,
  normalizeMonsterThreatData,
} from "./monster-form";

type CampaignOption = {
  id: string;
  ownerUserId: string | null;
  name: string;
};

type ClonePayload = {
  scope: EditableMonsterScope;
  campaignId: string | null;
  name?: string;
};

type MonsterDossierViewProps = {
  monster: Monster;
  ownedCampaigns: readonly CampaignOption[];
  isCloning: boolean;
  onClone: (monsterId: string, payload: ClonePayload) => Promise<void>;
};

export function MonsterDossierView({
  monster,
  ownedCampaigns,
  isCloning,
  onClone,
}: MonsterDossierViewProps) {
  const t = useTranslations("monsters");
  const threat = normalizeMonsterThreatData(monster.data);

  const [cloneScope, setCloneScope] = useState<EditableMonsterScope>("user");
  const [cloneCampaignId, setCloneCampaignId] = useState<string>(
    ownedCampaigns[0]?.id ?? "",
  );
  const [cloneName, setCloneName] = useState<string>("");
  const [cloneValidationError, setCloneValidationError] = useState<
    string | null
  >(null);

  async function handleCloneSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cloneScope === "campaign" && !cloneCampaignId.trim()) {
      setCloneValidationError(t("validation.campaignRequired"));
      return;
    }

    setCloneValidationError(null);
    const trimmedName = cloneName.trim();
    const payload: ClonePayload = {
      scope: cloneScope,
      campaignId: cloneScope === "campaign" ? cloneCampaignId : null,
      ...(trimmedName ? { name: trimmedName } : {}),
    };

    await onClone(monster.id, payload);
  }

  return (
    <PageSection
      title={monster.name}
      description={monster.description || t("noDescription")}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <StampBadge variant="danger">
            {t("vdLabel", { value: threat.vd })}
          </StampBadge>
          <StampBadge
            variant="archive"
            icon={<Lock className="h-3 w-3" aria-hidden="true" />}
          >
            {t("lockedBadge")}
          </StampBadge>
        </div>
      }
    >
      <div className="space-y-6 p-5 sm:p-6">
        <HazardBanner tone="info">{t("dossier.readOnlyNotice")}</HazardBanner>

        <div className="flex flex-wrap gap-2">
          <StampBadge variant="classified">
            {t(`elements.${threat.element}`)}
          </StampBadge>
          <StampBadge variant="archive">{threat.creatureType}</StampBadge>
          <StampBadge variant="archive">{t(`sizes.${threat.size}`)}</StampBadge>
          <StampBadge variant="archive">
            {t(`scopes.${monster.scope}`)}
          </StampBadge>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-sm border border-rule bg-dossier p-3">
            <p className={fieldCaptionClassName}>{t("editor.hpMax")}</p>
            <p className="mt-1 font-display text-2xl font-bold text-paper">
              {threat.hp.max}
            </p>
          </div>
          <div className="rounded-sm border border-rule bg-dossier p-3">
            <p className={fieldCaptionClassName}>{t("editor.hpBloodied")}</p>
            <p className="mt-1 font-display text-2xl font-bold text-blood">
              {threat.hp.bloodied}
            </p>
          </div>
          <div className="rounded-sm border border-rule bg-dossier p-3">
            <p className={fieldCaptionClassName}>{t("editor.defense")}</p>
            <p className="mt-1 flex items-center gap-1.5 font-display text-2xl font-bold text-paper">
              <Shield className="h-4 w-4 text-muted" aria-hidden="true" />
              {threat.defense}
            </p>
          </div>
          <div className="rounded-sm border border-rule bg-dossier p-3">
            <p className={fieldCaptionClassName}>{t("editor.movement")}</p>
            <p className="mt-1 font-display text-2xl font-bold text-paper">
              {threat.movement}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {MONSTER_ATTRIBUTES.map((attr) => (
            <div
              key={attr}
              className="rounded-sm border border-rule bg-dossier px-2 py-3 text-center"
            >
              <p className={fieldCaptionClassName}>
                {t(`attributeShort.${attr}`)}
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-paper">
                {threat.attributes[attr]}
              </p>
            </div>
          ))}
        </div>

        <dl className="grid gap-3 border-y border-rule py-4 text-sm sm:grid-cols-3">
          <div>
            <dt className={fieldCaptionClassName}>{t("editor.senses")}</dt>
            <dd className="mt-1 text-paper">
              {threat.senses || t("dossier.none")}
            </dd>
          </div>
          <div>
            <dt className={fieldCaptionClassName}>{t("editor.resistances")}</dt>
            <dd className="mt-1 text-paper">
              {threat.resistances || t("dossier.none")}
            </dd>
          </div>
          <div>
            <dt className={fieldCaptionClassName}>
              {t("editor.vulnerabilities")}
            </dt>
            <dd className="mt-1 text-paper">
              {threat.vulnerabilities || t("dossier.none")}
            </dd>
          </div>
        </dl>

        {threat.presenceDisturbance ? (
          <HazardBanner tone="warning" title={t("dossier.presenceTitle")}>
            <p className="font-mono">
              DT {threat.presenceDisturbance.dt} ·{" "}
              {threat.presenceDisturbance.damageFormula} ·{" "}
              {threat.presenceDisturbance.immunityNex != null
                ? t("dossier.immunityNex", {
                    value: threat.presenceDisturbance.immunityNex,
                  })
                : t("dossier.noImmunityNex")}
            </p>
          </HazardBanner>
        ) : null}

        <div className="space-y-2">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-paper">
            <Sparkles className="h-4 w-4 text-muted" aria-hidden="true" />
            {t("dossier.skillsTitle")}
          </h3>
          {threat.skills.length === 0 ? (
            <p className="text-sm text-muted">{t("dossier.none")}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {threat.skills.map((skill) => (
                <li
                  key={skill.slug}
                  className="rounded-sm border border-rule bg-dossier px-3 py-1.5 font-mono text-xs text-paper"
                >
                  {skill.slug}{" "}
                  <span className="text-hazard">
                    {skill.bonus >= 0 ? `+${skill.bonus}` : skill.bonus}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-paper">
            <Swords className="h-4 w-4 text-blood" aria-hidden="true" />
            {t("dossier.attacksTitle")}
          </h3>
          {threat.attacks.length === 0 ? (
            <p className="text-sm text-muted">{t("dossier.none")}</p>
          ) : (
            <ul className="space-y-2">
              {threat.attacks.map((attack) => (
                <li
                  key={attack.id}
                  className="rounded-sm border border-rule bg-dossier p-3 text-sm"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-paper">
                      {attack.name}
                    </span>
                    <span className="font-mono text-xs text-hazard">
                      {t(`attributeShort.${attack.attackAttribute}`)}{" "}
                      {attack.attackBonus >= 0
                        ? `+${attack.attackBonus}`
                        : attack.attackBonus}{" "}
                      · {attack.damageFormula}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {t("dossier.criticalLabel", {
                      range: attack.criticalRange,
                      multiplier: attack.criticalMultiplier,
                    })}{" "}
                    ·{" "}
                    {t("dossier.damageTypeLabel", { type: attack.damageType })}
                  </p>
                  {attack.notes ? (
                    <p className="mt-1 text-xs text-paper">{attack.notes}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="font-display text-lg font-semibold text-paper">
            {t("dossier.abilitiesTitle")}
          </h3>
          {threat.abilities.length === 0 ? (
            <p className="text-sm text-muted">{t("dossier.none")}</p>
          ) : (
            <ul className="space-y-2">
              {threat.abilities.map((ability) => (
                <li
                  key={ability.id}
                  className="rounded-sm border border-rule bg-dossier p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-paper">
                      {ability.name}
                    </span>
                    <StampBadge variant="archive">
                      {t(`actionTypes.${ability.actionType}`)}
                    </StampBadge>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-muted">
                    {ability.description}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {threat.fearEnigma ? (
          <div className="rounded-sm border border-l-4 border-hazard bg-hazard-deep p-4 text-sm text-hazard">
            <p className="flex items-center gap-2 font-semibold">
              <Skull className="h-4 w-4" aria-hidden="true" />
              {t("dossier.fearEnigmaTitle")}
            </p>
            <p className="mt-1.5 leading-relaxed">{threat.fearEnigma}</p>
          </div>
        ) : null}

        <form
          onSubmit={(event) => void handleCloneSubmit(event)}
          aria-labelledby="clone-monster-heading"
          className="space-y-4 rounded-sm border border-rule bg-dossier p-4"
        >
          <h3
            id="clone-monster-heading"
            className="font-display text-xl font-semibold text-paper"
          >
            {t("dossier.cloneSectionTitle")}
          </h3>

          {cloneValidationError ? (
            <HazardBanner tone="error">{cloneValidationError}</HazardBanner>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <label htmlFor="clone-scope" className={fieldLabelClassName}>
              <span className={fieldCaptionClassName}>
                {t("dossier.cloneScope")}
              </span>
              <select
                id="clone-scope"
                name="cloneScope"
                value={cloneScope}
                onChange={(event) => {
                  const next = event.target.value as EditableMonsterScope;
                  setCloneScope(next);
                  setCloneValidationError(null);
                  if (next === "campaign" && !cloneCampaignId) {
                    setCloneCampaignId(ownedCampaigns[0]?.id ?? "");
                  }
                }}
                className={selectClassName}
              >
                <option value="user">{t("scopes.user")}</option>
                <option value="campaign">{t("scopes.campaign")}</option>
              </select>
            </label>

            {cloneScope === "campaign" ? (
              <label htmlFor="clone-campaign" className={fieldLabelClassName}>
                <span className={fieldCaptionClassName}>
                  {t("dossier.cloneCampaign")}
                </span>
                <select
                  id="clone-campaign"
                  name="cloneCampaignId"
                  value={cloneCampaignId}
                  onChange={(event) => {
                    setCloneCampaignId(event.target.value);
                    setCloneValidationError(null);
                  }}
                  className={selectClassName}
                >
                  <option value="">{t("editor.selectCampaign")}</option>
                  {ownedCampaigns.map((campaign) => (
                    <option key={campaign.id} value={campaign.id}>
                      {campaign.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <label
              htmlFor="clone-name"
              className={`${fieldLabelClassName} sm:col-span-2`}
            >
              <span className={fieldCaptionClassName}>
                {t("dossier.cloneName")}
              </span>
              <input
                id="clone-name"
                name="cloneName"
                type="text"
                value={cloneName}
                onChange={(event) => setCloneName(event.target.value)}
                placeholder={t("dossier.cloneNamePlaceholder")}
                className={inputClassName}
              />
            </label>
          </div>

          {cloneScope === "campaign" && ownedCampaigns.length === 0 ? (
            <p className="text-xs text-hazard">
              {t("dossier.noOwnedCampaigns")}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={
              isCloning ||
              (cloneScope === "campaign" && ownedCampaigns.length === 0)
            }
            className={primaryButtonClassName}
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            {isCloning ? t("dossier.cloning") : t("dossier.cloneAction")}
          </button>
        </form>
      </div>
    </PageSection>
  );
}
