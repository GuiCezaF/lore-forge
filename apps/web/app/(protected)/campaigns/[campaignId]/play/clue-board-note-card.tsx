"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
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

const NOTE_AUTOSAVE_DEBOUNCE_MS = 250;
const NOTE_MAX_TEXT_LENGTH = 300;

type NoteDraft = {
  text: string;
  paperColor: string;
  textColor: string;
};

export function ClueBoardNoteCard({
  note,
  positionX,
  positionY,
  canEdit,
  isMenuOpen,
  isLinkingSource,
  isLinkTarget,
  isLinkingActive,
  startEditing,
  onClearStartEditing,
  onToggleMenu,
  onCloseMenu,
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
  isMenuOpen: boolean;
  isLinkingSource: boolean;
  isLinkTarget: boolean;
  isLinkingActive: boolean;
  startEditing: boolean;
  onClearStartEditing?: () => void;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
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
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<NoteDraft | null>(null);
  const lastCommittedRef = useRef<NoteDraft>({
    text: note.text,
    paperColor: note.paperColor,
    textColor: note.textColor,
  });
  const onUpdateRef = useRef(onUpdate);
  const onClearStartEditingRef = useRef(onClearStartEditing);

  const [localText, setLocalText] = useState<string | null>(null);
  const [localPaperColor, setLocalPaperColor] = useState<string | null>(null);
  const [localTextColor, setLocalTextColor] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [isAutosaving, setIsAutosaving] = useState(false);

  const activeText = localText ?? note.text;
  const activePaperColor = localPaperColor ?? note.paperColor;
  const activeTextColor = localTextColor ?? note.textColor;

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    onClearStartEditingRef.current = onClearStartEditing;
  }, [onClearStartEditing]);

  useEffect(() => {
    if (pendingDraftRef.current === null) {
      lastCommittedRef.current = {
        text: note.text,
        paperColor: note.paperColor,
        textColor: note.textColor,
      };
    }
  }, [note.text, note.paperColor, note.textColor]);

  function flushAutosave(): void {
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    const pending = pendingDraftRef.current;
    pendingDraftRef.current = null;
    if (!pending) {
      setIsAutosaving(false);
      return;
    }
    const patch: UpdateBoardNotePatch = {};
    const trimmed = pending.text.trim();
    const committed = lastCommittedRef.current;
    if (
      trimmed.length > 0 &&
      trimmed.length <= NOTE_MAX_TEXT_LENGTH &&
      trimmed !== committed.text
    ) {
      patch.text = trimmed;
    }
    const normalizedPaper = normalizeHexInput(pending.paperColor);
    if (normalizedPaper && normalizedPaper !== committed.paperColor) {
      patch.paperColor = normalizedPaper;
    }
    const normalizedText = normalizeHexInput(pending.textColor);
    if (normalizedText && normalizedText !== committed.textColor) {
      patch.textColor = normalizedText;
    }
    if (Object.keys(patch).length === 0) {
      setIsAutosaving(false);
      return;
    }
    lastCommittedRef.current = {
      text: patch.text ?? committed.text,
      paperColor: patch.paperColor ?? committed.paperColor,
      textColor: patch.textColor ?? committed.textColor,
    };
    void onUpdateRef.current(note.id, patch);
    setIsAutosaving(false);
  }

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      const pending = pendingDraftRef.current;
      pendingDraftRef.current = null;
      if (!pending) {
        return;
      }
      const patch: UpdateBoardNotePatch = {};
      const trimmed = pending.text.trim();
      const committed = lastCommittedRef.current;
      if (
        trimmed.length > 0 &&
        trimmed.length <= NOTE_MAX_TEXT_LENGTH &&
        trimmed !== committed.text
      ) {
        patch.text = trimmed;
      }
      const normalizedPaper = normalizeHexInput(pending.paperColor);
      if (normalizedPaper && normalizedPaper !== committed.paperColor) {
        patch.paperColor = normalizedPaper;
      }
      const normalizedText = normalizeHexInput(pending.textColor);
      if (normalizedText && normalizedText !== committed.textColor) {
        patch.textColor = normalizedText;
      }
      if (Object.keys(patch).length > 0) {
        void onUpdateRef.current(note.id, patch);
      }
    };
  }, [note.id]);

  useEffect(() => {
    if (!startEditing || !canEdit) {
      return;
    }
    textareaRef.current?.focus();
    textareaRef.current?.select();
    onClearStartEditingRef.current?.();
  }, [startEditing, canEdit]);

  function scheduleAutosave(next: NoteDraft): void {
    pendingDraftRef.current = next;
    setIsAutosaving(true);
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    autosaveTimerRef.current = window.setTimeout(() => {
      flushAutosave();
    }, NOTE_AUTOSAVE_DEBOUNCE_MS);
  }

  function handleTextChange(event: ChangeEvent<HTMLTextAreaElement>): void {
    const nextText = event.target.value;
    setLocalText(nextText);
    scheduleAutosave({
      text: nextText,
      paperColor: activePaperColor,
      textColor: activeTextColor,
    });
  }

  function handlePaperColorChange(hex: string): void {
    setLocalPaperColor(hex);
    scheduleAutosave({
      text: activeText,
      paperColor: hex,
      textColor: activeTextColor,
    });
  }

  function handleTextColorChange(hex: string): void {
    setLocalTextColor(hex);
    scheduleAutosave({
      text: activeText,
      paperColor: activePaperColor,
      textColor: hex,
    });
  }

  function handleTextBlur(): void {
    setIsFocused(false);
    const shouldClearLocalText = activeText.trim().length > 0;
    flushAutosave();
    if (shouldClearLocalText) {
      setLocalText(null);
    }
  }

  const authorLabel =
    note.authorRole === "gm" ? t("gmPresence") : note.authorName;

  const className = [
    "clue-board-note",
    isMenuOpen ? "clue-board-note--menu-open" : "",
    isFocused ? "clue-board-note--focused" : "",
    isLinkTarget ? "clue-board-card--link-target" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article
      className={className}
      draggable={false}
      style={{
        transform: `translate3d(${positionX}px, ${positionY}px, 0)${isFocused || isMenuOpen ? "" : " rotate(-1.2deg)"}`,
        backgroundColor: activePaperColor,
        color: activeTextColor,
      }}
      data-board-node={`note:${note.id}`}
      onPointerDown={(event) => {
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

      <div className="clue-board-note__header" data-note-drag-handle={note.id}>
        <span className="clue-board-note__drag-info">
          <span aria-hidden="true" className="clue-board-note__grip">
            ⋮⋮
          </span>
          <span className="clue-board-note__author">— {authorLabel}</span>
        </span>
        {canEdit ? (
          <button
            type="button"
            className="clue-board-note__menu-btn"
            aria-label={t("boardNoteOptionsLabel")}
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
            data-note-menu-trigger={note.id}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onToggleMenu();
            }}
          >
            ⋯
          </button>
        ) : null}
      </div>

      {canEdit ? (
        <>
          <label className="sr-only" htmlFor={`note-text-${note.id}`}>
            {t("boardNoteTextLabel")}
          </label>
          <textarea
            ref={textareaRef}
            id={`note-text-${note.id}`}
            className="clue-board-note__textarea"
            maxLength={NOTE_MAX_TEXT_LENGTH}
            value={activeText}
            placeholder={t("boardNotePlaceholder")}
            onPointerDown={(event) => event.stopPropagation()}
            onChange={handleTextChange}
            onFocus={() => setIsFocused(true)}
            onBlur={handleTextBlur}
          />
          {isFocused || isAutosaving ? (
            <p className="clue-board-note__status" aria-live="polite">
              {isAutosaving
                ? t("boardNoteAutosaving")
                : `${activeText.trim().length}/${NOTE_MAX_TEXT_LENGTH}`}
            </p>
          ) : null}
        </>
      ) : (
        <p className="clue-board-note__text">{note.text}</p>
      )}

      {canEdit && isMenuOpen ? (
        <div
          role="menu"
          aria-label={t("boardNoteOptionsLabel")}
          className="clue-board-note__menu"
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              onCloseMenu();
            }
          }}
        >
          <fieldset className="space-y-2">
            <legend className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.08em] text-[#cbbda6]">
              {t("boardNotePaletteLegend")}
            </legend>
            <div className="space-y-1">
              <span className="block text-[0.65rem] font-semibold text-[#f4eee2]">
                {t("boardPaperColor")}
              </span>
              <div className="clue-board-swatches">
                {NOTE_PAPER_SWATCHES.map((swatch) => {
                  const selected =
                    activePaperColor.toLowerCase() === swatch.hex;
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      className={`clue-board-swatch ${selected ? "clue-board-swatch--selected" : ""}`.trim()}
                      style={{ backgroundColor: swatch.hex }}
                      aria-label={`${t("boardPaperColor")}: ${swatch.label}`}
                      aria-pressed={selected}
                      onClick={() => handlePaperColorChange(swatch.hex)}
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
                  value={normalizeHexInput(activePaperColor) ?? "#f5e1a4"}
                  onChange={(event) =>
                    handlePaperColorChange(event.target.value)
                  }
                  className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-[0.65rem] font-semibold text-[#f4eee2]">
                {t("boardTextColor")}
              </span>
              <div className="clue-board-swatches">
                {NOTE_TEXT_SWATCHES.map((swatch) => {
                  const selected = activeTextColor.toLowerCase() === swatch.hex;
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      className={`clue-board-swatch ${selected ? "clue-board-swatch--selected" : ""}`.trim()}
                      style={{ backgroundColor: swatch.hex }}
                      aria-label={`${t("boardTextColor")}: ${swatch.label}`}
                      aria-pressed={selected}
                      onClick={() => handleTextColorChange(swatch.hex)}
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
                  value={normalizeHexInput(activeTextColor) ?? "#1f1915"}
                  onChange={(event) =>
                    handleTextColorChange(event.target.value)
                  }
                  className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                />
              </div>
            </div>
          </fieldset>

          <div className="border-t border-[#766758]/50 pt-2">
            <button
              type="button"
              role="menuitem"
              className="clue-board-btn clue-board-btn--danger min-h-9 w-full justify-center"
              aria-label={t("boardDeleteNoteLabel")}
              onClick={() => {
                onCloseMenu();
                void onDelete(note.id);
              }}
            >
              {t("boardDelete")}
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
