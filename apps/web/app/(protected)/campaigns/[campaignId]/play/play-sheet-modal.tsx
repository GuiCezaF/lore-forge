"use client";

import { useEffect, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import type { PlaySessionSummary, PlayState } from "@/lib/play-session-socket";
import { PlaySheetPanel } from "./play-sheet-panel";
import type {
  GmClueSummary,
  PlayCampaign,
  PlayCharacter,
  PlayInventory,
  PlayRulesCatalog,
  PlayStatePatch,
  SheetCandidate,
  SheetRollInput,
} from "./play-workspace-types";

export function PlaySheetModal({
  isOpen,
  isClueDialogOpen,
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
  onClose,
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
  isOpen: boolean;
  isClueDialogOpen: boolean;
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
  onClose: () => void;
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
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (isOpen) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
    } else if (dialog.open && typeof dialog.close === "function") {
      dialog.close();
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="play-sheet-modal play-sheet-modal--dossier"
      data-play-sheet-modal="true"
      onCancel={(event) => {
        event.preventDefault();
        if (isClueDialogOpen) {
          return;
        }
        onClose();
      }}
    >
      <div className="play-sheet-modal__shell">
        <nav
          aria-label={t("sheetDossierTabsLabel")}
          className="dossier-dividers play-sheet-modal__dividers"
        >
          {candidates.map((candidate, index) => {
            const isActive = candidate.id === selectedCharacterId;
            const kindLabel =
              candidate.kind === "npc" ? t("combatantNpc") : t("combatantPc");
            return (
              <button
                key={candidate.id}
                type="button"
                aria-pressed={isActive}
                data-dossier-tab={candidate.id}
                className={`dossier-divider ${isActive ? "dossier-divider--active" : ""}`.trim()}
                onClick={() => onSelectCharacter(candidate.id)}
              >
                <span className="dossier-divider__index">
                  <span>{t("sheetDossierTabIndex", { index: index + 1 })}</span>
                  <span>{kindLabel}</span>
                </span>
                <span className="dossier-divider__label">{candidate.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="dossier-folder play-sheet-modal__folder">
          <section className="dossier-paper play-sheet-modal__paper">
            <div className="dossier-spine" aria-hidden="true">
              <span className="dossier-ring" />
              <span className="dossier-ring" />
              <span className="dossier-ring" />
            </div>

            <div className="dossier-paper__content play-sheet-modal__content dossier-page">
              <span aria-hidden="true" className="play-sheet-modal__pin" />
              <header className="play-sheet-modal__toolbar">
                <h2 id={titleId} className="clue-board-modal__title">
                  {t("gmSheetModalTitle")}
                </h2>
                <button
                  type="button"
                  className="clue-board-btn"
                  onClick={onClose}
                >
                  {t("clueReaderClose")}
                </button>
              </header>

              <div className="play-sheet-modal__body">
                <PlaySheetPanel
                  variant="modal"
                  campaign={campaign}
                  session={session}
                  candidates={candidates}
                  selectedCharacterId={selectedCharacterId}
                  character={character}
                  playState={playState}
                  inventory={inventory}
                  rules={rules}
                  gmClues={gmClues}
                  publishedClueIds={publishedClueIds}
                  error={error}
                  deliverNotice={deliverNotice}
                  onSelectCharacter={onSelectCharacter}
                  onRoll={onRoll}
                  onUpdateState={onUpdateState}
                  onPutRitual={onPutRitual}
                  onDeleteRitual={onDeleteRitual}
                  onUpdateInventoryCategory={onUpdateInventoryCategory}
                  onOpenClue={onOpenClue}
                  onPublishClue={onPublishClue}
                  onDeliverClue={onDeliverClue}
                />
              </div>
            </div>
          </section>
        </div>
      </div>
    </dialog>
  );
}
