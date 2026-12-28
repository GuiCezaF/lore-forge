"use client";

import { useTranslations } from "next-intl";
import {
  normalizeHexInput,
  THREAD_LABEL_SWATCHES,
  THREAD_SWATCHES,
} from "./clue-board-helpers";

export function ClueBoardThreadPopover({
  labelDraft,
  threadColorDraft,
  labelColorDraft,
  onLabelChange,
  onThreadColorChange,
  onLabelColorChange,
  onSave,
  onCut,
  onClose,
}: {
  labelDraft: string;
  threadColorDraft: string;
  labelColorDraft: string;
  onLabelChange: (value: string) => void;
  onThreadColorChange: (value: string) => void;
  onLabelColorChange: (value: string) => void;
  onSave: () => Promise<void>;
  onCut: () => Promise<void>;
  onClose: () => void;
}) {
  const t = useTranslations("playSession");

  return (
    <aside
      aria-label={t("boardThreadPopoverTitle")}
      className="clue-board-popover space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-base font-semibold text-paper">
          {t("boardThreadPopoverTitle")}
        </h3>
        <button
          type="button"
          className="clue-board-btn min-h-9 px-2 py-1"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <label className="block space-y-1 text-xs text-muted">
        <span>{t("boardThreadLabelInput")}</span>
        <input
          type="text"
          maxLength={60}
          value={labelDraft}
          onChange={(event) => onLabelChange(event.target.value)}
          placeholder={t("boardThreadLabelPlaceholder")}
          className="w-full rounded-sm border border-rule bg-ink px-2.5 py-1.5 text-sm text-paper"
        />
      </label>

      <fieldset className="space-y-2">
        <legend className="font-mono text-[0.65rem] font-bold uppercase tracking-[0.1em] text-muted">
          {t("boardThreadPaletteLegend")}
        </legend>
        <div className="space-y-1">
          <span className="block text-[0.68rem] text-muted">
            {t("boardThreadColor")}
          </span>
          <div className="clue-board-swatches">
            {THREAD_SWATCHES.map((swatch) => {
              const selected = threadColorDraft.toLowerCase() === swatch.hex;
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  className={`clue-board-swatch ${selected ? "clue-board-swatch--selected" : ""}`.trim()}
                  style={{ backgroundColor: swatch.hex }}
                  aria-label={`${t("boardThreadColor")}: ${swatch.label}`}
                  aria-pressed={selected}
                  onClick={() => onThreadColorChange(swatch.hex)}
                />
              );
            })}
            <input
              type="color"
              aria-label={`${t("boardThreadColor")} (HEX)`}
              value={normalizeHexInput(threadColorDraft) ?? "#b91c1c"}
              onChange={(event) => onThreadColorChange(event.target.value)}
              className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
            />
          </div>
        </div>

        <div className="space-y-1">
          <span className="block text-[0.68rem] text-muted">
            {t("boardThreadLabelColor")}
          </span>
          <div className="clue-board-swatches">
            {THREAD_LABEL_SWATCHES.map((swatch) => {
              const selected = labelColorDraft.toLowerCase() === swatch.hex;
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  className={`clue-board-swatch ${selected ? "clue-board-swatch--selected" : ""}`.trim()}
                  style={{ backgroundColor: swatch.hex }}
                  aria-label={`${t("boardThreadLabelColor")}: ${swatch.label}`}
                  aria-pressed={selected}
                  onClick={() => onLabelColorChange(swatch.hex)}
                />
              );
            })}
            <input
              type="color"
              aria-label={`${t("boardThreadLabelColor")} (HEX)`}
              value={normalizeHexInput(labelColorDraft) ?? "#f5efe2"}
              onChange={(event) => onLabelColorChange(event.target.value)}
              className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
            />
          </div>
        </div>
      </fieldset>

      <div className="flex flex-wrap justify-between gap-2 pt-1">
        <button
          type="button"
          className="clue-board-btn clue-board-btn--danger"
          onClick={() => {
            void onCut();
          }}
        >
          {t("boardCutThread")}
        </button>
        <button
          type="button"
          className="clue-board-btn clue-board-btn--primary"
          onClick={() => {
            void onSave();
          }}
        >
          {t("boardSave")}
        </button>
      </div>
    </aside>
  );
}
