"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  HazardBanner,
  PageBackLink,
  pageClassName,
} from "@/app/components/app-ui";
import { NpcSheetEditor } from "@/app/components/npc-template-editor";
import type {
  RawNpcCharacterResponse,
  RawNpcStatBlockResponse,
} from "@/app/components/npc-editor-types";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";

export function NpcRemoteLoader({
  characterId,
  mode,
}: {
  characterId: string;
  mode: "template" | "campaign";
}) {
  const t = useTranslations("npc");
  const [data, setData] = useState<RawNpcCharacterResponse | null>(null);
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!characterId) return;
    let isCancelled = false;
    const apiUrl = getBrowserApiUrl();

    async function load() {
      setIsLoading(true);
      setHasError(false);
      try {
        const [characterRes, statBlockRes] = await Promise.all([
          apiFetch(`${apiUrl}/characters/${characterId}`),
          apiFetch(`${apiUrl}/characters/${characterId}/npc-stat-block`),
        ]);
        if (isCancelled) return;
        if (!characterRes.ok) {
          setHasError(true);
          return;
        }
        const character =
          (await characterRes.json()) as RawNpcCharacterResponse;
        if (statBlockRes.ok) {
          character.npcStatBlock =
            (await statBlockRes.json()) as RawNpcStatBlockResponse;
        }
        if (!isCancelled) {
          setData(character);
        }
      } catch {
        if (!isCancelled) {
          setHasError(true);
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void load();
    return () => {
      isCancelled = true;
    };
  }, [characterId]);

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-64 flex-col items-center justify-center gap-3 font-mono text-xs uppercase tracking-widest text-muted"
      >
        <div className="lf-spinner h-6 w-6" aria-hidden="true" />
        <span>{t("loading")}</span>
      </div>
    );
  }

  if (hasError || !data) {
    return (
      <main className={`${pageClassName} mx-auto w-full max-w-4xl`}>
        <PageBackLink
          href={
            mode === "campaign" ? `/characters/${characterId}` : "/mestre/npcs"
          }
        >
          {mode === "campaign" ? t("backToCampaign") : t("backToLibrary")}
        </PageBackLink>
        <HazardBanner tone="error" role="alert">
          {t("loadOneFailed")}
        </HazardBanner>
      </main>
    );
  }

  return mode === "campaign" ? (
    <NpcSheetEditor npcId={characterId} initialValues={data} />
  ) : (
    <NpcSheetEditor templateId={characterId} initialValues={data} />
  );
}
