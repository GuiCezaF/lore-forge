import { readFileSync } from "node:fs";
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { ReactNode } from "react";
import { GrantedClueReader } from "@/app/components/clues/granted-clue-reader";
import { renderWithIntl } from "@/test/render-with-intl";
import {
  CAMPAIGN_ID,
  INVENTORY_IMAGE_CLUE,
  INVENTORY_TEXT_CLUE,
  SESSION_ID,
  createBaseInventory,
  createBaseState,
  createBoardEntry,
  createClueAlertEvent,
  createCombatant,
  createEncounter,
  createFakeSocket,
  createFeedEntry,
  createHarness,
  createPresenceEvent,
  jsonResponse,
  type FakeSocketController,
} from "./play-test-fixtures";
import PlaySessionPage from "./page";

const apiFetch = vi.hoisted(() => vi.fn());
const createPlaySessionSocketMock = vi.hoisted(() => vi.fn());
const routeParams = vi.hoisted(() => ({ campaignId: "camp-1" }));

vi.mock("@/lib/api-client", () => ({ apiFetch }));
vi.mock("@/lib/play-session-socket", () => ({
  createPlaySessionSocket: createPlaySessionSocketMock,
}));
vi.mock("next/navigation", () => ({
  useParams: () => routeParams,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));
vi.mock("@/app/components/clues/clue-document", () => ({
  ClueDocument: ({ style }: { style: string }) => (
    <article data-clue-style={style}>
      <p>Documento da pista</p>
    </article>
  ),
}));

let fake: FakeSocketController;

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value: function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value: function close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
  });
});

beforeEach(() => {
  apiFetch.mockReset();
  createPlaySessionSocketMock.mockReset();
  fake = createFakeSocket();
  createPlaySessionSocketMock.mockReturnValue(fake.socket);
  routeParams.campaignId = CAMPAIGN_ID;
  window.history.replaceState(null, "", `/campaigns/${CAMPAIGN_ID}/play`);
});

afterEach(() => {
  cleanup();
});

async function renderWorkspace(): Promise<void> {
  renderWithIntl(<PlaySessionPage />);
  await screen.findByRole("heading", { name: "Sinos da Serra" });
}

function getSectionByHeading(name: string): HTMLElement {
  const heading = screen.getByRole("heading", { name });
  const section = heading.closest("section");
  if (!(section instanceof HTMLElement)) {
    throw new Error(`Section not found for ${name}`);
  }
  return section;
}

function getCardByLabel(label: string): HTMLElement {
  const input = screen.getByLabelText(label);
  const card = input.closest("li");
  if (!(card instanceof HTMLElement)) {
    throw new Error(`Card not found for ${label}`);
  }
  return card;
}

describe("PlaySessionPage", () => {
  it("hydrates workspace and renders online presence", async () => {
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    const harness = createHarness({ viewerRole: "player" });
    harness.state.feed = {
      items: [
        createFeedEntry({
          id: "feed-1",
          sequence: 1,
          message: "Mesa pronta",
        }),
      ],
      nextBeforeSequence: null,
    };
    harness.install(apiFetch);

    await renderWorkspace();
    await screen.findByText("Mesa pronta");

    const handlers = fake.handlers();
    expect(handlers).not.toBeNull();
    fake.trigger("connect");
    expect(fake.emitJoinMock).toHaveBeenCalledWith(CAMPAIGN_ID);
    expect(await screen.findByText("Conectado")).toBeInTheDocument();

    fake.trigger(
      "presence",
      createPresenceEvent({
        userId: "user-p2",
        action: "joined",
        onlineUserIds: ["user-gm", "user-p1", "user-p2"],
      }),
    );
    expect(await screen.findByText("Mestre")).toBeInTheDocument();
    expect(await screen.findByText("Helena")).toBeInTheDocument();
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
    expect(
      harness.requestsFor("GET", `/campaigns/${CAMPAIGN_ID}`),
    ).toHaveLength(1);
    expect(
      harness.requestsFor("GET", `/campaigns/${CAMPAIGN_ID}/clue-board`),
    ).toHaveLength(1);
    expect(
      harness.requestsFor("GET", `/play-sessions/${SESSION_ID}/feed`),
    ).toHaveLength(1);
    expect(
      harness.requestsFor("GET", `/play-sessions/${SESSION_ID}/encounter`),
    ).toHaveLength(1);
  });

  it("resyncs workspace state after reconnect", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.state.feed = {
      items: [
        createFeedEntry({
          id: "feed-1",
          sequence: 1,
          message: "Antes da queda",
        }),
      ],
      nextBeforeSequence: null,
    };
    harness.install(apiFetch);

    await renderWorkspace();
    await screen.findByText("Antes da queda");
    await screen.findByRole("button", { name: "Rolar Agilidade" });
    fake.trigger("connect");
    expect(fake.emitJoinMock).toHaveBeenCalledTimes(1);

    fake.trigger("disconnect", "transport close");
    const reconnecting = await screen.findByText("Reconectando à mesa…");
    expect(reconnecting).toHaveAttribute("aria-live", "polite");

    harness.state.feed = {
      items: [
        ...harness.state.feed.items,
        createFeedEntry({
          id: "feed-2",
          sequence: 2,
          message: "Depois da queda",
        }),
      ],
      nextBeforeSequence: null,
    };
    harness.state.playStates["pc-1"] = createBaseState({ currentHp: 4 });
    harness.state.board = [
      createBoardEntry({ clueId: "board-1", title: "Pista ressincronizada" }),
    ];
    harness.state.encounter = createEncounter({ round: 2 });

    const requestCountBefore = harness.state.requests.length;
    fake.trigger("connect");
    expect(fake.emitJoinMock).toHaveBeenCalledTimes(2);
    expect(fake.emitJoinMock).toHaveBeenLastCalledWith(CAMPAIGN_ID);

    await screen.findByText("Depois da queda");
    expect(screen.getByText("Rodada 2")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Quadro de Investigação/ }),
      ).toHaveTextContent("1 pistas · 0 notas"),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Quadro de Investigação/ }),
    );
    expect(
      await screen.findByText("Pista ressincronizada"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Valor atual de PV")).toHaveValue(4),
    );

    const resyncRequests = harness.state.requests.slice(requestCountBefore);
    expect(
      resyncRequests.some((request) =>
        request.path.endsWith(`/campaigns/${CAMPAIGN_ID}/play-sessions/active`),
      ),
    ).toBe(true);
    expect(
      resyncRequests.some((request) =>
        request.path.endsWith(`/play-sessions/${SESSION_ID}/feed`),
      ),
    ).toBe(true);
    expect(
      resyncRequests.some((request) =>
        request.path.endsWith(`/play-sessions/${SESSION_ID}/encounter`),
      ),
    ).toBe(true);
    expect(
      resyncRequests.some((request) =>
        request.path.endsWith(`/campaigns/${CAMPAIGN_ID}/clue-board`),
      ),
    ).toBe(true);
    expect(
      resyncRequests.some((request) =>
        request.path.endsWith("/characters/pc-1/play-state"),
      ),
    ).toBe(true);
  });

  it("lets gm start and end session with confirmation dialog", async () => {
    const harness = createHarness({ viewerRole: "gm", active: false });
    harness.install(apiFetch);

    await renderWorkspace();
    fake.trigger("connect");
    fireEvent.click(screen.getByRole("button", { name: "Iniciar sessão" }));

    const endSessionButton = await screen.findByRole("button", {
      name: "Encerrar sessão",
    });
    expect(endSessionButton.className).toContain("border-blood");
    expect(endSessionButton.className).toContain("bg-blood-deep/90");
    expect(endSessionButton.className).toContain("hover:bg-blood-hover");
    expect(endSessionButton.className).toContain("font-semibold");
    expect(
      document.querySelector('[data-session-end-divider="true"]'),
    ).not.toBeNull();
    const startRequest = harness.requestsFor(
      "POST",
      `/campaigns/${CAMPAIGN_ID}/play-sessions`,
    )[0];
    expect(startRequest).toBeDefined();
    expect(startRequest?.body).toEqual({});
    expect(screen.getByText("Sessão ativa")).toBeInTheDocument();

    fake.trigger(
      "feedEntry",
      createFeedEntry({
        id: "feed-live",
        sequence: 1,
        sessionId: "sess-new",
        message: "Mensagem preservada",
      }),
    );
    expect(await screen.findByText("Mensagem preservada")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Encerrar sessão" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Encerrar sessão?")).toBeInTheDocument();
    expect(harness.requestsFor("POST", "/end")).toHaveLength(0);

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirmar encerramento" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor("POST", "/play-sessions/sess-new/end"),
      ).toHaveLength(1),
    );
    await screen.findByText("Sessão encerrada");
    expect(screen.getByText("Mensagem preservada")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("hides gm controls from player and handles revocation", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.install(apiFetch);

    await renderWorkspace();
    await screen.findByRole("button", { name: "Rolar Agilidade" });
    fake.trigger("connect");

    expect(
      screen.queryByRole("button", { name: "Iniciar sessão" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Encerrar sessão" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Ficha exibida")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Entregar pista" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Iniciar encontro" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Adicionar combatente" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Segredo do mestre")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Notas privadas do Mestre"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Item secreto")).not.toBeInTheDocument();

    fake.trigger("revoked", { reason: "removed" });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Seu acesso à mesa desta campanha foi encerrado.",
    );
    expect(fake.disableReconnectMock).toHaveBeenCalledTimes(1);
    expect(fake.disconnectMock).toHaveBeenCalledTimes(1);

    const joinsAfterRevocation = fake.emitJoinMock.mock.calls.length;
    fake.trigger("connect");
    expect(fake.emitJoinMock).toHaveBeenCalledTimes(joinsAfterRevocation);
  });

  it("refreshes token and reconnects on token-expired revocation without locking out", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    const harness = createHarness({ viewerRole: "player" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");

    const initialConnects = fake.connectMock.mock.calls.length;
    fake.trigger("revoked", { reason: "token-expired" });

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringMatching(/\/auth\/refresh$/),
        expect.objectContaining({ method: "POST", credentials: "include" }),
      );
      expect(fake.connectMock).toHaveBeenCalledTimes(initialConnects + 1);
    });
    expect(fake.disableReconnectMock).not.toHaveBeenCalled();
    expect(
      screen.queryByText("Seu acesso à mesa desta campanha foi encerrado."),
    ).not.toBeInTheDocument();

    fetchSpy.mockResolvedValueOnce(new Response(null, { status: 401 }));
    fake.trigger("revoked", { reason: "token-expired" });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Seu acesso à mesa desta campanha foi encerrado.",
    );
    expect(fake.disableReconnectMock).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();
  });

  it("submits formula roll command chat and surfaces errors", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");

    fireEvent.change(screen.getByLabelText("Mensagem ou comando de rolagem"), {
      target: { value: "/r 2d8+4" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() =>
      expect(
        harness.requestsFor("POST", `/play-sessions/${SESSION_ID}/rolls`),
      ).toHaveLength(1),
    );
    const rollRequest = harness.requestsFor(
      "POST",
      `/play-sessions/${SESSION_ID}/rolls`,
    )[0];
    expect(rollRequest?.body).toEqual({
      mode: "formula",
      formula: "2d8+4",
      visibility: "table",
    });
    expect((await screen.findAllByText("2d8+4")).length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(
        screen.getByLabelText("Mensagem ou comando de rolagem"),
      ).toHaveValue(""),
    );

    fireEvent.change(screen.getByLabelText("Mensagem ou comando de rolagem"), {
      target: { value: "Boa noite, investigadores" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() =>
      expect(
        harness.requestsFor("POST", `/play-sessions/${SESSION_ID}/chat`),
      ).toHaveLength(1),
    );
    const chatRequest = harness.requestsFor(
      "POST",
      `/play-sessions/${SESSION_ID}/chat`,
    )[0];
    expect(chatRequest?.body).toEqual({
      message: "Boa noite, investigadores",
      visibility: "table",
    });
    expect(
      await screen.findByText("Boa noite, investigadores"),
    ).toBeInTheDocument();

    harness.state.override = (request) =>
      request.method === "POST" && request.path.endsWith("/rolls")
        ? jsonResponse({ message: "Fórmula inválida" }, 400)
        : undefined;
    fireEvent.change(screen.getByLabelText("Mensagem ou comando de rolagem"), {
      target: { value: "/r xyz" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Fórmula inválida",
    );
  });

  it("renders kept dropped dice critical and damage details", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.state.feed = {
      items: [
        createFeedEntry({
          id: "feed-roll",
          sequence: 1,
          kind: "dice-roll",
          message: null,
          roll: {
            mode: "formula",
            attribute: null,
            attributeValue: null,
            skillSlug: null,
            training: null,
            trainingBonus: 2,
            effectivePool: null,
            poolMode: null,
            dice: [
              { value: 18, kept: true },
              { value: 4, kept: false },
            ],
            keptValue: 18,
            flatModifier: 4,
            criticalRange: 20,
            criticalMultiplier: 2,
            isCritical: true,
            formula: "2d20+4",
            terms: [
              {
                sign: 1,
                expression: "2d20",
                dice: [18, 4],
                sides: 20,
                subtotal: 22,
              },
            ],
            total: 26,
            damage: {
              formula: "2d6+2",
              terms: [
                {
                  sign: 1,
                  expression: "2d6",
                  dice: [3, 5],
                  sides: 6,
                  subtotal: 8,
                },
                {
                  sign: 1,
                  expression: "+2",
                  dice: [],
                  sides: null,
                  subtotal: 2,
                },
              ],
              total: 10,
              criticalMultiplier: 2,
              isCritical: true,
              damageType: "corte",
            },
          },
        }),
      ],
      nextBeforeSequence: null,
    };
    harness.install(apiFetch);

    await renderWorkspace();
    await screen.findByText("26");

    const keptDie = screen.getByText("Mantido").closest(".play-die");
    const droppedDie = screen.getByText("Descartado").closest(".play-die");
    if (
      !(keptDie instanceof HTMLElement) ||
      !(droppedDie instanceof HTMLElement)
    ) {
      throw new Error("Dice not rendered");
    }
    expect(keptDie).toHaveAttribute("data-kept", "true");
    expect(keptDie.className).toContain("play-die--kept");
    expect(droppedDie).toHaveAttribute("data-kept", "false");
    expect(droppedDie.className).toContain("play-die--dropped");
    expect(within(droppedDie).getByText("4")).toBeInTheDocument();
    expect(screen.getByText("Crítico")).toBeInTheDocument();
    expect(screen.getByText(/Bônus de treinamento/)).toBeInTheDocument();
    expect(screen.getByText("+2", { selector: "strong" })).toBeInTheDocument();

    const damageBox = document.querySelector('[data-damage="true"]');
    if (!(damageBox instanceof HTMLElement)) {
      throw new Error("Damage box not rendered");
    }
    expect(within(damageBox).getByText("Dano")).toBeInTheDocument();
    expect(within(damageBox).getByText("10")).toBeInTheDocument();
    expect(within(damageBox).getByText("2d6+2")).toBeInTheDocument();
    expect(within(damageBox).getByText(/corte/)).toBeInTheDocument();
  });

  it("paginates older feed entries without duplicates", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.state.feed = {
      items: [
        createFeedEntry({
          id: "feed-9",
          sequence: 9,
          message: "Mensagem atual",
        }),
        createFeedEntry({
          id: "feed-10",
          sequence: 10,
          message: "Mensagem recente",
        }),
      ],
      nextBeforeSequence: 9,
    };
    harness.state.olderFeed = {
      items: [
        createFeedEntry({
          id: "feed-7",
          sequence: 7,
          message: "Mensagem antiga",
        }),
        createFeedEntry({
          id: "feed-9-copy",
          sequence: 9,
          message: "Mensagem atual",
        }),
      ],
      nextBeforeSequence: null,
    };
    harness.install(apiFetch);

    await renderWorkspace();
    await screen.findByText("Mensagem recente");
    expect(screen.getAllByText("Mensagem atual")).toHaveLength(1);

    fireEvent.click(
      screen.getByRole("button", { name: "Carregar anteriores" }),
    );
    await screen.findByText("Mensagem antiga");
    expect(screen.getAllByText("Mensagem atual")).toHaveLength(1);
    expect(screen.getByText("Mensagem recente")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Carregar anteriores" }),
    ).not.toBeInTheDocument();

    const olderRequest = harness.state.requests.find(
      (request) =>
        request.method === "GET" &&
        request.url.searchParams.get("beforeSequence") === "9",
    );
    expect(olderRequest).toBeDefined();
  });

  it("keeps gm rolls strictly private and restricts secret chat toggle to gm", async () => {
    const playerHarness = createHarness({ viewerRole: "player" });
    playerHarness.install(apiFetch);
    await renderWorkspace();
    expect(
      screen.queryByLabelText("Mensagem privada (Mestre)"),
    ).not.toBeInTheDocument();
    const playerHeader = document.querySelector("header") as HTMLElement;
    expect(
      within(playerHeader).queryByRole("button", { name: "Fichas" }),
    ).not.toBeInTheDocument();
    expect(
      within(playerHeader).queryByRole("button", { name: "Combate" }),
    ).not.toBeInTheDocument();

    cleanup();
    const gmHarness = createHarness({ viewerRole: "gm" });
    gmHarness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");

    expect(
      screen.getByText("Rolagens do Mestre: privadas"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Rolar 1d20" }));
    await waitFor(() =>
      expect(
        gmHarness.requestsFor("POST", `/play-sessions/${SESSION_ID}/rolls`),
      ).toHaveLength(1),
    );
    const trayRollRequest = gmHarness.requestsFor(
      "POST",
      `/play-sessions/${SESSION_ID}/rolls`,
    )[0];
    expect(trayRollRequest?.body).toMatchObject({
      mode: "formula",
      formula: "1d20",
      visibility: "gm-only",
    });
    expect(
      (await screen.findAllByText("SOMENTE MESTRE · RESTRITO")).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/GM-ONLY/i)).not.toBeInTheDocument();
    expect(document.querySelector('[data-dice-overlay="true"]')).not.toBeNull();

    fireEvent.click(screen.getByLabelText("Mensagem privada (Mestre)"));
    fireEvent.change(screen.getByLabelText("Mensagem ou comando de rolagem"), {
      target: { value: "Nota secreta do mestre" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() =>
      expect(
        gmHarness.requestsFor("POST", `/play-sessions/${SESSION_ID}/chat`),
      ).toHaveLength(1),
    );
    const chatRequest = gmHarness.requestsFor(
      "POST",
      `/play-sessions/${SESSION_ID}/chat`,
    )[0];
    expect(chatRequest?.body).toEqual({
      message: "Nota secreta do mestre",
      visibility: "gm-only",
    });
  });

  it("deduplicates realtime feed entries", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");

    const entry = createFeedEntry({
      id: "feed-rt",
      sequence: 5,
      message: "Evento em tempo real",
    });
    fake.trigger("feedEntry", entry);
    fake.trigger("feedEntry", entry);
    fake.trigger("feedEntry", { ...entry, id: "feed-rt-copy" });

    expect(await screen.findByText("Evento em tempo real")).toBeInTheDocument();
    expect(screen.getAllByText("Evento em tempo real")).toHaveLength(1);

    fake.trigger(
      "feedEntry",
      createFeedEntry({
        id: "feed-rt-2",
        sequence: 6,
        message: "Segundo evento",
      }),
    );
    expect(await screen.findByText("Segundo evento")).toBeInTheDocument();
  });

  it("triggers one click attribute and skill rolls", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");
    await screen.findByRole("button", { name: "Rolar Agilidade" });

    fireEvent.change(screen.getByLabelText("Dados de bônus"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText("Dados de penalidade"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText("Modificador fixo"), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Rolar Agilidade" }));
    fireEvent.click(screen.getByRole("button", { name: "Rolar Percepção" }));

    await waitFor(() =>
      expect(
        harness.requestsFor("POST", `/play-sessions/${SESSION_ID}/rolls`),
      ).toHaveLength(2),
    );
    const rolls = harness.requestsFor(
      "POST",
      `/play-sessions/${SESSION_ID}/rolls`,
    );
    expect(rolls[0]?.body).toEqual({
      mode: "attribute",
      characterId: "pc-1",
      attribute: "agility",
      bonusDice: 2,
      penaltyDice: 1,
      flatModifier: 3,
    });
    expect(rolls[1]?.body).toEqual({
      mode: "skill",
      characterId: "pc-1",
      skillSlug: "percepcao",
      bonusDice: 2,
      penaltyDice: 1,
      flatModifier: 3,
    });
  });

  it("updates campaign state and flags resources below 25 percent", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.state.playStates["pc-1"] = createBaseState({
      currentHp: 8,
      maxHp: 10,
      currentSan: 2,
      maxSan: 10,
      currentEp: 0,
      maxEp: 5,
    });
    harness.install(apiFetch);
    await renderWorkspace();
    await screen.findByRole("button", { name: "Diminuir PV" });

    const sanResource = screen.getByText("SAN").closest(".play-resource");
    if (!(sanResource instanceof HTMLElement)) {
      throw new Error("SAN resource not found");
    }
    expect(within(sanResource).getByText("Baixo")).toBeInTheDocument();
    expect(sanResource.querySelector('[data-resource-bar="san"]')).toHaveClass(
      "bg-[#3b82f6]",
    );
    const epResource = screen.getByText("PE").closest(".play-resource");
    if (!(epResource instanceof HTMLElement)) {
      throw new Error("PE resource not found");
    }
    expect(within(epResource).getByText("Crítico")).toBeInTheDocument();
    expect(epResource.querySelector('[data-resource-bar="ep"]')).toHaveClass(
      "bg-[#eab308]",
    );
    const hpResource = screen.getByText("PV").closest(".play-resource");
    if (!(hpResource instanceof HTMLElement)) {
      throw new Error("PV resource not found");
    }
    expect(hpResource.querySelector('[data-resource-bar="hp"]')).toHaveClass(
      "bg-[#dc2626]",
    );

    fireEvent.click(screen.getByRole("button", { name: "Diminuir PV" }));
    await waitFor(() =>
      expect(
        harness
          .requestsFor("PATCH", "/characters/pc-1/play-state")
          .some((request) => request.body.currentHp === 7),
      ).toBe(true),
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Valor atual de PV")).toHaveValue(7),
    );

    fireEvent.change(screen.getByLabelText("Condições"), {
      target: { value: "Ferido" },
    });
    fireEvent.change(screen.getByLabelText("Efeitos temporários"), {
      target: { value: "Sobrevoado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar efeitos" }));
    await waitFor(() =>
      expect(
        harness
          .requestsFor("PATCH", "/characters/pc-1/play-state")
          .some(
            (request) =>
              request.body.conditions === "Ferido" &&
              request.body.temporaryEffects === "Sobrevoado",
          ),
      ).toBe(true),
    );

    fake.trigger("connect");
    fake.trigger("stateUpdated", {
      campaignId: CAMPAIGN_ID,
      characterId: "pc-1",
      state: { ...harness.state.playStates["pc-1"], currentHp: 2 },
    });
    await waitFor(() =>
      expect(screen.getByLabelText("Valor atual de PV")).toHaveValue(2),
    );
  });

  it("manages rituals and granted inventory clues", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.state.playStates["pc-1"] = createBaseState({ rituals: [] });
    harness.state.inventories["pc-1"] = createBaseInventory({
      clues: [INVENTORY_TEXT_CLUE, INVENTORY_IMAGE_CLUE],
    });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");
    await screen.findByRole("button", { name: "Rolar Agilidade" });

    const barreiraDetails = document.querySelector<HTMLDetailsElement>(
      'details[data-ritual-slug="barreira"]',
    );
    if (!barreiraDetails) {
      throw new Error("Barreira ritual dossier not found");
    }
    const barreiraSummary = barreiraDetails.querySelector("summary");
    if (!barreiraSummary) {
      throw new Error("Barreira ritual summary not found");
    }
    fireEvent.click(barreiraSummary);
    fireEvent.click(
      screen.getByRole("button", { name: "Adicionar ritual: Barreira" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor("PUT", "/characters/pc-1/rituals/barreira")[0]?.body
          .rank,
      ).toBe(1),
    );
    const removeBarreira = await screen.findByRole("button", {
      name: "Remover ritual Barreira",
    });
    fireEvent.click(removeBarreira);
    await waitFor(() =>
      expect(
        harness.requestsFor("DELETE", "/characters/pc-1/rituals/barreira"),
      ).toHaveLength(1),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Remover ritual Barreira" }),
      ).not.toBeInTheDocument(),
    );

    const openTextClue = screen.getByRole("button", {
      name: "Abrir pista Carta na mesa",
    });
    const textClueItem = openTextClue.closest("li");
    if (!(textClueItem instanceof HTMLElement)) {
      throw new Error("Text clue item not found");
    }
    fireEvent.click(openTextClue);
    const textDialog = await screen.findByRole("dialog");
    expect(
      await within(textDialog).findByText("Documento da pista"),
    ).toBeInTheDocument();
    fireEvent.click(within(textDialog).getByRole("button", { name: "Fechar" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    fireEvent.click(
      within(textClueItem).getByRole("button", { name: "Publicar no quadro" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor("POST", `/campaigns/${CAMPAIGN_ID}/clue-board`)[0]
          ?.body.clueId,
      ).toBe("clue-1"),
    );
    await waitFor(() =>
      expect(screen.getByText("Publicada no quadro")).toBeInTheDocument(),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Abrir pista Foto da capela" }),
    );
    const imageDialog = await screen.findByRole("dialog");
    const image = await within(imageDialog).findByRole("img", {
      name: "Foto antiga da capela",
    });
    expect(image).toHaveAttribute(
      "src",
      expect.stringContaining(
        "/characters/pc-1/inventory/clues/clue-img-1/image",
      ),
    );
    expect(within(imageDialog).getByText("Verso: 1927")).toBeInTheDocument();
  });

  it("prestige adjuster lets gm patch prestigePoints in the play sheet", async () => {
    const harness = createHarness({ viewerRole: "gm" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");

    fireEvent.click(screen.getByRole("button", { name: "Fichas" }));
    const sheetModal = document.querySelector(
      '[data-play-sheet-modal="true"]',
    ) as HTMLElement;
    expect(sheetModal).not.toBeNull();
    await within(sheetModal).findByRole("button", { name: "Rolar Agilidade" });

    expect(
      within(sheetModal).getByText("Patente & Prestígio · Mestre"),
    ).toBeInTheDocument();
    const prestigeInput = within(sheetModal).getByLabelText(
      "Pontos de Prestígio (PP)",
    );
    expect(prestigeInput).toHaveValue(60);

    fireEvent.change(prestigeInput, { target: { value: "120" } });
    fireEvent.click(
      within(sheetModal).getByRole("button", {
        name: "Salvar pontos de prestígio",
      }),
    );

    await waitFor(() =>
      expect(
        harness
          .requestsFor("PATCH", "/characters/pc-1/play-state")
          .some(
            (request) =>
              (request.body as { prestigePoints?: number }).prestigePoints ===
              120,
          ),
      ).toBe(true),
    );
  });

  it("prestige adjuster is hidden from campaign players", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");
    await screen.findByRole("button", { name: "Rolar Agilidade" });

    expect(
      screen.queryByLabelText("Pontos de Prestígio (PP)"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Patente & Prestígio · Mestre"),
    ).not.toBeInTheDocument();
  });

  it("ritual filter narrows catalog by element circle and search without class hiding", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");
    await screen.findByRole("button", { name: "Rolar Agilidade" });

    const filterBar = screen.getByRole("search", {
      name: "Filtros de rituais",
    });
    expect(within(filterBar).getByRole("status")).toHaveTextContent(
      "2 de 2 rituais",
    );
    const barreiraDetails = document.querySelector<HTMLDetailsElement>(
      'details[data-ritual-slug="barreira"]',
    );
    expect(barreiraDetails).not.toBeNull();
    expect(barreiraDetails).toHaveTextContent("Requer classe: ocultista");

    fireEvent.change(within(filterBar).getByLabelText("Elemento"), {
      target: { value: "blood" },
    });
    expect(within(filterBar).getByRole("status")).toHaveTextContent(
      "1 de 2 rituais",
    );
    expect(
      document.querySelector('details[data-ritual-slug="luz"]'),
    ).toBeNull();
    expect(
      document.querySelector('details[data-ritual-slug="barreira"]'),
    ).not.toBeNull();

    fireEvent.change(within(filterBar).getByLabelText("Círculo"), {
      target: { value: "2" },
    });
    expect(within(filterBar).getByRole("status")).toHaveTextContent(
      "1 de 2 rituais",
    );

    fireEvent.change(within(filterBar).getByLabelText("Buscar ritual"), {
      target: { value: "luz" },
    });
    expect(within(filterBar).getByRole("status")).toHaveTextContent(
      "0 de 2 rituais",
    );
    expect(screen.getByText("Nenhum ritual encontrado")).toBeInTheDocument();

    fireEvent.click(
      within(filterBar).getByRole("button", { name: "Limpar filtros" }),
    );
    expect(within(filterBar).getByRole("status")).toHaveTextContent(
      "2 de 2 rituais",
    );
    expect(
      document.querySelector('details[data-ritual-slug="luz"]'),
    ).not.toBeNull();
    expect(
      document.querySelector('details[data-ritual-slug="barreira"]'),
    ).not.toBeNull();

    fireEvent.change(within(filterBar).getByLabelText("Buscar ritual"), {
      target: { value: "barreira" },
    });
    expect(within(filterBar).getByRole("status")).toHaveTextContent(
      "1 de 2 rituais",
    );
    expect(
      document.querySelector('details[data-ritual-slug="barreira"]'),
    ).not.toBeNull();
    expect(
      document.querySelector('details[data-ritual-slug="luz"]'),
    ).toBeNull();
  });

  it("lets gm switch sheets and deliver clues", async () => {
    const harness = createHarness({ viewerRole: "gm" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");
    expect(document.getElementById("play-panel-sheet")).toBeNull();
    expect(document.querySelector('[data-play-sheet-modal="true"]')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Fichas" }));
    const sheetModal = document.querySelector(
      '[data-play-sheet-modal="true"]',
    ) as HTMLElement;
    expect(sheetModal).not.toBeNull();
    await within(sheetModal).findByRole("button", { name: "Rolar Agilidade" });
    expect(
      within(sheetModal).getByRole("navigation", { name: "Fichas do dossiê" }),
    ).toBeInTheDocument();
    expect(
      within(sheetModal).getByLabelText("Notas privadas do Mestre"),
    ).toHaveValue("Segredo do mestre");
    expect(
      await within(sheetModal).findByText(/Item secreto/),
    ).toBeInTheDocument();

    const rafaelTab = within(sheetModal).getByRole("button", {
      name: /Agente Rafael/,
    });
    const juliaTab = within(sheetModal).getByRole("button", {
      name: /Detetive Júlia/,
    });
    expect(rafaelTab).toHaveAttribute("aria-pressed", "true");
    expect(juliaTab).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(juliaTab);
    await waitFor(() =>
      expect(juliaTab).toHaveAttribute("aria-pressed", "true"),
    );
    await waitFor(() =>
      expect(within(sheetModal).getByLabelText("Ficha exibida")).toHaveValue(
        "pc-2",
      ),
    );
    await waitFor(() =>
      expect(
        within(sheetModal).getByLabelText("Notas privadas do Mestre"),
      ).toHaveValue("Notas da Júlia"),
    );

    fireEvent.click(rafaelTab);
    await waitFor(() =>
      expect(rafaelTab).toHaveAttribute("aria-pressed", "true"),
    );
    await waitFor(() =>
      expect(
        within(sheetModal).getByLabelText("Notas privadas do Mestre"),
      ).toHaveValue("Segredo do mestre"),
    );

    fireEvent.change(within(sheetModal).getByLabelText("Pista"), {
      target: { value: "clue-gm-2" },
    });
    fireEvent.change(within(sheetModal).getByLabelText("Personagem"), {
      target: { value: "pc-1" },
    });
    fireEvent.click(
      within(sheetModal).getByRole("button", { name: "Entregar pista" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "PUT",
          `/campaigns/${CAMPAIGN_ID}/clues/clue-gm-2/custody`,
        )[0]?.body,
      ).toEqual({ action: "deliver", toCharacterId: "pc-1" }),
    );
    expect(
      await within(sheetModal).findByText("Pista entregue."),
    ).toBeInTheDocument();

    fireEvent.change(within(sheetModal).getByLabelText("Ficha exibida"), {
      target: { value: "npc-threat-1" },
    });
    await waitFor(() =>
      expect(
        within(sheetModal).getByLabelText("Notas privadas do Mestre"),
      ).toHaveValue("Segredo da ameaça"),
    );
    expect(
      within(sheetModal).getByRole("button", { name: /Zelador Sombrio/ }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      harness.requestsFor("GET", "/characters/npc-threat-1").length,
    ).toBeGreaterThanOrEqual(1);

    fireEvent.click(within(sheetModal).getByRole("button", { name: "Fechar" }));
    expect(document.querySelector('[data-play-sheet-modal="true"]')).toBeNull();
  });

  it("autosaves gm private notes from the dossier sheet and flushes on blur", async () => {
    const harness = createHarness({ viewerRole: "gm" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");

    fireEvent.click(screen.getByRole("button", { name: "Fichas" }));
    const sheetModal = document.querySelector(
      '[data-play-sheet-modal="true"]',
    ) as HTMLElement;
    const notesField = await within(sheetModal).findByLabelText(
      "Notas privadas do Mestre",
    );
    expect(notesField).toHaveAttribute("maxlength", "4000");

    fireEvent.change(notesField, {
      target: { value: "Plano secreto da mesa" },
    });
    expect(
      harness.requestsFor("PATCH", "/characters/pc-1/play-state"),
    ).toHaveLength(0);
    await waitFor(
      () => {
        expect(
          harness.requestsFor("PATCH", "/characters/pc-1/play-state")[0]?.body,
        ).toEqual({ gmNotes: "Plano secreto da mesa" });
      },
      { timeout: 1500 },
    );
    expect(harness.state.playStates["pc-1"]?.gmNotes).toBe(
      "Plano secreto da mesa",
    );

    fireEvent.change(notesField, { target: { value: "Ajuste final" } });
    fireEvent.blur(notesField);
    await waitFor(() =>
      expect(
        harness
          .requestsFor("PATCH", "/characters/pc-1/play-state")
          .some(
            (request) =>
              (request.body as { gmNotes?: string }).gmNotes === "Ajuste final",
          ),
      ).toBe(true),
    );

    const latestNotesField = within(sheetModal).getByLabelText(
      "Notas privadas do Mestre",
    );
    fireEvent.change(latestNotesField, {
      target: { value: "Salvo ao fechar" },
    });
    fireEvent.click(within(sheetModal).getByRole("button", { name: "Fechar" }));
    await waitFor(() =>
      expect(
        harness
          .requestsFor("PATCH", "/characters/pc-1/play-state")
          .some(
            (request) =>
              (request.body as { gmNotes?: string }).gmNotes ===
              "Salvo ao fechar",
          ),
      ).toBe(true),
    );
  });

  it("lets gm manage encounter monster instances and turns", async () => {
    const harness = createHarness({ viewerRole: "gm" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");
    expect(document.getElementById("play-panel-encounter")).toBeNull();

    const encounterToggle = screen.getByRole("button", { name: "Combate" });
    expect(encounterToggle).toHaveAttribute("data-encounter-active", "false");
    expect(encounterToggle).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(encounterToggle);
    expect(encounterToggle).toHaveAttribute("data-encounter-active", "true");
    expect(encounterToggle).toHaveAttribute("aria-pressed", "true");
    expect(encounterToggle).toHaveTextContent("Ativo");
    expect(encounterToggle.className).toContain("border-hazard");
    expect(encounterToggle.className).toContain("bg-hazard-deep");
    expect(encounterToggle.className).toContain("font-bold");
    const section = getSectionByHeading("Combate");

    fireEvent.click(
      within(section).getByRole("button", { name: "Iniciar encontro" }),
    );
    await within(section).findByText("Rodada 1");
    expect(
      harness.requestsFor("POST", `/play-sessions/${SESSION_ID}/encounter`),
    ).toHaveLength(1);
    expect(
      within(section).queryByLabelText("Tipo de combatente"),
    ).not.toBeInTheDocument();
    expect(
      within(section).queryByLabelText("Rótulo (opcional)"),
    ).not.toBeInTheDocument();

    fireEvent.click(
      within(section).getByRole("button", { name: "+ Adicionar combatente" }),
    );
    expect(
      within(section).queryByLabelText("Rótulo (opcional)"),
    ).not.toBeInTheDocument();

    fireEvent.click(
      within(section).getByRole("button", { name: "Adicionar combatente" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "POST",
          `/play-sessions/${SESSION_ID}/encounter/combatants`,
        )[0]?.body,
      ).toEqual({ sourceKind: "pc", characterId: "pc-1" }),
    );
    await within(section).findByLabelText("PV atual de Agente Rafael");

    fireEvent.change(within(section).getByLabelText("Tipo de combatente"), {
      target: { value: "npc" },
    });
    fireEvent.click(
      within(section).getByRole("button", { name: "Adicionar combatente" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "POST",
          `/play-sessions/${SESSION_ID}/encounter/combatants`,
        )[1]?.body,
      ).toEqual({ sourceKind: "npc", characterId: "npc-threat-1" }),
    );
    await within(section).findByLabelText("PV atual de Zelador Sombrio");

    fireEvent.change(within(section).getByLabelText("Tipo de combatente"), {
      target: { value: "monster-instance" },
    });
    await within(section).findByLabelText("Selecionar monstro");
    fireEvent.click(
      within(section).getByRole("button", { name: "Adicionar combatente" }),
    );
    await within(section).findByLabelText("Condições de Cão Espectral #1");
    fireEvent.click(
      within(section).getByRole("button", { name: "Adicionar combatente" }),
    );
    await within(section).findByLabelText("Condições de Cão Espectral #2");
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "POST",
          `/play-sessions/${SESSION_ID}/encounter/combatants`,
        ),
      ).toHaveLength(4),
    );
    expect(harness.state.encounter?.combatants).toHaveLength(4);

    fireEvent.click(
      within(section).getByRole("button", { name: "Rolar iniciativa" }),
    );
    await waitFor(() => {
      const card = within(section)
        .getByLabelText("Condições de Agente Rafael")
        .closest("li");
      expect(card).toHaveAttribute("data-active", "true");
    });

    fireEvent.click(
      within(section).getByRole("button", { name: "Próximo turno" }),
    );
    await waitFor(() => {
      const card = within(section)
        .getByLabelText("Condições de Zelador Sombrio")
        .closest("li");
      expect(card).toHaveAttribute("data-active", "true");
    });
    expect(
      harness.requestsFor(
        "POST",
        `/play-sessions/${SESSION_ID}/encounter/turn`,
      )[0]?.body,
    ).toEqual({ direction: "next" });

    fireEvent.click(
      within(section).getByRole("button", { name: "Turno anterior" }),
    );
    await waitFor(() => {
      const card = within(section)
        .getByLabelText("Condições de Agente Rafael")
        .closest("li");
      expect(card).toHaveAttribute("data-active", "true");
    });
    expect(
      harness.requestsFor(
        "POST",
        `/play-sessions/${SESSION_ID}/encounter/turn`,
      )[1]?.body,
    ).toEqual({ direction: "previous" });

    const npcCard = getCardByLabel("Condições de Zelador Sombrio");
    fireEvent.change(
      within(npcCard).getByLabelText("PV atual de Zelador Sombrio"),
      { target: { value: "7" } },
    );
    fireEvent.click(
      within(npcCard).getByRole("checkbox", {
        name: "PV visível para jogadores",
      }),
    );
    fireEvent.change(
      within(npcCard).getByLabelText("Condições de Zelador Sombrio"),
      { target: { value: "Atordoado" } },
    );
    fireEvent.click(within(npcCard).getByRole("button", { name: "Salvar" }));
    const npcCombatantId = harness.state.encounter?.combatants.find(
      (combatant) => combatant.name === "Zelador Sombrio",
    )?.id;
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "PATCH",
          `/play-sessions/${SESSION_ID}/encounter/combatants/${npcCombatantId}`,
        )[0]?.body,
      ).toEqual({
        conditions: "Atordoado",
        isHpVisibleToPlayers: false,
        currentHp: 7,
      }),
    );

    const monsterCombatantId = harness.state.encounter?.combatants.find(
      (combatant) => combatant.label === "#1",
    )?.id;
    const monsterCard = getCardByLabel("Condições de Cão Espectral #1");
    fireEvent.click(
      within(monsterCard).getByRole("button", { name: "Remover" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "DELETE",
          `/play-sessions/${SESSION_ID}/encounter/combatants/${monsterCombatantId}`,
        ),
      ).toHaveLength(1),
    );
    await waitFor(() =>
      expect(
        within(section).queryByLabelText("Condições de Cão Espectral #1"),
      ).not.toBeInTheDocument(),
    );

    fireEvent.click(
      within(section).getByRole("button", { name: "Encerrar encontro" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor("DELETE", `/play-sessions/${SESSION_ID}/encounter`),
      ).toHaveLength(1),
    );
    expect(
      await within(section).findByText("Nenhum encontro ativo."),
    ).toBeInTheDocument();
    expect(
      within(section).getByRole("button", { name: "Iniciar encontro" }),
    ).toBeInTheDocument();
  });

  it("rolls monster and npc attacks with visibility", async () => {
    const harness = createHarness({ viewerRole: "gm" });
    harness.state.encounter = createEncounter({
      combatants: [
        createCombatant({
          id: "cb-monster",
          sourceKind: "monster-instance",
          monsterId: "monster-1",
          name: "Cão Espectral",
          label: "#1",
          attacks: [
            { id: "attack-bite", name: "Mordida" },
            { id: "attack-claw", name: "Garras" },
          ],
        }),
        createCombatant({
          id: "cb-npc",
          sourceKind: "npc",
          characterId: "npc-threat-1",
          name: "Zelador Sombrio",
          attacks: [{ id: "attack-cane", name: "Cajado" }],
        }),
      ],
    });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");
    fireEvent.click(screen.getByRole("button", { name: "Combate" }));

    const monsterCard = screen
      .getByRole("button", { name: "Rolar Mordida" })
      .closest("li");
    if (!(monsterCard instanceof HTMLElement)) {
      throw new Error("Monster card not found");
    }
    fireEvent.click(
      within(monsterCard).getByRole("button", { name: "Rolar Mordida" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "POST",
          `/play-sessions/${SESSION_ID}/encounter/combatants/cb-monster/attack`,
        ),
      ).toHaveLength(1),
    );
    expect(
      within(monsterCard).queryByLabelText("Visibilidade do ataque"),
    ).not.toBeInTheDocument();
    expect(
      within(monsterCard).getByText(
        "Ataques do Mestre são sempre privados (somente Mestre).",
      ),
    ).toBeInTheDocument();
    fireEvent.click(
      within(monsterCard).getByRole("button", { name: "Rolar Garras" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "POST",
          `/play-sessions/${SESSION_ID}/encounter/combatants/cb-monster/attack`,
        ),
      ).toHaveLength(2),
    );

    const npcCard = screen
      .getByRole("button", { name: "Rolar Cajado" })
      .closest("li");
    if (!(npcCard instanceof HTMLElement)) {
      throw new Error("NPC card not found");
    }
    fireEvent.click(
      within(npcCard).getByRole("button", { name: "Rolar Cajado" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "POST",
          `/play-sessions/${SESSION_ID}/encounter/combatants/cb-npc/attack`,
        ),
      ).toHaveLength(1),
    );

    const monsterAttacks = harness.requestsFor(
      "POST",
      `/play-sessions/${SESSION_ID}/encounter/combatants/cb-monster/attack`,
    );
    expect(monsterAttacks[0]?.body).toEqual({
      attackId: "attack-bite",
      visibility: "gm-only",
    });
    expect(monsterAttacks[1]?.body).toEqual({
      attackId: "attack-claw",
      visibility: "gm-only",
    });
    expect(
      harness.requestsFor(
        "POST",
        `/play-sessions/${SESSION_ID}/encounter/combatants/cb-npc/attack`,
      )[0]?.body,
    ).toEqual({ attackId: "attack-cane", visibility: "gm-only" });
  });

  it("hides private threat fields and hidden hp for players", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.state.encounter = createEncounter({
      round: 2,
      activeCombatantId: "cb-pc",
      combatants: [
        createCombatant({
          id: "cb-pc",
          sourceKind: "pc",
          characterId: "pc-1",
          name: "Agente Rafael",
          currentHp: 7,
          maxHp: 10,
          isHpVisibleToPlayers: true,
          conditions: "Ferido",
          insertionOrder: 0,
        }),
        createCombatant({
          id: "cb-threat",
          sourceKind: "monster-instance",
          monsterId: "monster-1",
          name: "Criatura Oculta",
          label: "#1",
          currentHp: null,
          maxHp: null,
          isHpVisibleToPlayers: false,
          conditions: "Enigma",
          insertionOrder: 1,
          gmNotes: "Nota secreta do mestre",
          fearEnigma: "Enigma proibido",
          resistances: "Fogo",
          vulnerabilities: "Prata",
          abilities: [
            {
              id: "ability-1",
              name: "Habilidade Secreta",
              actionType: "passive",
              description: "Descrição secreta",
            },
          ],
          attacks: [{ id: "attack-1", name: "Garra Secreta" }],
        }),
        createCombatant({
          id: "cb-hidden-numbers",
          sourceKind: "monster-instance",
          monsterId: "monster-2",
          name: "Sombra Velada",
          currentHp: 3,
          maxHp: 5,
          isHpVisibleToPlayers: false,
          insertionOrder: 2,
        }),
      ],
    });
    harness.install(apiFetch);

    await renderWorkspace();
    const section = getSectionByHeading("Combate");
    expect(within(section).getByText("Rodada 2")).toBeInTheDocument();
    expect(within(section).getAllByText("Turno ativo")).toHaveLength(1);
    expect(section.querySelectorAll('li[data-active="true"]')).toHaveLength(1);

    const publicCard = within(section).getByText("Agente Rafael").closest("li");
    if (!(publicCard instanceof HTMLElement)) {
      throw new Error("Public PC card not found");
    }
    expect(publicCard).toHaveAttribute("data-active", "true");
    expect(within(publicCard).getByText("PV: 7 / 10")).toBeInTheDocument();
    expect(within(publicCard).getByText("Ferido")).toBeInTheDocument();

    const hiddenCard = within(section)
      .getByText("Criatura Oculta #1")
      .closest("li");
    if (!(hiddenCard instanceof HTMLElement)) {
      throw new Error("Hidden threat card not found");
    }
    expect(within(hiddenCard).getByText("Oculto")).toBeInTheDocument();
    expect(
      within(hiddenCard).queryByText(/\d+\s*\/\s*\d+/),
    ).not.toBeInTheDocument();

    const hiddenNumbersCard = within(section)
      .getByText("Sombra Velada")
      .closest("li");
    if (!(hiddenNumbersCard instanceof HTMLElement)) {
      throw new Error("Hidden numbers card not found");
    }
    expect(within(hiddenNumbersCard).getByText("Oculto")).toBeInTheDocument();
    expect(
      within(hiddenNumbersCard).queryByText(/3\s*\/\s*5/),
    ).not.toBeInTheDocument();

    for (const privateText of [
      "Nota secreta do mestre",
      "Enigma proibido",
      "Habilidade Secreta",
      "Garra Secreta",
      "Resistências",
      "Vulnerabilidades",
      "Ataques",
      "Notas do Mestre",
    ]) {
      expect(screen.queryByText(privateText)).not.toBeInTheDocument();
    }
    for (const controlName of [
      "Adicionar combatente",
      "Iniciar encontro",
      "Encerrar encontro",
      "Rolar iniciativa",
      "Remover",
    ]) {
      expect(
        within(section).queryByRole("button", { name: controlName }),
      ).not.toBeInTheDocument();
    }
  });

  it("updates encounter live from websocket events", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");
    const section = getSectionByHeading("Combate");
    expect(
      await within(section).findByText("Nenhum encontro ativo."),
    ).toBeInTheDocument();

    fake.trigger(
      "encounterUpdated",
      createEncounter({
        round: 3,
        activeCombatantId: "cb-live",
        combatants: [
          createCombatant({
            id: "cb-live",
            sourceKind: "pc",
            characterId: "pc-1",
            name: "Sombra Viva",
            currentHp: 4,
            maxHp: 8,
            initiative: 15,
          }),
        ],
      }),
    );
    expect(await within(section).findByText("Rodada 3")).toBeInTheDocument();
    expect(within(section).getByText("Sombra Viva")).toBeInTheDocument();
    expect(within(section).getByText("PV: 4 / 8")).toBeInTheDocument();
    expect(within(section).getByText("Turno ativo")).toBeInTheDocument();
    expect(
      within(section).getByText("Sombra Viva").closest("li"),
    ).toHaveAttribute("data-active", "true");

    fake.trigger("encounterUpdated", null);
    expect(
      await within(section).findByText("Nenhum encontro ativo."),
    ).toBeInTheDocument();
    expect(within(section).queryByText("Sombra Viva")).not.toBeInTheDocument();
  });

  it("shows clue arrival alert and handles reclaim", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.state.inventories["pc-1"] = createBaseInventory({ clues: [] });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");
    await screen.findByRole("button", { name: "Rolar Agilidade" });
    expect(
      await screen.findByText("Nenhuma pista recebida."),
    ).toBeInTheDocument();

    harness.state.inventories["pc-1"].clues = [INVENTORY_TEXT_CLUE];
    fake.trigger("clueGranted", createClueAlertEvent());
    const banner = await waitFor(() => {
      const element = document.querySelector('[data-clue-alert="true"]');
      if (!(element instanceof HTMLElement)) {
        throw new Error("Clue alert banner not rendered");
      }
      return element;
    });
    expect(banner).toHaveAttribute("aria-live", "polite");
    expect(within(banner).getByText("Nova pista recebida")).toBeInTheDocument();
    expect(
      within(banner).getByText(
        "Uma nova evidência chegou à mesa: Carta na mesa",
      ),
    ).toBeInTheDocument();
    expect(
      within(banner).queryByText(/Rótulo ultrassecreto/),
    ).not.toBeInTheDocument();
    expect(
      within(banner).getByRole("button", { name: "Abrir pista" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Abrir pista Carta na mesa" }),
    ).toBeInTheDocument();

    fireEvent.click(
      within(banner).getByRole("button", { name: "Abrir pista" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText("Documento da pista"),
    ).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Abrir pista Carta na mesa" }),
    );
    await screen.findByRole("dialog");

    harness.state.inventories["pc-1"].clues = [];
    fake.trigger("clueReclaimed", createClueAlertEvent());
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      await screen.findByText('"Carta na mesa" foi recolhida pelo Mestre.'),
    ).toBeInTheDocument();
    expect(document.querySelector('[data-clue-alert="true"]')).toBeNull();
    expect(
      await screen.findByText("Nenhuma pista recebida."),
    ).toBeInTheDocument();
    expect(
      harness.requestsFor("GET", "/characters/pc-1/inventory").length,
    ).toBeGreaterThanOrEqual(3);

    const reclaimed = document.querySelector('[data-clue-reclaimed="true"]');
    if (!(reclaimed instanceof HTMLElement)) {
      throw new Error("Reclaimed notice not rendered");
    }
    fireEvent.click(
      within(reclaimed).getByRole("button", { name: "Dispensar aviso" }),
    );
    await waitFor(() =>
      expect(document.querySelector('[data-clue-reclaimed="true"]')).toBeNull(),
    );
  });

  it("opens text and private image clues in native dialog", async () => {
    const harness = createHarness({ viewerRole: "player" });
    harness.state.inventories["pc-1"] = createBaseInventory({
      clues: [INVENTORY_TEXT_CLUE, INVENTORY_IMAGE_CLUE],
    });
    harness.install(apiFetch);
    await renderWorkspace();
    await screen.findByRole("button", { name: "Abrir pista Carta na mesa" });

    fireEvent.click(
      screen.getByRole("button", { name: "Abrir pista Carta na mesa" }),
    );
    const textDialog = await screen.findByRole("dialog");
    expect(textDialog.tagName).toBe("DIALOG");
    expect(textDialog).toHaveAttribute("open");
    expect(textDialog).not.toHaveAttribute("role");
    expect(textDialog).not.toHaveAttribute("aria-modal");
    const labelledBy = textDialog.getAttribute("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    const heading = within(textDialog).getByRole("heading", {
      name: "Carta na mesa",
    });
    expect(heading).toHaveAttribute("id", labelledBy);
    expect(textDialog).toHaveAccessibleName("Carta na mesa");
    expect(
      await within(textDialog).findByText("Documento da pista"),
    ).toBeInTheDocument();
    expect(
      textDialog.querySelector('[data-clue-style="plain-document"]'),
    ).not.toBeNull();
    fireEvent.click(within(textDialog).getByRole("button", { name: "Fechar" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Abrir pista Foto da capela" }),
    );
    const imageDialog = await screen.findByRole("dialog");
    expect(imageDialog).toHaveAttribute("open");
    const image = await within(imageDialog).findByRole("img", {
      name: "Foto antiga da capela",
    });
    expect(image).toHaveAttribute(
      "src",
      expect.stringContaining(
        "/characters/pc-1/inventory/clues/clue-img-1/image",
      ),
    );
    expect(within(imageDialog).getByText("Verso: 1927")).toBeInTheDocument();
    fireEvent.keyDown(imageDialog, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    const css = readFileSync("app/evidence-board.css", "utf8");
    expect(css).toMatch(/dialog:modal[\s\S]*overscroll-behavior:\s*contain/);

    cleanup();
    renderWithIntl(
      <GrantedClueReader characterId="pc-1" clueId="clue-img-1" />,
    );
    const readerDialog = await screen.findByRole("dialog");
    expect(readerDialog.tagName).toBe("DIALOG");
    expect(readerDialog).toHaveAttribute("open");
    expect(readerDialog).not.toHaveAttribute("role");
    const readerImage = await within(readerDialog).findByRole("img", {
      name: "Foto antiga da capela",
    });
    expect(readerImage).toHaveAttribute(
      "src",
      expect.stringContaining(
        "/characters/pc-1/inventory/clues/clue-img-1/image",
      ),
    );
  });

  it("shows board counts and unread badge", async () => {
    const harness = createHarness({ viewerRole: "gm", userId: "user-gm" });
    harness.state.board = [
      createBoardEntry({ clueId: "clue-1", title: "Carta na mesa" }),
    ];
    harness.state.boardNotes = [
      {
        id: "note-1",
        authorUserId: "user-p1",
        authorName: "Marcos",
        authorRole: "player",
        text: "Pista suspeita",
        paperColor: "#f5e1a4",
        textColor: "#1f1915",
        positionX: 280,
        positionY: 20,
        createdAt: "2026-01-01T12:00:00.000Z",
        updatedAt: "2026-01-01T12:00:00.000Z",
      },
    ];
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");

    const trigger = screen.getByRole("button", {
      name: /Quadro de Investigação/,
    });
    expect(trigger).toHaveTextContent("1 pistas · 1 notas");
    expect(trigger).toHaveAttribute("data-board-unread", "false");

    // Own mutation must NOT mark unread
    fake.trigger("boardUpdated", {
      campaignId: CAMPAIGN_ID,
      action: "moved",
      actorUserId: "user-gm",
      clueId: "clue-1",
    });
    expect(trigger).toHaveAttribute("data-board-unread", "false");

    // Remote mutation MUST mark unread while modal is closed
    fake.trigger("boardUpdated", {
      campaignId: CAMPAIGN_ID,
      action: "note-created",
      actorUserId: "user-p1",
      noteId: "note-2",
    });
    await waitFor(() =>
      expect(trigger).toHaveAttribute("data-board-unread", "true"),
    );

    expect(document.getElementById("play-panel-clue-board")).toBeNull();
    expect(screen.queryByText("Quadro de pistas")).not.toBeInTheDocument();
    expect(within(trigger).getByText("1 pistas · 1 notas")).toBeInTheDocument();

    // Opening clears unread indicator
    fireEvent.click(trigger);
    await waitFor(() =>
      expect(trigger).toHaveAttribute("data-board-unread", "false"),
    );
    expect(
      document.querySelector('[data-clue-board-modal="true"]'),
    ).not.toBeNull();
  });

  it("opens chalkboard modal from header and query param", async () => {
    window.history.replaceState(
      null,
      "",
      `/campaigns/${CAMPAIGN_ID}/play?tab=clue-board`,
    );
    const harness = createHarness({ viewerRole: "player", userId: "user-p1" });
    harness.state.board = [
      createBoardEntry({ clueId: "clue-1", title: "Carta na mesa" }),
    ];
    harness.install(apiFetch);
    await renderWorkspace();

    const modal = document.querySelector(
      '[data-clue-board-modal="true"]',
    ) as HTMLDialogElement | null;
    expect(modal).not.toBeNull();
    expect(modal?.hasAttribute("open")).toBe(true);

    fireEvent.keyDown(modal!, { key: "Escape" });
    await waitFor(() =>
      expect(
        document.querySelector('[data-clue-board-modal="true"]'),
      ).toBeNull(),
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Quadro de Investigação/ }),
    );
    expect(
      document.querySelector('[data-clue-board-modal="true"]'),
    ).not.toBeNull();
  });

  it("manages chalkboard notes threads colors and drag", async () => {
    const harness = createHarness({ viewerRole: "gm", userId: "user-gm" });
    harness.state.board = [
      createBoardEntry({
        clueId: "clue-1",
        title: "Carta na mesa",
        content: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "Trecho visível da carta" }],
            },
          ],
        },
      }),
      createBoardEntry({
        clueId: "clue-gm-2",
        kind: "image",
        title: "Foto da capela",
        style: null,
        content: null,
        positionX: 320,
        positionY: 20,
      }),
    ];
    harness.install(apiFetch);
    await renderWorkspace();

    fireEvent.click(
      screen.getByRole("button", { name: /Quadro de Investigação/ }),
    );
    const modal = document.querySelector(
      '[data-clue-board-modal="true"]',
    ) as HTMLElement;
    expect(
      within(modal).getByText("Trecho visível da carta"),
    ).toBeInTheDocument();
    expect(
      within(modal).getByRole("img", { name: "Foto da capela" }),
    ).toHaveAttribute(
      "src",
      expect.stringContaining(
        `/campaigns/${CAMPAIGN_ID}/clue-board/clue-gm-2/image`,
      ),
    );

    // Inspect clue inside native reader layered above chalkboard
    fireEvent.click(
      within(modal).getByRole("button", {
        name: "Inspecionar pista Carta na mesa",
      }),
    );
    await waitFor(() =>
      expect(document.querySelector("dialog.play-clue-dialog")).not.toBeNull(),
    );
    fireEvent.click(
      within(
        document.querySelector("dialog.play-clue-dialog") as HTMLElement,
      ).getByRole("button", { name: "Fechar" }),
    );

    // Pin unpinned clue from modal toolbar
    fireEvent.change(within(modal).getByLabelText("Pista para publicar"), {
      target: { value: "clue-gm-3" },
    });
    fireEvent.click(
      within(modal).getByRole("button", { name: "+ Colar Pista" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor("POST", `/campaigns/${CAMPAIGN_ID}/clue-board`)[0]
          ?.body.clueId,
      ).toBe("clue-gm-3"),
    );

    // Create Post-it: text-first, no Salvar button, options hidden in menu, 250ms autosave
    fireEvent.click(
      within(modal).getByRole("button", { name: "+ Novo Post-it" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "POST",
          `/campaigns/${CAMPAIGN_ID}/clue-board/notes`,
        ),
      ).toHaveLength(1),
    );
    const noteId = harness.state.boardNotes[0]?.id ?? "";
    expect(
      within(modal).queryByRole("button", { name: "Salvar" }),
    ).not.toBeInTheDocument();
    expect(
      within(modal).queryByRole("button", {
        name: "Cor do papel: Carmesim desbotado",
      }),
    ).not.toBeInTheDocument();
    const noteArea = await within(modal).findByLabelText("Texto do Post-it");
    fireEvent.change(noteArea, { target: { value: "Ligação suspeita" } });

    // Open customization menu (⋯) and change paper & text colors
    fireEvent.click(
      within(modal).getByRole("button", { name: "Opções do Post-it" }),
    );
    fireEvent.click(
      within(modal).getByRole("button", {
        name: "Cor do papel: Carmesim desbotado",
      }),
    );
    fireEvent.click(
      within(modal).getByRole("button", {
        name: "Cor do texto: Giz claro",
      }),
    );
    // Debounced 250ms autosave persists text + both colors automatically
    await waitFor(
      () =>
        expect(
          harness.requestsFor(
            "PATCH",
            `/campaigns/${CAMPAIGN_ID}/clue-board/notes/${noteId}`,
          )[0]?.body,
        ).toMatchObject({
          text: "Ligação suspeita",
          paperColor: "#e5a3a3",
          textColor: "#f4eee2",
        }),
      { timeout: 1500 },
    );
    // Close options menu
    fireEvent.click(
      within(modal).getByRole("button", { name: "Opções do Post-it" }),
    );

    // Drag Post-it freely via header handle and window pointer events
    const dragHandle = modal.querySelector(
      `[data-note-drag-handle="${noteId}"]`,
    ) as HTMLElement;
    const noteBefore = harness.state.boardNotes[0];
    const startX = noteBefore?.positionX ?? 0;
    const startY = noteBefore?.positionY ?? 0;
    fireEvent(
      dragHandle,
      new MouseEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 100,
        clientY: 100,
      }),
    );
    fireEvent(
      window,
      new MouseEvent("pointermove", {
        bubbles: true,
        button: 0,
        clientX: 190,
        clientY: 150,
      }),
    );
    fireEvent(
      window,
      new MouseEvent("pointerup", {
        bubbles: true,
        button: 0,
        clientX: 190,
        clientY: 150,
      }),
    );
    await waitFor(() =>
      expect(
        harness
          .requestsFor(
            "PATCH",
            `/campaigns/${CAMPAIGN_ID}/clue-board/notes/${noteId}`,
          )
          .some(
            (req) =>
              typeof req.body.positionX === "number" &&
              typeof req.body.positionY === "number" &&
              (req.body.positionX !== startX || req.body.positionY !== startY),
          ),
      ).toBe(true),
    );

    // Link clue-1 and note via pushpin clicks
    fireEvent.click(
      within(modal).getByRole("button", {
        name: "Conectar fio a partir de Carta na mesa",
      }),
    );
    fireEvent.click(
      within(modal).getByRole("button", {
        name: /Conectar fio a partir do Post-it/,
      }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "POST",
          `/campaigns/${CAMPAIGN_ID}/clue-board/connections`,
        ),
      ).toHaveLength(1),
    );
    const connId = harness.state.boardConnections[0]?.id ?? "";

    // Edit thread label & color, then cut it
    fireEvent.click(
      await within(modal).findByRole("button", {
        name: "Editar fio sem rótulo",
      }),
    );
    const popover = within(modal).getByLabelText("Fio de investigação");
    fireEvent.change(
      within(popover).getByLabelText("Rótulo curto (opcional)"),
      { target: { value: "mesmo símbolo" } },
    );
    fireEvent.click(
      within(popover).getByRole("button", {
        name: "Cor do fio: Conhecimento",
      }),
    );
    fireEvent.click(within(popover).getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "PATCH",
          `/campaigns/${CAMPAIGN_ID}/clue-board/connections/${connId}`,
        )[0]?.body,
      ).toMatchObject({ label: "mesmo símbolo", threadColor: "#eab308" }),
    );

    // GM Clear confirmation
    fireEvent.click(
      within(modal).getByRole("button", { name: "Limpar lousa" }),
    );
    fireEvent.click(
      within(modal).getByRole("button", { name: "Limpar Post-its e fios" }),
    );
    await waitFor(() =>
      expect(
        harness.requestsFor(
          "POST",
          `/campaigns/${CAMPAIGN_ID}/clue-board/clear`,
        )[0]?.body,
      ).toEqual({ scope: "notes-and-connections" }),
    );
  });

  it("switches mobile tabs and applies initial tab query", async () => {
    window.history.replaceState(
      null,
      "",
      `/campaigns/${CAMPAIGN_ID}/play?tab=sheet`,
    );
    const harness = createHarness({ viewerRole: "player" });
    harness.install(apiFetch);
    await renderWorkspace();

    const feedTab = screen.getByRole("button", { name: "Feed" });
    const sheetTab = screen.getByRole("button", { name: "Ficha" });
    const encounterTab = screen.getByRole("button", { name: "Combate" });

    expect(
      screen.queryByRole("button", { name: "Quadro" }),
    ).not.toBeInTheDocument();
    expect(document.getElementById("play-panel-clue-board")).toBeNull();

    await waitFor(() =>
      expect(sheetTab).toHaveAttribute("aria-pressed", "true"),
    );
    expect(feedTab).toHaveAttribute("aria-pressed", "false");
    expect(encounterTab).toHaveAttribute("aria-pressed", "false");
    expect(document.getElementById("play-panel-sheet")).toHaveAttribute(
      "data-mobile-active",
      "true",
    );
    expect(document.getElementById("play-panel-feed")).toHaveAttribute(
      "data-mobile-active",
      "false",
    );
    expect(new URLSearchParams(window.location.search).get("tab")).toBe(
      "sheet",
    );

    fireEvent.click(feedTab);
    expect(feedTab).toHaveAttribute("aria-pressed", "true");
    expect(sheetTab).toHaveAttribute("aria-pressed", "false");
    expect(new URLSearchParams(window.location.search).get("tab")).toBe("feed");
    expect(document.getElementById("play-panel-feed")).toHaveAttribute(
      "data-mobile-active",
      "true",
    );
    expect(document.getElementById("play-panel-sheet")).toHaveAttribute(
      "data-mobile-active",
      "false",
    );

    fireEvent.keyDown(feedTab, { key: "ArrowRight" });
    expect(sheetTab).toHaveAttribute("aria-pressed", "true");
    expect(sheetTab).toHaveFocus();
    expect(new URLSearchParams(window.location.search).get("tab")).toBe(
      "sheet",
    );

    fireEvent.keyDown(sheetTab, { key: "ArrowRight" });
    expect(encounterTab).toHaveAttribute("aria-pressed", "true");
    expect(encounterTab).toHaveFocus();
    expect(new URLSearchParams(window.location.search).get("tab")).toBe(
      "encounter",
    );

    fireEvent.keyDown(encounterTab, { key: "Home" });
    expect(feedTab).toHaveAttribute("aria-pressed", "true");
    expect(feedTab).toHaveFocus();
    expect(new URLSearchParams(window.location.search).get("tab")).toBe("feed");

    const css = readFileSync("app/evidence-board.css", "utf8");
    expect(css).toMatch(/\.play-workspace/);
    expect(css).toMatch(/\.play-tab/);
    expect(css).toMatch(/:focus-visible/);
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(css).toMatch(/min-height:\s*(44px|2\.75rem)/);
  });

  it("navigates gm mobile tabs by keyboard between feed and encounter", async () => {
    window.history.replaceState(null, "", `/campaigns/${CAMPAIGN_ID}/play`);
    const harness = createHarness({ viewerRole: "gm" });
    harness.install(apiFetch);
    await renderWorkspace();
    fake.trigger("connect");

    fireEvent.click(screen.getByRole("button", { name: "Combate" }));
    const feedTab = screen.getByRole("button", { name: "Feed" });
    const encounterTab = screen.getByRole("button", { name: "Combate" });
    expect(feedTab).toHaveAttribute("aria-pressed", "true");
    expect(encounterTab).toHaveAttribute("aria-pressed", "false");

    feedTab.focus();
    fireEvent.keyDown(feedTab, { key: "ArrowRight" });
    expect(encounterTab).toHaveAttribute("aria-pressed", "true");
    expect(encounterTab).toHaveFocus();
    expect(new URLSearchParams(window.location.search).get("tab")).toBe(
      "encounter",
    );

    fireEvent.keyDown(encounterTab, { key: "ArrowRight" });
    expect(feedTab).toHaveAttribute("aria-pressed", "true");
    expect(feedTab).toHaveFocus();
    expect(new URLSearchParams(window.location.search).get("tab")).toBe("feed");
  });

  it("shows unauthorized and not found workspace errors", async () => {
    const unauthorizedHarness = createHarness({ viewerRole: "player" });
    unauthorizedHarness.state.override = (request) =>
      request.method === "GET" && request.path === `/campaigns/${CAMPAIGN_ID}`
        ? jsonResponse({ message: "Unauthorized" }, 401)
        : undefined;
    unauthorizedHarness.install(apiFetch);
    renderWithIntl(<PlaySessionPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sua sessão expirou. Entre novamente para acessar a mesa.",
    );

    cleanup();
    const notFoundHarness = createHarness({ viewerRole: "player" });
    notFoundHarness.state.override = (request) =>
      request.method === "GET" && request.path === `/campaigns/${CAMPAIGN_ID}`
        ? jsonResponse({ message: "Not found" }, 404)
        : undefined;
    notFoundHarness.install(apiFetch);
    renderWithIntl(<PlaySessionPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Campanha não encontrada ou você não possui acesso.",
    );
  });
});
