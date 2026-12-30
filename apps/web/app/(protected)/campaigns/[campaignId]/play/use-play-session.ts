"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import {
  createPlaySessionSocket,
  type CampaignRitual,
  type CampaignStateUpdatedEvent,
  type ClueAlertEvent,
  type Encounter,
  type FeedEntry,
  type PlaySessionErrorEvent,
  type PlaySessionSummary,
  type PlayState,
  type PresenceEvent,
  type SessionRevokedEvent,
} from "@/lib/play-session-socket";
import {
  collectSheetCandidates,
  EMPTY_CLUE_BOARD_SNAPSHOT,
  mergeFeedEntries,
  type ClearBoardScope,
  type ClueBoardConnection,
  type ClueBoardEntry,
  type ClueBoardNote,
  type ClueBoardSnapshot,
  type ClueDialogTarget,
  type CreateBoardConnectionInput,
  type CreateBoardNoteInput,
  type EncounterCombatantDraft,
  type EncounterCombatantPatch,
  type FeedCommandInput,
  type GmClueSummary,
  type MonsterOption,
  type PlayCampaign,
  type PlayCharacter,
  type PlayFeedPayload,
  type PlayInventory,
  type PlayRulesCatalog,
  type PlayStatePatch,
  type SessionListPayload,
  type SheetCandidate,
  type SheetRollInput,
  type UpdateBoardConnectionPatch,
  type UpdateBoardNotePatch,
} from "./play-workspace-types";

export type ConnectionStatus =
  "connecting" | "connected" | "reconnecting" | "revoked";

export type PlayLoadError = "notFound" | "unauthorized" | "loadFailed" | null;

type ErrorBody = {
  message?: string | string[];
};

type MeResponse = {
  id: string;
};

async function readApiMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const body = (await response.json()) as ErrorBody;
    if (Array.isArray(body.message)) {
      const joined = body.message.filter(Boolean).join(" ");
      if (joined) {
        return joined;
      }
    }
    if (typeof body.message === "string" && body.message.trim()) {
      return body.message;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function usePlaySession(campaignId: string) {
  const t = useTranslations("playSession");
  const apiUrl = getBrowserApiUrl();

  const [campaign, setCampaign] = useState<PlayCampaign | null>(null);
  const [session, setSessionState] = useState<PlaySessionSummary | null>(null);
  const [feed, setFeed] = useState<FeedEntry[]>([]);
  const [nextBeforeSequence, setNextBeforeSequence] = useState<number | null>(
    null,
  );
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [encounter, setEncounter] = useState<Encounter | null>(null);
  const [clueBoard, setClueBoard] = useState<ClueBoardSnapshot>(
    EMPTY_CLUE_BOARD_SNAPSHOT,
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isBoardOpen, setIsBoardOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") {
      return false;
    }
    return (
      new URLSearchParams(window.location.search).get("tab") === "clue-board"
    );
  });
  const [hasUnreadBoardUpdates, setHasUnreadBoardUpdates] = useState(false);
  const [playStates, setPlayStates] = useState<Record<string, PlayState>>({});
  const lastPrestigeByCharacterRef = useRef<Record<string, number>>({});
  const [inventories, setInventories] = useState<Record<string, PlayInventory>>(
    {},
  );
  const [characters, setCharacters] = useState<Record<string, PlayCharacter>>(
    {},
  );
  const [rules, setRules] = useState<PlayRulesCatalog | null>(null);
  const [monsters, setMonsters] = useState<MonsterOption[]>([]);
  const [gmClues, setGmClues] = useState<GmClueSummary[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("connecting");
  const [isRevoked, setIsRevoked] = useState(false);
  const [loadError, setLoadError] = useState<PlayLoadError>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionActionError, setSessionActionError] = useState<string | null>(
    null,
  );
  const [feedError, setFeedError] = useState<string | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [encounterError, setEncounterError] = useState<string | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [deliverNotice, setDeliverNotice] = useState<string | null>(null);
  const [clueAlert, setClueAlert] = useState<ClueAlertEvent | null>(null);
  const [clueReclaimed, setClueReclaimed] = useState<ClueAlertEvent | null>(
    null,
  );
  const [activeClue, setActiveClue] = useState<ClueDialogTarget | null>(null);
  const [sheetCandidates, setSheetCandidates] = useState<SheetCandidate[]>([]);
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(
    null,
  );
  const [animatedRoll, setAnimatedRoll] = useState<FeedEntry | null>(null);

  const campaignRef = useRef<PlayCampaign | null>(null);
  const sessionRef = useRef<PlaySessionSummary | null>(null);
  const selectedCharacterIdRef = useRef<string | null>(null);
  const loadedCharacterIdsRef = useRef<Set<string>>(new Set());
  const loadingCharacterIdsRef = useRef<Set<string>>(new Set());
  const isRevokedRef = useRef(false);
  const seenRollIdsRef = useRef<Set<string>>(new Set());
  const currentUserIdRef = useRef<string | null>(null);
  const isBoardOpenRef = useRef(isBoardOpen);

  const announceRollIfNew = useCallback((entry: FeedEntry): void => {
    if (entry.kind !== "dice-roll" || !entry.roll) {
      return;
    }
    if (seenRollIdsRef.current.has(entry.id)) {
      return;
    }
    seenRollIdsRef.current.add(entry.id);
    setAnimatedRoll(entry);
  }, []);

  const refreshPlayState = useCallback(
    async (characterId: string): Promise<void> => {
      const response = await apiFetch(
        `${apiUrl}/characters/${characterId}/play-state`,
      );
      if (!response.ok) {
        return;
      }
      const state = (await response.json()) as PlayState;
      if (typeof state.prestigePoints === "number") {
        lastPrestigeByCharacterRef.current[characterId] = state.prestigePoints;
      }
      setPlayStates((previous) => ({ ...previous, [characterId]: state }));
    },
    [apiUrl],
  );

  const refreshInventory = useCallback(
    async (characterId: string): Promise<void> => {
      const response = await apiFetch(
        `${apiUrl}/characters/${characterId}/inventory`,
      );
      if (!response.ok) {
        return;
      }
      const inventory = (await response.json()) as PlayInventory;
      setInventories((previous) => ({
        ...previous,
        [characterId]: inventory,
      }));
    },
    [apiUrl],
  );

  const loadBoard = useCallback(async (): Promise<void> => {
    const response = await apiFetch(
      `${apiUrl}/campaigns/${campaignId}/clue-board`,
    );
    if (!response.ok) {
      return;
    }
    const snapshot = (await response.json()) as ClueBoardSnapshot;
    setClueBoard(snapshot);
  }, [apiUrl, campaignId]);

  const loadFeed = useCallback(
    async (sessionId: string): Promise<void> => {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaignId}/play-sessions/${sessionId}/feed`,
      );
      if (!response.ok) {
        return;
      }
      const page = (await response.json()) as PlayFeedPayload;
      for (const item of page.items) {
        seenRollIdsRef.current.add(item.id);
      }
      setFeed((current) => mergeFeedEntries(current, page.items));
      setNextBeforeSequence((current) => {
        if (current !== null) {
          return current;
        }
        return page.nextBeforeSequence ?? null;
      });
    },
    [apiUrl, campaignId],
  );

  const loadEncounter = useCallback(
    async (sessionId: string): Promise<void> => {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaignId}/play-sessions/${sessionId}/encounter`,
      );
      if (!response.ok) {
        return;
      }
      const nextEncounter = (await response.json()) as Encounter | null;
      setEncounter(nextEncounter);
    },
    [apiUrl, campaignId],
  );

  const ensureCharacterData = useCallback(
    async (characterId: string): Promise<void> => {
      if (loadingCharacterIdsRef.current.has(characterId)) {
        return;
      }
      loadingCharacterIdsRef.current.add(characterId);
      try {
        const response = await apiFetch(`${apiUrl}/characters/${characterId}`);
        if (!response.ok) {
          return;
        }
        const character = (await response.json()) as PlayCharacter;
        setCharacters((previous) => ({
          ...previous,
          [characterId]: character,
        }));
        loadedCharacterIdsRef.current.add(characterId);
        await Promise.all([
          refreshPlayState(characterId),
          refreshInventory(characterId),
        ]);
      } finally {
        loadingCharacterIdsRef.current.delete(characterId);
      }
    },
    [apiUrl, refreshPlayState, refreshInventory],
  );

  const resyncWorkspace = useCallback(async (): Promise<void> => {
    let resolvedSession = sessionRef.current;
    const activeResponse = await apiFetch(
      `${apiUrl}/campaigns/${campaignId}/play-sessions/active`,
    );
    if (activeResponse.ok) {
      const activeSession =
        (await activeResponse.json()) as PlaySessionSummary | null;
      if (activeSession) {
        resolvedSession = activeSession;
        sessionRef.current = activeSession;
        setSessionState(activeSession);
      } else {
        const listResponse = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/play-sessions?limit=1`,
        );
        if (listResponse.ok) {
          const payload = (await listResponse.json()) as SessionListPayload;
          const latestSession = payload.items[0] ?? null;
          resolvedSession = latestSession;
          sessionRef.current = latestSession;
          setSessionState(latestSession);
        }
      }
    }

    const tasks: Array<Promise<unknown>> = [loadBoard()];

    if (resolvedSession) {
      tasks.push(
        loadFeed(resolvedSession.id),
        loadEncounter(resolvedSession.id),
      );
    }

    const characterIds = new Set(loadedCharacterIdsRef.current);
    if (selectedCharacterIdRef.current) {
      characterIds.add(selectedCharacterIdRef.current);
    }
    for (const characterId of characterIds) {
      tasks.push(refreshPlayState(characterId), refreshInventory(characterId));
    }

    await Promise.all(tasks);
  }, [
    apiUrl,
    campaignId,
    loadBoard,
    loadEncounter,
    loadFeed,
    refreshInventory,
    refreshPlayState,
  ]);

  useEffect(() => {
    let isCancelled = false;

    async function hydrate(): Promise<void> {
      isRevokedRef.current = false;
      setIsRevoked(false);
      setConnectionStatus("connecting");
      setCampaign(null);
      campaignRef.current = null;
      sessionRef.current = null;
      setSessionState(null);
      setFeed([]);
      setNextBeforeSequence(null);
      setEncounter(null);
      setClueBoard(EMPTY_CLUE_BOARD_SNAPSHOT);
      setHasUnreadBoardUpdates(false);
      lastPrestigeByCharacterRef.current = {};
      setPlayStates({});
      setInventories({});
      setCharacters({});
      setSheetCandidates([]);
      setSelectedCharacterId(null);
      selectedCharacterIdRef.current = null;
      loadedCharacterIdsRef.current = new Set();
      seenRollIdsRef.current = new Set();
      setAnimatedRoll(null);
      setClueAlert(null);
      setClueReclaimed(null);
      setActiveClue(null);
      setSessionActionError(null);
      setFeedError(null);
      setSheetError(null);
      setEncounterError(null);
      setBoardError(null);
      setDeliverNotice(null);
      setLoadError(null);
      setIsLoading(true);

      try {
        const [hubResponse, boardResponse, meResponse] = await Promise.all([
          apiFetch(`${apiUrl}/campaigns/${campaignId}`),
          apiFetch(`${apiUrl}/campaigns/${campaignId}/clue-board`),
          apiFetch(`${apiUrl}/auth/me`),
        ]);

        if (isCancelled) {
          return;
        }
        if (hubResponse.status === 401) {
          setLoadError("unauthorized");
          return;
        }
        if (hubResponse.status === 404) {
          setLoadError("notFound");
          return;
        }
        if (!hubResponse.ok) {
          setLoadError("loadFailed");
          return;
        }

        const hub = (await hubResponse.json()) as PlayCampaign;
        const me = meResponse.ok
          ? ((await meResponse.json()) as MeResponse)
          : null;
        if (isCancelled) {
          return;
        }
        setCurrentUserId(me?.id ?? null);
        currentUserIdRef.current = me?.id ?? null;

        setCampaign(hub);
        campaignRef.current = hub;

        if (boardResponse.ok) {
          const snapshot = (await boardResponse.json()) as ClueBoardSnapshot;
          if (!isCancelled) {
            setClueBoard(snapshot);
          }
        }

        const candidates = collectSheetCandidates(hub, me?.id ?? null);
        setSheetCandidates(candidates);
        const defaultCharacterId = candidates[0]?.id ?? null;
        setSelectedCharacterId(defaultCharacterId);
        selectedCharacterIdRef.current = defaultCharacterId;

        let currentSession: PlaySessionSummary | null = null;
        if (
          hub.playSession.status === "active" &&
          hub.playSession.activeSessionId
        ) {
          currentSession = {
            id: hub.playSession.activeSessionId,
            campaignId,
            title: null,
            status: "active",
            startedByUserId: hub.ownerUserId ?? "",
            endedByUserId: null,
            startedAt: "",
            endedAt: null,
          };
        } else {
          const sessionsResponse = await apiFetch(
            `${apiUrl}/campaigns/${campaignId}/play-sessions?limit=1`,
          );
          if (sessionsResponse.ok) {
            const list = (await sessionsResponse.json()) as SessionListPayload;
            currentSession = list.items[0] ?? null;
          }
        }
        if (isCancelled) {
          return;
        }
        sessionRef.current = currentSession;
        setSessionState(currentSession);

        const secondary: Array<Promise<unknown>> = [];
        if (currentSession) {
          secondary.push(
            loadFeed(currentSession.id),
            loadEncounter(currentSession.id),
          );
        }

        secondary.push(
          apiFetch(`${apiUrl}/characters/ruleset`)
            .then(async (response) => {
              if (!response.ok) {
                return;
              }
              const catalog = (await response.json()) as PlayRulesCatalog;
              if (!isCancelled) {
                setRules(catalog);
              }
            })
            .catch(() => undefined),
        );

        if (hub.viewerRole === "gm") {
          secondary.push(
            apiFetch(`${apiUrl}/monsters`)
              .then(async (response) => {
                if (!response.ok) {
                  return;
                }
                const list = (await response.json()) as MonsterOption[];
                if (!isCancelled) {
                  setMonsters(list);
                }
              })
              .catch(() => undefined),
            apiFetch(`${apiUrl}/campaigns/${campaignId}/clues`)
              .then(async (response) => {
                if (!response.ok) {
                  return;
                }
                const list = (await response.json()) as GmClueSummary[];
                if (!isCancelled) {
                  setGmClues(list);
                }
              })
              .catch(() => undefined),
          );
        }

        await Promise.all(secondary);
      } catch {
        if (!isCancelled) {
          setLoadError("loadFailed");
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void hydrate();

    return () => {
      isCancelled = true;
    };
  }, [apiUrl, campaignId, loadEncounter, loadFeed]);

  useEffect(() => {
    selectedCharacterIdRef.current = selectedCharacterId;
    if (selectedCharacterId) {
      void ensureCharacterData(selectedCharacterId);
    }
  }, [selectedCharacterId, ensureCharacterData]);

  useEffect(() => {
    const socket = createPlaySessionSocket();
    let hasConnectedOnce = false;

    const handleConnect = (): void => {
      if (isRevokedRef.current) {
        return;
      }
      setConnectionStatus("connected");
      socket.emitJoin(campaignId);
      if (hasConnectedOnce) {
        void resyncWorkspace();
      }
      hasConnectedOnce = true;
    };

    const handleDisconnect = (reason?: string): void => {
      if (isRevokedRef.current || reason === "io client disconnect") {
        return;
      }
      setConnectionStatus("reconnecting");
    };

    const handleConnectError = (): void => {
      if (isRevokedRef.current) {
        return;
      }
      setConnectionStatus("reconnecting");
    };

    const handleSessionStarted = (started: PlaySessionSummary): void => {
      const previous = sessionRef.current;
      sessionRef.current = started;
      setSessionState(started);
      setSessionActionError(null);
      if (!previous || previous.id !== started.id) {
        setFeed([]);
        setNextBeforeSequence(null);
        setEncounter(null);
        void Promise.all([loadFeed(started.id), loadEncounter(started.id)]);
      }
    };

    const handleSessionEnded = (ended: PlaySessionSummary): void => {
      sessionRef.current = ended;
      setSessionState(ended);
      setSessionActionError(null);
      setEncounter(null);
    };

    const handlePresence = (presence: PresenceEvent): void => {
      setOnlineUserIds(presence.onlineUserIds);
    };

    const handleFeedEntry = (entry: FeedEntry): void => {
      setFeed((current) => mergeFeedEntries(current, [entry]));
      announceRollIfNew(entry);
    };

    const handleStateUpdated = (event: CampaignStateUpdatedEvent): void => {
      const nextPoints = event.state.prestigePoints;
      const previousPoints =
        lastPrestigeByCharacterRef.current[event.characterId];
      if (typeof nextPoints === "number") {
        lastPrestigeByCharacterRef.current[event.characterId] = nextPoints;
      }
      setPlayStates((previous) => ({
        ...previous,
        [event.characterId]: event.state,
      }));
      if (
        typeof nextPoints === "number" &&
        previousPoints !== undefined &&
        nextPoints !== previousPoints
      ) {
        void refreshInventory(event.characterId);
      }
    };

    const handleEncounterUpdated = (next: Encounter | null): void => {
      setEncounter(next);
    };

    const handleClueGranted = (event: ClueAlertEvent): void => {
      setClueAlert(event);
      setClueReclaimed((current) =>
        current?.clueId === event.clueId ? null : current,
      );
      void refreshInventory(event.characterId);
    };

    const handleClueReclaimed = (event: ClueAlertEvent): void => {
      setClueAlert((current) =>
        current?.clueId === event.clueId ? null : current,
      );
      setClueReclaimed(event);
      setActiveClue((current) => {
        if (!current) {
          return current;
        }
        if (current.source === "inventory" && current.clueId === event.clueId) {
          return null;
        }
        if (
          current.source === "board" &&
          current.entry.clueId === event.clueId
        ) {
          return null;
        }
        return current;
      });
      void refreshInventory(event.characterId);
    };

    const handleBoardUpdated = (event?: { actorUserId?: string }): void => {
      void loadBoard();
      if (
        !isBoardOpenRef.current &&
        (!event?.actorUserId || event.actorUserId !== currentUserIdRef.current)
      ) {
        setHasUnreadBoardUpdates(true);
      }
    };

    let isDisposed = false;
    let isRefreshingToken = false;

    const lockRevoked = (): void => {
      isRevokedRef.current = true;
      setConnectionStatus("revoked");
      setIsRevoked(true);
      socket.disableReconnect();
      socket.disconnect();
    };

    const handleRevoked = (event: SessionRevokedEvent): void => {
      if (event.reason !== "token-expired") {
        lockRevoked();
        return;
      }
      if (isRefreshingToken || isRevokedRef.current) {
        return;
      }
      isRefreshingToken = true;
      setConnectionStatus("reconnecting");
      socket.disconnect();

      void fetch(`${apiUrl}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      })
        .then((response) => {
          if (isDisposed || isRevokedRef.current) {
            return;
          }
          if (!response.ok) {
            lockRevoked();
            return;
          }
          socket.connect();
        })
        .catch(() => {
          if (!isDisposed && !isRevokedRef.current) {
            lockRevoked();
          }
        })
        .finally(() => {
          isRefreshingToken = false;
        });
    };

    const handleError = (event: PlaySessionErrorEvent): void => {
      setSessionActionError(event.message ?? t("sessionError"));
    };

    const unbind = socket.bindHandlers({
      connect: handleConnect,
      disconnect: handleDisconnect,
      connectError: handleConnectError,
      sessionStarted: handleSessionStarted,
      sessionEnded: handleSessionEnded,
      presence: handlePresence,
      feedEntry: handleFeedEntry,
      stateUpdated: handleStateUpdated,
      encounterUpdated: handleEncounterUpdated,
      clueGranted: handleClueGranted,
      clueReclaimed: handleClueReclaimed,
      boardUpdated: handleBoardUpdated,
      revoked: handleRevoked,
      error: handleError,
    });
    socket.connect();

    return () => {
      isDisposed = true;
      if (!isRevokedRef.current) {
        socket.emitLeave(campaignId);
      }
      unbind();
      socket.disconnect();
    };
  }, [
    apiUrl,
    campaignId,
    loadBoard,
    loadEncounter,
    loadFeed,
    refreshInventory,
    resyncWorkspace,
    announceRollIfNew,
    t,
  ]);

  const startSession = useCallback(async (): Promise<void> => {
    setSessionActionError(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaignId}/play-sessions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      );
      if (!response.ok) {
        setSessionActionError(await readApiMessage(response, t("startFailed")));
        return;
      }
      const started = (await response.json()) as PlaySessionSummary;
      sessionRef.current = started;
      setSessionState(started);
      setFeed([]);
      setNextBeforeSequence(null);
      setEncounter(null);
      await Promise.all([loadFeed(started.id), loadEncounter(started.id)]);
    } catch {
      setSessionActionError(t("startFailed"));
    }
  }, [apiUrl, campaignId, loadEncounter, loadFeed, t]);

  const endSession = useCallback(async (): Promise<void> => {
    const current = sessionRef.current;
    if (!current) {
      return;
    }
    setSessionActionError(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaignId}/play-sessions/${current.id}/end`,
        { method: "POST" },
      );
      if (!response.ok) {
        setSessionActionError(await readApiMessage(response, t("endFailed")));
        return;
      }
      const ended = (await response.json()) as PlaySessionSummary;
      sessionRef.current = ended;
      setSessionState(ended);
      setEncounter(null);
    } catch {
      setSessionActionError(t("endFailed"));
    }
  }, [apiUrl, campaignId, t]);

  const sendCommand = useCallback(
    async ({ text, visibility }: FeedCommandInput): Promise<boolean> => {
      const current = sessionRef.current;
      const trimmed = text.trim();
      if (!trimmed) {
        return false;
      }
      if (!current || current.status !== "active") {
        setFeedError(t("feedInactive"));
        return false;
      }

      setFeedError(null);
      const isGm = campaignRef.current?.viewerRole === "gm";
      const base = `${apiUrl}/campaigns/${campaignId}/play-sessions/${current.id}`;
      const formulaMatch = /^\/r\s+(.+)$/i.exec(trimmed);
      const isRoll = formulaMatch !== null;
      const effectiveVisibility: "table" | "gm-only" = isRoll
        ? isGm
          ? "gm-only"
          : "table"
        : isGm
          ? visibility
          : "table";
      const url = isRoll ? `${base}/rolls` : `${base}/chat`;
      const body: Record<string, unknown> = isRoll
        ? {
            mode: "formula",
            formula: formulaMatch[1]?.trim() ?? "",
            visibility: effectiveVisibility,
          }
        : { message: trimmed, visibility: effectiveVisibility };

      try {
        const response = await apiFetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!response.ok) {
          setFeedError(
            await readApiMessage(
              response,
              isRoll ? t("rollError") : t("chatError"),
            ),
          );
          return false;
        }
        const entry = (await response.json()) as FeedEntry;
        setFeed((previous) => mergeFeedEntries(previous, [entry]));
        if (isRoll) {
          announceRollIfNew(entry);
        }
        return true;
      } catch {
        setFeedError(isRoll ? t("rollError") : t("chatError"));
        return false;
      }
    },
    [announceRollIfNew, apiUrl, campaignId, t],
  );

  const rollFormula = useCallback(
    async ({
      formula,
      label,
    }: {
      formula: string;
      label?: string;
    }): Promise<boolean> => {
      const current = sessionRef.current;
      const trimmed = formula.trim();
      if (!trimmed) {
        return false;
      }
      if (!current || current.status !== "active") {
        setFeedError(t("feedInactive"));
        return false;
      }
      setFeedError(null);
      const visibility: "table" | "gm-only" =
        campaignRef.current?.viewerRole === "gm" ? "gm-only" : "table";
      const body: Record<string, unknown> = {
        mode: "formula",
        formula: trimmed,
        visibility,
      };
      if (label && label.trim()) {
        body.label = label.trim();
      }
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/play-sessions/${current.id}/rolls`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          },
        );
        if (!response.ok) {
          setFeedError(await readApiMessage(response, t("rollError")));
          return false;
        }
        const entry = (await response.json()) as FeedEntry;
        setFeed((previous) => mergeFeedEntries(previous, [entry]));
        announceRollIfNew(entry);
        return true;
      } catch {
        setFeedError(t("rollError"));
        return false;
      }
    },
    [announceRollIfNew, apiUrl, campaignId, t],
  );

  const loadOlderFeed = useCallback(async (): Promise<void> => {
    const current = sessionRef.current;
    if (!current || nextBeforeSequence === null || isLoadingOlder) {
      return;
    }

    setIsLoadingOlder(true);
    setFeedError(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaignId}/play-sessions/${current.id}/feed?beforeSequence=${nextBeforeSequence}`,
      );
      if (!response.ok) {
        setFeedError(await readApiMessage(response, t("loadFailed")));
        return;
      }
      const page = (await response.json()) as PlayFeedPayload;
      for (const item of page.items) {
        seenRollIdsRef.current.add(item.id);
      }
      setFeed((previous) => mergeFeedEntries(previous, page.items));
      setNextBeforeSequence(page.nextBeforeSequence ?? null);
    } catch {
      setFeedError(t("loadFailed"));
    } finally {
      setIsLoadingOlder(false);
    }
  }, [apiUrl, campaignId, isLoadingOlder, nextBeforeSequence, t]);

  const rollCharacter = useCallback(
    async (input: SheetRollInput): Promise<void> => {
      const current = sessionRef.current;
      if (!current || current.status !== "active") {
        setSheetError(t("feedInactive"));
        return;
      }

      setSheetError(null);
      const body: Record<string, unknown> = {
        mode: input.mode,
        characterId: input.characterId,
        bonusDice: input.bonusDice,
        penaltyDice: input.penaltyDice,
        flatModifier: input.flatModifier,
      };
      if (input.mode === "attribute" && input.attribute) {
        body.attribute = input.attribute;
      }
      if (input.mode === "skill" && input.skillSlug) {
        body.skillSlug = input.skillSlug;
      }
      if (campaignRef.current?.viewerRole === "gm") {
        body.visibility = "gm-only";
      }

      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/play-sessions/${current.id}/rolls`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          },
        );
        if (!response.ok) {
          setSheetError(await readApiMessage(response, t("rollError")));
          return;
        }
        const entry = (await response.json()) as FeedEntry;
        setFeed((previous) => mergeFeedEntries(previous, [entry]));
        announceRollIfNew(entry);
      } catch {
        setSheetError(t("rollError"));
      }
    },
    [announceRollIfNew, apiUrl, campaignId, t],
  );

  const updatePlayState = useCallback(
    async (characterId: string, patch: PlayStatePatch): Promise<void> => {
      setSheetError(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/characters/${characterId}/play-state`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
          },
        );
        if (!response.ok) {
          setSheetError(await readApiMessage(response, t("stateError")));
          return;
        }
        const state = (await response.json()) as PlayState;
        if (typeof state.prestigePoints === "number") {
          lastPrestigeByCharacterRef.current[characterId] =
            state.prestigePoints;
        }
        setPlayStates((previous) => ({ ...previous, [characterId]: state }));
        if (patch.prestigePoints !== undefined) {
          void refreshInventory(characterId);
        }
      } catch {
        setSheetError(t("stateError"));
      }
    },
    [apiUrl, refreshInventory, t],
  );

  const putRitual = useCallback(
    async (characterId: string, slug: string, rank: number): Promise<void> => {
      setSheetError(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/characters/${characterId}/rituals/${slug}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rank }),
          },
        );
        if (!response.ok) {
          setSheetError(await readApiMessage(response, t("ritualError")));
          return;
        }
        const ritual = (await response.json()) as CampaignRitual;
        setPlayStates((previous) => {
          const current = previous[characterId];
          if (!current) {
            return previous;
          }
          const exists = current.rituals.some(
            (item) => item.slug === ritual.slug,
          );
          return {
            ...previous,
            [characterId]: {
              ...current,
              rituals: exists
                ? current.rituals.map((item) =>
                    item.slug === ritual.slug ? ritual : item,
                  )
                : [...current.rituals, ritual],
            },
          };
        });
      } catch {
        setSheetError(t("ritualError"));
      }
    },
    [apiUrl, t],
  );

  const deleteRitual = useCallback(
    async (characterId: string, slug: string): Promise<void> => {
      setSheetError(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/characters/${characterId}/rituals/${slug}`,
          { method: "DELETE" },
        );
        if (!response.ok) {
          setSheetError(await readApiMessage(response, t("ritualError")));
          return;
        }
        setPlayStates((previous) => {
          const current = previous[characterId];
          if (!current) {
            return previous;
          }
          return {
            ...previous,
            [characterId]: {
              ...current,
              rituals: current.rituals.filter((item) => item.slug !== slug),
            },
          };
        });
      } catch {
        setSheetError(t("ritualError"));
      }
    },
    [apiUrl, t],
  );

  const updateInventoryItemCategory = useCallback(
    async (
      characterId: string,
      itemId: string,
      category: number,
    ): Promise<void> => {
      setSheetError(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/characters/${characterId}/inventory/${itemId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ category }),
          },
        );
        if (!response.ok) {
          setSheetError(await readApiMessage(response, t("stateError")));
          return;
        }
        await refreshInventory(characterId);
      } catch {
        setSheetError(t("stateError"));
      }
    },
    [apiUrl, refreshInventory, t],
  );

  const deliverClue = useCallback(
    async (clueId: string, toCharacterId: string): Promise<void> => {
      setSheetError(null);
      setDeliverNotice(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clues/${clueId}/custody`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "deliver", toCharacterId }),
          },
        );
        if (!response.ok) {
          setSheetError(await readApiMessage(response, t("deliverError")));
          return;
        }
        setDeliverNotice(t("deliverSuccess"));
        void refreshInventory(toCharacterId);
      } catch {
        setSheetError(t("deliverError"));
      }
    },
    [apiUrl, campaignId, refreshInventory, t],
  );

  const publishClue = useCallback(
    async (
      clueId: string,
      coords?: { positionX: number; positionY: number },
    ): Promise<void> => {
      setBoardError(null);
      try {
        const body: Record<string, unknown> = { clueId };
        if (coords) {
          body.positionX = coords.positionX;
          body.positionY = coords.positionY;
        }
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clue-board`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          },
        );
        if (!response.ok) {
          setBoardError(await readApiMessage(response, t("boardError")));
          return;
        }
        const entry = (await response.json()) as ClueBoardEntry;
        setClueBoard((previous) => ({
          ...previous,
          clues: [
            entry,
            ...previous.clues.filter((item) => item.clueId !== entry.clueId),
          ],
        }));
      } catch {
        setBoardError(t("boardError"));
      }
    },
    [apiUrl, campaignId, t],
  );

  const moveClue = useCallback(
    async (
      clueId: string,
      positionX: number,
      positionY: number,
    ): Promise<void> => {
      setBoardError(null);
      setClueBoard((previous) => ({
        ...previous,
        clues: previous.clues.map((item) =>
          item.clueId === clueId ? { ...item, positionX, positionY } : item,
        ),
      }));
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clue-board/${clueId}/position`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ positionX, positionY }),
          },
        );
        if (!response.ok) {
          setBoardError(await readApiMessage(response, t("boardError")));
          void loadBoard();
          return;
        }
        const updated = (await response.json()) as ClueBoardEntry;
        setClueBoard((previous) => ({
          ...previous,
          clues: previous.clues.map((item) =>
            item.clueId === clueId ? updated : item,
          ),
        }));
      } catch {
        setBoardError(t("boardError"));
        void loadBoard();
      }
    },
    [apiUrl, campaignId, loadBoard, t],
  );

  const removeClue = useCallback(
    async (clueId: string): Promise<void> => {
      setBoardError(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clue-board/${clueId}`,
          { method: "DELETE" },
        );
        if (!response.ok) {
          setBoardError(await readApiMessage(response, t("boardError")));
          return;
        }
        setClueBoard((previous) => ({
          ...previous,
          clues: previous.clues.filter((item) => item.clueId !== clueId),
          connections: previous.connections.filter(
            (conn) =>
              !(conn.source.kind === "clue" && conn.source.id === clueId) &&
              !(conn.target.kind === "clue" && conn.target.id === clueId),
          ),
        }));
        setActiveClue((current) =>
          current?.source === "board" && current.entry.clueId === clueId
            ? null
            : current,
        );
      } catch {
        setBoardError(t("boardError"));
      }
    },
    [apiUrl, campaignId, t],
  );

  const createNote = useCallback(
    async (input: CreateBoardNoteInput): Promise<string | null> => {
      setBoardError(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clue-board/notes`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input),
          },
        );
        if (!response.ok) {
          setBoardError(await readApiMessage(response, t("boardError")));
          return null;
        }
        const note = (await response.json()) as ClueBoardNote;
        setClueBoard((previous) => ({
          ...previous,
          notes: [...previous.notes.filter((n) => n.id !== note.id), note],
        }));
        return note.id;
      } catch {
        setBoardError(t("boardError"));
        return null;
      }
    },
    [apiUrl, campaignId, t],
  );

  const updateNote = useCallback(
    async (noteId: string, patch: UpdateBoardNotePatch): Promise<void> => {
      setBoardError(null);
      setClueBoard((previous) => ({
        ...previous,
        notes: previous.notes.map((n) =>
          n.id === noteId ? { ...n, ...patch } : n,
        ),
      }));
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clue-board/notes/${noteId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
          },
        );
        if (!response.ok) {
          setBoardError(await readApiMessage(response, t("boardError")));
          void loadBoard();
          return;
        }
        const note = (await response.json()) as ClueBoardNote;
        setClueBoard((previous) => ({
          ...previous,
          notes: previous.notes.map((n) => (n.id === note.id ? note : n)),
        }));
      } catch {
        setBoardError(t("boardError"));
        void loadBoard();
      }
    },
    [apiUrl, campaignId, loadBoard, t],
  );

  const deleteNote = useCallback(
    async (noteId: string): Promise<void> => {
      setBoardError(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clue-board/notes/${noteId}`,
          { method: "DELETE" },
        );
        if (!response.ok) {
          setBoardError(await readApiMessage(response, t("boardError")));
          return;
        }
        setClueBoard((previous) => ({
          ...previous,
          notes: previous.notes.filter((n) => n.id !== noteId),
          connections: previous.connections.filter(
            (conn) =>
              !(conn.source.kind === "note" && conn.source.id === noteId) &&
              !(conn.target.kind === "note" && conn.target.id === noteId),
          ),
        }));
      } catch {
        setBoardError(t("boardError"));
      }
    },
    [apiUrl, campaignId, t],
  );

  const createConnection = useCallback(
    async (input: CreateBoardConnectionInput): Promise<void> => {
      setBoardError(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clue-board/connections`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input),
          },
        );
        if (!response.ok) {
          setBoardError(await readApiMessage(response, t("boardError")));
          return;
        }
        const conn = (await response.json()) as ClueBoardConnection;
        setClueBoard((previous) => ({
          ...previous,
          connections: [
            ...previous.connections.filter((c) => c.id !== conn.id),
            conn,
          ],
        }));
      } catch {
        setBoardError(t("boardError"));
      }
    },
    [apiUrl, campaignId, t],
  );

  const updateConnection = useCallback(
    async (
      connectionId: string,
      patch: UpdateBoardConnectionPatch,
    ): Promise<void> => {
      setBoardError(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clue-board/connections/${connectionId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
          },
        );
        if (!response.ok) {
          setBoardError(await readApiMessage(response, t("boardError")));
          return;
        }
        const conn = (await response.json()) as ClueBoardConnection;
        setClueBoard((previous) => ({
          ...previous,
          connections: previous.connections.map((c) =>
            c.id === conn.id ? conn : c,
          ),
        }));
      } catch {
        setBoardError(t("boardError"));
      }
    },
    [apiUrl, campaignId, t],
  );

  const deleteConnection = useCallback(
    async (connectionId: string): Promise<void> => {
      setBoardError(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clue-board/connections/${connectionId}`,
          { method: "DELETE" },
        );
        if (!response.ok) {
          setBoardError(await readApiMessage(response, t("boardError")));
          return;
        }
        setClueBoard((previous) => ({
          ...previous,
          connections: previous.connections.filter(
            (c) => c.id !== connectionId,
          ),
        }));
      } catch {
        setBoardError(t("boardError"));
      }
    },
    [apiUrl, campaignId, t],
  );

  const clearBoard = useCallback(
    async (scope: ClearBoardScope): Promise<void> => {
      setBoardError(null);
      try {
        const response = await apiFetch(
          `${apiUrl}/campaigns/${campaignId}/clue-board/clear`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ scope }),
          },
        );
        if (!response.ok) {
          setBoardError(await readApiMessage(response, t("boardError")));
          return;
        }
        const snapshot = (await response.json()) as ClueBoardSnapshot;
        setClueBoard(snapshot);
      } catch {
        setBoardError(t("boardError"));
      }
    },
    [apiUrl, campaignId, t],
  );

  const openBoard = useCallback((): void => {
    isBoardOpenRef.current = true;
    setIsBoardOpen(true);
    setHasUnreadBoardUpdates(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", "clue-board");
      window.history.replaceState(
        null,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
  }, []);

  const closeBoard = useCallback((): void => {
    isBoardOpenRef.current = false;
    setIsBoardOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.get("tab") === "clue-board") {
        url.searchParams.set("tab", "feed");
        window.history.replaceState(
          null,
          "",
          `${url.pathname}${url.search}${url.hash}`,
        );
      }
    }
  }, []);

  const encounterBase = useCallback((): string | null => {
    const current = sessionRef.current;
    if (!current) {
      return null;
    }
    return `${apiUrl}/campaigns/${campaignId}/play-sessions/${current.id}/encounter`;
  }, [apiUrl, campaignId]);

  const startEncounter = useCallback(async (): Promise<void> => {
    const base = encounterBase();
    if (!base) {
      return;
    }
    setEncounterError(null);
    try {
      const response = await apiFetch(base, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        setEncounterError(await readApiMessage(response, t("encounterError")));
        return;
      }
      setEncounter((await response.json()) as Encounter);
    } catch {
      setEncounterError(t("encounterError"));
    }
  }, [encounterBase, t]);

  const clearEncounter = useCallback(async (): Promise<void> => {
    const base = encounterBase();
    if (!base) {
      return;
    }
    setEncounterError(null);
    try {
      const response = await apiFetch(base, { method: "DELETE" });
      if (!response.ok) {
        setEncounterError(await readApiMessage(response, t("encounterError")));
        return;
      }
      setEncounter(null);
    } catch {
      setEncounterError(t("encounterError"));
    }
  }, [encounterBase, t]);

  const addCombatant = useCallback(
    async (draft: EncounterCombatantDraft): Promise<void> => {
      const base = encounterBase();
      if (!base) {
        return;
      }
      setEncounterError(null);
      try {
        const response = await apiFetch(`${base}/combatants`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        });
        if (!response.ok) {
          setEncounterError(
            await readApiMessage(response, t("encounterError")),
          );
          return;
        }
        setEncounter((await response.json()) as Encounter);
      } catch {
        setEncounterError(t("encounterError"));
      }
    },
    [encounterBase, t],
  );

  const updateCombatant = useCallback(
    async (
      combatantId: string,
      patch: EncounterCombatantPatch,
    ): Promise<void> => {
      const base = encounterBase();
      if (!base) {
        return;
      }
      setEncounterError(null);
      try {
        const response = await apiFetch(`${base}/combatants/${combatantId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!response.ok) {
          setEncounterError(
            await readApiMessage(response, t("encounterError")),
          );
          return;
        }
        setEncounter((await response.json()) as Encounter);
      } catch {
        setEncounterError(t("encounterError"));
      }
    },
    [encounterBase, t],
  );

  const removeCombatant = useCallback(
    async (combatantId: string): Promise<void> => {
      const base = encounterBase();
      if (!base) {
        return;
      }
      setEncounterError(null);
      try {
        const response = await apiFetch(`${base}/combatants/${combatantId}`, {
          method: "DELETE",
        });
        if (!response.ok) {
          setEncounterError(
            await readApiMessage(response, t("encounterError")),
          );
          return;
        }
        setEncounter((await response.json()) as Encounter);
      } catch {
        setEncounterError(t("encounterError"));
      }
    },
    [encounterBase, t],
  );

  const rollInitiative = useCallback(async (): Promise<void> => {
    const base = encounterBase();
    if (!base) {
      return;
    }
    setEncounterError(null);
    try {
      const response = await apiFetch(`${base}/roll-initiative`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        setEncounterError(await readApiMessage(response, t("encounterError")));
        return;
      }
      setEncounter((await response.json()) as Encounter);
    } catch {
      setEncounterError(t("encounterError"));
    }
  }, [encounterBase, t]);

  const advanceTurn = useCallback(
    async (direction: "next" | "previous"): Promise<void> => {
      const base = encounterBase();
      if (!base) {
        return;
      }
      setEncounterError(null);
      try {
        const response = await apiFetch(`${base}/turn`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ direction }),
        });
        if (!response.ok) {
          setEncounterError(
            await readApiMessage(response, t("encounterError")),
          );
          return;
        }
        setEncounter((await response.json()) as Encounter);
      } catch {
        setEncounterError(t("encounterError"));
      }
    },
    [encounterBase, t],
  );

  const attack = useCallback(
    async (
      combatantId: string,
      attackId: string,
      _visibility?: "table" | "gm-only",
    ): Promise<void> => {
      void _visibility;
      const base = encounterBase();
      if (!base) {
        return;
      }
      setEncounterError(null);
      try {
        const response = await apiFetch(
          `${base}/combatants/${combatantId}/attack`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ attackId, visibility: "gm-only" }),
          },
        );
        if (!response.ok) {
          setEncounterError(await readApiMessage(response, t("attackError")));
          return;
        }
        const entry = (await response.json()) as FeedEntry;
        setFeed((previous) => mergeFeedEntries(previous, [entry]));
        announceRollIfNew(entry);
      } catch {
        setEncounterError(t("attackError"));
      }
    },
    [announceRollIfNew, encounterBase, t],
  );

  const dismissAnimatedRoll = useCallback((): void => {
    setAnimatedRoll(null);
  }, []);

  const openClue = useCallback((target: ClueDialogTarget): void => {
    setActiveClue(target);
  }, []);

  const closeClue = useCallback((): void => {
    setActiveClue(null);
  }, []);

  const dismissClueAlert = useCallback((): void => {
    setClueAlert(null);
  }, []);

  const dismissClueReclaimed = useCallback((): void => {
    setClueReclaimed(null);
  }, []);

  const selectCharacter = useCallback((characterId: string): void => {
    setSelectedCharacterId(characterId);
  }, []);

  return {
    apiUrl,
    campaign,
    session,
    feed,
    nextBeforeSequence,
    isLoadingOlder,
    encounter,
    clueBoard,
    currentUserId,
    isBoardOpen,
    hasUnreadBoardUpdates,
    playStates,
    inventories,
    characters,
    rules,
    monsters,
    gmClues,
    onlineUserIds,
    connectionStatus,
    isRevoked,
    loadError,
    isLoading,
    sessionActionError,
    feedError,
    sheetError,
    encounterError,
    boardError,
    deliverNotice,
    clueAlert,
    clueReclaimed,
    activeClue,
    sheetCandidates,
    selectedCharacterId,
    startSession,
    endSession,
    sendCommand,
    rollFormula,
    loadOlderFeed,
    rollCharacter,
    updatePlayState,
    putRitual,
    deleteRitual,
    updateInventoryItemCategory,
    deliverClue,
    publishClue,
    moveClue,
    removeClue,
    createNote,
    updateNote,
    deleteNote,
    createConnection,
    updateConnection,
    deleteConnection,
    clearBoard,
    openBoard,
    closeBoard,
    startEncounter,
    clearEncounter,
    addCombatant,
    updateCombatant,
    removeCombatant,
    rollInitiative,
    advanceTurn,
    attack,
    openClue,
    closeClue,
    dismissClueAlert,
    dismissClueReclaimed,
    animatedRoll,
    dismissAnimatedRoll,
    selectCharacter,
  };
}
