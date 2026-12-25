"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { JSONContent } from "@tiptap/core";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import { ClueDocument } from "./clue-document";
import { ClueImagePreview } from "./clue-image-preview";
import { emptyClueContent, type ClueStyle } from "./clue-types";

type GrantedClue = {
  id?: string;
  kind?: "text" | "image";
  title: string | null;
  style?: ClueStyle | null;
  content?: JSONContent | null;
  altText?: string | null;
  transcription?: string | null;
};

export function GrantedClueReader({
  characterId,
  clueId,
}: {
  characterId: string;
  clueId: string;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [clue, setClue] = useState<GrantedClue | null>(null);
  const [isUnavailable, setIsUnavailable] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    async function loadClue(): Promise<void> {
      try {
        const response = await apiFetch(
          `${getBrowserApiUrl()}/characters/${characterId}/inventory/clues/${clueId}`,
        );
        if (isCancelled) {
          return;
        }
        if (!response.ok) {
          setIsUnavailable(true);
          return;
        }
        const loaded = (await response.json()) as GrantedClue;
        if (!isCancelled) {
          setClue(loaded);
          setIsDialogOpen(true);
        }
      } catch {
        if (!isCancelled) {
          setIsUnavailable(true);
        }
      }
    }
    void loadClue();
    return () => {
      isCancelled = true;
    };
  }, [characterId, clueId]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !clue) {
      return;
    }
    if (isDialogOpen) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
      return;
    }
    if (dialog.open) {
      dialog.close();
    }
  }, [clue, isDialogOpen]);

  if (isUnavailable) {
    return (
      <p className="rounded border border-zinc-800 bg-zinc-950 p-5 text-sm text-zinc-400">
        Este conteúdo não está disponível.
      </p>
    );
  }

  if (!clue) {
    return <p className="text-sm text-zinc-500">Carregando pista…</p>;
  }

  const kind = clue.kind ?? "text";
  const title = clue.title ?? "Pista";

  return (
    <div className="space-y-4">
      {!isDialogOpen ? (
        <button
          type="button"
          className="rounded-sm border border-rule bg-blood-deep px-4 py-2 text-sm font-semibold text-paper"
          onClick={() => setIsDialogOpen(true)}
        >
          Abrir pista
        </button>
      ) : null}

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="play-clue-dialog"
        onCancel={(event) => {
          event.preventDefault();
          setIsDialogOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            setIsDialogOpen(false);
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
              onClick={() => setIsDialogOpen(false)}
            >
              Fechar
            </button>
          </div>
          {kind === "image" ? (
            <ClueImagePreview
              altText={clue.altText ?? title}
              imageUrl={`${getBrowserApiUrl()}/characters/${characterId}/inventory/clues/${clue.id ?? clueId}/image`}
              title={clue.title}
              transcription={clue.transcription ?? null}
            />
          ) : (
            <ClueDocument
              title={clue.title}
              style={clue.style ?? "plain-document"}
              content={clue.content ?? emptyClueContent}
            />
          )}
        </div>
      </dialog>
    </div>
  );
}
