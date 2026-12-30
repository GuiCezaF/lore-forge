"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import {
  StampBadge,
  inputClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
  selectClassName,
  textareaClassName,
} from "@/app/components/app-ui";
import { DiceIcon } from "@/app/components/dice-icon";
import { RitualDossierList } from "@/app/components/ritual-dossier-list";
import {
  computePatentPreview,
  summarizePatentInventoryLimits,
} from "@/lib/ordem-patents";
import type { PlaySessionSummary, PlayState } from "@/lib/play-session-socket";
import { PlayGmNotesEditor } from "./play-gm-notes-editor";
import { PlaySheetInventorySection } from "./play-sheet-inventory-section";
import {
  formatSigned,
  getResourceStatus,
  type GmClueSummary,
  type PlayCampaign,
  type PlayCharacter,
  type PlayInventory,
  type PlayRulesCatalog,
  type PlayStatePatch,
  type ResourceKey,
  type SheetCandidate,
  type SheetRollInput,
} from "./play-workspace-types";

const ATTRIBUTE_DEFINITIONS: ReadonlyArray<{
  key: keyof PlayCharacter["attributes"];
  labelKey:
    | "attributeAgility"
    | "attributeStrength"
    | "attributeIntellect"
    | "attributePresence"
    | "attributeVigor";
}> = [
  { key: "agility", labelKey: "attributeAgility" },
  { key: "strength", labelKey: "attributeStrength" },
  { key: "intellect", labelKey: "attributeIntellect" },
  { key: "presence", labelKey: "attributePresence" },
  { key: "vigor", labelKey: "attributeVigor" },
];

function createResourcePatch(key: ResourceKey, value: number): PlayStatePatch {
  if (key === "hp") {
    return { currentHp: value };
  }
  if (key === "san") {
    return { currentSan: value };
  }
  return { currentEp: value };
}

function normalizeSkillSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const RESOURCE_BAR_COLORS: Record<ResourceKey, { bar: string; label: string }> =
  {
    hp: { bar: "bg-[#dc2626]", label: "text-[#f87171]" },
    san: { bar: "bg-[#3b82f6]", label: "text-[#60a5fa]" },
    ep: { bar: "bg-[#eab308]", label: "text-[#facc15]" },
  };

function ResourceControl({
  resourceKey,
  label,
  current,
  maximum,
  canEdit,
  onSetValue,
}: {
  resourceKey: ResourceKey;
  label: string;
  current: number | null;
  maximum: number | null;
  canEdit: boolean;
  onSetValue: (value: number) => void;
}) {
  const t = useTranslations("playSession");
  const hasValues = current !== null && maximum !== null;
  const safeCurrent = current ?? 0;
  const safeMaximum = maximum ?? 0;
  const status = getResourceStatus(current, maximum);
  const percentage =
    safeMaximum > 0
      ? Math.min(100, Math.max(0, (safeCurrent / safeMaximum) * 100))
      : 0;
  const isEditable = canEdit && hasValues;
  const colors = RESOURCE_BAR_COLORS[resourceKey];

  return (
    <div
      className={`play-resource space-y-2 ${
        status === "critical"
          ? "play-resource--critical"
          : status === "low"
            ? "play-resource--low"
            : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`font-mono text-xs font-bold uppercase tracking-[0.14em] ${colors.label}`}
          >
            {label}
          </span>
          {status === "low" ? (
            <StampBadge variant="hazard">{t("low")}</StampBadge>
          ) : null}
          {status === "critical" ? (
            <StampBadge variant="danger">{t("critical")}</StampBadge>
          ) : null}
        </div>
        <span className="font-mono text-xs">
          {safeCurrent} / {safeMaximum}
        </span>
      </div>

      <div
        className="h-2.5 w-full overflow-hidden rounded-sm bg-ink"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMaximum}
        aria-valuenow={safeCurrent}
      >
        <div
          data-resource-bar={resourceKey}
          className={`h-full transition-[width] duration-200 ${colors.bar}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className={secondaryButtonClassName}
          aria-label={t("decreaseResource", { resource: label })}
          disabled={!isEditable || safeCurrent <= 0}
          onClick={() => onSetValue(Math.max(0, safeCurrent - 1))}
        >
          −
        </button>
        <input
          type="number"
          aria-label={t("resourceValue", { resource: label })}
          className={`${inputClassName} dossier-stepper-input w-20 py-1.5 text-center`}
          value={safeCurrent}
          min={0}
          max={safeMaximum}
          disabled={!isEditable}
          onChange={(event) => {
            const parsed = Number(event.target.value);
            if (!Number.isFinite(parsed)) {
              return;
            }
            const clamped = Math.min(
              safeMaximum,
              Math.max(0, Math.trunc(parsed)),
            );
            onSetValue(clamped);
          }}
        />
        <button
          type="button"
          className={secondaryButtonClassName}
          aria-label={t("increaseResource", { resource: label })}
          disabled={!isEditable || safeCurrent >= safeMaximum}
          onClick={() => onSetValue(Math.min(safeMaximum, safeCurrent + 1))}
        >
          +
        </button>
      </div>
    </div>
  );
}

const PRESTIGE_POINTS_MAX = 9999;

function clampPrestigePoints(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(PRESTIGE_POINTS_MAX, Math.max(0, Math.trunc(value)));
}

function PrestigeAdjuster({
  characterId,
  prestigePoints,
  patentName,
  onUpdateState,
}: {
  characterId: string;
  prestigePoints: number;
  patentName: string | null;
  onUpdateState: (characterId: string, patch: PlayStatePatch) => Promise<void>;
}) {
  const [draft, setDraft] = useState(clampPrestigePoints(prestigePoints));

  function applyPrestigePoints(value: number) {
    const next = clampPrestigePoints(value);
    setDraft(next);
    void onUpdateState(characterId, { prestigePoints: next });
  }

  return (
    <section
      aria-label="Ajuste rápido de PP"
      className="space-y-2 border-t border-rule/70 pt-3"
    >
      <h4 className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
        Patente &amp; Prestígio · Mestre
      </h4>
      <p className="text-xs text-muted">
        {patentName ?? "Patente"} ·{" "}
        <span className="font-mono font-bold text-hazard">
          {clampPrestigePoints(prestigePoints)} PP
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          className={`${secondaryButtonClassName} min-h-11 min-w-9 px-2`}
          aria-label="Diminuir PP"
          onClick={() => applyPrestigePoints(draft - 1)}
        >
          −
        </button>
        <input
          type="number"
          aria-label="Pontos de Prestígio (PP)"
          className={`${inputClassName} dossier-stepper-input w-24 py-1.5 text-center`}
          min={0}
          max={PRESTIGE_POINTS_MAX}
          step={1}
          value={draft}
          onChange={(event) =>
            setDraft(clampPrestigePoints(Number(event.target.value)))
          }
        />
        <button
          type="button"
          className={`${secondaryButtonClassName} min-h-11 min-w-9 px-2`}
          aria-label="Aumentar PP"
          onClick={() => applyPrestigePoints(draft + 1)}
        >
          +
        </button>
        <button
          type="button"
          className={secondaryButtonClassName}
          aria-label="Salvar pontos de prestígio"
          onClick={() => applyPrestigePoints(draft)}
        >
          Salvar PP
        </button>
      </div>
    </section>
  );
}

function EffectsEditor({
  characterId,
  conditions,
  temporaryEffects,
  canEdit,
  onUpdateState,
}: {
  characterId: string;
  conditions: string;
  temporaryEffects: string;
  canEdit: boolean;
  onUpdateState: (characterId: string, patch: PlayStatePatch) => Promise<void>;
}) {
  const t = useTranslations("playSession");
  const [conditionsDraft, setConditionsDraft] = useState(conditions);
  const [effectsDraft, setEffectsDraft] = useState(temporaryEffects);

  return (
    <section className="space-y-2">
      <h4 className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
        {t("conditions")}
      </h4>
      <textarea
        aria-label={t("conditions")}
        className={textareaClassName}
        value={conditionsDraft}
        disabled={!canEdit}
        onChange={(event) => setConditionsDraft(event.target.value)}
      />
      <h4 className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
        {t("temporaryEffects")}
      </h4>
      <textarea
        aria-label={t("temporaryEffects")}
        className={textareaClassName}
        value={effectsDraft}
        disabled={!canEdit}
        onChange={(event) => setEffectsDraft(event.target.value)}
      />
      {canEdit ? (
        <button
          type="button"
          className={secondaryButtonClassName}
          onClick={() => {
            void onUpdateState(characterId, {
              conditions: conditionsDraft,
              temporaryEffects: effectsDraft,
            });
          }}
        >
          {t("saveEffects")}
        </button>
      ) : null}
    </section>
  );
}

export function PlaySheetPanel({
  variant = "panel",
  campaign,
  session,
  candidates,
  selectedCharacterId,
  character,
  playState,
  inventory,
  rules,
  gmClues,
  publishedClueIds,
  error,
  deliverNotice,
  onSelectCharacter,
  onRoll,
  onUpdateState,
  onPutRitual,
  onDeleteRitual,
  onUpdateInventoryCategory,
  onOpenClue,
  onPublishClue,
  onDeliverClue,
}: {
  variant?: "panel" | "modal";
  campaign: PlayCampaign;
  session: PlaySessionSummary | null;
  candidates: SheetCandidate[];
  selectedCharacterId: string | null;
  character: PlayCharacter | undefined;
  playState: PlayState | undefined;
  inventory: PlayInventory | undefined;
  rules: PlayRulesCatalog | null;
  gmClues: GmClueSummary[];
  publishedClueIds: string[];
  error: string | null;
  deliverNotice: string | null;
  onSelectCharacter: (characterId: string) => void;
  onRoll: (input: SheetRollInput) => Promise<void>;
  onUpdateState: (characterId: string, patch: PlayStatePatch) => Promise<void>;
  onPutRitual: (
    characterId: string,
    slug: string,
    rank: number,
  ) => Promise<void>;
  onDeleteRitual: (characterId: string, slug: string) => Promise<void>;
  onUpdateInventoryCategory: (
    characterId: string,
    itemId: string,
    category: number,
  ) => Promise<void>;
  onOpenClue: (input: {
    source: "inventory";
    characterId: string;
    clueId: string;
    fallbackTitle?: string;
  }) => void;
  onPublishClue: (clueId: string) => Promise<void>;
  onDeliverClue: (clueId: string, toCharacterId: string) => Promise<void>;
}) {
  const t = useTranslations("playSession");
  const isModal = variant === "modal";
  const headingId = useId();
  const modifiersId = useId();
  const isGm = campaign.viewerRole === "gm";
  const canRoll = session?.status === "active";
  const canEditState = character?.permissions?.canEditPlayState ?? false;
  const canManageRituals = character?.permissions?.canManageRituals ?? false;
  const canManageInventory =
    character?.permissions?.canManageInventory ?? false;

  const [bonusDice, setBonusDice] = useState(0);
  const [penaltyDice, setPenaltyDice] = useState(0);
  const [flatModifier, setFlatModifier] = useState(0);
  const [deliverClueId, setDeliverClueId] = useState("");
  const [deliverCharacterId, setDeliverCharacterId] = useState("");

  const knownRitualSlugs = (playState?.rituals ?? []).map(
    (ritual) => ritual.slug,
  );
  const patentLimits = playState?.patent ?? computePatentPreview(0, null);
  const derivedPatentUsage = inventory
    ? summarizePatentInventoryLimits(
        patentLimits,
        inventory.items.map((item) => ({
          category: item.category ?? 0,
          quantity: item.quantity,
        })),
      )
    : null;
  const patentUsage = playState?.patent
    ? derivedPatentUsage
    : (inventory?.patent ?? derivedPatentUsage);
  const isOverPatentLimit = playState?.patent
    ? (derivedPatentUsage?.isOverPatentLimit ?? false)
    : (inventory?.patent?.isOverPatentLimit ??
      derivedPatentUsage?.isOverPatentLimit ??
      false);
  const deliverableClues = gmClues.filter((clue) => !clue.archivedAt);
  const deliverableCharacters = candidates.filter(
    (candidate) => candidate.kind === "pc",
  );
  const effectiveDeliverClueId = deliverClueId || deliverableClues[0]?.id || "";
  const defaultDeliverCharacterId =
    selectedCharacterId &&
    deliverableCharacters.some((item) => item.id === selectedCharacterId)
      ? selectedCharacterId
      : (deliverableCharacters[0]?.id ?? "");
  const effectiveDeliverCharacterId =
    deliverCharacterId || defaultDeliverCharacterId;

  function handleRoll(
    input: Omit<
      SheetRollInput,
      "characterId" | "bonusDice" | "penaltyDice" | "flatModifier"
    >,
  ): void {
    if (!selectedCharacterId) {
      return;
    }
    void onRoll({
      ...input,
      characterId: selectedCharacterId,
      bonusDice,
      penaltyDice,
      flatModifier,
    });
  }

  function resolveSkillSlug(skillName: string): string {
    const known = rules?.skills.find((skill) => skill.name === skillName);
    return known?.slug ?? normalizeSkillSlug(skillName);
  }

  return (
    <section
      aria-labelledby={headingId}
      className="play-panel play-panel--pinned h-full p-4"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-rule/70 pb-3">
        <h2
          id={headingId}
          className="font-display text-xl font-semibold text-paper"
        >
          {t("sheetTitle")}
        </h2>
        {isGm && candidates.length > 0 ? (
          <div className="min-w-0">
            <label htmlFor={`${headingId}-select`} className="sr-only">
              {t("characterSelectLabel")}
            </label>
            <select
              id={`${headingId}-select`}
              aria-label={t("characterSelectLabel")}
              className={`${selectClassName} max-w-full py-1.5 text-xs`}
              value={selectedCharacterId ?? ""}
              onChange={(event) => onSelectCharacter(event.target.value)}
            >
              {candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name}{" "}
                  {candidate.kind === "npc"
                    ? `(${t("combatantNpc")})`
                    : `(${t("combatantPc")})`}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {error ? (
        <p
          role="alert"
          className="mb-3 border border-blood bg-blood/10 px-3 py-2 text-xs text-paper"
        >
          {error}
        </p>
      ) : null}

      {deliverNotice ? (
        <p
          role="status"
          className="mb-3 border border-hazard bg-hazard-deep/60 px-3 py-2 text-xs text-paper"
        >
          {deliverNotice}
        </p>
      ) : null}

      <div className={isModal ? "space-y-4" : "play-panel__scroll space-y-4"}>
        {candidates.length === 0 ? (
          <p className="text-sm text-muted">{t("sheetEmpty")}</p>
        ) : !selectedCharacterId || !character ? (
          <p className="text-sm text-muted">{t("sheetLoading")}</p>
        ) : (
          <div
            className={
              isModal ? "grid grid-cols-1 gap-6 lg:grid-cols-2" : "space-y-4"
            }
          >
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg text-paper">
                    {character.name}
                  </h3>
                  <StampBadge
                    variant={character.kind === "npc" ? "danger" : "classified"}
                  >
                    {character.kind === "npc"
                      ? t("combatantNpc")
                      : t("combatantPc")}
                  </StampBadge>
                </div>
                {character.concept ? (
                  <p className="text-xs text-muted">{character.concept}</p>
                ) : null}
              </div>

              {playState ? (
                <div className="grid gap-2 sm:grid-cols-1">
                  {(
                    [
                      {
                        key: "hp" as const,
                        label: t("resourceHp"),
                        current: playState.currentHp,
                        maximum: playState.maxHp,
                      },
                      {
                        key: "san" as const,
                        label: t("resourceSan"),
                        current: playState.currentSan,
                        maximum: playState.maxSan,
                      },
                      {
                        key: "ep" as const,
                        label: t("resourceEp"),
                        current: playState.currentEp,
                        maximum: playState.maxEp,
                      },
                    ] satisfies Array<{
                      key: ResourceKey;
                      label: string;
                      current: number | null;
                      maximum: number | null;
                    }>
                  ).map((resource) => (
                    <ResourceControl
                      key={resource.key}
                      resourceKey={resource.key}
                      label={resource.label}
                      current={resource.current}
                      maximum={resource.maximum}
                      canEdit={canEditState}
                      onSetValue={(value) => {
                        void onUpdateState(
                          character.id,
                          createResourcePatch(resource.key, value),
                        );
                      }}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">{t("sheetLoading")}</p>
              )}

              <section className="space-y-2" aria-labelledby={modifiersId}>
                <h4
                  id={modifiersId}
                  className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted"
                >
                  {t("rollModifiersTitle")}
                </h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="space-y-1 text-[0.7rem] text-muted">
                    <span>{t("bonusDice")}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className={`${secondaryButtonClassName} min-h-11 min-w-9 px-2`}
                        aria-label={`- ${t("bonusDice")}`}
                        onClick={() =>
                          setBonusDice((current) => Math.max(0, current - 1))
                        }
                      >
                        −
                      </button>
                      <input
                        type="number"
                        aria-label={t("bonusDice")}
                        className={`${inputClassName} min-w-0 flex-1 py-1.5 text-center`}
                        value={bonusDice}
                        min={0}
                        onChange={(event) =>
                          setBonusDice(
                            Math.max(0, Number(event.target.value) || 0),
                          )
                        }
                      />
                      <button
                        type="button"
                        className={`${secondaryButtonClassName} min-h-11 min-w-9 px-2`}
                        aria-label={`+ ${t("bonusDice")}`}
                        onClick={() => setBonusDice((current) => current + 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1 text-[0.7rem] text-muted">
                    <span>{t("penaltyDice")}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className={`${secondaryButtonClassName} min-h-11 min-w-9 px-2`}
                        aria-label={`- ${t("penaltyDice")}`}
                        onClick={() =>
                          setPenaltyDice((current) => Math.max(0, current - 1))
                        }
                      >
                        −
                      </button>
                      <input
                        type="number"
                        aria-label={t("penaltyDice")}
                        className={`${inputClassName} min-w-0 flex-1 py-1.5 text-center`}
                        value={penaltyDice}
                        min={0}
                        onChange={(event) =>
                          setPenaltyDice(
                            Math.max(0, Number(event.target.value) || 0),
                          )
                        }
                      />
                      <button
                        type="button"
                        className={`${secondaryButtonClassName} min-h-11 min-w-9 px-2`}
                        aria-label={`+ ${t("penaltyDice")}`}
                        onClick={() => setPenaltyDice((current) => current + 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1 text-[0.7rem] text-muted">
                    <span>{t("flatModifier")}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className={`${secondaryButtonClassName} min-h-11 min-w-9 px-2`}
                        aria-label={`- ${t("flatModifier")}`}
                        onClick={() =>
                          setFlatModifier((current) => current - 1)
                        }
                      >
                        −
                      </button>
                      <input
                        type="number"
                        aria-label={t("flatModifier")}
                        className={`${inputClassName} min-w-0 flex-1 py-1.5 text-center`}
                        value={flatModifier}
                        onChange={(event) =>
                          setFlatModifier(Number(event.target.value) || 0)
                        }
                      />
                      <button
                        type="button"
                        className={`${secondaryButtonClassName} min-h-11 min-w-9 px-2`}
                        aria-label={`+ ${t("flatModifier")}`}
                        onClick={() =>
                          setFlatModifier((current) => current + 1)
                        }
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-2">
                <h4 className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
                  {t("attributesTitle")}
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {ATTRIBUTE_DEFINITIONS.map((attribute) => {
                    const label = t(attribute.labelKey);
                    return (
                      <button
                        key={attribute.key}
                        type="button"
                        aria-label={t("rollAttribute", { name: label })}
                        className={`${secondaryButtonClassName} min-h-11 justify-between`}
                        disabled={!canRoll}
                        onClick={() =>
                          handleRoll({
                            mode: "attribute",
                            attribute: attribute.key,
                          })
                        }
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <DiceIcon sides={20} size="sm" />
                          <span>{label}</span>
                        </span>
                        <span className="font-mono text-paper">
                          {formatSigned(character.attributes[attribute.key])}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-2">
                <h4 className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
                  {t("skillsTitle")}
                </h4>
                {character.skills.length === 0 ? (
                  <p className="text-xs text-muted">—</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {character.skills.map((skill) => (
                      <button
                        key={skill.name}
                        type="button"
                        aria-label={t("rollSkill", { name: skill.name })}
                        className={`${secondaryButtonClassName} min-h-11 gap-1.5`}
                        disabled={!canRoll}
                        onClick={() =>
                          handleRoll({
                            mode: "skill",
                            skillSlug: resolveSkillSlug(skill.name),
                          })
                        }
                      >
                        <DiceIcon sides={20} size="sm" />
                        <span>{skill.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="space-y-4">
              {playState ? (
                <>
                  <EffectsEditor
                    key={`${character.id}:${playState.updatedAt}`}
                    characterId={character.id}
                    conditions={playState.conditions}
                    temporaryEffects={playState.temporaryEffects}
                    canEdit={canEditState}
                    onUpdateState={onUpdateState}
                  />

                  {isGm ? (
                    <PlayGmNotesEditor
                      key={character.id}
                      characterId={character.id}
                      gmNotes={playState.gmNotes}
                      onUpdateState={onUpdateState}
                    />
                  ) : null}
                  {isGm ? (
                    <PrestigeAdjuster
                      key={`${character.id}:${playState.prestigePoints ?? 0}`}
                      characterId={character.id}
                      prestigePoints={playState.prestigePoints ?? 0}
                      patentName={playState.patent?.name ?? null}
                      onUpdateState={onUpdateState}
                    />
                  ) : null}
                </>
              ) : null}

              {playState ? (
                <section className="space-y-2">
                  <h4 className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
                    {t("ritualsTitle")}
                  </h4>
                  {playState.rituals.length === 0 ? (
                    <p className="text-xs text-muted">—</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {playState.rituals.map((ritual) => (
                        <li
                          key={ritual.slug}
                          className="flex items-center justify-between gap-2 border border-rule/70 bg-ink/60 px-2.5 py-1.5 text-xs"
                        >
                          <span className="text-paper">
                            {ritual.name}{" "}
                            <span className="font-mono text-muted">
                              {ritual.rank}/{ritual.maxRank}
                            </span>
                          </span>
                          {canManageRituals ? (
                            <button
                              type="button"
                              className={secondaryButtonClassName}
                              aria-label={`${t("ritualRemove")} ${ritual.name}`}
                              onClick={() => {
                                void onDeleteRitual(character.id, ritual.slug);
                              }}
                            >
                              {t("ritualRemove")}
                            </button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                  {rules && rules.rituals.length > 0 ? (
                    <RitualDossierList
                      rituals={rules.rituals}
                      knownSlugs={knownRitualSlugs}
                      canAdd={canManageRituals}
                      onAdd={(slug) => onPutRitual(character.id, slug, 1)}
                    />
                  ) : null}
                </section>
              ) : null}

              {inventory ? (
                <PlaySheetInventorySection
                  characterId={character.id}
                  inventory={inventory}
                  patentName={playState?.patent?.name ?? null}
                  patentLimits={patentLimits}
                  patentUsage={patentUsage}
                  isOverPatentLimit={isOverPatentLimit}
                  isGm={isGm}
                  canManageInventory={canManageInventory}
                  publishedClueIds={publishedClueIds}
                  onUpdateInventoryCategory={onUpdateInventoryCategory}
                  onOpenClue={onOpenClue}
                  onPublishClue={onPublishClue}
                />
              ) : null}

              {isGm ? (
                <section className="space-y-2 border-t border-rule/70 pt-3">
                  <h4 className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
                    {t("deliverTitle")}
                  </h4>
                  {deliverableClues.length === 0 ? (
                    <p className="text-xs text-muted">
                      {t("noCluesToDeliver")}
                    </p>
                  ) : deliverableCharacters.length === 0 ? (
                    <p className="text-xs text-muted">
                      {t("noCharactersToDeliver")}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <select
                        aria-label={t("deliverClueLabel")}
                        className={`${selectClassName} py-1.5 text-xs`}
                        value={effectiveDeliverClueId}
                        onChange={(event) =>
                          setDeliverClueId(event.target.value)
                        }
                      >
                        {deliverableClues.map((clue) => (
                          <option key={clue.id} value={clue.id}>
                            {clue.gmLabel}
                            {clue.title ? ` — ${clue.title}` : ""}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label={t("deliverCharacterLabel")}
                        className={`${selectClassName} py-1.5 text-xs`}
                        value={effectiveDeliverCharacterId}
                        onChange={(event) =>
                          setDeliverCharacterId(event.target.value)
                        }
                      >
                        {deliverableCharacters.map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={primaryButtonClassName}
                        onClick={() => {
                          void onDeliverClue(
                            effectiveDeliverClueId,
                            effectiveDeliverCharacterId,
                          );
                        }}
                      >
                        {t("deliverSubmit")}
                      </button>
                    </div>
                  )}
                </section>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
