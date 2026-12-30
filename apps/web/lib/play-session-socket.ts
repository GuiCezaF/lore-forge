import { io } from "socket.io-client";
import type { Patent } from "./ordem-patents";
import { getSocketApiUrl } from "./api-url";

export type PlaySessionStatus = "active" | "ended";

export type PlaySessionSummary = {
  id: string;
  campaignId: string;
  title: string | null;
  status: PlaySessionStatus;
  startedByUserId: string;
  endedByUserId: string | null;
  startedAt: string;
  endedAt: string | null;
};

export type CheckDie = {
  value: number;
  kept: boolean;
};

export type FormulaTerm = {
  sign: 1 | -1;
  expression: string;
  dice: number[];
  sides: number | null;
  subtotal: number;
};

export type AttackDamageRoll = {
  formula: string;
  terms: FormulaTerm[];
  total: number;
  criticalMultiplier: number;
  isCritical: boolean;
  damageType: string | null;
};

export type DiceRollResult = {
  mode: "formula" | "attribute" | "skill";
  attribute: string | null;
  attributeValue: number | null;
  skillSlug: string | null;
  training: string | null;
  trainingBonus: number | null;
  effectivePool: number | null;
  poolMode: "highest" | "lowest" | null;
  dice: CheckDie[];
  keptValue: number | null;
  flatModifier: number;
  criticalRange: number;
  criticalMultiplier: number;
  isCritical: boolean;
  formula: string | null;
  terms: FormulaTerm[];
  total: number;
  damage?: AttackDamageRoll | null;
};

export type FeedEntry = {
  id: string;
  sessionId: string;
  campaignId: string;
  sequence: number;
  kind: "chat" | "dice-roll" | "clue-event" | "combat-event";
  visibility: "table" | "gm-only";
  authorUserId: string;
  authorName: string;
  characterId: string | null;
  characterName: string | null;
  message: string | null;
  roll: DiceRollResult | null;
  createdAt: string;
};

export type CampaignRitual = {
  slug: string;
  name: string;
  rank: number;
  maxRank: number;
};

export type PlayState = {
  currentHp: number | null;
  maxHp: number | null;
  currentSan: number | null;
  maxSan: number | null;
  currentEp: number | null;
  maxEp: number | null;
  conditions: string;
  temporaryEffects: string;
  gmNotes: string | null;
  prestigePoints: number;
  patent: Patent;
  updatedAt: string;
  rituals: CampaignRitual[];
};

export type EncounterAttack = {
  id: string;
  name: string;
  attackAttribute?: string | null;
  attackBonus?: number | null;
  damageFormula?: string | null;
  criticalRange?: number | null;
  criticalMultiplier?: number | null;
  damageType?: string | null;
  notes?: string | null;
  test?: string | null;
  damage?: string | null;
  range?: string | null;
  critical?: string | null;
  effect?: string | null;
};

export type EncounterAbility = {
  id: string;
  name: string;
  actionType: string;
  description: string;
};

export type EncounterCombatant = {
  id: string;
  sessionId: string;
  sourceKind: "pc" | "npc" | "monster-instance";
  characterId: string | null;
  monsterId: string | null;
  name: string;
  label: string | null;
  currentHp: number | null;
  maxHp: number | null;
  conditions: string;
  initiative: number | null;
  initiativeAgility: number | null;
  isHpVisibleToPlayers: boolean;
  insertionOrder: number;
  createdAt: string;
  updatedAt: string;
  gmNotes?: string | null;
  defense?: number | null;
  attacks?: EncounterAttack[];
  abilities?: EncounterAbility[];
  fearEnigma?: string | null;
  resistances?: string | null;
  vulnerabilities?: string | null;
};

export type Encounter = {
  sessionId: string;
  campaignId: string;
  round: number;
  status: "active" | "ended";
  activeCombatantId: string | null;
  combatants: EncounterCombatant[];
  createdAt: string;
  updatedAt: string;
};

export type ClueAlertEvent = {
  campaignId: string;
  clueId: string;
  kind: "text" | "image";
  title: string | null;
  characterId: string;
  occurredAt: string;
};

export type ClueBoardUpdatedAction =
  | "published"
  | "removed"
  | "moved"
  | "note-created"
  | "note-updated"
  | "note-deleted"
  | "connection-created"
  | "connection-updated"
  | "connection-deleted"
  | "cleared";

export type ClueBoardUpdatedEvent = {
  campaignId: string;
  action: ClueBoardUpdatedAction;
  actorUserId?: string;
  clueId?: string;
  noteId?: string;
  connectionId?: string;
};

export type PresenceEvent = {
  campaignId: string;
  userId: string;
  role: "gm" | "player";
  action: "joined" | "left";
  connected: boolean;
  onlineUserIds: string[];
  occurredAt: string;
};

export type CampaignStateUpdatedEvent = {
  campaignId: string;
  characterId: string;
  state: PlayState;
};

export type SessionRevokedEvent = {
  campaignId?: string;
  userId?: string;
  reason:
    | "removed"
    | "campaign-deleted"
    | "logout"
    | "token-expired"
    | "account-deleted"
    | string;
};

export type PlaySessionErrorEvent = {
  code: string;
  message?: string;
  campaignId?: string;
};

export type PlaySessionEventHandlers = {
  connect: () => void;
  disconnect: (reason?: string) => void;
  connectError: () => void;
  sessionStarted: (session: PlaySessionSummary) => void;
  sessionEnded: (session: PlaySessionSummary) => void;
  presence: (event: PresenceEvent) => void;
  feedEntry: (entry: FeedEntry) => void;
  stateUpdated: (event: CampaignStateUpdatedEvent) => void;
  encounterUpdated: (encounter: Encounter | null) => void;
  clueGranted: (event: ClueAlertEvent) => void;
  clueReclaimed: (event: ClueAlertEvent) => void;
  boardUpdated: (event: ClueBoardUpdatedEvent) => void;
  revoked: (event: SessionRevokedEvent) => void;
  error: (event: PlaySessionErrorEvent) => void;
};

export interface PlaySessionSocket {
  connect(): void;
  disconnect(): void;
  disableReconnect(): void;
  emitJoin(campaignId: string): void;
  emitLeave(campaignId: string): void;
  bindHandlers(handlers: PlaySessionEventHandlers): () => void;
}

type TokenPayload = {
  token?: unknown;
};

async function fetchPlaySessionToken(): Promise<{ token: string }> {
  const response = await fetch("/api/play-session-token", {
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("unauthorized");
  }

  const payload = (await response.json()) as TokenPayload;
  if (typeof payload.token !== "string" || payload.token.length === 0) {
    throw new Error("unauthorized");
  }

  return { token: payload.token };
}

export function createPlaySessionSocket(): PlaySessionSocket {
  const socket = io(`${getSocketApiUrl()}/play-sessions`, {
    autoConnect: false,
    withCredentials: true,
    reconnection: true,
    auth: (callback) => {
      void fetchPlaySessionToken()
        .then((payload) => callback(payload))
        .catch(() => callback({ token: "" }));
    },
  });

  return {
    connect: () => socket.connect(),
    disconnect: () => socket.disconnect(),
    disableReconnect: () => {
      socket.io.opts.reconnection = false;
    },
    emitJoin: (campaignId) => socket.emit("session:join", { campaignId }),
    emitLeave: (campaignId) => socket.emit("session:leave", { campaignId }),
    bindHandlers: (handlers) => {
      socket.on("connect", handlers.connect);
      socket.on("disconnect", handlers.disconnect);
      socket.on("connect_error", handlers.connectError);
      socket.on("session:started", handlers.sessionStarted);
      socket.on("session:ended", handlers.sessionEnded);
      socket.on("session:presence", handlers.presence);
      socket.on("session:feed-entry", handlers.feedEntry);
      socket.on("campaign:state-updated", handlers.stateUpdated);
      socket.on("encounter:updated", handlers.encounterUpdated);
      socket.on("clue:granted", handlers.clueGranted);
      socket.on("clue:reclaimed", handlers.clueReclaimed);
      socket.on("clue-board:updated", handlers.boardUpdated);
      socket.on("session:revoked", handlers.revoked);
      socket.on("session:error", handlers.error);

      return () => {
        socket.off("connect", handlers.connect);
        socket.off("disconnect", handlers.disconnect);
        socket.off("connect_error", handlers.connectError);
        socket.off("session:started", handlers.sessionStarted);
        socket.off("session:ended", handlers.sessionEnded);
        socket.off("session:presence", handlers.presence);
        socket.off("session:feed-entry", handlers.feedEntry);
        socket.off("campaign:state-updated", handlers.stateUpdated);
        socket.off("encounter:updated", handlers.encounterUpdated);
        socket.off("clue:granted", handlers.clueGranted);
        socket.off("clue:reclaimed", handlers.clueReclaimed);
        socket.off("clue-board:updated", handlers.boardUpdated);
        socket.off("session:revoked", handlers.revoked);
        socket.off("session:error", handlers.error);
      };
    },
  };
}
