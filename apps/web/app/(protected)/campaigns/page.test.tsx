import { readFileSync } from "node:fs";
import path from "node:path";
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

const CAMPAIGNS = [
  {
    id: "camp-gm-1",
    ownerUserId: "user-1",
    name: "Noite no Farol",
    description: "Investigação costeira",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
  },
  {
    id: "camp-player-2",
    ownerUserId: "user-other",
    name: "Arquivo Subterrâneo",
    description: "Mesa em andamento",
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    deletedAt: null,
  },
];

const INVITATIONS = [
  {
    invitation: {
      id: "inv-1",
      expiresAt: "2026-12-31T00:00:00.000Z",
    },
    campaignName: "Eco da Capela",
    invitedByName: "Mestre Clara",
  },
];

describe("CampaignsPage", () => {
  beforeEach(() => {
    apiFetch.mockReset();
    routerPush.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders directory invitations and navigates on create", async () => {
    const source = readFileSync(path.resolve(__dirname, "page.tsx"), "utf8");
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source.split(/\r?\n/).length).toBeLessThan(350);

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    let remainingInvitations = [...INVITATIONS];

    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => ({ id: "user-1" }) };
      }
      if (url.endsWith("/campaigns/invitations/mine")) {
        return {
          ok: true,
          status: 200,
          json: async () => remainingInvitations,
        };
      }
      if (
        url.endsWith("/campaigns/invitations/inv-1/respond") &&
        init?.method === "POST"
      ) {
        remainingInvitations = [];
        return { ok: true, status: 204 };
      }
      if (
        url.endsWith("/campaigns") &&
        (!init?.method || init.method === "GET")
      ) {
        return { ok: true, status: 200, json: async () => CAMPAIGNS };
      }
      if (url.endsWith("/campaigns") && init?.method === "POST") {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            id: "camp-new-99",
            ownerUserId: "user-1",
            name: "Operação Cinzas",
            description: "Nova mesa",
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(<CampaignsPage />);

    expect(await screen.findByText("Noite no Farol")).toBeInTheDocument();
    expect(screen.getByText("Arquivo Subterrâneo")).toBeInTheDocument();

    const gmLink = screen.getByRole("link", { name: /Noite no Farol/i });
    const playerLink = screen.getByRole("link", {
      name: /Arquivo Subterrâneo/i,
    });
    expect(gmLink).toHaveAttribute("href", "/campaigns/camp-gm-1");
    expect(playerLink).toHaveAttribute("href", "/campaigns/camp-player-2");
    expect(gmLink.textContent).toMatch(/Mestre/);
    expect(playerLink.textContent).toMatch(/Jogador/);

    expect(screen.getByText("Eco da Capela")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Recusar" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Aceitar" }));

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/campaigns/invitations/inv-1/respond",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ accepted: true }),
        }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: /Nova campanha/i }));
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Operação Cinzas" },
    });
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "Nova mesa" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(routerPush).toHaveBeenCalledWith("/campaigns/camp-new-99"),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
