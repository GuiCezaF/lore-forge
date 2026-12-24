"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  HazardBanner,
  PageBackLink,
  StampBadge,
  dangerButtonClassName,
  pageClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
  surfaceClassName,
} from "@/app/components/app-ui";
import { CampaignInventoryPanel } from "@/app/components/campaign-inventory-panel";
import { Link } from "@/i18n/navigation";
import {
  EffectsPanel,
  ResourcePanel,
  RitualPanel,
} from "./character-play-panels";
import { BuildTab, DescriptionTab, SheetTab } from "./character-sheet-tabs";
import { derivedLabels } from "./character-sheet-types";
import { ConflictList } from "./conflict-list";
import { useCharacterSheet } from "./use-character-sheet";

export default function CharacterDetailPage() {
  const params = useParams();
  const t = useTranslations("characters");
  const id = String(params.characterId);
  const sheet = useCharacterSheet(id);
  const {
    character,
    draft,
    playState,
    inventory,
    rules,
    tab,
    saveStatus,
    error,
  } = sheet;

  if (!character) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-48 flex-col items-center justify-center gap-3 font-mono text-xs uppercase tracking-widest text-muted"
      >
        <div className="lf-spinner h-6 w-6" aria-hidden="true" />
        <span>
          {t("loading")} {error}
        </span>
      </div>
    );
  }

  const isEditing = draft !== null;
  const viewed = draft ?? character;
  const isArchived = character.status === "archived";
  const canEdit =
    character.kind === "pc" &&
    character.permissions.canEditPermanentData &&
    !isArchived;
  const conflictCount = draft?.conflicts.length ?? 0;
  const selectedClass = rules?.classes.find(
    (entry) => entry.slug === draft?.characterClass,
  );
  const paths = selectedClass?.paths ?? [];

  return (
    <main className={`${pageClassName} mx-auto w-full max-w-5xl`}>
      <PageBackLink href="/characters">{t("sheets")}</PageBackLink>

      <header className="flex flex-wrap items-start justify-between gap-4 border-y-4 border-double border-rule py-5">
        <div className="space-y-1">
          <StampBadge variant="classified">
            {character.kind === "pc" ? t("pc") : t("npc")}
          </StampBadge>
          <h1 className="font-display text-3xl font-bold text-paper sm:text-4xl">
            {viewed.name}
          </h1>
          <p className="text-sm text-muted">
            {viewed.characterClass ?? t("narrativeNpc")} ·{" "}
            {viewed.path ?? t("noPath")} ·{" "}
            {t("nexValue", { value: viewed.nex })}
          </p>
          {character.campaignId ? (
            <p className="text-xs text-muted">
              {t("campaignLabel")}:{" "}
              <Link
                href={`/campaigns/${character.campaignId}`}
                className="font-semibold text-paper underline decoration-rule underline-offset-4 transition hover:text-hazard"
              >
                {character.campaignName ?? character.campaignId}
              </Link>{" "}
              · {character.status}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && !isEditing ? (
            <button
              type="button"
              onClick={() => void sheet.startEditing()}
              className={primaryButtonClassName}
            >
              {character.hasEditDraft ? t("resumeEdit") : t("editSheet")}
            </button>
          ) : null}
          {canEdit && character.hasEditDraft && !isEditing ? (
            <button
              type="button"
              onClick={() => void sheet.discardEditing()}
              className={dangerButtonClassName}
            >
              {t("discardChanges")}
            </button>
          ) : null}
          {character.kind === "pc" && character.permissions.canCopy ? (
            <button
              type="button"
              onClick={() => void sheet.copy()}
              className={secondaryButtonClassName}
            >
              {t("copy")}
            </button>
          ) : null}
          {character.kind === "npc" &&
          character.campaignId &&
          character.permissions.canEditPermanentData &&
          !isArchived ? (
            <>
              <Link
                href={`/characters/${character.id}/edit`}
                className={primaryButtonClassName}
              >
                {t("editNpc")}
              </Link>
              <button
                type="button"
                onClick={() => void sheet.archive()}
                className={dangerButtonClassName}
              >
                {t("archive")}
              </button>
            </>
          ) : null}
        </div>
      </header>

      {error ? (
        <HazardBanner tone="error" role="alert">
          {error}
        </HazardBanner>
      ) : null}

      {isEditing ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-rule bg-dossier px-4 py-3 text-sm text-paper">
          <span className="font-mono text-xs uppercase tracking-wider text-muted">
            {saveStatus === "saving"
              ? t("saving")
              : saveStatus === "saved"
                ? t("saved")
                : saveStatus === "error"
                  ? t("saveError")
                  : ""}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void sheet.cancelEditing()}
              className={secondaryButtonClassName}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={() => void sheet.discardEditing()}
              className={dangerButtonClassName}
            >
              {t("discardChanges")}
            </button>
            {conflictCount > 0 ? (
              <span className="font-mono text-xs font-semibold text-blood">
                {t("conflictCount", { count: conflictCount })}
              </span>
            ) : null}
            <button
              type="button"
              disabled={saveStatus === "saving" || conflictCount > 0}
              onClick={() => void sheet.publish()}
              className={primaryButtonClassName}
            >
              {t("saveChanges")}
            </button>
          </div>
        </div>
      ) : null}

      {isEditing && conflictCount > 0 ? (
        <ConflictList conflicts={draft.conflicts} onJumpToTab={sheet.setTab} />
      ) : null}

      <nav
        aria-label={t("tabSheet")}
        className="flex flex-wrap gap-2 border-b border-rule"
      >
        <div
          role="tablist"
          aria-label={t("tabSheet")}
          className="flex flex-wrap gap-2"
        >
          {(
            [
              ["sheet", t("tabSheet")],
              ["build", t("tabBuild")],
              ["description", t("tabDescription")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              onClick={() => sheet.setTab(key)}
              aria-selected={tab === key}
              className={`border-b-2 px-3 py-2 text-sm font-medium transition ${
                tab === key
                  ? "border-blood text-paper"
                  : "border-transparent text-muted hover:text-paper"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      <section className={`${surfaceClassName} grid gap-3 p-5 sm:grid-cols-3`}>
        {Object.entries(character.derived).map(([label, value]) => (
          <div key={label}>
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted">
              {t(
                `derived.${derivedLabels[label as keyof typeof derivedLabels]}`,
              )}
            </p>
            <p className="text-lg font-semibold text-paper">
              {value ?? t("unavailableValue")}
            </p>
          </div>
        ))}
      </section>

      {tab === "sheet" ? (
        <SheetTab
          character={viewed}
          draft={draft}
          rules={rules}
          paths={paths}
          onUpdate={sheet.updateDraft}
          onUpload={sheet.uploadPortrait}
          t={t}
          apiUrl={sheet.apiUrl}
        />
      ) : null}
      {tab === "build" ? (
        <BuildTab
          draft={draft}
          character={character}
          rules={rules}
          onUpdate={sheet.updateDraft}
          t={t}
        />
      ) : null}
      {tab === "description" ? (
        <DescriptionTab
          character={viewed}
          draft={draft}
          onUpdate={sheet.updateDraft}
          t={t}
        />
      ) : null}

      {playState ? (
        <div className="space-y-6">
          <ResourcePanel
            state={playState}
            canEdit={character.permissions.canEditPlayState && !isArchived}
            onChange={sheet.queuePlayStateUpdate}
            t={t}
          />
          {character.kind === "pc" ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <EffectsPanel
                state={playState}
                canEdit={character.permissions.canEditPlayState && !isArchived}
                onChange={sheet.queuePlayStateUpdate}
                t={t}
              />
              <RitualPanel
                state={playState}
                rules={rules}
                characterClass={character.characterClass}
                nex={character.nex}
                canManage={
                  character.permissions.canManageRituals && !isArchived
                }
                onPut={sheet.putRitual}
                onRemove={sheet.removeRitual}
                t={t}
              />
              {inventory ? (
                <CampaignInventoryPanel
                  characterId={id}
                  inventory={inventory}
                  canManage={character.permissions.canManageInventory}
                  isHistorical={character.status !== "active"}
                  onChanged={sheet.reloadInventory}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {!character.campaignId ? (
        <p className={`${surfaceClassName} p-4 text-sm text-muted`}>
          {t("noCampaignState")}
        </p>
      ) : null}
    </main>
  );
}
