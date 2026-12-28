"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { textareaClassName } from "@/app/components/app-ui";
import type { PlayStatePatch } from "./play-workspace-types";

const GM_NOTES_AUTOSAVE_DEBOUNCE_MS = 250;
const GM_NOTES_MAX_LENGTH = 4000;

export function PlayGmNotesEditor({
  characterId,
  gmNotes,
  onUpdateState,
}: {
  characterId: string;
  gmNotes: string | null;
  onUpdateState: (characterId: string, patch: PlayStatePatch) => Promise<void>;
}) {
  const t = useTranslations("playSession");
  const textareaId = useId();
  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<string | null>(null);
  const committedRef = useRef<string | null>(gmNotes);
  const onUpdateRef = useRef(onUpdateState);

  const [localValue, setLocalValue] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const value = localValue ?? gmNotes ?? "";

  useEffect(() => {
    onUpdateRef.current = onUpdateState;
  }, [onUpdateState]);

  useEffect(() => {
    if (pendingRef.current === null) {
      committedRef.current = gmNotes;
    }
  }, [gmNotes]);

  function resolveNextGmNotes(pending: string): string | null {
    return pending === "" ? null : pending;
  }

  function flushAutosave(): void {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending === null) {
      setIsSaving(false);
      return;
    }
    setIsSaving(false);
    const nextValue = resolveNextGmNotes(pending);
    if (nextValue === committedRef.current) {
      return;
    }
    committedRef.current = nextValue;
    void onUpdateRef.current(characterId, { gmNotes: nextValue });
  }

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending === null) {
        return;
      }
      const nextValue = resolveNextGmNotes(pending);
      if (nextValue === committedRef.current) {
        return;
      }
      committedRef.current = nextValue;
      void onUpdateRef.current(characterId, { gmNotes: nextValue });
    };
  }, [characterId]);

  function scheduleAutosave(nextValue: string): void {
    pendingRef.current = nextValue;
    setIsSaving(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      flushAutosave();
    }, GM_NOTES_AUTOSAVE_DEBOUNCE_MS);
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>): void {
    setLocalValue(event.target.value);
    scheduleAutosave(event.target.value);
  }

  function handleBlur(): void {
    flushAutosave();
  }

  return (
    <section className="space-y-2" data-gm-notes-editor="true">
      <label
        htmlFor={textareaId}
        className="block font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted"
      >
        {t("gmPrivateNotes")}
      </label>
      <textarea
        id={textareaId}
        aria-label={t("gmPrivateNotes")}
        className={`${textareaClassName} play-gm-notes__textarea`}
        maxLength={GM_NOTES_MAX_LENGTH}
        value={value}
        onChange={handleChange}
        onBlur={handleBlur}
      />
      <div className="flex items-center justify-between gap-2 text-[0.65rem] text-muted">
        <span aria-live="polite" className="play-gm-notes__status">
          {isSaving ? t("gmNotesSaving") : ""}
        </span>
        <span aria-hidden="true" className="font-mono">
          {value.length}/{GM_NOTES_MAX_LENGTH}
        </span>
      </div>
    </section>
  );
}
