import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import CampaignHubPage from "./page";

const apiFetch = vi.hoisted(() => vi.fn());
const routerPush = vi.hoisted(() => vi.fn());
const routeParams = vi.hoisted(() => ({ campaignId: "camp-1" }));

vi.mock("@/lib/api-client", () => ({ apiFetch }));
vi.mock("@/lib/api-url", () => ({
  getBrowserApiUrl: () => "http://api.test",
}));
vi.mock("next/navigation", () => ({
  useParams: () => routeParams,
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: routerPush }),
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

const GM_HUB = {
  id: "camp-1",
  ownerUserId: "user-gm",
  name: "Sinos da Serra",
  description: "Mistério na neblina",
  coverImageAssetId: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  deletedAt: null,
  viewerRole: "gm" as const,
  playSession: { status: "idle" as const, activeSessionId: null },
  spectatorAccess: { isActive: false },
  members: [
    {
      userId: "user-p1",
      shortCode: "lf-abc123",
      name: "Marcos",
      role: "player" as const,
    },
  ],
  characters: [
    {
      id: "pc-1",
      ownerUserId: "user-p1",
      name: "Agente Rafael",
      status: "active",
      archiveReason: null,
      campaignAttachedAt: "2026-01-01T00:00:00.000Z",
      statusChangedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
  npcs: [
    {
      id: "npc-attached-1",
      name: "Padre Bento",
      npcMode: "narrative" as const,
      status: "active",
      concept: "Pároco local",
      archiveReason: null,
      campaignAttachedAt: "2026-01-01T00:00:00.000Z",
      statusChangedAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "npc-arch-1",
      name: "Zelador Antigo",
      npcMode: "threat" as const,
      status: "archived",
      concept: "Caiu em combate",
      archiveReason: null,
      campaignAttachedAt: "2025-12-01T00:00:00.000Z",
      statusChangedAt: "2025-12-10T00:00:00.000Z",
    },
  ],
};

const PLAYER_HUB = {
  id: "camp-1",
  ownerUserId: "user-gm",
  name: "Sinos da Serra",
  description: "Mistério na neblina",
  coverImageAssetId: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  deletedAt: null,
  viewerRole: "player" as const,
  playSession: { status: "idle" as const, activeSessionId: null },
  members: [
    {
      userId: "user-p1",
      shortCode: "lf-abc123",
      name: "Marcos",
      role: "player" as const,
    },
  ],
  characters: [
    {
      id: "pc-inactive-1",
      ownerUserId: "user-p1",
      name: "Detetive Júlia",
      status: "inactive",
      archiveReason: null,
      campaignAttachedAt: "2025-12-01T00:00:00.000Z",
      statusChangedAt: "2025-12-15T00:00:00.000Z",
    },
  ],
};

describe("CampaignHubPage", () => {
  beforeEach(() => {
    apiFetch.mockReset();
    routerPush.mockReset();
    routeParams.campaignId = "camp-1";
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("handles loading and error states", async () => {
    let resolveHub!: (value: unknown) => void;
    apiFetch.mockImplementation((url: string) => {
      if (url.endsWith("/auth/me")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ id: "user-gm" }),
        });
      }
      return new Promise((resolve) => {
        resolveHub = resolve;
      });
    });

    const { unmount } = renderWithIntl(<CampaignHubPage />);
    const status = await screen.findByRole("status");
    expect(status.querySelector(".lf-spinner")).not.toBeNull();

    resolveHub({
      ok: false,
      status: 404,
      json: async () => ({ message: "Not found" }),
    });
    const notFoundAlert = await screen.findByRole("alert");
    expect(notFoundAlert).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /campanhas/i })).toHaveAttribute(
      "href",
      "/campaigns",
    );
    unmount();

    apiFetch.mockRejectedValueOnce(new Error("Network error"));
    renderWithIntl(<CampaignHubPage />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("renders gm hub controls and actions", async () => {
    let hubState = { ...GM_HUB };
    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => ({ id: "user-gm" }) };
      }
      if (
        url.endsWith("/campaigns/camp-1") &&
        (!init?.method || init.method === "GET")
      ) {
        return { ok: true, status: 200, json: async () => hubState };
      }
      if (url.endsWith("/campaigns/camp-1") && init?.method === "PATCH") {
        hubState = { ...hubState, name: "Sinos Renascidos" };
        return { ok: true, status: 200, json: async () => hubState };
      }
      if (url.endsWith("/campaigns/camp-1") && init?.method === "DELETE") {
        return { ok: true, status: 204 };
      }
      if (
        url.endsWith("/campaigns/camp-1/invitations") &&
        (!init?.method || init.method === "GET")
      ) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              id: "inv-pend-1",
              invitedUserId: "u-9",
              invitedUserName: "Bea",
              invitedUserShortCode: "lf-xyz999",
              expiresAt: "2026-12-31T00:00:00.000Z",
              status: "pending",
            },
          ],
        };
      }
      if (
        url.endsWith("/campaigns/camp-1/invitations") &&
        init?.method === "POST"
      ) {
        return { ok: true, status: 201, json: async () => ({ id: "inv-2" }) };
      }
      if (
        url.endsWith("/campaigns/camp-1/invitations/inv-pend-1") &&
        init?.method === "DELETE"
      ) {
        return { ok: true, status: 204 };
      }
      if (url.endsWith("/characters/npcs")) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              id: "npc-free-1",
              name: "Médica Lívia",
              status: "active",
              campaignId: null,
            },
          ],
        };
      }
      if (
        url.endsWith("/campaigns/camp-1/npcs/npc-free-1") &&
        init?.method === "PUT"
      ) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: "npc-free-1" }),
        };
      }
      if (
        url.endsWith("/campaigns/camp-1/characters/pc-1/archive") &&
        init?.method === "PUT"
      ) {
        return { ok: true, status: 204 };
      }
      if (
        url.endsWith("/campaigns/camp-1/spectator-access") &&
        init?.method === "POST"
      ) {
        return {
          ok: true,
          status: 201,
          json: async () => ({ token: "tok-1" }),
        };
      }
      if (
        url.endsWith("/campaigns/camp-1/spectator-access/rotate") &&
        init?.method === "POST"
      ) {
        return {
          ok: true,
          status: 201,
          json: async () => ({ token: "tok-2" }),
        };
      }
      if (
        url.endsWith("/campaigns/camp-1/spectator-access") &&
        init?.method === "DELETE"
      ) {
        return { ok: true, status: 204 };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(<CampaignHubPage />);

    expect(await screen.findByText("Sinos da Serra")).toBeInTheDocument();
    expect(screen.getByText("Mestre")).toBeInTheDocument();
    expect(screen.getByText(/1\s*\/\s*9/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Gerenciar pistas/i }),
    ).toHaveAttribute("href", "/campaigns/camp-1/clues");
    expect(screen.getByText("Padre Bento")).toBeInTheDocument();
    expect(screen.getByText("Zelador Antigo")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Selecionar NPC/i), {
      target: { value: "npc-free-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Vincular NPC" }));
    await waitFor(() =>
      expect(routerPush).toHaveBeenCalledWith("/characters/npc-free-1/edit"),
    );

    fireEvent.change(screen.getByPlaceholderText(/lf-xxxxxx/i), {
      target: { value: "lf-qwerty" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Convidar" }));
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/campaigns/camp-1/invitations",
        expect.objectContaining({ method: "POST" }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/campaigns/camp-1/invitations/inv-pend-1",
        { method: "DELETE" },
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Gerar link" }));
    expect(
      await screen.findByDisplayValue(/\/spectate\/tok-1/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copiar" }));
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining("/spectate/tok-1"),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Rotacionar" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar rotação" }),
    );
    expect(
      await screen.findByDisplayValue(/\/spectate\/tok-2/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Revogar" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar revogação" }),
    );
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/campaigns/camp-1/spectator-access",
        { method: "DELETE" },
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Aposentar" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar arquivamento" }),
    );
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/campaigns/camp-1/characters/pc-1/archive",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ reason: "retired" }),
        }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Registrar morte" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar arquivamento" }),
    );
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/campaigns/camp-1/characters/pc-1/archive",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ reason: "deceased" }),
        }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Editar campanha" }));
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Sinos Renascidos" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/campaigns/camp-1",
        expect.objectContaining({ method: "PATCH" }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Excluir campanha" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar exclusão" }),
    );
    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/campaigns"));
  });

  it("renders player hub and hides gm controls", async () => {
    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => ({ id: "user-p1" }) };
      }
      if (
        url.endsWith("/campaigns/camp-1") &&
        (!init?.method || init.method === "GET")
      ) {
        return { ok: true, status: 200, json: async () => PLAYER_HUB };
      }
      if (url.endsWith("/characters")) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              id: "pc-free-1",
              name: "Novo Agente",
              campaignId: null,
              kind: "pc",
              status: "active",
            },
          ],
        };
      }
      if (
        url.endsWith("/campaigns/camp-1/characters/active") &&
        init?.method === "PUT"
      ) {
        return { ok: true, status: 200, json: async () => ({}) };
      }
      if (
        url.endsWith("/campaigns/camp-1/membership") &&
        init?.method === "DELETE"
      ) {
        return { ok: true, status: 204 };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(<CampaignHubPage />);

    expect(await screen.findByText("Sinos da Serra")).toBeInTheDocument();
    expect(screen.getByText("Jogador")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Criar personagem/i }),
    ).toHaveAttribute("href", "/characters/new");
    expect(
      screen.queryByRole("button", { name: "Editar campanha" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Excluir campanha" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Vincular NPC" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Gerar link" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Convidar" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Usar Novo Agente/i }));
    expect(
      apiFetch.mock.calls.filter(([u]) =>
        String(u).endsWith("/characters/active"),
      ),
    ).toHaveLength(0);
    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar substituição" }),
    );
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/campaigns/camp-1/characters/active",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ characterId: "pc-free-1" }),
        }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Sair da campanha" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar saída" }),
    );
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/campaigns/camp-1/membership",
        { method: "DELETE" },
      ),
    );
  });

  it("links launchpad to live play session and clue board", async () => {
    const activeHub = {
      ...GM_HUB,
      playSession: {
        status: "active" as const,
        activeSessionId: "session-live",
      },
    };
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => ({ id: "user-gm" }) };
      }
      if (url.endsWith("/campaigns/camp-1")) {
        return { ok: true, status: 200, json: async () => activeHub };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(<CampaignHubPage />);

    expect(await screen.findByText("Sinos da Serra")).toBeInTheDocument();
    expect(screen.getByText("Sessão ativa")).toBeInTheDocument();
    const enterLinks = screen.getAllByRole("link", {
      name: "Entrar na sessão",
    });
    expect(enterLinks.length).toBeGreaterThanOrEqual(1);
    for (const link of enterLinks) {
      expect(link).toHaveAttribute("href", "/campaigns/camp-1/play");
    }
    expect(screen.getByText("Quadro disponível")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Abrir Quadro de Investigação" }),
    ).toHaveAttribute("href", "/campaigns/camp-1/play?tab=clue-board");

    cleanup();
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => ({ id: "user-p1" }) };
      }
      if (url.endsWith("/campaigns/camp-1")) {
        return { ok: true, status: 200, json: async () => PLAYER_HUB };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(<CampaignHubPage />);

    expect(await screen.findByText("Sinos da Serra")).toBeInTheDocument();
    expect(screen.getByText("Inativa")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Abrir mesa ao vivo" }),
    ).toHaveAttribute("href", "/campaigns/camp-1/play");
    expect(screen.getByText("Aguardando ativação")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Abrir Quadro de Investigação" }),
    ).toHaveAttribute("href", "/campaigns/camp-1/play?tab=clue-board");
  });

  it("renders hub without raw fetch", () => {
    const dir = path.resolve(__dirname);
    const files = readdirSync(dir).filter(
      (name) =>
        (name.endsWith(".ts") || name.endsWith(".tsx")) &&
        !name.endsWith(".test.tsx") &&
        !name.endsWith(".test.ts"),
    );
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const content = readFileSync(path.join(dir, file), "utf8");
      expect(content).not.toMatch(/\bfetch\s*\(/);
      expect(content.split(/\r?\n/).length).toBeLessThan(450);
    }
  });

  it("prioritizes active member character and handles clipboard failure", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: vi.fn().mockRejectedValue(new Error("Permission denied")),
      },
      configurable: true,
    });
    const hubWithMultipleSheets = {
      ...GM_HUB,
      characters: [
        {
          id: "pc-arch",
          ownerUserId: "user-p1",
          name: "Agente Antigo",
          status: "archived",
          archiveReason: "retired",
          campaignAttachedAt: "2025-11-01T00:00:00.000Z",
          statusChangedAt: "2025-12-01T00:00:00.000Z",
        },
        {
          id: "pc-active",
          ownerUserId: "user-p1",
          name: "Agente Atual",
          status: "active",
          archiveReason: null,
          campaignAttachedAt: "2026-01-01T00:00:00.000Z",
          statusChangedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    };
    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => ({ id: "user-gm" }) };
      }
      if (
        url.endsWith("/campaigns/camp-1") &&
        (!init?.method || init.method === "GET")
      ) {
        return {
          ok: true,
          status: 200,
          json: async () => hubWithMultipleSheets,
        };
      }
      if (url.endsWith("/campaigns/camp-1/invitations")) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (url.endsWith("/characters/npcs")) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (
        url.endsWith("/campaigns/camp-1/spectator-access") &&
        init?.method === "POST"
      ) {
        return {
          ok: true,
          status: 201,
          json: async () => ({ token: "tok-fail" }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(<CampaignHubPage />);

    expect(await screen.findByText("Sinos da Serra")).toBeInTheDocument();
    expect(
      screen.getByText(/lf-abc123 · Jogador · active/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Gerar link" }));
    expect(
      await screen.findByDisplayValue(/\/spectate\/tok-fail/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copiar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Não foi possível atualizar o acesso de espectador/i,
    );
  });
});
