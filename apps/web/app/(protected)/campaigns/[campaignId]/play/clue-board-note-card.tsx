"use client";

import { useState, type PointerEvent as ReactPointerEvent } from "react";
import { useTranslations } from "next-intl";
import {
  NOTE_PAPER_SWATCHES,
  NOTE_TEXT_SWATCHES,
  normalizeHexInput,
} from "./clue-board-helpers";
import type {
  BoardNodeRef,
  ClueBoardNote,
  UpdateBoardNotePatch,
} from "./play-workspace-types";

export function ClueBoardNoteCard({
  note,
  positionX,
  positionY,
  canEdit,
  isLinkingSource,
  isLinkTarget,
  isLinkingActive,
  startEditing,
  onClearStartEditing,
  onPinPointerDown,
  onPinClick,
  onCardPointerDown,
  onCardClickForLink,
  onUpdate,
  onDelete,
}: {
  note: ClueBoardNote;
  positionX: number;
  positionY: number;
  canEdit: boolean;
  isLinkingSource: boolean;
  isLinkTarget: boolean;
  isLinkingActive: boolean;
  startEditing: boolean;
  onClearStartEditing?: () => void;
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
  onUpdate: (noteId: string, patch: UpdateBoardNotePatch) => Promise<void>;
  onDelete: (noteId: string) => Promise<void>;
}) {
  const t = useTranslations("playSession");
  const nodeRef: BoardNodeRef = { kind: "note", id: note.id };
  const [isEditing, setIsEditing] = useState(startEditing);
  const [textDraft, setTextDraft] = useState(note.text);
  const [paperColorDraft, setPaperColorDraft] = useState(note.paperColor);
  const [textColorDraft, setTextColorDraft] = useState(note.textColor);
  const [isSaving, setIsSaving] = useState(false);

  const effectiveEditing = isEditing || startEditing;
  const authorLabel =
    note.authorRole === "gm" ? t("gmPresence") : note.authorName;

  async function handleSave(): Promise<void> {
    const trimmed = textDraft.trim();
    if (!trimmed || trimmed.length > 300 || isSaving) {
      return;
    }
    setIsSaving(true);
    try {
      await onUpdate(note.id, {
        text: trimmed,
        paperColor: normalizeHexInput(paperColorDraft) ?? note.paperColor,
        textColor: normalizeHexInput(textColorDraft) ?? note.textColor,
      });
      setIsEditing(false);
      onClearStartEditing?.();
    } finally {
      setIsSaving(false);
    }
  }

  function handleCancel(): void {
    setTextDraft(note.text);
    setPaperColorDraft(note.paperColor);
    setTextColorDraft(note.textColor);
    setIsEditing(false);
    onClearStartEditing?.();
  }

  const className = [
    "clue-board-note",
    effectiveEditing ? "clue-board-note--editing" : "",
    isLinkTarget ? "clue-board-card--link-target" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article
      className={className}
      style={{
        transform: `translate3d(${positionX}px, ${positionY}px, 0)${effectiveEditing ? "" : " rotate(-1.2deg)"}`,
        backgroundColor: effectiveEditing ? paperColorDraft : note.paperColor,
        color: effectiveEditing ? textColorDraft : note.textColor,
      }}
      data-board-node={`note:${note.id}`}
      onPointerDown={(event) => {
        if (effectiveEditing) {
          event.stopPropagation();
          return;
        }
        if (isLinkingActive && !isLinkingSource) {
          event.stopPropagation();
          onCardClickForLink(nodeRef);
          return;
        }
        onCardPointerDown(event, nodeRef, positionX, positionY);
      }}
    >
      <button
        type="button"
        className={`clue-board-pin ${isLinkingSource ? "clue-board-pin--active" : ""}`.trim()}
        aria-label={t("boardPinLinkNoteLabel", { author: authorLabel })}
        aria-pressed={isLinkingSource}
        data-pin-node={`note:${note.id}`}
        onPointerDown={(event) => {
          event.stopPropagation();
          onPinPointerDown(event, nodeRef);
        }}
        onClick={(event) => {
          event.stopPropagation();
          onPinClick(nodeRef);
        }}
      />

      {effectiveEditing ? (
        <div
          className="space-y-2"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <label className="sr-only" htmlFor={`note-text-${note.id}`}>
            {t("boardNoteTextLabel")}
          </label>
          <textarea
            id={`note-text-${note.id}`}
            className="clue-board-note__textarea"
            maxLength={300}
            value={textDraft}
            autoFocus
            onChange={(event) => setTextDraft(event.target.value)}
          />
          <p className="font-mono text-[0.62rem] opacity-75">
            {textDraft.trim().length}/300
          </p>

          <fieldset className="space-y-1.5">
            <legend className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.08em]">
              {t("boardNotePaletteLegend")}
            </legend>
            <div className="space-y-1">
              <span className="block text-[0.65rem] font-semibold">
                {t("boardPaperColor")}
              </span>
              <div className="clue-board-swatches">
                {NOTE_PAPER_SWATCHES.map((swatch) => {
                  const selected = paperColorDraft.toLowerCase() === swatch.hex;
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      className={`clue-board-swatch ${selected ? "clue-board-swatch--selected" : ""}`.trim()}
                      style={{ backgroundColor: swatch.hex }}
                      aria-label={`${t("boardPaperColor")}: ${swatch.label}`}
                      aria-pressed={selected}
                      onClick={() => setPaperColorDraft(swatch.hex)}
                    >
                      {selected ? (
                        <span
                          aria-hidden="true"
                          className="text-[0.65rem] font-bold text-[#eab308]"
                        >
                          ✓
                        </span>
                      ) : null}
                    </button>
                  );
                })}
                <input
                  type="color"
                  aria-label={`${t("boardPaperColor")} (HEX)`}
                  value={normalizeHexInput(paperColorDraft) ?? "#f5e1a4"}
                  onChange={(event) => setPaperColorDraft(event.target.value)}
                  className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-[0.65rem] font-semibold">
                {t("boardTextColor")}
              </span>
              <div className="clue-board-swatches">
                {NOTE_TEXT_SWATCHES.map((swatch) => {
                  const selected = textColorDraft.toLowerCase() === swatch.hex;
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      className={`clue-board-swatch ${selected ? "clue-board-swatch--selected" : ""}`.trim()}
                      style={{ backgroundColor: swatch.hex }}
                      aria-label={`${t("boardTextColor")}: ${swatch.label}`}
                      aria-pressed={selected}
                      onClick={() => setTextColorDraft(swatch.hex)}
                    >
                      {selected ? (
                        <span
                          aria-hidden="true"
                          className="text-[0.65rem] font-bold text-[#eab308]"
                        >
                          ✓
                        </span>
                      ) : null}
                    </button>
                  );
                })}
                <input
                  type="color"
                  aria-label={`${t("boardTextColor")} (HEX)`}
                  value={normalizeHexInput(textColorDraft) ?? "#1f1915"}
                  onChange={(event) => setTextColorDraft(event.target.value)}
                  className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                />
              </div>
            </div>
          </fieldset>

          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              className="clue-board-card__action"
              disabled={!textDraft.trim() || isSaving}
              onClick={() => {
                void handleSave();
              }}
            >
              {t("boardSave")}
            </button>
            <button
              type="button"
              className="clue-board-card__action"
              onClick={handleCancel}
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="clue-board-note__text">{note.text}</p>
          <p className="clue-board-note__author">— {authorLabel}</p>
          {canEdit ? (
            <div className="clue-board-card__footer">
              <button
                type="button"
                className="clue-board-card__action"
                aria-label={t("boardEditNoteLabel")}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  setTextDraft(note.text);
                  setPaperColorDraft(note.paperColor);
                  setTextColorDraft(note.textColor);
                  setIsEditing(true);
                }}
              >
                {t("boardEdit")}
              </button>
              <button
                type="button"
                className="clue-board-card__action clue-board-card__action--danger"
                aria-label={t("boardDeleteNoteLabel")}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  void onDelete(note.id);
                }}
              >
                {t("boardDelete")}
              </button>
            </div>
          ) : null}
        </>
      )}
    </article>
  );
}
