"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import { ClueDocument } from "./clue-document";
import type { ClueStyle } from "./clue-types";
import type { JSONContent } from "@tiptap/core";

type GrantedClue = {
  title: string;
  style: ClueStyle;
  content: JSONContent;
};

export function GrantedClueReader({
  characterId,
  clueId,
}: {
  characterId: string;
  clueId: string;
}) {
  const [clue, setClue] = useState<GrantedClue | null>(null);
  const [isUnavailable, setIsUnavailable] = useState(false);
  useEffect(() => {
    const load = async () => {
      const response = await apiFetch(
        `${getBrowserApiUrl()}/characters/${characterId}/inventory/clues/${clueId}`,
      );
      if (!response.ok) {
        setIsUnavailable(true);
        return;
      }
      setClue((await response.json()) as GrantedClue);
    };
    void load();
  }, [characterId, clueId]);
  if (isUnavailable)
    return (
      <p className="rounded border border-zinc-800 bg-zinc-950 p-5 text-sm text-zinc-400">
        Este conteúdo não está disponível.
      </p>
    );
  if (!clue) return <p className="text-sm text-zinc-500">Carregando pista…</p>;
  return (
    <ClueDocument
      title={clue.title}
      style={clue.style}
      content={clue.content}
    />
  );
}
