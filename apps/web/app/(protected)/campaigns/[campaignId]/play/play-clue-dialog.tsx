"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ClueDocument } from "@/app/components/clues/clue-document";
import { ClueImagePreview } from "@/app/components/clues/clue-image-preview";
import { emptyClueContent } from "@/app/components/clues/clue-types";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import type {
  ClueDialogTarget,
  GrantedClueDetail,
} from "./play-workspace-types";

export function PlayClueDialog({
  campaignId,
  target,
  onClose,
}: {
  campaignId: string;
  target: ClueDialogTarget | null;
  onClose: () => void;
}) {
  const t = useTranslations("playSession");
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const apiUrl = getBrowserApiUrl();
  const [loaded, setLoaded] = useState<{
    key: string;
    detail: GrantedClueDetail | null;
    isUnavailable: boolean;
  } | null>(null);

  const inventoryCharacterId =
    target?.source === "inventory" ? target.characterId : null;
  const inventoryClueId = target?.source === "inventory" ? target.clueId : null;
  const requestKey =
    inventoryCharacterId && inventoryClueId
      ? `${inventoryCharacterId}:${inventoryClueId}`
      : null;

  useEffect(() => {
    if (!requestKey || !inventoryCharacterId || !inventoryClueId) {
      return;
    }
    const key = requestKey;
    const characterId = inventoryCharacterId;
    const clueId = inventoryClueId;
    let isCancelled = false;

    async function loadClue(): Promise<void> {
      try {
        const response = await apiFetch(
          `${apiUrl}/characters/${characterId}/inventory/clues/${clueId}`,
        );
        if (isCancelled) {
          return;
        }
        if (!response.ok) {
          setLoaded({
            key,
            detail: null,
            isUnavailable: true,
          });
          return;
        }
        const loadedDetail = (await response.json()) as GrantedClueDetail;
        if (!isCancelled) {
          setLoaded({
            key,
            detail: loadedDetail,
            isUnavailable: false,
          });
        }
      } catch {
        if (!isCancelled) {
          setLoaded({
            key,
            detail: null,
            isUnavailable: true,
          });
        }
      }
    }

    void loadClue();
    return () => {
      isCancelled = true;
    };
  }, [apiUrl, inventoryCharacterId, inventoryClueId, requestKey]);

  const hasLoadedCurrent =
    requestKey !== null && loaded !== null && loaded.key === requestKey;
  const detail = hasLoadedCurrent ? loaded.detail : null;
  const isLoading = requestKey !== null && !hasLoadedCurrent;
  const isUnavailable =
    requestKey !== null &&
    loaded !== null &&
    loaded.key === requestKey &&
    loaded.isUnavailable;

  const isOpen = target !== null;

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (!dialog.open && typeof dialog.showModal === "function") {
      dialog.showModal();
    }
    return () => {
      if (dialog.open && typeof dialog.close === "function") {
        dialog.close();
      }
    };
  }, [isOpen, target]);

  if (!target) {
    return null;
  }

  const boardEntry = target.source === "board" ? target.entry : null;
  const title = boardEntry
    ? (boardEntry.title ?? t("clueNamedFallback"))
    : (detail?.title ??
      (target.source === "inventory" ? target.fallbackTitle : undefined) ??
      t("clueNamedFallback"));
  const kind = boardEntry ? boardEntry.kind : detail?.kind;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="play-clue-dialog"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3 border-b border-rule/70 pb-3">
          <h2 id={titleId} className="font-display text-xl text-paper">
            {title}
          </h2>
          <button
            type="button"
            className="min-h-11 rounded-sm border border-rule bg-dossier px-3 py-2 text-xs font-semibold text-paper"
            onClick={onClose}
          >
            {t("clueReaderClose")}
          </button>
        </div>

        {target.source === "inventory" && isLoading ? (
          <p className="text-sm text-muted">{t("clueLoading")}</p>
        ) : null}

        {target.source === "inventory" && isUnavailable ? (
          <p className="text-sm text-muted">{t("clueUnavailable")}</p>
        ) : null}

        {boardEntry && kind === "image" ? (
          <ClueImagePreview
            altText={boardEntry.altText ?? title}
            imageUrl={`${apiUrl}/campaigns/${campaignId}/clue-board/${boardEntry.clueId}/image`}
            title={boardEntry.title}
            transcription={boardEntry.transcription}
          />
        ) : null}

        {boardEntry && kind === "text" ? (
          <ClueDocument
            title={boardEntry.title}
            style={boardEntry.style ?? "plain-document"}
            content={boardEntry.content ?? emptyClueContent}
          />
        ) : null}

        {!boardEntry && detail && detail.kind === "image" ? (
          <ClueImagePreview
            altText={detail.altText ?? title}
            imageUrl={`${apiUrl}/characters/${target.source === "inventory" ? target.characterId : ""}/inventory/clues/${detail.id}/image`}
            title={detail.title}
            transcription={detail.transcription ?? null}
          />
        ) : null}

        {!boardEntry && detail && detail.kind === "text" ? (
          <ClueDocument
            title={detail.title}
            style={detail.style ?? "plain-document"}
            content={detail.content ?? emptyClueContent}
          />
        ) : null}
      </div>
    </dialog>
  );
}
