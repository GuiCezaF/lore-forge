"use client";

import {
  Copy,
  Edit3,
  Lock,
  Shield,
  Skull,
  Sparkles,
  Swords,
} from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslations } from "next-intl";
import {
  HazardBanner,
  StampBadge,
  cx,
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  primaryButtonClassName,
  selectClassName,
} from "@/app/components/app-ui";
import { DossierBookShell } from "@/app/components/dossier-book-shell";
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

const LONG_MOVEMENT_LENGTH = 8;
const KPI_CARD_CLASS_NAME =
  "min-w-0 overflow-hidden rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-3";
const KPI_CAPTION_CLASS_NAME =
  "font-mono text-xs uppercase tracking-[0.06em] break-words text-muted";

type MonsterDossierViewProps = {
  monster: Monster;
  ownedCampaigns: readonly CampaignOption[];
  isCloning: boolean;
  onClone: (monsterId: string, payload: ClonePayload) => Promise<void>;
  onSwitchToEdit?: () => void;
};

export function MonsterDossierView({
  monster,
  ownedCampaigns,
  isCloning,
  onClone,
  onSwitchToEdit,
}: MonsterDossierViewProps) {
  const t = useTranslations("monsters");
  const threat = normalizeMonsterThreatData(monster.data);
  const isReadOnly = monster.scope === "system" || monster.locked;
  const hasLongMovement = threat.movement.length > LONG_MOVEMENT_LENGTH;

  const [activePageIndex, setActivePageIndex] = useState(0);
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

  const pages = [
    {
      id: "monster-view-identity",
      number: "01",
      label: "Identificação & Vitais",
    },
    {
      id: "monster-view-combat",
      number: "02",
      label: "Combate, Habilidades & Enigma",
    },
    {
      id: "monster-view-clone",
      number: "03",
      label: "Arquivo & Clonar Dossiê",
    },
  ] as const;

  const summaryPanel = (
    <div className="space-y-3">
      <div className="border-b border-[#5f5349] pb-2">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#7a1622]">
          Ficha de Ameaça
        </p>
        <p className="font-display text-lg font-bold text-[#1f1719]">
          {monster.name}
        </p>
      </div>
      <dl className="space-y-1.5 text-xs text-[#1f1719]">
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">VD</dt>
          <dd className="font-bold">{threat.vd}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Elemento</dt>
          <dd className="font-bold">{t(`elements.${threat.element}`)}</dd>
        </div>
        {threat.secondaryElements.length > 0 ? (
          <div className="flex justify-between gap-2">
            <dt className="font-mono uppercase text-[#4f4144]">Secundários</dt>
            <dd className="text-right font-bold">
              {threat.secondaryElements
                .map((element) => t(`elements.${element}`))
                .join(", ")}
            </dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Defesa</dt>
          <dd className="font-bold">{threat.defense}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">PV Máx.</dt>
          <dd className="font-bold">{threat.hp.max}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Ataques</dt>
          <dd className="font-bold">{threat.attacks.length}</dd>
        </div>
      </dl>
      {activePageIndex !== 2 ? (
        <button
          type="button"
          onClick={() => setActivePageIndex(2)}
          className="dossier-paper__nav-btn w-full px-3 py-2 text-xs uppercase tracking-[0.08em]"
        >
          Ir para clonar
        </button>
      ) : null}
    </div>
  );

  return (
    <DossierBookShell
      code="Dossiê · Leitura"
      title={monster.name}
      subtitle={monster.description || t("noDescription")}
      stampLabel={isReadOnly ? "Protegido" : "Editável"}
      badge={
        <div className="flex flex-wrap items-center gap-2">
          <StampBadge variant="danger">
            {t("vdLabel", { value: threat.vd })}
          </StampBadge>
          {isReadOnly ? (
            <StampBadge
              variant="archive"
              icon={<Lock className="h-3 w-3" aria-hidden="true" />}
            >
              {t("lockedBadge")}
            </StampBadge>
          ) : null}
        </div>
      }
      headerActions={
        onSwitchToEdit ? (
          <button
            type="button"
            onClick={onSwitchToEdit}
            className="dossier-paper__nav-btn px-3 py-1.5 text-xs uppercase tracking-[0.08em]"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Editar dossiê</span>
          </button>
        ) : null
      }
      pages={pages}
      activePageIndex={activePageIndex}
      onPageChange={setActivePageIndex}
      useTabListRole
      summaryPanel={summaryPanel}
      navigationLabels={{
        previous: "Página anterior",
        next: "Próxima página",
        pageListLabel: "Páginas do dossiê de ameaça",
      }}
    >
      {activePageIndex === 0 ? (
        <div className="space-y-5">
          {isReadOnly ? (
            <HazardBanner tone="info">
              {t("dossier.readOnlyNotice")}
            </HazardBanner>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <StampBadge variant="classified">
              {t(`elements.${threat.element}`)}
            </StampBadge>
            {threat.secondaryElements.map((element) => (
              <StampBadge key={element} variant="archive">
                {t(`elements.${element}`)}
              </StampBadge>
            ))}
            <StampBadge variant="archive">{threat.creatureType}</StampBadge>
            <StampBadge variant="archive">
              {t(`sizes.${threat.size}`)}
            </StampBadge>
            <StampBadge variant="archive">
              {t(`scopes.${monster.scope}`)}
            </StampBadge>
          </div>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <div className={KPI_CARD_CLASS_NAME}>
              <p className={KPI_CAPTION_CLASS_NAME}>{t("editor.hpMax")}</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#1f1719]">
                {threat.hp.max}
              </p>
            </div>
            <div className={KPI_CARD_CLASS_NAME}>
              <p className={KPI_CAPTION_CLASS_NAME}>{t("editor.hpBloodied")}</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#7a1622]">
                {threat.hp.bloodied}
              </p>
            </div>
            <div className={KPI_CARD_CLASS_NAME}>
              <p className={KPI_CAPTION_CLASS_NAME}>{t("editor.defense")}</p>
              <p className="mt-1 flex items-center gap-1.5 font-display text-2xl font-bold text-[#1f1719]">
                <Shield className="h-4 w-4 text-[#4f4144]" aria-hidden="true" />
                {threat.defense}
              </p>
            </div>
            <div className={KPI_CARD_CLASS_NAME}>
              <p className={KPI_CAPTION_CLASS_NAME}>{t("editor.movement")}</p>
              <p
                className={cx(
                  "mt-1 font-display font-bold text-[#1f1719]",
                  hasLongMovement
                    ? "text-base sm:text-lg leading-snug break-words"
                    : "text-2xl",
                )}
              >
                {threat.movement}
              </p>
            </div>
          </div>

          <div className="grid min-w-0 break-words grid-cols-5 gap-2">
            {MONSTER_ATTRIBUTES.map((attr) => (
              <div
                key={attr}
                className="min-w-0 break-words rounded-sm border border-[#9e8f86] bg-[#e6dcd8] px-2 py-3 text-center"
              >
                <p className={cx(fieldCaptionClassName, "break-words")}>
                  {t(`attributeShort.${attr}`)}
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-[#1f1719]">
                  {threat.attributes[attr]}
                </p>
              </div>
            ))}
          </div>

          <dl className="grid min-w-0 break-words gap-3 border-y border-[#9e8f86] py-4 text-sm sm:grid-cols-3">
            <div className="min-w-0 break-words">
              <dt className={fieldCaptionClassName}>{t("editor.senses")}</dt>
              <dd className="mt-1 text-[#1f1719]">
                {threat.senses || t("dossier.none")}
              </dd>
            </div>
            <div className="min-w-0 break-words">
              <dt className={fieldCaptionClassName}>
                {t("editor.resistances")}
              </dt>
              <dd className="mt-1 text-[#1f1719]">
                {threat.resistances || t("dossier.none")}
              </dd>
            </div>
            <div className="min-w-0 break-words">
              <dt className={fieldCaptionClassName}>
                {t("editor.vulnerabilities")}
              </dt>
              <dd className="mt-1 text-[#1f1719]">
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
        </div>
      ) : null}

      {activePageIndex === 1 ? (
        <div className="space-y-5">
          <div className="space-y-2">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[#1f1719]">
              <Sparkles className="h-4 w-4 text-[#4f4144]" aria-hidden="true" />
              {t("dossier.skillsTitle")}
            </h3>
            {threat.skills.length === 0 ? (
              <p className="text-sm text-[#4f4144]">{t("dossier.none")}</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {threat.skills.map((skill) => (
                  <li
                    key={skill.slug}
                    className="rounded-sm border border-[#9e8f86] bg-[#e6dcd8] px-3 py-1.5 font-mono text-xs text-[#1f1719]"
                  >
                    {skill.slug}{" "}
                    <span className="font-bold text-[#7a1622]">
                      {skill.bonus >= 0 ? `+${skill.bonus}` : skill.bonus}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[#1f1719]">
              <Swords className="h-4 w-4 text-[#7a1622]" aria-hidden="true" />
              {t("dossier.attacksTitle")}
            </h3>
            {threat.attacks.length === 0 ? (
              <p className="text-sm text-[#4f4144]">{t("dossier.none")}</p>
            ) : (
              <ul className="space-y-2">
                {threat.attacks.map((attack) => (
                  <li
                    key={attack.id}
                    className="rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-3 text-sm"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold text-[#1f1719]">
                        {attack.name}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#7a1622]">
                        {t(`attributeShort.${attack.attackAttribute}`)}{" "}
                        {attack.attackBonus >= 0
                          ? `+${attack.attackBonus}`
                          : attack.attackBonus}{" "}
                        · {attack.damageFormula}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#4f4144]">
                      {t("dossier.criticalLabel", {
                        range: attack.criticalRange,
                        multiplier: attack.criticalMultiplier,
                      })}{" "}
                      ·{" "}
                      {t("dossier.damageTypeLabel", {
                        type: attack.damageType,
                      })}
                    </p>
                    {attack.notes ? (
                      <p className="mt-1 text-xs text-[#1f1719]">
                        {attack.notes}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="font-display text-lg font-semibold text-[#1f1719]">
              {t("dossier.abilitiesTitle")}
            </h3>
            {threat.abilities.length === 0 ? (
              <p className="text-sm text-[#4f4144]">{t("dossier.none")}</p>
            ) : (
              <ul className="space-y-2">
                {threat.abilities.map((ability) => (
                  <li
                    key={ability.id}
                    className="rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-3 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#1f1719]">
                        {ability.name}
                      </span>
                      <StampBadge variant="archive">
                        {t(`actionTypes.${ability.actionType}`)}
                      </StampBadge>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-[#4f4144]">
                      {ability.description}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {threat.fearEnigma ? (
            <div className="rounded-sm border border-l-4 border-[#9e6a15] bg-[#efe2c8] p-4 text-sm text-[#573800]">
              <p className="flex items-center gap-2 font-semibold">
                <Skull className="h-4 w-4" aria-hidden="true" />
                {t("dossier.fearEnigmaTitle")}
              </p>
              <p className="mt-1.5 leading-relaxed">{threat.fearEnigma}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {activePageIndex === 2 ? (
        <form
          onSubmit={(event) => void handleCloneSubmit(event)}
          aria-labelledby="clone-monster-heading"
          className="space-y-4 rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4"
        >
          <h3
            id="clone-monster-heading"
            className="font-display text-xl font-semibold text-[#1f1719]"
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
            <p className="text-xs font-semibold text-[#7a1622]">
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
      ) : null}
    </DossierBookShell>
  );
}
