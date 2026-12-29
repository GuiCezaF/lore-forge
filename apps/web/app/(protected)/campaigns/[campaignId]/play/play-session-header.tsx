"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  StampBadge,
  primaryButtonClassName,
  secondaryButtonClassName,
  surfaceClassName,
} from "@/app/components/app-ui";
import { Link } from "@/i18n/navigation";
import type { PlaySessionSummary } from "@/lib/play-session-socket";
import type { ConnectionStatus } from "./use-play-session";
import type { PlayCampaign } from "./play-workspace-types";

export function PlaySessionHeader({
  campaign,
  session,
  onlineUserIds,
  connectionStatus,
  isRevoked,
  actionError,
  clueCount,
  noteCount,
  hasUnreadBoardUpdates,
  isSheetModalOpen,
  isEncounterVisible,
  hasActiveEncounter,
  onOpenBoard,
  onOpenSheetModal,
  onToggleEncounter,
  onStartSession,
  onEndSession,
}: {
  campaign: PlayCampaign;
  session: PlaySessionSummary | null;
  onlineUserIds: string[];
  connectionStatus: ConnectionStatus;
  isRevoked: boolean;
  actionError: string | null;
  clueCount: number;
  noteCount: number;
  hasUnreadBoardUpdates: boolean;
  isSheetModalOpen: boolean;
  isEncounterVisible: boolean;
  hasActiveEncounter: boolean;
  onOpenBoard: () => void;
  onOpenSheetModal: () => void;
  onToggleEncounter: () => void;
  onStartSession: () => Promise<void>;
  onEndSession: () => Promise<void>;
}) {
  const t = useTranslations("playSession");
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [isEndDialogOpen, setIsEndDialogOpen] = useState(false);
  const isGm = campaign.viewerRole === "gm";
  const isSessionActive = session?.status === "active";
  const encounterToggleClassName = isEncounterVisible
    ? "inline-flex min-h-9 items-center justify-center gap-2 rounded-sm border-2 border-hazard bg-hazard-deep px-3 py-2 text-xs font-bold text-hazard shadow-[0_0_0_2px_rgba(229,176,35,0.32)] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
    : secondaryButtonClassName;
  const endSessionButtonClassName =
    "inline-flex min-h-9 items-center justify-center gap-2 rounded-sm border border-blood bg-blood-deep/90 px-3 py-2 text-xs font-semibold text-paper transition-colors hover:bg-blood-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]";

  useEffect(() => {
    if (!isEndDialogOpen) {
      return;
    }
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (!dialog.open && typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  }, [isEndDialogOpen]);

  const connectionNotice =
    connectionStatus === "connected"
      ? t("statusConnected")
      : connectionStatus === "reconnecting"
        ? t("statusReconnecting")
        : connectionStatus === "revoked"
          ? t("statusRevoked")
          : t("statusConnecting");

  const sessionStatusLabel = isSessionActive
    ? t("statusActive")
    : session?.status === "ended"
      ? t("statusEnded")
      : t("statusIdle");

  const uniqueOnlineIds = Array.from(new Set(onlineUserIds));
  const resolvePresenceName = (userId: string): string => {
    if (userId === campaign.ownerUserId) {
      return t("gmPresence");
    }
    const member = campaign.members.find((item) => item.userId === userId);
    return member?.name ?? t("unknownParticipant");
  };

  async function handleConfirmEnd(): Promise<void> {
    await onEndSession();
    setIsEndDialogOpen(false);
  }

  return (
    <header className={`play-header ${surfaceClassName}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/campaigns/${campaign.id}`}
              className="text-xs text-muted underline decoration-dotted underline-offset-4 hover:text-paper"
            >
              {t("backToHub")}
            </Link>
            <StampBadge variant="hazard">{t("badge")}</StampBadge>
            <StampBadge variant={isSessionActive ? "hazard" : "archive"}>
              {sessionStatusLabel}
            </StampBadge>
          </div>
          <h1 className="truncate font-display text-2xl font-semibold text-paper">
            {campaign.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`play-board-trigger ${hasUnreadBoardUpdates ? "play-board-trigger--unread" : ""}`.trim()}
            data-board-unread={hasUnreadBoardUpdates ? "true" : "false"}
            onClick={onOpenBoard}
          >
            {hasUnreadBoardUpdates ? (
              <span
                aria-hidden="true"
                className="play-board-trigger__unread-dot"
              />
            ) : null}
            <span>{t("boardHeaderButton")}</span>
            <span className="play-board-trigger__count">
              {t("boardCountsBadge", { clues: clueCount, notes: noteCount })}
            </span>
            {hasUnreadBoardUpdates ? (
              <span className="sr-only">{t("boardUnreadSr")}</span>
            ) : null}
          </button>
          {isGm ? (
            <>
              <button
                type="button"
                className={secondaryButtonClassName}
                aria-haspopup="dialog"
                aria-expanded={isSheetModalOpen}
                onClick={onOpenSheetModal}
              >
                {t("gmSheetsButton")}
              </button>
              <button
                type="button"
                className={encounterToggleClassName}
                aria-pressed={isEncounterVisible}
                data-encounter-active={isEncounterVisible ? "true" : "false"}
                onClick={onToggleEncounter}
              >
                {hasActiveEncounter ? (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-hazard"
                  />
                ) : null}
                <span>{t("gmEncounterToggle")}</span>
                {isEncounterVisible ? (
                  <span className="rounded-sm bg-hazard px-1.5 py-0.5 font-mono text-[0.6rem] font-bold uppercase tracking-[0.08em] text-[#141015]">
                    {t("encounterActiveBadge")}
                  </span>
                ) : null}
              </button>
            </>
          ) : null}
          {isGm && !isSessionActive ? (
            <button
              type="button"
              className={primaryButtonClassName}
              disabled={isRevoked}
              onClick={() => {
                void onStartSession();
              }}
            >
              {t("startSession")}
            </button>
          ) : null}
          {isGm && isSessionActive ? (
            <>
              <span
                aria-hidden="true"
                data-session-end-divider="true"
                className="mx-1 hidden h-6 w-px self-center bg-rule/70 sm:inline-block"
              />
              <button
                type="button"
                className={endSessionButtonClassName}
                onClick={() => setIsEndDialogOpen(true)}
              >
                {t("endSession")}
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule/60 pt-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
            {t("presenceTitle")}
          </span>
          {uniqueOnlineIds.length > 0 ? (
            <ul className="flex flex-wrap items-center gap-1.5">
              {uniqueOnlineIds.map((userId) => (
                <li
                  key={userId}
                  className="inline-flex min-h-6 items-center gap-1.5 rounded-sm border border-rule bg-ink px-2 py-0.5 text-paper"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                  />
                  {resolvePresenceName(userId)}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted">{t("presenceNobody")}</span>
          )}
        </div>

        <div
          aria-live="polite"
          className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-muted"
        >
          {connectionNotice}
        </div>
      </div>

      {isRevoked ? (
        <p
          role="alert"
          className="border border-blood bg-blood/15 px-3 py-2 text-xs text-paper"
        >
          {t("revoked")}
        </p>
      ) : null}

      {actionError ? (
        <p
          role="alert"
          className="border border-blood bg-blood/15 px-3 py-2 text-xs text-paper"
        >
          {actionError}
        </p>
      ) : null}

      {isEndDialogOpen ? (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          className="play-clue-dialog p-0"
          onCancel={(event) => {
            event.preventDefault();
            setIsEndDialogOpen(false);
          }}
        >
          <div className="space-y-4 p-5">
            <h2 id={titleId} className="font-display text-xl text-paper">
              {t("confirmEndTitle")}
            </h2>
            <p className="text-sm text-muted">{t("confirmEndBody")}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className={secondaryButtonClassName}
                onClick={() => setIsEndDialogOpen(false)}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                className={primaryButtonClassName}
                onClick={() => {
                  void handleConfirmEnd();
                }}
              >
                {t("confirmEnd")}
              </button>
            </div>
          </div>
        </dialog>
      ) : null}
    </header>
  );
}
