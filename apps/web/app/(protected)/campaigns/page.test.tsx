import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import CampaignsPage from "./page";

const apiFetch = vi.hoisted(() => vi.fn());
const routerPush = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api-client", () => ({ apiFetch }));
vi.mock("@/lib/api-url", () => ({
  getBrowserApiUrl: () => "http://api.test",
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

const CAMPAIGN = {
  id: "camp-1",
  ownerUserId: "gm-1",
  name: "Turno da Estação Vazia",
  description: "Sinais no trilho norte",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  deletedAt: null,
};

describe("CampaignsPage connected board and Jogar button", () => {
  beforeEach(() => {
    apiFetch.mockReset();
    routerPush.mockReset();
    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => ({ id: "gm-1" }) };
      }
      if (
        url.endsWith("/campaigns") &&
        (!init?.method || init.method === "GET")
      ) {
        return { ok: true, status: 200, json: async () => [CAMPAIGN] };
      }
      if (url.endsWith("/campaigns/invitations/mine")) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (
        url.endsWith("/characters") ||
        url.endsWith("/monsters") ||
        url.endsWith("/items")
      ) {
        return { ok: true, status: 200, json: async () => [{ id: "1" }] };
      }
      if (url.endsWith("/campaigns") && init?.method === "POST") {
        return {
          ok: true,
          status: 201,
          json: async () => ({ id: "camp-new" }),
        };
      }
      if (url.includes("/play-sessions") && init?.method === "POST") {
        return { ok: true, status: 201, json: async () => ({ id: "sess-1" }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("opens the connected SVG board and creates a campaign straight into play", async () => {
    renderWithIntl(<CampaignsPage />);

    expect(await screen.findByText("Turno da Estação Vazia")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Nova campanha/i }));

    expect(screen.getByText(/Nó 01/i)).toBeInTheDocument();
    expect(screen.getByText(/Nó 02/i)).toBeInTheDocument();
    expect(screen.getByText(/Nó 03/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Nome/i), {
      target: { value: "Arquivo Novo" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Criar e Jogar Agora/i }),
    );

    await waitFor(() => {
      expect(routerPush).toHaveBeenCalledWith("/campaigns/camp-new/play");
    });
  });

  it("starts a session when clicking Jogar on a campaign card", async () => {
    renderWithIntl(<CampaignsPage />);

    expect(await screen.findByText("Turno da Estação Vazia")).toBeVisible();
    const openLink = screen.getByRole("link", { name: /Abrir dossiê/i });
    const playButton = screen.getByRole("button", { name: "Jogar" });
    expect(openLink.contains(playButton)).toBe(false);

    fireEvent.click(playButton);

    await waitFor(() => {
      expect(routerPush).toHaveBeenCalledWith("/campaigns/camp-1/play");
    });
  });
});
