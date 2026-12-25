"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import {
  StampBadge,
  primaryButtonClassName,
  secondaryButtonClassName,
  selectClassName,
} from "@/app/components/app-ui";
import type { ClueBoardEntry, PlayCampaign } from "./play-workspace-types";

export function PlayClueBoardPanel({
  campaign,
  entries,
  publishableClues,
  ownedClueIds,
  error,
  onOpenClue,
  onRemoveClue,
  onPublishClue,
}: {
  campaign: PlayCampaign;
  entries: ClueBoardEntry[];
  publishableClues: Array<{ id: string; title: string }>;
  ownedClueIds: string[];
  error: string | null;
  onOpenClue: (entry: ClueBoardEntry) => void;
  onRemoveClue: (clueId: string) => Promise<void>;
  onPublishClue: (clueId: string) => Promise<void>;
}) {
  const t = useTranslations("playSession");
  const headingId = useId();
  const isGm = campaign.viewerRole === "gm";
  const [selectedPublishId, setSelectedPublishId] = useState("");

  const availableToPublish = publishableClues.filter(
    (clue) => !entries.some((entry) => entry.clueId === clue.id),
  );
  const effectivePublishId = availableToPublish.some(
    (clue) => clue.id === selectedPublishId,
  )
    ? selectedPublishId
    : (availableToPublish[0]?.id ?? "");

  return (
    <section
      aria-labelledby={headingId}
      className="play-panel play-panel--pinned h-full p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rule/70 pb-3">
        <h2
          id={headingId}
          className="font-display text-xl font-semibold text-paper"
        >
          {t("clueBoardTitle")}
        </h2>
        <span className="font-mono text-[0.68rem] text-muted">
          {entries.length}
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

      <div className="play-panel__scroll space-y-3">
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

        {entries.length === 0 ? (
          <p className="text-sm text-muted">{t("clueBoardEmpty")}</p>
        ) : (
          <ul className="space-y-2">
            {entries.map((entry) => {
              const title = entry.title || t("clueNamedFallback");
              const canRemove = isGm || ownedClueIds.includes(entry.clueId);
              return (
                <li
                  key={entry.clueId}
                  className="space-y-2 border border-rule/80 bg-ink/70 p-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <h3 className="text-sm font-semibold text-paper">
                        {title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StampBadge variant="classified">
                          {entry.kind === "image"
                            ? t("clueKindImage")
                            : t("clueKindText")}
                        </StampBadge>
                        <span className="font-mono text-[0.65rem] text-muted">
                          {entry.publishedByRole === "gm"
                            ? t("publishedByGm")
                            : t("publishedByPlayer")}
                        </span>
                      </div>
                    </div>
                    <time
                      dateTime={entry.publishedAt}
                      className="font-mono text-[0.65rem] text-muted"
                    >
                      {entry.publishedAt}
                    </time>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={secondaryButtonClassName}
                      aria-label={t("readBoardClueLabel", { title })}
                      onClick={() => onOpenClue(entry)}
                    >
                      {t("readBoardClue")}
                    </button>
                    {canRemove ? (
                      <button
                        type="button"
                        className={primaryButtonClassName}
                        aria-label={t("removeBoardClueLabel", { title })}
                        onClick={() => {
                          void onRemoveClue(entry.clueId);
                        }}
                      >
                        {t("removeBoardClue")}
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
