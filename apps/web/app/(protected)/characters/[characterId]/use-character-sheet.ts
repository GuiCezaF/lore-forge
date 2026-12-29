"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { CampaignInventory } from "@/app/components/campaign-inventory-panel";
import { useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import {
  CAMPAIGN_STATE_POLL_INTERVAL_MS,
  getDraftPayload,
  type Character,
  type CharacterTabKey,
  type Conflict,
  type EditDraft,
  type PlayState,
  type RulesCatalog,
  type SaveStatus,
} from "./character-sheet-types";

export function useCharacterSheet(id: string) {
  const router = useRouter();
  const t = useTranslations("characters");
  const apiUrl = getBrowserApiUrl();
  const [character, setCharacter] = useState<Character | null>(null);
  const [playState, setPlayState] = useState<PlayState | null>(null);
  const [inventory, setInventory] = useState<CampaignInventory | null>(null);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [rules, setRules] = useState<RulesCatalog | null>(null);
  const [tab, setTab] = useState<CharacterTabKey>("sheet");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState("");
  const saveChain = useRef(Promise.resolve());
  const playStateSaveChain = useRef(Promise.resolve());
  const playStateVersion = useRef(0);
  const saveTimer = useRef<number | null>(null);
  const draftRef = useRef<EditDraft | null>(null);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(
    () => () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    },
    [],
  );

  const load = useCallback(async () => {
    const response = await apiFetch(`${apiUrl}/characters/${id}`);
    if (!response.ok) {
      setError(t("unavailable"));
      return;
    }
    const sheet = (await response.json()) as Character;
    setCharacter(sheet);
    if (sheet.campaignId) {
      const stateResponse = await apiFetch(
        `${apiUrl}/characters/${id}/play-state`,
      );
      if (stateResponse.ok) {
        setPlayState((await stateResponse.json()) as PlayState);
      }
    } else {
      setPlayState(null);
    }
    if (sheet.kind === "pc") {
      const inventoryResponse = await apiFetch(
        `${apiUrl}/characters/${id}/inventory`,
      );
      if (inventoryResponse.ok) {
        setInventory((await inventoryResponse.json()) as CampaignInventory);
      } else if ([401, 403, 404].includes(inventoryResponse.status)) {
        setInventory(null);
      }
    } else {
      setInventory(null);
    }
  }, [apiUrl, id, t]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void load());
    return () => window.clearTimeout(timeout);
  }, [load]);

  useEffect(() => {
    const revalidate = () => void load();
    window.addEventListener("focus", revalidate);
    return () => window.removeEventListener("focus", revalidate);
  }, [load]);

  useEffect(() => {
    if ((draft || character?.permissions.canManageRituals) && !rules) {
      void apiFetch(`${apiUrl}/characters/ruleset`).then(async (response) => {
        if (response.ok) setRules((await response.json()) as RulesCatalog);
      });
    }
  }, [apiUrl, character?.permissions.canManageRituals, draft, rules]);

  useEffect(() => {
    if (
      !character?.campaignId ||
      !character.permissions.canViewCampaignState ||
      character.permissions.canEditPlayState ||
      character.status !== "active"
    ) {
      return;
    }
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    const interval = window.setInterval(
      refresh,
      CAMPAIGN_STATE_POLL_INTERVAL_MS,
    );
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [
    character?.campaignId,
    character?.permissions.canEditPlayState,
    character?.permissions.canViewCampaignState,
    character?.status,
    load,
  ]);

  function queueSave(nextDraft: EditDraft) {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    setSaveStatus("saving");
    saveTimer.current = window.setTimeout(() => {
      void saveDraft(nextDraft);
    }, 500);
  }

  async function saveDraft(snapshot = draftRef.current): Promise<boolean> {
    if (!snapshot) return true;
    if (saveTimer.current) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const payload = getDraftPayload(snapshot);
    const request = async () => {
      const response = await apiFetch(`${apiUrl}/characters/${id}/edit-draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setSaveStatus("error");
        setError(t("validation"));
        return false;
      }
      const saved = (await response.json()) as EditDraft;
      setDraft((current) =>
        current?.updatedAt === snapshot.updatedAt ? saved : current,
      );
      setSaveStatus("saved");
      return true;
    };
    const chained = saveChain.current.then(request, request);
    saveChain.current = chained.then(
      () => undefined,
      () => undefined,
    );
    return chained;
  }

  function updateDraft(update: (current: EditDraft) => EditDraft) {
    setDraft((current) => {
      if (!current) return current;
      const next = { ...update(current), updatedAt: current.updatedAt };
      queueSave(next);
      return next;
    });
  }

  async function startEditing() {
    setError("");
    const response = await apiFetch(`${apiUrl}/characters/${id}/edit-draft`, {
      method: "POST",
    });
    if (!response.ok) {
      setError(t("validation"));
      return;
    }
    setDraft((await response.json()) as EditDraft);
    setSaveStatus("saved");
    setTab("sheet");
  }

  async function cancelEditing() {
    const didSave = await saveDraft();
    if (didSave) setDraft(null);
  }

  async function discardEditing() {
    const response = await apiFetch(`${apiUrl}/characters/${id}/edit-draft`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setError(t("validation"));
      return;
    }
    setDraft(null);
    setSaveStatus("idle");
    await load();
  }

  async function publish() {
    if (!draft || draft.conflicts.length) return;
    if (!(await saveDraft())) return;
    const response = await apiFetch(
      `${apiUrl}/characters/${id}/edit-draft/publish`,
      { method: "POST" },
    );
    if (response.ok) {
      setDraft(null);
      setSaveStatus("idle");
      await load();
      return;
    }
    if (response.status === 422) {
      const body = (await response.json()) as { conflicts?: Conflict[] };
      setDraft((current) =>
        current
          ? { ...current, conflicts: body.conflicts ?? current.conflicts }
          : current,
      );
    }
    setError(t("validation"));
  }

  async function uploadPortrait(file: File) {
    const form = new FormData();
    form.append("file", file);
    const response = await apiFetch(`${apiUrl}/media`, {
      method: "POST",
      body: form,
    });
    if (!response.ok) {
      setError(t("uploadFailed"));
      return;
    }
    const asset = (await response.json()) as { id: string };
    updateDraft((current) => ({ ...current, imageAssetId: asset.id }));
  }

  function removePortrait() {
    updateDraft((current) => ({ ...current, imageAssetId: null }));
  }

  function queuePlayStateUpdate(patch: Record<string, string | number>) {
    const version = ++playStateVersion.current;
    const snapshot = playState;
    if (!snapshot) return;
    setPlayState({ ...snapshot, ...patch });
    const request = async () => {
      const response = await apiFetch(`${apiUrl}/characters/${id}/play-state`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!response.ok) {
        setError(t("ownerState"));
        await load();
        return;
      }
      const canonical = (await response.json()) as PlayState;
      if (playStateVersion.current === version) setPlayState(canonical);
    };
    const chained = playStateSaveChain.current.then(request, request);
    playStateSaveChain.current = chained.then(
      () => undefined,
      () => undefined,
    );
  }

  async function putRitual(ritualSlug: string, rank: number) {
    const response = await apiFetch(
      `${apiUrl}/characters/${id}/rituals/${encodeURIComponent(ritualSlug)}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rank }),
      },
    );
    if (!response.ok) setError(t("ownerState"));
    else await load();
  }

  async function removeRitual(ritualSlug: string) {
    const response = await apiFetch(
      `${apiUrl}/characters/${id}/rituals/${encodeURIComponent(ritualSlug)}`,
      { method: "DELETE" },
    );
    if (!response.ok) setError(t("ownerState"));
    else await load();
  }

  async function reloadInventory() {
    const response = await apiFetch(`${apiUrl}/characters/${id}/inventory`);
    if (response.ok) setInventory((await response.json()) as CampaignInventory);
    else if ([401, 403, 404].includes(response.status)) setInventory(null);
  }

  async function copy() {
    const response = await apiFetch(`${apiUrl}/characters/${id}/copy`, {
      method: "POST",
    });
    if (response.ok) router.push("/characters");
    else setError(t("ownerCopy"));
  }

  async function archive() {
    if (!window.confirm(t("archiveConfirm"))) return;
    const response = await apiFetch(`${apiUrl}/characters/${id}/archive`, {
      method: "POST",
    });
    if (response.ok) void load();
    else setError(t("ownerArchive"));
  }

  return {
    apiUrl,
    character,
    playState,
    inventory,
    draft,
    rules,
    tab,
    setTab,
    saveStatus,
    error,
    startEditing,
    cancelEditing,
    discardEditing,
    publish,
    updateDraft,
    uploadPortrait,
    removePortrait,
    queuePlayStateUpdate,
    putRitual,
    removeRitual,
    reloadInventory,
    copy,
    archive,
  };
}
