"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import {
  StampBadge,
  primaryButtonClassName,
  secondaryButtonClassName,
  selectClassName,
} from "@/app/components/app-ui";
import type { ClueBoardSnapshot } from "./play-workspace-types";

export function PlayClueBoardPanel({
  snapshot,
  publishableClues,
  hasUnreadUpdates,
  error,
  onOpenBoard,
  onPublishClue,
}: {
  snapshot: ClueBoardSnapshot;
  publishableClues: Array<{ id: string; title: string }>;
  hasUnreadUpdates: boolean;
  error: string | null;
  onOpenBoard: () => void;
  onPublishClue: (clueId: string) => Promise<void>;
}) {
  const t = useTranslations("playSession");
  const headingId = useId();
  const [selectedPublishId, setSelectedPublishId] = useState("");

  const availableToPublish = publishableClues.filter(
    (clue) => !snapshot.clues.some((entry) => entry.clueId === clue.id),
  );
  const effectivePublishId = availableToPublish.some(
    (clue) => clue.id === selectedPublishId,
  )
    ? selectedPublishId
    : (availableToPublish[0]?.id ?? "");

  const recentClues = snapshot.clues.slice(0, 3);

  return (
    <section
      aria-labelledby={headingId}
      className="play-panel play-panel--pinned h-full p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rule/70 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2
            id={headingId}
            className="font-display text-xl font-semibold text-paper"
          >
            {t("clueBoardTitle")}
          </h2>
          {hasUnreadUpdates ? (
            <StampBadge variant="danger">{t("boardUnreadBadge")}</StampBadge>
          ) : null}
        </div>
        <span className="font-mono text-[0.68rem] text-muted">
          {t("boardCountsFooter", {
            clues: snapshot.clues.length,
            notes: snapshot.notes.length,
            threads: snapshot.connections.length,
          })}
        </span>
      </div>

      {error ? (
        <p
          role="alert"
          className="mb-3 border border-blood bg-blood/10 px-3 py-2 text-xs text-paper"
        >
          {error}
        </p>
      ) : null}

      <div className="space-y-3">
        <button
          type="button"
          className={`${primaryButtonClassName} w-full justify-center`}
          onClick={onOpenBoard}
        >
          {t("boardOpenChalkboard")}
        </button>

        {availableToPublish.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border border-rule/70 bg-ink/50 p-2">
            <select
              aria-label={t("publishSelectLabel")}
              className={`${selectClassName} min-w-0 flex-1 py-1.5 text-xs`}
              value={effectivePublishId}
              onChange={(event) => setSelectedPublishId(event.target.value)}
            >
              {availableToPublish.map((clue) => (
                <option key={clue.id} value={clue.id}>
                  {clue.title || t("clueNamedFallback")}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={secondaryButtonClassName}
              disabled={!effectivePublishId}
              onClick={() => {
                void onPublishClue(effectivePublishId);
              }}
            >
              {t("publishBoardSubmit")}
            </button>
          </div>
        ) : null}

        {recentClues.length === 0 ? (
          <p className="text-sm text-muted">{t("clueBoardEmpty")}</p>
        ) : (
          <ul className="space-y-1.5">
            {recentClues.map((entry) => (
              <li
                key={entry.clueId}
                className="flex items-center justify-between gap-2 border border-rule/70 bg-ink/60 px-2.5 py-1.5 text-xs"
              >
                <span className="truncate font-semibold text-paper">
                  {entry.title || t("clueNamedFallback")}
                </span>
                <StampBadge variant="classified">
                  {entry.kind === "image"
                    ? t("clueKindImage")
                    : t("clueKindText")}
                </StampBadge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
