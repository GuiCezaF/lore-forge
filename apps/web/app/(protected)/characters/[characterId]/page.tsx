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
} from "@/app/components/app-ui";
import { DossierBookShell } from "@/app/components/dossier-book-shell";
import { CampaignInventoryPanel } from "@/app/components/campaign-inventory-panel";
import { PortraitFrame3x4 } from "@/app/components/portrait-frame-3x4";
import { Link } from "@/i18n/navigation";
import {
  EffectsPanel,
  ResourcePanel,
  RitualPanel,
} from "./character-play-panels";
import { BuildTab, DescriptionTab, SheetTab } from "./character-sheet-tabs";
import { type CharacterTabKey, derivedLabels } from "./character-sheet-types";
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
  const pageKeys: readonly CharacterTabKey[] = [
    "sheet",
    "build",
    "description",
    "campaign",
  ];
  const activePageIndex = Math.max(0, pageKeys.indexOf(tab));
  const pages = [
    {
      id: "sheet",
      number: "01",
      label: t("tabSheet"),
      errorCount:
        draft?.conflicts.filter(
          (entry) => !["skills", "powers", "selections"].includes(entry.field),
        ).length ?? 0,
    },
    {
      id: "build",
      number: "02",
      label: t("tabBuild"),
      errorCount:
        draft?.conflicts.filter((entry) =>
          ["skills", "powers", "selections"].includes(entry.field),
        ).length ?? 0,
    },
    {
      id: "description",
      number: "03",
      label: t("tabDescription"),
      errorCount: 0,
    },
    {
      id: "campaign",
      number: "04",
      label: "Inventário e campo",
      errorCount: 0,
    },
  ] as const;

  const shortAttributes: ReadonlyArray<
    readonly [keyof typeof viewed.attributes, string]
  > = [
    ["agility", "AGI"],
    ["strength", "FOR"],
    ["intellect", "INT"],
    ["presence", "PRE"],
    ["vigor", "VIG"],
  ];

  const displayDerived = {
    maxHp: viewed.derived.maxHp ?? character.derived.maxHp,
    maxSan: viewed.derived.maxSan ?? character.derived.maxSan,
    maxEp: viewed.derived.maxEp ?? character.derived.maxEp,
    epLimit: viewed.derived.epLimit ?? character.derived.epLimit,
    defense: viewed.derived.defense ?? character.derived.defense,
    dodge: viewed.derived.dodge ?? character.derived.dodge,
    block: viewed.derived.block ?? character.derived.block,
    movement: viewed.derived.movement ?? character.derived.movement,
    carryCapacity:
      viewed.derived.carryCapacity ?? character.derived.carryCapacity,
  };

  const summaryPanel = (
    <div className="space-y-3">
      <div className="flex flex-col items-center gap-2 border-b border-[#5f5349] pb-3 text-center">
        <PortraitFrame3x4
          src={
            viewed.imageAssetId
              ? `${sheet.apiUrl}/media/${viewed.imageAssetId}/file`
              : null
          }
          alt={t("portrait")}
          size="sm"
          editable={isEditing}
          uploadLabel={t("uploadPortrait")}
          changeLabel={t("changePortrait")}
          removeLabel={t("removePortrait")}
          emptyLabel="Foto 3×4"
          onUpload={sheet.uploadPortrait}
          onRemove={sheet.removePortrait}
        />
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#7a1622]">
            {character.kind === "pc" ? t("pc") : t("npc")}
          </p>
          {character.sourceCharacterId ? (
            <span className="rounded-sm border border-[#7a1622] bg-[#f8f4ef] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-[#7a1622]">
              {t("copyBadgeShort")}
            </span>
          ) : null}
        </div>
        <p className="font-display text-lg font-bold leading-tight text-[#1f1719]">
          {viewed.name}
        </p>
        <p className="text-xs text-[#4f4144]">
          {viewed.characterClass ?? t("narrativeNpc")} ·{" "}
          {t("nexValue", { value: viewed.nex })}
        </p>
        {viewed.origin || viewed.path ? (
          <p className="text-[11px] text-[#5c4f4c]">
            {[viewed.origin, viewed.path].filter(Boolean).join(" · ")}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-5 gap-1 text-center">
        {shortAttributes.map(([key, label]) => (
          <div
            key={key}
            className="rounded-sm border border-[#9e8f86] bg-[#f8f4ef] px-1 py-1.5"
          >
            <span className="block font-mono text-[9px] font-bold text-[#5c4f4c]">
              {label}
            </span>
            <span className="font-mono text-xs font-bold text-[#1f1719]">
              {viewed.attributes[key]}
            </span>
          </div>
        ))}
      </div>

      {playState ? (
        <dl className="space-y-1.5 border-t border-[#8a786d] pt-2 text-xs text-[#1f1719]">
          <div className="flex justify-between gap-2">
            <dt className="font-mono uppercase text-[#4f4144]">PV</dt>
            <dd className="font-bold">
              {playState.currentHp} / {playState.maxHp}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="font-mono uppercase text-[#4f4144]">SAN</dt>
            <dd className="font-bold">
              {playState.currentSan} / {playState.maxSan}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="font-mono uppercase text-[#4f4144]">PE</dt>
            <dd className="font-bold">
              {playState.currentEp} / {playState.maxEp}
            </dd>
          </div>
        </dl>
      ) : (
        <dl className="grid grid-cols-2 gap-1.5 border-t border-[#8a786d] pt-2 text-xs text-[#1f1719]">
          <div className="flex items-center justify-between gap-2 rounded-sm border border-[#9e8f86] bg-[#f8f4ef] px-2 py-1">
            <dt className="font-mono text-[10px] font-bold uppercase text-[#4f4144]">
              PV
            </dt>
            <dd className="font-mono font-bold text-[#1f1719]">
              {displayDerived.maxHp ?? "—"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-sm border border-[#9e8f86] bg-[#f8f4ef] px-2 py-1">
            <dt className="font-mono text-[10px] font-bold uppercase text-[#4f4144]">
              SAN
            </dt>
            <dd className="font-mono font-bold text-[#1f1719]">
              {displayDerived.maxSan ?? "—"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-sm border border-[#9e8f86] bg-[#f8f4ef] px-2 py-1">
            <dt className="font-mono text-[10px] font-bold uppercase text-[#4f4144]">
              PE
            </dt>
            <dd className="font-mono font-bold text-[#1f1719]">
              {displayDerived.maxEp ?? "—"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-sm border border-[#9e8f86] bg-[#f8f4ef] px-2 py-1">
            <dt className="font-mono text-[10px] font-bold uppercase text-[#4f4144]">
              DEF
            </dt>
            <dd className="font-mono font-bold text-[#1f1719]">
              {displayDerived.defense ?? "—"}
            </dd>
          </div>
          <div className="col-span-2 flex items-center justify-between gap-2 rounded-sm border border-[#9e8f86] bg-[#f8f4ef] px-2 py-1">
            <dt className="font-mono text-[10px] font-bold uppercase text-[#4f4144]">
              CARGA
            </dt>
            <dd className="font-mono font-bold text-[#1f1719]">
              {inventory
                ? `${inventory.load.used} / ${inventory.load.capacity}`
                : (displayDerived.carryCapacity ?? "—")}
            </dd>
          </div>
        </dl>
      )}
      {playState && inventory ? (
        <div className="flex justify-between gap-2 border-t border-[#8a786d] pt-2 text-xs text-[#1f1719]">
          <span className="font-mono uppercase text-[#4f4144]">CARGA</span>
          <span className="font-bold">
            {inventory.load.used} / {inventory.load.capacity}
          </span>
        </div>
      ) : null}
      {character.campaignId ? (
        <div className="border-t border-[#8a786d] pt-2 text-xs text-[#4f4144]">
          <p className="font-mono text-[10px] uppercase">
            {t("campaignLabel")}
          </p>
          <Link
            href={`/campaigns/${character.campaignId}`}
            className="font-semibold text-[#1f1719] underline underline-offset-2"
          >
            {character.campaignName ?? character.campaignId}
          </Link>
        </div>
      ) : null}
      {(playState || inventory) && tab !== "campaign" ? (
        <button
          type="button"
          onClick={() => sheet.setTab("campaign")}
          className="dossier-paper__nav-btn w-full px-3 py-2 text-xs uppercase tracking-[0.08em]"
        >
          Abrir inventário e campo
        </button>
      ) : null}
    </div>
  );

  return (
    <main className={`${pageClassName} mx-auto w-full max-w-6xl`}>
      <PageBackLink href="/characters">{t("sheets")}</PageBackLink>

      <header className="flex flex-wrap items-start justify-between gap-4 border-y-4 border-double border-rule py-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StampBadge variant="classified">
              {character.kind === "pc" ? t("pc") : t("npc")}
            </StampBadge>
            {character.sourceCharacterId ? (
              <StampBadge variant="hazard">{t("copyBadge")}</StampBadge>
            ) : null}
          </div>
          <h1 className="font-display text-3xl font-bold text-paper sm:text-4xl">
            {viewed.name}
          </h1>
          <p className="text-sm text-muted">
            {viewed.characterClass ?? t("narrativeNpc")} ·{" "}
            {viewed.path ?? t("noPath")} ·{" "}
            {t("nexValue", { value: viewed.nex })}
          </p>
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

      <DossierBookShell
        code={isEditing ? "Dossiê · Edição" : "Dossiê · Ficha"}
        title={pages[activePageIndex].label}
        subtitle={`${viewed.name} · ${t("nexValue", { value: viewed.nex })}`}
        stampLabel={
          isArchived ? "Arquivado" : isEditing ? "Em Revisão" : "Ativo"
        }
        pages={pages}
        activePageIndex={activePageIndex}
        onPageChange={(index) => sheet.setTab(pageKeys[index] ?? "sheet")}
        useTabListRole
        summaryPanel={summaryPanel}
        navigationLabels={{
          previous: "Página anterior",
          next: "Próxima página",
          pageListLabel: t("tabSheet"),
        }}
      >
        {tab === "sheet" ? (
          <div className="space-y-5">
            <section className="grid gap-3 rounded-sm border border-[#b5a79e] bg-[#ebe2de] p-4 sm:grid-cols-3">
              {Object.entries(displayDerived).map(([label, value]) => (
                <div key={label}>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#4f4144]">
                    {t(
                      `derived.${derivedLabels[label as keyof typeof derivedLabels]}`,
                    )}
                  </p>
                  <p className="text-lg font-bold text-[#1f1719]">
                    {value ?? t("unavailableValue")}
                  </p>
                </div>
              ))}
            </section>

            <SheetTab
              character={viewed}
              draft={draft}
              rules={rules}
              paths={paths}
              onUpdate={sheet.updateDraft}
              t={t}
            />
          </div>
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
            showPlayerNotes={
              character.kind !== "pc" || character.permissions.canCopy
            }
            t={t}
          />
        ) : null}

        {tab === "campaign" ? (
          <div className="space-y-6">
            {playState ? (
              <ResourcePanel
                state={playState}
                canEdit={character.permissions.canEditPlayState && !isArchived}
                onChange={sheet.queuePlayStateUpdate}
                t={t}
              />
            ) : (
              <p className="rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4 text-sm text-[#4f4144]">
                {t("noCampaignState")}
              </p>
            )}
            {character.kind === "pc" ? (
              <div className="grid gap-6 lg:grid-cols-2">
                {playState ? (
                  <>
                    <EffectsPanel
                      state={playState}
                      canEdit={
                        character.permissions.canEditPlayState && !isArchived
                      }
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
                  </>
                ) : null}
                {inventory ? (
                  <div className="lg:col-span-2">
                    <CampaignInventoryPanel
                      characterId={id}
                      inventory={inventory}
                      canManage={character.permissions.canManageInventory}
                      canEditGmNotes={Boolean(
                        character.permissions.isCampaignGm,
                      )}
                      isHistorical={
                        character.status === "archived" ||
                        character.status === "inactive"
                      }
                      onChanged={sheet.reloadInventory}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </DossierBookShell>
    </main>
  );
}
