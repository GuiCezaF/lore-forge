"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { StampBadge } from "@/app/components/app-ui";
import { DiceRollOverlay } from "@/app/components/dice-roll-overlay";
import { Link } from "@/i18n/navigation";
import { ClueBoardModal } from "./clue-board-modal";
import { PlayClueDialog } from "./play-clue-dialog";
import { PlayEncounterPanel } from "./play-encounter-panel";
import { PlayFeedPanel } from "./play-feed-panel";
import { PlaySessionHeader } from "./play-session-header";
import { PlaySheetModal } from "./play-sheet-modal";
import { PlaySheetPanel } from "./play-sheet-panel";
import { usePlaySession } from "./use-play-session";
import { isPlayTab, playTabs, type PlayTab } from "./play-workspace-types";

const TAB_LABEL_KEYS: Record<PlayTab, "tabFeed" | "tabSheet" | "tabEncounter"> =
  {
    feed: "tabFeed",
    sheet: "tabSheet",
    encounter: "tabEncounter",
  };

const AREA_CLASS_NAMES: Record<PlayTab, string> = {
  feed: "play-area-feed",
  sheet: "play-area-sheet",
  encounter: "play-area-encounter",
};

function getInitialTab(): PlayTab {
  if (typeof window === "undefined") {
    return "feed";
  }
  const tabParam = new URLSearchParams(window.location.search).get("tab");
  return isPlayTab(tabParam) ? tabParam : "feed";
}

export default function PlaySessionPage() {
  const t = useTranslations("playSession");
  const params = useParams<{ campaignId?: string | string[] }>();
  const rawCampaignId = params?.campaignId;
  const campaignId = Array.isArray(rawCampaignId)
    ? (rawCampaignId[0] ?? "")
    : (rawCampaignId ?? "");
  const controller = usePlaySession(campaignId);
  const [activeTab, setActiveTab] = useState<PlayTab>(getInitialTab);
  const [isSheetModalOpen, setIsSheetModalOpen] = useState(false);
  const [isEncounterVisible, setIsEncounterVisible] = useState(false);
  const tabRefs = useRef<Partial<Record<PlayTab, HTMLButtonElement | null>>>(
    {},
  );

  function selectTab(nextTab: PlayTab, shouldFocus = false): void {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", nextTab);
      window.history.replaceState(
        null,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
    if (shouldFocus) {
      tabRefs.current[nextTab]?.focus();
    }
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
    tabs: readonly PlayTab[],
  ): void {
    if (tabs.length === 0) {
      return;
    }
    let nextIndex = index;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    } else {
      return;
    }
    const nextTab = tabs[nextIndex];
    if (!nextTab) {
      return;
    }
    event.preventDefault();
    selectTab(nextTab, true);
  }

  if (controller.isLoading) {
    return (
      <div className="play-workspace">
        <p role="status" className="p-6 text-sm text-muted">
          {t("loading")}
        </p>
      </div>
    );
  }

  if (controller.loadError || !controller.campaign) {
    const message =
      controller.loadError === "unauthorized"
        ? t("unauthorized")
        : controller.loadError === "notFound"
          ? t("notFound")
          : t("loadFailed");
    return (
      <div className="play-workspace">
        <div className="space-y-3 border border-blood bg-ink p-5">
          <p role="alert" className="text-sm text-paper">
            {message}
          </p>
          <Link
            href="/campaigns"
            className="inline-flex text-xs text-muted underline underline-offset-4 hover:text-paper"
          >
            {t("backToHub")}
          </Link>
        </div>
      </div>
    );
  }

  const campaign = controller.campaign;
  const isGm = campaign.viewerRole === "gm";
  const showEncounterPanel = !isGm || isEncounterVisible;
  const availableMobileTabs: readonly PlayTab[] = isGm
    ? isEncounterVisible
      ? ["feed", "encounter"]
      : ["feed"]
    : playTabs;
  const effectiveActiveTab: PlayTab = availableMobileTabs.includes(activeTab)
    ? activeTab
    : "feed";
  const layoutClassName = isGm
    ? isEncounterVisible
      ? "play-layout play-layout--gm-with-encounter"
      : "play-layout play-layout--gm-feed-only"
    : "play-layout";
  const selectedCharacterId = controller.selectedCharacterId;
  const selectedCharacter = selectedCharacterId
    ? controller.characters[selectedCharacterId]
    : undefined;
  const selectedPlayState = selectedCharacterId
    ? controller.playStates[selectedCharacterId]
    : undefined;
  const selectedInventory = selectedCharacterId
    ? controller.inventories[selectedCharacterId]
    : undefined;

  const publishedClueIds = controller.clueBoard.clues.map(
    (entry) => entry.clueId,
  );
  const ownedClueIds = Array.from(
    new Set(
      Object.values(controller.inventories).flatMap((inventory) =>
        inventory.clues.map((clue) => clue.id),
      ),
    ),
  );
  const publishableMap = new Map<string, string>();
  if (campaign.viewerRole === "gm") {
    for (const clue of controller.gmClues) {
      if (!clue.archivedAt) {
        publishableMap.set(clue.id, clue.title ?? clue.gmLabel);
      }
    }
  }
  for (const inventory of Object.values(controller.inventories)) {
    for (const clue of inventory.clues) {
      if (!publishableMap.has(clue.id)) {
        publishableMap.set(clue.id, clue.title);
      }
    }
  }
  const publishableClues = Array.from(publishableMap.entries()).map(
    ([id, title]) => ({ id, title }),
  );

  const mobilePanelClass = (tab: PlayTab): string =>
    effectiveActiveTab === tab ? "block" : "hidden md:block";

  const clueAlertTitle = controller.clueAlert?.title ?? t("clueNamedFallback");
  const reclaimedTitle =
    controller.clueReclaimed?.title ?? t("clueNamedFallback");

  return (
    <div className="play-workspace">
      <PlaySessionHeader
        campaign={campaign}
        session={controller.session}
        onlineUserIds={controller.onlineUserIds}
        connectionStatus={controller.connectionStatus}
        isRevoked={controller.isRevoked}
        actionError={controller.sessionActionError}
        clueCount={controller.clueBoard.clues.length}
        noteCount={controller.clueBoard.notes.length}
        hasUnreadBoardUpdates={controller.hasUnreadBoardUpdates}
        isSheetModalOpen={isSheetModalOpen}
        isEncounterVisible={isEncounterVisible}
        hasActiveEncounter={controller.encounter !== null}
        onOpenBoard={controller.openBoard}
        onOpenSheetModal={() => setIsSheetModalOpen(true)}
        onToggleEncounter={() => {
          setIsEncounterVisible((current) => !current);
          setActiveTab((current) =>
            current === "encounter" ? "feed" : current,
          );
        }}
        onStartSession={controller.startSession}
        onEndSession={controller.endSession}
      />

      {controller.clueAlert ? (
        <section
          aria-live="polite"
          className="play-clue-alert"
          data-clue-alert="true"
        >
          <div className="space-y-1">
            <StampBadge variant="hazard">{t("clueAlertTitle")}</StampBadge>
            <p className="text-sm text-paper">
              {t("clueAlertBody", { title: clueAlertTitle })}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="min-h-11 rounded-sm border border-hazard bg-hazard-deep px-4 py-2 text-sm font-semibold text-paper"
              onClick={() => {
                if (!controller.clueAlert) {
                  return;
                }
                controller.openClue({
                  source: "inventory",
                  characterId: controller.clueAlert.characterId,
                  clueId: controller.clueAlert.clueId,
                  fallbackTitle: clueAlertTitle,
                });
              }}
            >
              {t("clueAlertOpen")}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-sm border border-rule bg-ink px-4 py-2 text-sm font-semibold text-paper"
              onClick={controller.dismissClueAlert}
            >
              {t("clueAlertDismiss")}
            </button>
          </div>
        </section>
      ) : null}

      {controller.clueReclaimed ? (
        <div
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 border border-rule bg-ink px-4 py-3"
          data-clue-reclaimed="true"
        >
          <div className="space-y-0.5">
            <p className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
              {t("clueReclaimedTitle")}
            </p>
            <p className="text-sm text-paper">
              {t("clueReclaimedBody", { title: reclaimedTitle })}
            </p>
          </div>
          <button
            type="button"
            className="min-h-11 rounded-sm border border-rule bg-dossier px-3 py-2 text-xs font-semibold text-paper"
            onClick={controller.dismissClueReclaimed}
          >
            {t("clueReclaimedDismiss")}
          </button>
        </div>
      ) : null}

      {availableMobileTabs.length > 1 ? (
        <nav
          aria-label={t("tabsLabel")}
          className="flex flex-wrap items-center gap-2 md:hidden"
        >
          {availableMobileTabs.map((tab, index) => {
            const isActive = effectiveActiveTab === tab;
            return (
              <button
                key={tab}
                ref={(element) => {
                  tabRefs.current[tab] = element;
                }}
                type="button"
                aria-pressed={isActive}
                aria-controls={`play-panel-${tab}`}
                className="play-tab"
                onClick={() => selectTab(tab)}
                onKeyDown={(event) =>
                  handleTabKeyDown(event, index, availableMobileTabs)
                }
              >
                {t(TAB_LABEL_KEYS[tab])}
              </button>
            );
          })}
        </nav>
      ) : null}

      <div className={layoutClassName}>
        <div
          id="play-panel-feed"
          className={`${AREA_CLASS_NAMES.feed} ${mobilePanelClass("feed")}`}
          data-mobile-active={effectiveActiveTab === "feed" ? "true" : "false"}
        >
          <PlayFeedPanel
            session={controller.session}
            entries={controller.feed}
            viewerRole={campaign.viewerRole}
            hasOlder={controller.nextBeforeSequence !== null}
            isLoadingOlder={controller.isLoadingOlder}
            error={controller.feedError}
            onSendCommand={controller.sendCommand}
            onRollFormula={controller.rollFormula}
            onLoadOlder={controller.loadOlderFeed}
          />
        </div>

        {!isGm ? (
          <div
            id="play-panel-sheet"
            className={`${AREA_CLASS_NAMES.sheet} ${mobilePanelClass("sheet")}`}
            data-mobile-active={
              effectiveActiveTab === "sheet" ? "true" : "false"
            }
          >
            <PlaySheetPanel
              campaign={campaign}
              session={controller.session}
              candidates={controller.sheetCandidates}
              selectedCharacterId={selectedCharacterId}
              character={selectedCharacter}
              playState={selectedPlayState}
              inventory={selectedInventory}
              rules={controller.rules}
              gmClues={controller.gmClues}
              publishedClueIds={publishedClueIds}
              error={controller.sheetError}
              deliverNotice={controller.deliverNotice}
              onSelectCharacter={controller.selectCharacter}
              onRoll={controller.rollCharacter}
              onUpdateState={controller.updatePlayState}
              onPutRitual={controller.putRitual}
              onDeleteRitual={controller.deleteRitual}
              onUpdateInventoryCategory={controller.updateInventoryItemCategory}
              onOpenClue={controller.openClue}
              onPublishClue={controller.publishClue}
              onDeliverClue={controller.deliverClue}
            />
          </div>
        ) : null}

        {showEncounterPanel ? (
          <div
            id="play-panel-encounter"
            className={`${AREA_CLASS_NAMES.encounter} ${mobilePanelClass("encounter")}`}
            data-mobile-active={
              effectiveActiveTab === "encounter" ? "true" : "false"
            }
          >
            <PlayEncounterPanel
              campaign={campaign}
              session={controller.session}
              encounter={controller.encounter}
              monsters={controller.monsters}
              candidates={controller.sheetCandidates}
              error={controller.encounterError}
              onStartEncounter={controller.startEncounter}
              onClearEncounter={controller.clearEncounter}
              onAddCombatant={controller.addCombatant}
              onUpdateCombatant={controller.updateCombatant}
              onRemoveCombatant={controller.removeCombatant}
              onRollInitiative={controller.rollInitiative}
              onAdvanceTurn={controller.advanceTurn}
              onAttack={controller.attack}
            />
          </div>
        ) : null}
      </div>

      {isGm ? (
        <PlaySheetModal
          isOpen={isSheetModalOpen}
          isClueDialogOpen={controller.activeClue !== null}
          campaign={campaign}
          session={controller.session}
          candidates={controller.sheetCandidates}
          selectedCharacterId={selectedCharacterId}
          character={selectedCharacter}
          playState={selectedPlayState}
          inventory={selectedInventory}
          rules={controller.rules}
          gmClues={controller.gmClues}
          publishedClueIds={publishedClueIds}
          error={controller.sheetError}
          deliverNotice={controller.deliverNotice}
          onClose={() => setIsSheetModalOpen(false)}
          onSelectCharacter={controller.selectCharacter}
          onRoll={controller.rollCharacter}
          onUpdateState={controller.updatePlayState}
          onPutRitual={controller.putRitual}
          onDeleteRitual={controller.deleteRitual}
          onUpdateInventoryCategory={controller.updateInventoryItemCategory}
          onOpenClue={controller.openClue}
          onPublishClue={controller.publishClue}
          onDeliverClue={controller.deliverClue}
        />
      ) : null}

      <ClueBoardModal
        isOpen={controller.isBoardOpen}
        isInspectorOpen={controller.activeClue !== null}
        campaign={campaign}
        apiUrl={controller.apiUrl}
        currentUserId={controller.currentUserId}
        snapshot={controller.clueBoard}
        publishableClues={publishableClues}
        ownedClueIds={ownedClueIds}
        error={controller.boardError}
        onClose={controller.closeBoard}
        onInspectClue={(entry) =>
          controller.openClue({ source: "board", entry })
        }
        onPublishClue={controller.publishClue}
        onMoveClue={controller.moveClue}
        onRemoveClue={controller.removeClue}
        onCreateNote={controller.createNote}
        onUpdateNote={controller.updateNote}
        onDeleteNote={controller.deleteNote}
        onCreateConnection={controller.createConnection}
        onUpdateConnection={controller.updateConnection}
        onDeleteConnection={controller.deleteConnection}
        onClearBoard={controller.clearBoard}
      />

      <PlayClueDialog
        campaignId={campaign.id}
        target={controller.activeClue}
        onClose={controller.closeClue}
      />

      <DiceRollOverlay
        entry={controller.animatedRoll}
        onDismiss={controller.dismissAnimatedRoll}
      />
    </div>
  );
}
