import { vi } from "vitest";
import type { JSONContent } from "@tiptap/core";
import type {
  CampaignRitual,
  ClueAlertEvent,
  ClueBoardConnection,
  ClueBoardEntry,
  ClueBoardNote,
  DiceRollResult,
  Encounter,
  EncounterCombatant,
  FeedEntry,
  GrantedClueDetail,
  GmClueSummary,
  MonsterOption,
  PlayCampaign,
  PlayCharacter,
  PlayInventory,
  PlayInventoryClue,
  PlayRulesCatalog,
  PlaySessionSummary,
  PlayState,
  RitualOptionData,
} from "./play-workspace-types";
import type {
  PlaySessionEventHandlers,
  PlaySessionSocket,
} from "@/lib/play-session-socket";
import {
  computePatentPreview,
  summarizePatentInventoryLimits,
} from "@/lib/ordem-patents";

export const CAMPAIGN_ID = "camp-1";
export const SESSION_ID = "sess-1";

const DEFAULT_TIMESTAMP = "2026-01-01T12:00:00.000Z";
const EMPTY_DOC: JSONContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

export type MockResponse = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

export type RecordedRequest = {
  method: string;
  path: string;
  search: string;
  url: URL;
  body: Record<string, unknown>;
};

export type HarnessOverrides = {
  viewerRole?: "gm" | "player";
  active?: boolean;
  userId?: string;
};

export type HarnessState = {
  userId: string;
  authorName: string;
  hub: PlayCampaign;
  sessions: PlaySessionSummary[];
  feed: { items: FeedEntry[]; nextBeforeSequence: number | null };
  olderFeed: { items: FeedEntry[]; nextBeforeSequence: number | null } | null;
  encounter: Encounter | null;
  playStates: Record<string, PlayState>;
  inventories: Record<string, PlayInventory>;
  characters: Record<string, PlayCharacter>;
  board: ClueBoardEntry[];
  boardNotes: ClueBoardNote[];
  boardConnections: ClueBoardConnection[];
  rules: PlayRulesCatalog;
  gmClues: GmClueSummary[];
  monsters: MonsterOption[];
  clueDetails: Record<string, GrantedClueDetail>;
  requests: RecordedRequest[];
  tick: number;
  nextSequence: number;
  nextCombatantNumber: number;
  override: ((request: RecordedRequest) => MockResponse | undefined) | null;
};

export type Harness = {
  state: HarnessState;
  install: (apiFetchMock: ReturnType<typeof vi.fn>) => void;
  requestsFor: (method: string, suffix: string) => RecordedRequest[];
};

export type FakeSocketController = {
  socket: PlaySessionSocket;
  handlers: () => PlaySessionEventHandlers | null;
  connectMock: ReturnType<typeof vi.fn>;
  disconnectMock: ReturnType<typeof vi.fn>;
  disableReconnectMock: ReturnType<typeof vi.fn>;
  emitJoinMock: ReturnType<typeof vi.fn>;
  emitLeaveMock: ReturnType<typeof vi.fn>;
  trigger: <K extends keyof PlaySessionEventHandlers>(
    event: K,
    ...args: Parameters<PlaySessionEventHandlers[K]>
  ) => void;
  reconnect: () => void;
};

export function jsonResponse(body: unknown, status = 200): MockResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

export function createSession(
  overrides: Partial<PlaySessionSummary> = {},
): PlaySessionSummary {
  return {
    id: SESSION_ID,
    campaignId: CAMPAIGN_ID,
    title: null,
    status: "active",
    startedByUserId: "user-gm",
    endedByUserId: null,
    startedAt: DEFAULT_TIMESTAMP,
    endedAt: null,
    ...overrides,
  };
}

export function createFeedEntry(
  overrides: Partial<FeedEntry> & Pick<FeedEntry, "id" | "sequence">,
): FeedEntry {
  return {
    sessionId: SESSION_ID,
    campaignId: CAMPAIGN_ID,
    kind: "chat",
    visibility: "table",
    authorUserId: "user-p1",
    authorName: "Marcos",
    characterId: "pc-1",
    characterName: "Agente Rafael",
    message: "Mensagem",
    roll: null,
    createdAt: DEFAULT_TIMESTAMP,
    ...overrides,
  };
}

export function createRoll(
  overrides: Partial<DiceRollResult> = {},
): DiceRollResult {
  return {
    mode: "formula",
    attribute: null,
    attributeValue: null,
    skillSlug: null,
    training: null,
    trainingBonus: null,
    effectivePool: null,
    poolMode: null,
    dice: [
      { value: 14, kept: true },
      { value: 3, kept: false },
    ],
    keptValue: 14,
    flatModifier: 4,
    criticalRange: 20,
    criticalMultiplier: 2,
    isCritical: false,
    formula: "2d20+4",
    terms: [],
    total: 18,
    damage: null,
    ...overrides,
  };
}

export function createCombatant(
  overrides: Partial<EncounterCombatant> &
    Pick<EncounterCombatant, "id" | "name">,
): EncounterCombatant {
  return {
    sessionId: SESSION_ID,
    sourceKind: "pc",
    characterId: null,
    monsterId: null,
    label: null,
    currentHp: 10,
    maxHp: 10,
    conditions: "",
    initiative: null,
    initiativeAgility: null,
    isHpVisibleToPlayers: true,
    insertionOrder: 0,
    createdAt: DEFAULT_TIMESTAMP,
    updatedAt: DEFAULT_TIMESTAMP,
    ...overrides,
  };
}

export function createEncounter(overrides: Partial<Encounter> = {}): Encounter {
  return {
    sessionId: SESSION_ID,
    campaignId: CAMPAIGN_ID,
    round: 1,
    status: "active",
    activeCombatantId: null,
    combatants: [],
    createdAt: DEFAULT_TIMESTAMP,
    updatedAt: DEFAULT_TIMESTAMP,
    ...overrides,
  };
}

export function createBoardEntry(
  overrides: Partial<ClueBoardEntry> & Pick<ClueBoardEntry, "clueId">,
): ClueBoardEntry {
  return {
    kind: "text",
    title: "Carta na mesa",
    style: "plain-document",
    content: EMPTY_DOC,
    altText: null,
    transcription: null,
    image: null,
    publishedByUserId: "user-gm",
    publishedByRole: "gm",
    positionX: 0,
    positionY: 0,
    publishedAt: DEFAULT_TIMESTAMP,
    updatedAt: DEFAULT_TIMESTAMP,
    ...overrides,
  };
}

export function createBaseState(overrides: Partial<PlayState> = {}): PlayState {
  const prestigePoints = overrides.prestigePoints ?? 60;
  return {
    currentHp: 8,
    maxHp: 10,
    currentSan: 7,
    maxSan: 10,
    currentEp: 3,
    maxEp: 5,
    conditions: "",
    temporaryEffects: "",
    gmNotes: "Segredo do mestre",
    prestigePoints,
    patent: computePatentPreview(prestigePoints),
    updatedAt: DEFAULT_TIMESTAMP,
    rituals: [{ slug: "luz", name: "Luz", rank: 1, maxRank: 3 }],
    ...overrides,
  };
}

export function createBaseCharacter(
  overrides: Partial<PlayCharacter> = {},
): PlayCharacter {
  return {
    id: "pc-1",
    name: "Agente Rafael",
    kind: "pc",
    status: "active",
    campaignId: CAMPAIGN_ID,
    nex: 10,
    concept: "Investigador",
    attributes: {
      agility: 2,
      strength: 1,
      intellect: 3,
      presence: 2,
      vigor: 1,
    },
    skills: [
      { name: "Percepção", degree: "trained" },
      { name: "Investigação", degree: "veteran" },
    ],
    permissions: {
      canViewCampaignState: true,
      canEditPlayState: true,
      canManageRituals: true,
      canManageInventory: true,
    },
    ...overrides,
  };
}

export function createBaseInventory(
  overrides: Partial<PlayInventory> = {},
): PlayInventory {
  return {
    load: { capacity: 10, used: 2, excess: 0, isOverloaded: false },
    patent: {
      usedByCategory: { 1: 0, 2: 0, 3: 0, 4: 0 },
      exceededCategories: [],
      isOverPatentLimit: false,
    },
    items: [
      {
        id: "item-1",
        name: "Lanterna",
        quantity: 1,
        spacePerUnit: 1,
        totalSpace: 1,
        isEquipped: true,
        category: 0,
        visibleNotes: "Bateria fraca",
        gmNotes: "Item secreto",
      },
    ],
    clues: [],
    ...overrides,
  };
}

export const INVENTORY_TEXT_CLUE: PlayInventoryClue = {
  id: "clue-1",
  kind: "text",
  title: "Carta na mesa",
  style: "plain-document",
  totalSpace: 0,
  updatedAt: DEFAULT_TIMESTAMP,
};

export const INVENTORY_IMAGE_CLUE: PlayInventoryClue = {
  id: "clue-img-1",
  kind: "image",
  title: "Foto da capela",
  style: null,
  totalSpace: 0,
  updatedAt: DEFAULT_TIMESTAMP,
};

const LUZ_RITUAL_DATA: RitualOptionData = {
  schemaVersion: 1,
  circle: 1,
  baseCostPe: 1,
  elements: ["knowledge"],
  execution: "Ação padrão",
  range: "Curto",
  target: "1 ser ou objeto",
  duration: "Cena",
  resistance: "Vontade",
  description: "Cria uma luz equivalente a uma lanterna.",
  discente: "A luz revela criaturas invisíveis.",
  verdadeiro: "A luz ilumina toda a cena.",
  requiresPath99Slug: null,
};

const BARREIRA_RITUAL_DATA: RitualOptionData = {
  schemaVersion: 1,
  circle: 2,
  baseCostPe: 3,
  elements: ["blood", "energy"],
  execution: "Reação",
  range: "Pessoal",
  target: "Você",
  duration: "1 turno",
  resistance: "Vigor",
  description: "Ergue uma barreira protetora.",
  discente: "A barreira absorve dano extra.",
  verdadeiro: "A barreira protege aliados próximos.",
  requiresPath99Slug: null,
};

export function createRules(): PlayRulesCatalog {
  return {
    skills: [
      { slug: "percepcao", name: "Percepção" },
      { slug: "investigacao", name: "Investigação" },
    ],
    rituals: [
      {
        slug: "luz",
        name: "Luz",
        minNex: 5,
        maxRank: 3,
        requiredClassSlug: null,
        data: LUZ_RITUAL_DATA,
      },
      {
        slug: "barreira",
        name: "Barreira",
        minNex: 10,
        maxRank: 3,
        requiredClassSlug: "ocultista",
        data: BARREIRA_RITUAL_DATA,
      },
    ],
  };
}

function createGmClues(): GmClueSummary[] {
  return [
    {
      id: "clue-1",
      kind: "text",
      gmLabel: "Rótulo ultrassecreto",
      title: "Carta na mesa",
    },
    {
      id: "clue-gm-2",
      kind: "image",
      gmLabel: "Foto lacrada",
      title: "Foto da capela",
    },
    {
      id: "clue-gm-3",
      kind: "text",
      gmLabel: "Mapa dobrado",
      title: "Mapa rasgado",
    },
  ];
}

function createMonsters(): MonsterOption[] {
  return [
    { id: "monster-1", name: "Cão Espectral" },
    { id: "monster-2", name: "Sombra" },
  ];
}

function createClueDetails(): Record<string, GrantedClueDetail> {
  return {
    "clue-1": {
      id: "clue-1",
      kind: "text",
      title: "Carta na mesa",
      style: "plain-document",
      content: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Texto da carta" }],
          },
        ],
      },
    },
    "clue-img-1": {
      id: "clue-img-1",
      kind: "image",
      title: "Foto da capela",
      style: null,
      altText: "Foto antiga da capela",
      transcription: "Verso: 1927",
    },
  };
}

function createHub(viewerRole: "gm" | "player", active: boolean): PlayCampaign {
  return {
    id: CAMPAIGN_ID,
    ownerUserId: "user-gm",
    name: "Sinos da Serra",
    description: "Mistério na neblina",
    viewerRole,
    playSession: active
      ? { status: "active", activeSessionId: SESSION_ID }
      : { status: "idle", activeSessionId: null },
    members: [
      {
        userId: "user-p1",
        shortCode: "lf-abc123",
        name: "Marcos",
        role: "player",
      },
      {
        userId: "user-p2",
        shortCode: "lf-def456",
        name: "Helena",
        role: "player",
      },
    ],
    characters: [
      {
        id: "pc-1",
        ownerUserId: "user-p1",
        name: "Agente Rafael",
        status: "active",
      },
      {
        id: "pc-2",
        ownerUserId: "user-p2",
        name: "Detetive Júlia",
        status: "active",
      },
    ],
    npcs:
      viewerRole === "gm"
        ? [
            {
              id: "npc-threat-1",
              name: "Zelador Sombrio",
              npcMode: "threat",
              status: "active",
            },
            {
              id: "npc-narr-1",
              name: "Padre Bento",
              npcMode: "narrative",
              status: "active",
            },
          ]
        : [],
  };
}

export function createHarness(overrides: HarnessOverrides = {}): Harness {
  const viewerRole = overrides.viewerRole ?? "player";
  const active = overrides.active ?? true;
  const userId =
    overrides.userId ?? (viewerRole === "gm" ? "user-gm" : "user-p1");
  const hub = createHub(viewerRole, active);
  const sessions = active ? [createSession()] : [];

  const state: HarnessState = {
    userId,
    authorName: viewerRole === "gm" ? "Mestre" : "Marcos",
    hub,
    sessions,
    feed: { items: [], nextBeforeSequence: null },
    olderFeed: null,
    encounter: null,
    playStates: {
      "pc-1": createBaseState(),
      "pc-2": createBaseState({
        currentHp: 6,
        maxHp: 8,
        gmNotes: "Notas da Júlia",
      }),
      "npc-threat-1": createBaseState({
        currentHp: 12,
        maxHp: 12,
        gmNotes: "Segredo da ameaça",
      }),
    },
    inventories: {
      "pc-1": createBaseInventory(),
      "pc-2": createBaseInventory(),
      "npc-threat-1": createBaseInventory(),
    },
    characters: {
      "pc-1": createBaseCharacter(),
      "pc-2": createBaseCharacter({
        id: "pc-2",
        name: "Detetive Júlia",
      }),
      "npc-threat-1": createBaseCharacter({
        id: "npc-threat-1",
        name: "Zelador Sombrio",
        kind: "npc",
        skills: [],
      }),
    },
    board: [],
    boardNotes: [],
    boardConnections: [],
    rules: createRules(),
    gmClues: viewerRole === "gm" ? createGmClues() : [],
    monsters: viewerRole === "gm" ? createMonsters() : [],
    clueDetails: createClueDetails(),
    requests: [],
    tick: 0,
    nextSequence: 100,
    nextCombatantNumber: 1,
    override: null,
  };

  return {
    state,
    install: (apiFetchMock) => installHarness(apiFetchMock, state),
    requestsFor: (method, suffix) =>
      state.requests.filter(
        (request) => request.method === method && request.path.endsWith(suffix),
      ),
  };
}

function nextTimestamp(state: HarnessState): string {
  state.tick += 1;
  return new Date(1_700_000_000_000 + state.tick * 1000).toISOString();
}

function parseBody(init?: RequestInit): Record<string, unknown> {
  if (typeof init?.body !== "string" || init.body.trim() === "") {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(init.body);
    if (typeof parsed === "object" && parsed !== null) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return {};
  }
  return {};
}

export function installHarness(
  apiFetchMock: ReturnType<typeof vi.fn>,
  state: HarnessState,
): void {
  apiFetchMock.mockImplementation(
    async (input: string, init?: RequestInit): Promise<MockResponse> => {
      const url = new URL(input);
      const request: RecordedRequest = {
        method: (init?.method ?? "GET").toUpperCase(),
        path: url.pathname.replace(/^\/api\/backend/, ""),
        search: url.search,
        url,
        body: parseBody(init),
      };
      state.requests.push(request);
      const override = state.override?.(request);
      if (override) {
        return override;
      }
      return handleRequest(state, request);
    },
  );
}

function notFound(): MockResponse {
  return jsonResponse({ message: "Not found" }, 404);
}

function handleRequest(
  state: HarnessState,
  request: RecordedRequest,
): MockResponse {
  const { method, path, body } = request;

  if (method === "GET" && path === "/auth/me") {
    return jsonResponse({ id: state.userId });
  }
  if (method === "GET" && path === `/campaigns/${CAMPAIGN_ID}`) {
    return jsonResponse(state.hub);
  }
  if (method === "GET" && path === "/characters/ruleset") {
    return jsonResponse(state.rules);
  }
  if (method === "GET" && path === "/monsters") {
    return jsonResponse(state.monsters);
  }
  if (method === "GET" && path === `/campaigns/${CAMPAIGN_ID}/clues`) {
    return jsonResponse(state.gmClues);
  }

  if (path === `/campaigns/${CAMPAIGN_ID}/clue-board`) {
    if (method === "GET") {
      return jsonResponse({
        clues: state.board,
        notes: state.boardNotes,
        connections: state.boardConnections,
      });
    }
    if (method === "POST") {
      const clueId = typeof body.clueId === "string" ? body.clueId : "";
      const existing = state.board.find((entry) => entry.clueId === clueId);
      if (existing) {
        return jsonResponse(existing, 200);
      }
      const gmClue = state.gmClues.find((clue) => clue.id === clueId);
      const inventoryClue = Object.values(state.inventories)
        .flatMap((inventory) => inventory.clues)
        .find((clue) => clue.id === clueId);
      const detail = state.clueDetails[clueId];
      const kind =
        gmClue?.kind ?? inventoryClue?.kind ?? detail?.kind ?? "text";
      const entry = createBoardEntry({
        clueId,
        kind,
        title:
          gmClue?.title ?? inventoryClue?.title ?? detail?.title ?? "Pista",
        style: kind === "text" ? (detail?.style ?? "plain-document") : null,
        content: detail?.content ?? EMPTY_DOC,
        altText: detail?.altText ?? null,
        transcription: detail?.transcription ?? null,
        publishedByUserId: state.userId,
        publishedByRole: state.hub.viewerRole,
        positionX: typeof body.positionX === "number" ? body.positionX : 0,
        positionY: typeof body.positionY === "number" ? body.positionY : 0,
        publishedAt: nextTimestamp(state),
        updatedAt: nextTimestamp(state),
      });
      state.board = [
        entry,
        ...state.board.filter((item) => item.clueId !== clueId),
      ];
      return jsonResponse(entry, 201);
    }
  }

  if (
    method === "POST" &&
    path === `/campaigns/${CAMPAIGN_ID}/clue-board/notes`
  ) {
    const now = nextTimestamp(state);
    const note: ClueBoardNote = {
      id: `note-${state.nextSequence}`,
      authorUserId: state.userId,
      authorName: state.authorName,
      authorRole: state.hub.viewerRole,
      text: typeof body.text === "string" ? body.text.trim() : "",
      paperColor:
        typeof body.paperColor === "string"
          ? body.paperColor.toLowerCase()
          : "#f5e1a4",
      textColor:
        typeof body.textColor === "string"
          ? body.textColor.toLowerCase()
          : "#1f1915",
      positionX: typeof body.positionX === "number" ? body.positionX : 0,
      positionY: typeof body.positionY === "number" ? body.positionY : 0,
      createdAt: now,
      updatedAt: now,
    };
    state.nextSequence += 1;
    state.boardNotes = [...state.boardNotes, note];
    return jsonResponse(note, 201);
  }

  const noteMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/clue-board/notes/([^/]+)$`,
  ).exec(path);
  if (noteMatch) {
    const noteId = decodeURIComponent(noteMatch[1] ?? "");
    const existing = state.boardNotes.find((n) => n.id === noteId);
    if (!existing) {
      return notFound();
    }
    if (method === "PATCH") {
      const updated: ClueBoardNote = {
        ...existing,
        ...(typeof body.text === "string" ? { text: body.text } : {}),
        ...(typeof body.paperColor === "string"
          ? { paperColor: body.paperColor.toLowerCase() }
          : {}),
        ...(typeof body.textColor === "string"
          ? { textColor: body.textColor.toLowerCase() }
          : {}),
        ...(typeof body.positionX === "number"
          ? { positionX: body.positionX }
          : {}),
        ...(typeof body.positionY === "number"
          ? { positionY: body.positionY }
          : {}),
        updatedAt: nextTimestamp(state),
      };
      state.boardNotes = state.boardNotes.map((n) =>
        n.id === noteId ? updated : n,
      );
      return jsonResponse(updated);
    }
    if (method === "DELETE") {
      state.boardNotes = state.boardNotes.filter((n) => n.id !== noteId);
      state.boardConnections = state.boardConnections.filter(
        (c) =>
          !(c.source.kind === "note" && c.source.id === noteId) &&
          !(c.target.kind === "note" && c.target.id === noteId),
      );
      return jsonResponse({}, 204);
    }
  }

  if (
    method === "POST" &&
    path === `/campaigns/${CAMPAIGN_ID}/clue-board/connections`
  ) {
    const now = nextTimestamp(state);
    const conn: ClueBoardConnection = {
      id: `conn-${state.nextSequence}`,
      source: body.source as ClueBoardConnection["source"],
      target: body.target as ClueBoardConnection["target"],
      label: typeof body.label === "string" ? body.label : null,
      threadColor:
        typeof body.threadColor === "string"
          ? body.threadColor.toLowerCase()
          : "#b91c1c",
      labelTextColor:
        typeof body.labelTextColor === "string"
          ? body.labelTextColor.toLowerCase()
          : "#f5efe2",
      createdAt: now,
      updatedAt: now,
    };
    state.nextSequence += 1;
    state.boardConnections = [...state.boardConnections, conn];
    return jsonResponse(conn, 201);
  }

  const connMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/clue-board/connections/([^/]+)$`,
  ).exec(path);
  if (connMatch) {
    const connId = decodeURIComponent(connMatch[1] ?? "");
    const existing = state.boardConnections.find((c) => c.id === connId);
    if (!existing) {
      return notFound();
    }
    if (method === "PATCH") {
      const updated: ClueBoardConnection = {
        ...existing,
        ...(body.label === null || typeof body.label === "string"
          ? { label: body.label }
          : {}),
        ...(typeof body.threadColor === "string"
          ? { threadColor: body.threadColor.toLowerCase() }
          : {}),
        ...(typeof body.labelTextColor === "string"
          ? { labelTextColor: body.labelTextColor.toLowerCase() }
          : {}),
        updatedAt: nextTimestamp(state),
      };
      state.boardConnections = state.boardConnections.map((c) =>
        c.id === connId ? updated : c,
      );
      return jsonResponse(updated);
    }
    if (method === "DELETE") {
      state.boardConnections = state.boardConnections.filter(
        (c) => c.id !== connId,
      );
      return jsonResponse({}, 204);
    }
  }

  if (
    method === "POST" &&
    path === `/campaigns/${CAMPAIGN_ID}/clue-board/clear`
  ) {
    state.boardConnections = [];
    if (body.scope === "notes-and-connections") {
      state.boardNotes = [];
    }
    return jsonResponse({
      clues: state.board,
      notes: state.boardNotes,
      connections: state.boardConnections,
    });
  }

  const boardMove = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/clue-board/([^/]+)/position$`,
  ).exec(path);
  if (method === "PATCH" && boardMove) {
    const clueId = decodeURIComponent(boardMove[1] ?? "");
    const existing = state.board.find((entry) => entry.clueId === clueId);
    if (!existing) {
      return notFound();
    }
    const updated: ClueBoardEntry = {
      ...existing,
      positionX:
        typeof body.positionX === "number"
          ? body.positionX
          : existing.positionX,
      positionY:
        typeof body.positionY === "number"
          ? body.positionY
          : existing.positionY,
      updatedAt: nextTimestamp(state),
    };
    state.board = state.board.map((entry) =>
      entry.clueId === clueId ? updated : entry,
    );
    return jsonResponse(updated);
  }

  const boardDelete = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/clue-board/([^/]+)$`,
  ).exec(path);
  if (method === "DELETE" && boardDelete) {
    const clueId = decodeURIComponent(boardDelete[1] ?? "");
    state.board = state.board.filter((entry) => entry.clueId !== clueId);
    state.boardConnections = state.boardConnections.filter(
      (c) =>
        !(c.source.kind === "clue" && c.source.id === clueId) &&
        !(c.target.kind === "clue" && c.target.id === clueId),
    );
    return jsonResponse({}, 204);
  }

  const custodyMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/clues/([^/]+)/custody$`,
  ).exec(path);
  if (method === "PUT" && custodyMatch) {
    const toCharacterId =
      typeof body.toCharacterId === "string" ? body.toCharacterId : null;
    return jsonResponse({
      characterId: toCharacterId,
      characterName: state.characters[toCharacterId ?? ""]?.name ?? null,
      isDormant: false,
      updatedAt: nextTimestamp(state),
    });
  }

  if (path === `/campaigns/${CAMPAIGN_ID}/play-sessions`) {
    if (method === "GET") {
      return jsonResponse({ items: state.sessions, nextCursor: null });
    }
    if (method === "POST") {
      const session = createSession({
        id: "sess-new",
        startedByUserId: state.userId,
        startedAt: nextTimestamp(state),
      });
      state.sessions = [session];
      state.hub = {
        ...state.hub,
        playSession: { status: "active", activeSessionId: session.id },
      };
      state.feed = { items: [], nextBeforeSequence: null };
      state.encounter = null;
      return jsonResponse(session, 201);
    }
  }

  const endMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/play-sessions/([^/]+)/end$`,
  ).exec(path);
  if (method === "POST" && endMatch) {
    const sessionId = decodeURIComponent(endMatch[1] ?? "");
    const existing = state.sessions.find((item) => item.id === sessionId);
    const ended = createSession({
      ...existing,
      id: sessionId,
      status: "ended",
      endedByUserId: state.userId,
      endedAt: nextTimestamp(state),
    });
    state.sessions = state.sessions.map((item) =>
      item.id === sessionId ? ended : item,
    );
    state.hub = {
      ...state.hub,
      playSession: { status: "idle", activeSessionId: null },
    };
    return jsonResponse(ended);
  }

  const feedMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/play-sessions/([^/]+)/feed$`,
  ).exec(path);
  if (method === "GET" && feedMatch) {
    if (request.url.searchParams.has("beforeSequence")) {
      return jsonResponse(
        state.olderFeed ?? { items: [], nextBeforeSequence: null },
      );
    }
    return jsonResponse(state.feed);
  }

  const chatMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/play-sessions/([^/]+)/chat$`,
  ).exec(path);
  if (method === "POST" && chatMatch) {
    const sessionId = decodeURIComponent(chatMatch[1] ?? "");
    const entry = createFeedEntry({
      id: `feed-${state.nextSequence}`,
      sequence: state.nextSequence,
      sessionId,
      kind: "chat",
      visibility: body.visibility === "gm-only" ? "gm-only" : "table",
      authorUserId: state.userId,
      authorName: state.authorName,
      characterId: null,
      characterName: null,
      message: typeof body.message === "string" ? body.message : "",
    });
    state.nextSequence += 1;
    state.feed = { ...state.feed, items: [...state.feed.items, entry] };
    return jsonResponse(entry, 201);
  }

  const rollsMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/play-sessions/([^/]+)/rolls$`,
  ).exec(path);
  if (method === "POST" && rollsMatch) {
    const sessionId = decodeURIComponent(rollsMatch[1] ?? "");
    const mode: DiceRollResult["mode"] =
      body.mode === "attribute"
        ? "attribute"
        : body.mode === "skill"
          ? "skill"
          : "formula";
    const flatModifier =
      typeof body.flatModifier === "number" ? body.flatModifier : 0;
    const formula = typeof body.formula === "string" ? body.formula : null;
    const roll = createRoll({
      mode,
      attribute: typeof body.attribute === "string" ? body.attribute : null,
      attributeValue: mode === "attribute" ? 2 : null,
      skillSlug: typeof body.skillSlug === "string" ? body.skillSlug : null,
      training: mode === "skill" ? "trained" : null,
      formula: formula ?? (mode === "formula" ? "1d20" : null),
      terms: formula
        ? [
            {
              sign: 1,
              expression: formula,
              dice: [12],
              sides: 20,
              subtotal: 12,
            },
          ]
        : [],
      flatModifier,
      total: 12 + flatModifier,
    });
    const effectiveVisibility: FeedEntry["visibility"] =
      state.hub.viewerRole === "gm"
        ? "gm-only"
        : body.visibility === "gm-only"
          ? "gm-only"
          : "table";
    const entry = createFeedEntry({
      id: `feed-${state.nextSequence}`,
      sequence: state.nextSequence,
      sessionId,
      kind: "dice-roll",
      visibility: effectiveVisibility,
      authorUserId: state.userId,
      authorName: state.authorName,
      characterId:
        typeof body.characterId === "string" ? body.characterId : null,
      characterName: null,
      message: null,
      roll,
    });
    state.nextSequence += 1;
    state.feed = { ...state.feed, items: [...state.feed.items, entry] };
    return jsonResponse(entry, 201);
  }

  const encounterMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/play-sessions/([^/]+)/encounter$`,
  ).exec(path);
  if (encounterMatch) {
    const sessionId = decodeURIComponent(encounterMatch[1] ?? "");
    if (method === "GET") {
      return jsonResponse(state.encounter);
    }
    if (method === "POST") {
      const now = nextTimestamp(state);
      state.encounter = createEncounter({
        sessionId,
        createdAt: now,
        updatedAt: now,
      });
      return jsonResponse(state.encounter, 201);
    }
    if (method === "DELETE") {
      state.encounter = null;
      return jsonResponse({}, 204);
    }
  }

  const combatantsMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/play-sessions/([^/]+)/encounter/combatants$`,
  ).exec(path);
  if (method === "POST" && combatantsMatch) {
    const sessionId = decodeURIComponent(combatantsMatch[1] ?? "");
    let encounter = state.encounter;
    if (!encounter) {
      const now = nextTimestamp(state);
      encounter = createEncounter({
        sessionId,
        createdAt: now,
        updatedAt: now,
      });
    }
    const sourceKind: EncounterCombatant["sourceKind"] =
      body.sourceKind === "pc" ||
      body.sourceKind === "npc" ||
      body.sourceKind === "monster-instance"
        ? body.sourceKind
        : "pc";
    let name = "Combatente";
    let characterId: string | null = null;
    let monsterId: string | null = null;
    let label =
      typeof body.label === "string" && body.label.trim()
        ? body.label.trim()
        : null;
    if (sourceKind === "monster-instance") {
      monsterId = typeof body.monsterId === "string" ? body.monsterId : null;
      name =
        state.monsters.find((item) => item.id === monsterId)?.name ?? "Monstro";
      if (!label) {
        const count = encounter.combatants.filter(
          (item) =>
            item.sourceKind === "monster-instance" &&
            item.monsterId === monsterId,
        ).length;
        label = `#${count + 1}`;
      }
    } else {
      characterId =
        typeof body.characterId === "string" ? body.characterId : null;
      name =
        state.characters[characterId ?? ""]?.name ??
        (sourceKind === "npc" ? "Ameaça" : "Personagem");
    }
    const now = nextTimestamp(state);
    const playState = state.playStates[characterId ?? ""];
    const combatant = createCombatant({
      id: `combatant-${state.nextCombatantNumber}`,
      sessionId,
      sourceKind,
      characterId,
      monsterId,
      name,
      label,
      currentHp:
        sourceKind === "monster-instance" ? 10 : (playState?.currentHp ?? 10),
      maxHp: sourceKind === "monster-instance" ? 10 : (playState?.maxHp ?? 10),
      insertionOrder: encounter.combatants.length,
      createdAt: now,
      updatedAt: now,
    });
    state.nextCombatantNumber += 1;
    state.encounter = {
      ...encounter,
      combatants: [...encounter.combatants, combatant],
      updatedAt: now,
    };
    return jsonResponse(state.encounter, 201);
  }

  const combatantMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/play-sessions/([^/]+)/encounter/combatants/([^/]+)$`,
  ).exec(path);
  if (combatantMatch && (method === "PATCH" || method === "DELETE")) {
    const combatantId = decodeURIComponent(combatantMatch[2] ?? "");
    const encounter = state.encounter;
    if (!encounter) {
      return notFound();
    }
    const now = nextTimestamp(state);
    if (method === "PATCH") {
      state.encounter = {
        ...encounter,
        updatedAt: now,
        combatants: encounter.combatants.map((item) =>
          item.id === combatantId
            ? {
                ...item,
                ...(typeof body.currentHp === "number"
                  ? { currentHp: body.currentHp }
                  : {}),
                ...(typeof body.conditions === "string"
                  ? { conditions: body.conditions }
                  : {}),
                ...(typeof body.isHpVisibleToPlayers === "boolean"
                  ? { isHpVisibleToPlayers: body.isHpVisibleToPlayers }
                  : {}),
                updatedAt: now,
              }
            : item,
        ),
      };
    } else {
      state.encounter = {
        ...encounter,
        updatedAt: now,
        combatants: encounter.combatants.filter(
          (item) => item.id !== combatantId,
        ),
        activeCombatantId:
          encounter.activeCombatantId === combatantId
            ? null
            : encounter.activeCombatantId,
      };
    }
    return jsonResponse(state.encounter);
  }

  const initiativeMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/play-sessions/([^/]+)/encounter/roll-initiative$`,
  ).exec(path);
  if (method === "POST" && initiativeMatch) {
    const encounter = state.encounter;
    if (!encounter) {
      return notFound();
    }
    const now = nextTimestamp(state);
    const combatants = encounter.combatants.map((item, index) => ({
      ...item,
      initiative: 20 - index,
      initiativeAgility: 2,
      updatedAt: now,
    }));
    state.encounter = {
      ...encounter,
      combatants,
      round: 1,
      activeCombatantId: combatants[0]?.id ?? null,
      updatedAt: now,
    };
    const summary = combatants
      .map((item) => `${item.name} (${item.initiative})`)
      .join(", ");
    const initEntry = createFeedEntry({
      id: `feed-${state.nextSequence}`,
      sequence: state.nextSequence,
      sessionId: encounter.sessionId,
      kind: "combat-event",
      visibility: "table",
      authorUserId: state.userId,
      authorName: state.authorName,
      characterId: null,
      characterName: null,
      message: `Ordem de iniciativa rolada: ${summary}`,
    });
    state.nextSequence += 1;
    state.feed = { ...state.feed, items: [...state.feed.items, initEntry] };
    return jsonResponse(state.encounter);
  }

  const turnMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/play-sessions/([^/]+)/encounter/turn$`,
  ).exec(path);
  if (method === "POST" && turnMatch) {
    const encounter = state.encounter;
    if (!encounter) {
      return notFound();
    }
    const count = encounter.combatants.length;
    if (count === 0) {
      return jsonResponse(encounter);
    }
    const direction = body.direction === "previous" ? "previous" : "next";
    const currentIndex = encounter.combatants.findIndex(
      (item) => item.id === encounter.activeCombatantId,
    );
    let nextIndex = 0;
    let nextRound = encounter.round;
    if (currentIndex === -1) {
      nextIndex = 0;
    } else if (direction === "next") {
      nextIndex = (currentIndex + 1) % count;
      if (nextIndex === 0) {
        nextRound += 1;
      }
    } else {
      nextIndex = (currentIndex - 1 + count) % count;
    }
    state.encounter = {
      ...encounter,
      round: nextRound,
      activeCombatantId: encounter.combatants[nextIndex]?.id ?? null,
      updatedAt: nextTimestamp(state),
    };
    return jsonResponse(state.encounter);
  }

  const attackMatch = new RegExp(
    `^/campaigns/${CAMPAIGN_ID}/play-sessions/([^/]+)/encounter/combatants/([^/]+)/attack$`,
  ).exec(path);
  if (method === "POST" && attackMatch) {
    const sessionId = decodeURIComponent(attackMatch[1] ?? "");
    const attackId = typeof body.attackId === "string" ? body.attackId : "";
    const entry = createFeedEntry({
      id: `feed-${state.nextSequence}`,
      sequence: state.nextSequence,
      sessionId,
      kind: "dice-roll",
      visibility: "gm-only",
      authorUserId: state.userId,
      authorName: state.authorName,
      characterId: null,
      characterName: null,
      message: `Ataque: ${attackId}`,
      roll: createRoll({
        mode: "formula",
        formula: "1d20+2",
        total: 14,
      }),
    });
    state.nextSequence += 1;
    state.feed = { ...state.feed, items: [...state.feed.items, entry] };
    return jsonResponse(entry, 201);
  }

  const playStateMatch = new RegExp(`^/characters/([^/]+)/play-state$`).exec(
    path,
  );
  if (playStateMatch) {
    const characterId = decodeURIComponent(playStateMatch[1] ?? "");
    const current = state.playStates[characterId];
    if (!current) {
      return notFound();
    }
    if (method === "GET") {
      return jsonResponse(current);
    }
    if (method === "PATCH") {
      if ("gmNotes" in body && state.hub.viewerRole !== "gm") {
        return jsonResponse(
          { message: "Only the campaign GM can edit private notes" },
          403,
        );
      }
      if ("prestigePoints" in body && state.hub.viewerRole !== "gm") {
        return jsonResponse(
          { message: "Only the campaign GM can edit prestige points" },
          403,
        );
      }
      const nextPrestigePoints =
        typeof body.prestigePoints === "number" &&
        Number.isInteger(body.prestigePoints) &&
        body.prestigePoints >= 0 &&
        body.prestigePoints <= 9999
          ? body.prestigePoints
          : undefined;
      const updated: PlayState = {
        ...current,
        ...(nextPrestigePoints !== undefined
          ? {
              prestigePoints: nextPrestigePoints,
              patent: computePatentPreview(nextPrestigePoints),
            }
          : {}),
        ...(typeof body.currentHp === "number"
          ? { currentHp: body.currentHp }
          : {}),
        ...(typeof body.currentSan === "number"
          ? { currentSan: body.currentSan }
          : {}),
        ...(typeof body.currentEp === "number"
          ? { currentEp: body.currentEp }
          : {}),
        ...(typeof body.conditions === "string"
          ? { conditions: body.conditions }
          : {}),
        ...(typeof body.temporaryEffects === "string"
          ? { temporaryEffects: body.temporaryEffects }
          : {}),
        ...(body.gmNotes === null || typeof body.gmNotes === "string"
          ? { gmNotes: body.gmNotes === "" ? null : body.gmNotes }
          : {}),
        updatedAt: nextTimestamp(state),
      };
      state.playStates[characterId] = updated;
      return jsonResponse(updated);
    }
  }

  const ritualMatch = new RegExp(`^/characters/([^/]+)/rituals/([^/]+)$`).exec(
    path,
  );
  if (ritualMatch) {
    const characterId = decodeURIComponent(ritualMatch[1] ?? "");
    const slug = decodeURIComponent(ritualMatch[2] ?? "");
    const current = state.playStates[characterId];
    if (!current) {
      return notFound();
    }
    if (method === "PUT") {
      const definition = state.rules.rituals.find(
        (ritual) => ritual.slug === slug,
      );
      const ritual: CampaignRitual = {
        slug,
        name: definition?.name ?? slug,
        rank: typeof body.rank === "number" ? body.rank : 1,
        maxRank: definition?.maxRank ?? 5,
      };
      const exists = current.rituals.some((item) => item.slug === slug);
      state.playStates[characterId] = {
        ...current,
        rituals: exists
          ? current.rituals.map((item) => (item.slug === slug ? ritual : item))
          : [...current.rituals, ritual],
        updatedAt: nextTimestamp(state),
      };
      return jsonResponse(ritual);
    }
    if (method === "DELETE") {
      state.playStates[characterId] = {
        ...current,
        rituals: current.rituals.filter((item) => item.slug !== slug),
        updatedAt: nextTimestamp(state),
      };
      return jsonResponse({}, 204);
    }
  }

  const inventoryMatch = new RegExp(`^/characters/([^/]+)/inventory$`).exec(
    path,
  );
  if (method === "GET" && inventoryMatch) {
    const characterId = decodeURIComponent(inventoryMatch[1] ?? "");
    const inventory = state.inventories[characterId];
    return inventory ? jsonResponse(inventory) : notFound();
  }

  const inventoryItemMatch = new RegExp(
    `^/characters/([^/]+)/inventory/([^/]+)$`,
  ).exec(path);
  if (method === "PATCH" && inventoryItemMatch) {
    const characterId = decodeURIComponent(inventoryItemMatch[1] ?? "");
    const itemId = decodeURIComponent(inventoryItemMatch[2] ?? "");
    const inventory = state.inventories[characterId];
    if (!inventory) {
      return notFound();
    }
    const category = body.category;
    if (
      typeof category !== "number" ||
      !Number.isInteger(category) ||
      category < 0 ||
      category > 4
    ) {
      return jsonResponse({ message: "Invalid category" }, 400);
    }
    const items = inventory.items.map((item) =>
      item.id === itemId ? { ...item, category } : item,
    );
    const targetItem = items.find((item) => item.id === itemId);
    if (!targetItem) {
      return notFound();
    }
    const patent =
      state.playStates[characterId]?.patent ?? computePatentPreview(0);
    const summary = summarizePatentInventoryLimits(
      patent,
      items.map((item) => ({
        category: item.category ?? 0,
        quantity: item.quantity,
      })),
    );
    state.inventories[characterId] = { ...inventory, items, patent: summary };
    return jsonResponse(targetItem);
  }

  const clueDetailMatch = new RegExp(
    `^/characters/([^/]+)/inventory/clues/([^/]+)$`,
  ).exec(path);
  if (method === "GET" && clueDetailMatch) {
    const clueId = decodeURIComponent(clueDetailMatch[2] ?? "");
    const detail = state.clueDetails[clueId];
    return detail ? jsonResponse(detail) : notFound();
  }

  const characterMatch = new RegExp(`^/characters/([^/]+)$`).exec(path);
  if (method === "GET" && characterMatch) {
    const characterId = decodeURIComponent(characterMatch[1] ?? "");
    const character = state.characters[characterId];
    return character ? jsonResponse(character) : notFound();
  }

  return notFound();
}

export function createFakeSocket(): FakeSocketController {
  let handlers: PlaySessionEventHandlers | null = null;
  const connectMock = vi.fn();
  const disconnectMock = vi.fn();
  const disableReconnectMock = vi.fn();
  const emitJoinMock = vi.fn();
  const emitLeaveMock = vi.fn();
  const bindHandlers = vi.fn((next: PlaySessionEventHandlers) => {
    handlers = next;
    return () => {
      if (handlers === next) {
        handlers = null;
      }
    };
  });

  const socket: PlaySessionSocket = {
    connect: connectMock,
    disconnect: disconnectMock,
    disableReconnect: disableReconnectMock,
    emitJoin: emitJoinMock,
    emitLeave: emitLeaveMock,
    bindHandlers,
  };

  function trigger<K extends keyof PlaySessionEventHandlers>(
    event: K,
    ...args: Parameters<PlaySessionEventHandlers[K]>
  ): void {
    const current = handlers;
    if (!current) {
      throw new Error(`No socket handlers bound for ${event}`);
    }
    const callback = current[event];
    Reflect.apply(callback, current, [...args]);
  }

  return {
    socket,
    handlers: () => handlers,
    connectMock,
    disconnectMock,
    disableReconnectMock,
    emitJoinMock,
    emitLeaveMock,
    trigger,
    reconnect: () => {
      trigger("disconnect", "transport close");
      trigger("connect");
    },
  };
}

export function createPresenceEvent(overrides: {
  userId: string;
  action: "joined" | "left";
  onlineUserIds: string[];
  role?: "gm" | "player";
}): {
  campaignId: string;
  userId: string;
  role: "gm" | "player";
  action: "joined" | "left";
  connected: boolean;
  onlineUserIds: string[];
  occurredAt: string;
} {
  return {
    campaignId: CAMPAIGN_ID,
    userId: overrides.userId,
    role: overrides.role ?? "player",
    action: overrides.action,
    connected: overrides.action === "joined",
    onlineUserIds: overrides.onlineUserIds,
    occurredAt: DEFAULT_TIMESTAMP,
  };
}

export function createClueAlertEvent(
  overrides: Partial<ClueAlertEvent> = {},
): ClueAlertEvent {
  return {
    campaignId: CAMPAIGN_ID,
    clueId: "clue-1",
    kind: "text",
    title: "Carta na mesa",
    characterId: "pc-1",
    occurredAt: DEFAULT_TIMESTAMP,
    ...overrides,
  };
}
