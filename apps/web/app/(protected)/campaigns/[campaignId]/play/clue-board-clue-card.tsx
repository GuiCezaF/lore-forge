"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { useTranslations } from "next-intl";
import { extractClueExcerpt } from "./clue-board-helpers";
import type { BoardNodeRef, ClueBoardEntry } from "./play-workspace-types";

export function ClueBoardClueCard({
  campaignId,
  apiUrl,
  entry,
  positionX,
  positionY,
  canRemove,
  isLinkingSource,
  isLinkTarget,
  isLinkingActive,
  onPinPointerDown,
  onPinClick,
  onCardPointerDown,
  onCardClickForLink,
  onInspect,
  onRemove,
}: {
  campaignId: string;
  apiUrl: string;
  entry: ClueBoardEntry;
  positionX: number;
  positionY: number;
  canRemove: boolean;
  isLinkingSource: boolean;
  isLinkTarget: boolean;
  isLinkingActive: boolean;
  onPinPointerDown: (
    event: ReactPointerEvent<HTMLButtonElement>,
    ref: BoardNodeRef,
  ) => void;
  onPinClick: (ref: BoardNodeRef) => void;
  onCardPointerDown: (
    event: ReactPointerEvent<HTMLElement>,
    ref: BoardNodeRef,
    currentX: number,
    currentY: number,
  ) => void;
  onCardClickForLink: (ref: BoardNodeRef) => void;
  onInspect: (entry: ClueBoardEntry) => void;
  onRemove: (clueId: string) => void;
}) {
  const t = useTranslations("playSession");
  const title = entry.title || t("clueNamedFallback");
  const nodeRef: BoardNodeRef = { kind: "clue", id: entry.clueId };
  const excerpt =
    entry.kind === "text" ? extractClueExcerpt(entry.content, 180) : "";

  const className = [
    "clue-board-card",
    entry.kind === "image" ? "clue-board-card--polaroid" : "",
    isLinkTarget ? "clue-board-card--link-target" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article
      className={className}
      draggable={false}
      style={{ transform: `translate3d(${positionX}px, ${positionY}px, 0)` }}
      data-board-node={`clue:${entry.clueId}`}
      data-board-clue-kind={entry.kind}
      onPointerDown={(event) => {
        if (isLinkingActive && !isLinkingSource) {
          event.stopPropagation();
          onCardClickForLink(nodeRef);
          return;
        }
        onCardPointerDown(event, nodeRef, positionX, positionY);
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        onInspect(entry);
      }}
    >
      <button
        type="button"
        className={`clue-board-pin ${isLinkingSource ? "clue-board-pin--active" : ""}`.trim()}
        aria-label={t("boardPinLinkLabel", { title })}
        aria-pressed={isLinkingSource}
        data-pin-node={`clue:${entry.clueId}`}
        onPointerDown={(event) => {
          event.stopPropagation();
          onPinPointerDown(event, nodeRef);
        }}
        onClick={(event) => {
          event.stopPropagation();
          onPinClick(nodeRef);
        }}
      />

      {entry.kind === "image" ? (
        <>
          <img
            src={`${apiUrl}/campaigns/${campaignId}/clue-board/${entry.clueId}/image`}
            alt={entry.altText ?? title}
            loading="lazy"
            draggable={false}
            className="clue-board-card__thumb"
          />
          <h3 className="clue-board-card__title">{title}</h3>
        </>
      ) : (
        <>
          <span className="clue-board-card__stamp">
            {entry.style ?? t("clueKindText")}
          </span>
          <h3 className="clue-board-card__title">{title}</h3>
          {excerpt ? (
            <p className="clue-board-card__excerpt">{excerpt}</p>
          ) : null}
        </>
      )}

      <div className="clue-board-card__footer">
        <button
          type="button"
          className="clue-board-card__action"
          aria-label={t("boardInspectLabel", { title })}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onInspect(entry);
          }}
        >
          {t("boardInspect")}
        </button>
        {canRemove ? (
          <button
            type="button"
            className="clue-board-card__action clue-board-card__action--danger"
            aria-label={t("removeBoardClueLabel", { title })}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onRemove(entry.clueId);
            }}
          >
            {t("boardUnpin")}
          </button>
        ) : null}
      </div>
    </article>
  );
}
