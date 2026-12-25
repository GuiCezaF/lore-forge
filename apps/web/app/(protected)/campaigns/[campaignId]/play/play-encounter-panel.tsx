"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import {
  StampBadge,
  inputClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
  selectClassName,
} from "@/app/components/app-ui";
import type {
  Encounter,
  EncounterCombatant,
  PlaySessionSummary,
} from "@/lib/play-session-socket";
import {
  formatCombatantName,
  type EncounterCombatantDraft,
  type EncounterCombatantPatch,
  type MonsterOption,
  type PlayCampaign,
  type SheetCandidate,
} from "./play-workspace-types";

function getSourceKindLabel(
  sourceKind: EncounterCombatant["sourceKind"],
  labels: { pc: string; npc: string; monster: string },
): string {
  if (sourceKind === "pc") {
    return labels.pc;
  }
  if (sourceKind === "npc") {
    return labels.npc;
  }
  return labels.monster;
}

function CombatantCard({
  combatant,
  isActive,
  isGm,
  canManage,
  onUpdateCombatant,
  onRemoveCombatant,
  onAttack,
}: {
  combatant: EncounterCombatant;
  isActive: boolean;
  isGm: boolean;
  canManage: boolean;
  onUpdateCombatant: (
    combatantId: string,
    patch: EncounterCombatantPatch,
  ) => Promise<void>;
  onRemoveCombatant: (combatantId: string) => Promise<void>;
  onAttack: (
    combatantId: string,
    attackId: string,
    visibility: "table" | "gm-only",
  ) => Promise<void>;
}) {
  const t = useTranslations("playSession");
  const displayName = formatCombatantName(combatant);
  const [hpDraft, setHpDraft] = useState(
    combatant.currentHp === null ? "" : String(combatant.currentHp),
  );
  const [conditionsDraft, setConditionsDraft] = useState(combatant.conditions);
  const [isHpVisible, setIsHpVisible] = useState(
    combatant.isHpVisibleToPlayers,
  );
  const [attackVisibility, setAttackVisibility] = useState<"table" | "gm-only">(
    "table",
  );

  const canSeeHpNumber = isGm
    ? combatant.currentHp !== null && combatant.maxHp !== null
    : combatant.currentHp !== null &&
      combatant.maxHp !== null &&
      combatant.isHpVisibleToPlayers;
  const hpPercentage =
    canSeeHpNumber &&
    combatant.currentHp !== null &&
    combatant.maxHp !== null &&
    combatant.maxHp > 0
      ? Math.min(
          100,
          Math.max(0, (combatant.currentHp / combatant.maxHp) * 100),
        )
      : 0;

  function handleSave(): void {
    const parsedHp = Number(hpDraft);
    const patch: EncounterCombatantPatch = {
      conditions: conditionsDraft,
      isHpVisibleToPlayers: isHpVisible,
    };
    if (hpDraft.trim() !== "" && Number.isFinite(parsedHp)) {
      patch.currentHp = Math.max(0, Math.trunc(parsedHp));
    }
    void onUpdateCombatant(combatant.id, patch);
  }

  return (
    <li
      className={`play-combatant space-y-2 ${
        isActive ? "play-combatant--active" : ""
      }`}
      aria-current={isActive ? "true" : undefined}
      data-active={isActive ? "true" : "false"}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <strong className="text-sm text-paper">{displayName}</strong>
            <StampBadge variant="classified">
              {getSourceKindLabel(combatant.sourceKind, {
                pc: t("combatantPc"),
                npc: t("combatantNpc"),
                monster: t("combatantMonster"),
              })}
            </StampBadge>
            {isActive ? (
              <StampBadge variant="hazard">{t("activeTurn")}</StampBadge>
            ) : null}
          </div>
          {combatant.initiative !== null ? (
            <p className="font-mono text-[0.68rem] text-muted">
              {t("initiativeLabel")}: {combatant.initiative}
            </p>
          ) : null}
        </div>

        {isGm && canManage ? (
          <button
            type="button"
            className={secondaryButtonClassName}
            onClick={() => {
              void onRemoveCombatant(combatant.id);
            }}
          >
            {t("removeCombatant")}
          </button>
        ) : null}
      </div>

      {!isGm ? (
        <div className="space-y-1.5">
          {canSeeHpNumber &&
          combatant.currentHp !== null &&
          combatant.maxHp !== null ? (
            <div className="space-y-1">
              <p className="font-mono text-xs text-paper">
                {t("hpLabel")}: {combatant.currentHp} / {combatant.maxHp}
              </p>
              <div className="h-1.5 w-full overflow-hidden rounded-sm bg-ink">
                <div
                  className="h-full bg-paper/70"
                  style={{ width: `${hpPercentage}%` }}
                />
              </div>
            </div>
          ) : (
            <p className="font-mono text-xs text-muted">{t("hpHidden")}</p>
          )}
          {combatant.conditions ? (
            <p className="text-xs text-muted">{combatant.conditions}</p>
          ) : null}
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            {canSeeHpNumber &&
            combatant.currentHp !== null &&
            combatant.maxHp !== null ? (
              <div className="h-1.5 w-full overflow-hidden rounded-sm bg-ink">
                <div
                  className="h-full bg-paper/70"
                  style={{ width: `${hpPercentage}%` }}
                />
              </div>
            ) : null}
          </div>

          {canManage ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  <span>{t("hpLabel")}</span>
                  <input
                    type="number"
                    aria-label={t("hpInputLabel", { name: displayName })}
                    className={`${inputClassName} w-20 py-1`}
                    value={hpDraft}
                    min={0}
                    onChange={(event) => setHpDraft(event.target.value)}
                  />
                  <span className="font-mono">/ {combatant.maxHp ?? "?"}</span>
                </label>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={isHpVisible}
                    className="h-4 w-4 accent-hazard"
                    onChange={(event) => setIsHpVisible(event.target.checked)}
                  />
                  {t("hpVisible")}
                </label>
              </div>
              <input
                aria-label={t("conditionsInputLabel", { name: displayName })}
                className={`${inputClassName} py-1.5`}
                placeholder={t("conditionsLabel")}
                value={conditionsDraft}
                onChange={(event) => setConditionsDraft(event.target.value)}
              />
              <button
                type="button"
                className={secondaryButtonClassName}
                onClick={handleSave}
              >
                {t("updateCombatant")}
              </button>
            </div>
          ) : (
            <div className="space-y-1 text-xs text-muted">
              <p>
                {t("hpLabel")}:{" "}
                {combatant.currentHp !== null && combatant.maxHp !== null
                  ? `${combatant.currentHp} / ${combatant.maxHp}`
                  : t("hpHidden")}
              </p>
              {combatant.conditions ? <p>{combatant.conditions}</p> : null}
            </div>
          )}

          {combatant.gmNotes ? (
            <div className="border border-rule bg-ink/70 p-2 text-xs">
              <span className="block font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted">
                {t("gmNotesLabel")}
              </span>
              <p className="whitespace-pre-wrap text-paper">
                {combatant.gmNotes}
              </p>
            </div>
          ) : null}

          {combatant.fearEnigma ? (
            <div className="border border-rule bg-ink/70 p-2 text-xs">
              <span className="block font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted">
                {t("fearEnigmaLabel")}
              </span>
              <p className="whitespace-pre-wrap text-paper">
                {combatant.fearEnigma}
              </p>
            </div>
          ) : null}

          {combatant.resistances ? (
            <div className="text-xs text-muted">
              <strong className="text-paper">{t("resistancesLabel")}:</strong>{" "}
              {combatant.resistances}
            </div>
          ) : null}

          {combatant.vulnerabilities ? (
            <div className="text-xs text-muted">
              <strong className="text-paper">
                {t("vulnerabilitiesLabel")}:
              </strong>{" "}
              {combatant.vulnerabilities}
            </div>
          ) : null}

          {combatant.abilities && combatant.abilities.length > 0 ? (
            <div className="space-y-1 text-xs">
              <span className="block font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted">
                {t("abilitiesLabel")}
              </span>
              <ul className="space-y-1">
                {combatant.abilities.map((ability) => (
                  <li key={ability.id} className="text-muted">
                    <strong className="text-paper">{ability.name}</strong> (
                    {ability.actionType}) — {ability.description}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {combatant.attacks && combatant.attacks.length > 0 ? (
            <div className="space-y-2 rounded-sm border border-rule/70 bg-ink/50 p-2">
              <span className="block font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted">
                {t("attacksTitle")}
              </span>
              {canManage ? (
                <label className="block space-y-1 text-[0.7rem] text-muted">
                  <span>{t("attackVisibilityLabel")}</span>
                  <select
                    aria-label={t("attackVisibilityLabel")}
                    className={`${selectClassName} py-1 text-xs`}
                    value={attackVisibility}
                    onChange={(event) =>
                      setAttackVisibility(
                        event.target.value === "gm-only" ? "gm-only" : "table",
                      )
                    }
                  >
                    <option value="table">{t("attackVisibilityTable")}</option>
                    <option value="gm-only">{t("attackVisibilityGm")}</option>
                  </select>
                </label>
              ) : null}
              <div className="flex flex-wrap gap-1.5">
                {combatant.attacks.map((attack) => (
                  <button
                    key={attack.id}
                    type="button"
                    className={secondaryButtonClassName}
                    disabled={!canManage}
                    aria-label={t("rollAttack", { name: attack.name })}
                    onClick={() => {
                      void onAttack(
                        combatant.id,
                        attack.id,
                        isGm ? attackVisibility : "table",
                      );
                    }}
                  >
                    {attack.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </>
      )}
    </li>
  );
}

export function PlayEncounterPanel({
  campaign,
  session,
  encounter,
  monsters,
  candidates,
  error,
  onStartEncounter,
  onClearEncounter,
  onAddCombatant,
  onUpdateCombatant,
  onRemoveCombatant,
  onRollInitiative,
  onAdvanceTurn,
  onAttack,
}: {
  campaign: PlayCampaign;
  session: PlaySessionSummary | null;
  encounter: Encounter | null;
  monsters: MonsterOption[];
  candidates: SheetCandidate[];
  error: string | null;
  onStartEncounter: () => Promise<void>;
  onClearEncounter: () => Promise<void>;
  onAddCombatant: (draft: EncounterCombatantDraft) => Promise<void>;
  onUpdateCombatant: (
    combatantId: string,
    patch: EncounterCombatantPatch,
  ) => Promise<void>;
  onRemoveCombatant: (combatantId: string) => Promise<void>;
  onRollInitiative: () => Promise<void>;
  onAdvanceTurn: (direction: "next" | "previous") => Promise<void>;
  onAttack: (
    combatantId: string,
    attackId: string,
    visibility: "table" | "gm-only",
  ) => Promise<void>;
}) {
  const t = useTranslations("playSession");
  const headingId = useId();
  const isGm = campaign.viewerRole === "gm";
  const canManage = isGm && session?.status === "active";
  const pcCandidates = candidates.filter((item) => item.kind === "pc");
  const npcCandidates = candidates.filter((item) => item.kind === "npc");

  const [sourceKind, setSourceKind] = useState<
    "pc" | "npc" | "monster-instance"
  >("pc");
  const [selectedPcId, setSelectedPcId] = useState("");
  const [selectedNpcId, setSelectedNpcId] = useState("");
  const [selectedMonsterId, setSelectedMonsterId] = useState("");
  const [labelDraft, setLabelDraft] = useState("");

  const effectivePcId = pcCandidates.some((item) => item.id === selectedPcId)
    ? selectedPcId
    : (pcCandidates[0]?.id ?? "");
  const effectiveNpcId = npcCandidates.some((item) => item.id === selectedNpcId)
    ? selectedNpcId
    : (npcCandidates[0]?.id ?? "");
  const effectiveMonsterId = monsters.some(
    (item) => item.id === selectedMonsterId,
  )
    ? selectedMonsterId
    : (monsters[0]?.id ?? "");

  function handleAddCombatant(): void {
    let draft: EncounterCombatantDraft | null = null;
    if (sourceKind === "pc" && effectivePcId) {
      draft = { sourceKind: "pc", characterId: effectivePcId };
    } else if (sourceKind === "npc" && effectiveNpcId) {
      draft = { sourceKind: "npc", characterId: effectiveNpcId };
    } else if (sourceKind === "monster-instance" && effectiveMonsterId) {
      draft = {
        sourceKind: "monster-instance",
        monsterId: effectiveMonsterId,
      };
    }
    if (!draft) {
      return;
    }
    const trimmedLabel = labelDraft.trim();
    if (trimmedLabel) {
      draft = { ...draft, label: trimmedLabel };
    }
    void onAddCombatant(draft);
    setLabelDraft("");
  }

  const canAdd =
    sourceKind === "pc"
      ? Boolean(effectivePcId)
      : sourceKind === "npc"
        ? Boolean(effectiveNpcId)
        : Boolean(effectiveMonsterId);

  return (
    <section
      aria-labelledby={headingId}
      className="play-panel play-panel--pinned h-full p-4"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-rule/70 pb-3">
        <div className="space-y-1">
          <h2
            id={headingId}
            className="font-display text-xl font-semibold text-paper"
          >
            {t("encounterTitle")}
          </h2>
          {encounter ? (
            <p className="font-mono text-xs text-muted">
              {t("roundLabel", { round: encounter.round })}
            </p>
          ) : null}
        </div>

        {canManage && !encounter ? (
          <button
            type="button"
            className={primaryButtonClassName}
            onClick={() => {
              void onStartEncounter();
            }}
          >
            {t("startEncounter")}
          </button>
        ) : null}

        {canManage && encounter ? (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              className={secondaryButtonClassName}
              onClick={() => {
                void onRollInitiative();
              }}
            >
              {t("rollInitiative")}
            </button>
            <button
              type="button"
              className={secondaryButtonClassName}
              onClick={() => {
                void onAdvanceTurn("previous");
              }}
            >
              {t("previousTurn")}
            </button>
            <button
              type="button"
              className={secondaryButtonClassName}
              onClick={() => {
                void onAdvanceTurn("next");
              }}
            >
              {t("nextTurn")}
            </button>
            <button
              type="button"
              className={secondaryButtonClassName}
              onClick={() => {
                void onClearEncounter();
              }}
            >
              {t("clearEncounter")}
            </button>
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

      <div className="play-panel__scroll space-y-3">
        {!encounter ? (
          <p className="text-sm text-muted">
            {isGm && session?.status !== "active"
              ? t("encounterInactive")
              : t("encounterEmpty")}
          </p>
        ) : (
          <>
            {canManage ? (
              <div className="space-y-2 border border-rule/70 bg-ink/50 p-2.5">
                <h3 className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
                  {t("addCombatantTitle")}
                </h3>
                <label className="block space-y-1 text-[0.7rem] text-muted">
                  <span>{t("sourceKindLabel")}</span>
                  <select
                    aria-label={t("sourceKindLabel")}
                    className={`${selectClassName} py-1.5 text-xs`}
                    value={sourceKind}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (
                        value === "pc" ||
                        value === "npc" ||
                        value === "monster-instance"
                      ) {
                        setSourceKind(value);
                      }
                    }}
                  >
                    <option value="pc">{t("sourcePc")}</option>
                    <option value="npc">{t("sourceNpc")}</option>
                    <option value="monster-instance">
                      {t("sourceMonster")}
                    </option>
                  </select>
                </label>

                {sourceKind === "pc" ? (
                  <select
                    aria-label={t("selectCharacter")}
                    className={`${selectClassName} py-1.5 text-xs`}
                    value={effectivePcId}
                    onChange={(event) => setSelectedPcId(event.target.value)}
                  >
                    {pcCandidates.length === 0 ? (
                      <option value="">—</option>
                    ) : (
                      pcCandidates.map((character) => (
                        <option key={character.id} value={character.id}>
                          {character.name}
                        </option>
                      ))
                    )}
                  </select>
                ) : sourceKind === "npc" ? (
                  <select
                    aria-label={t("selectCharacter")}
                    className={`${selectClassName} py-1.5 text-xs`}
                    value={effectiveNpcId}
                    onChange={(event) => setSelectedNpcId(event.target.value)}
                  >
                    {npcCandidates.length === 0 ? (
                      <option value="">—</option>
                    ) : (
                      npcCandidates.map((npc) => (
                        <option key={npc.id} value={npc.id}>
                          {npc.name}
                        </option>
                      ))
                    )}
                  </select>
                ) : (
                  <>
                    <select
                      aria-label={t("selectMonster")}
                      className={`${selectClassName} py-1.5 text-xs`}
                      value={effectiveMonsterId}
                      onChange={(event) =>
                        setSelectedMonsterId(event.target.value)
                      }
                    >
                      {monsters.length === 0 ? (
                        <option value="">—</option>
                      ) : (
                        monsters.map((monster) => (
                          <option key={monster.id} value={monster.id}>
                            {monster.name}
                          </option>
                        ))
                      )}
                    </select>
                    <p className="text-[0.7rem] text-muted">
                      {t("monsterInstancesHint")}
                    </p>
                  </>
                )}

                <input
                  aria-label={t("combatantLabel")}
                  className={`${inputClassName} py-1.5 text-xs`}
                  placeholder={t("combatantLabel")}
                  value={labelDraft}
                  onChange={(event) => setLabelDraft(event.target.value)}
                />
                <button
                  type="button"
                  className={secondaryButtonClassName}
                  disabled={!canAdd}
                  onClick={handleAddCombatant}
                >
                  {t("addCombatant")}
                </button>
              </div>
            ) : null}

            {encounter.combatants.length === 0 ? (
              <p className="text-sm text-muted">{t("encounterEmpty")}</p>
            ) : (
              <ol className="space-y-2">
                {encounter.combatants.map((combatant) => (
                  <CombatantCard
                    key={`${combatant.id}:${combatant.updatedAt}`}
                    combatant={combatant}
                    isActive={encounter.activeCombatantId === combatant.id}
                    isGm={isGm}
                    canManage={canManage}
                    onUpdateCombatant={onUpdateCombatant}
                    onRemoveCombatant={onRemoveCombatant}
                    onAttack={onAttack}
                  />
                ))}
              </ol>
            )}
          </>
        )}
      </div>
    </section>
  );
}
