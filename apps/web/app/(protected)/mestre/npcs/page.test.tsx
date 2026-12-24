import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import MestreNpcsPage from "./page";

const apiFetch = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api-client", () => ({ apiFetch }));
vi.mock("@/lib/api-url", () => ({
  getBrowserApiUrl: () => "http://api.test",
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

const NPCS = [
  {
    id: "npc-draft",
    name: "Rascunho Sombrio",
    concept: "Ainda em preparo",
    status: "draft",
    npcMode: "narrative",
    campaignId: null,
    campaignAttachedAt: null,
    campaignName: null,
  },
  {
    id: "npc-active",
    name: "Detetive Lúcia",
    concept: "Pronta para mesa",
    status: "active",
    npcMode: "threat",
    campaignId: null,
    campaignAttachedAt: null,
    campaignName: null,
  },
  {
    id: "npc-attached",
    name: "Padre Bento",
    concept: "Vinculado à campanha",
    status: "active",
    npcMode: "narrative",
    campaignId: "camp-1",
    campaignAttachedAt: "2026-01-01T00:00:00.000Z",
    campaignName: "Sinos da Serra",
  },
  {
    id: "npc-archived",
    name: "Guardião Caído",
    concept: "Histórico",
    status: "archived",
    npcMode: "threat",
    campaignId: "camp-1",
    campaignAttachedAt: "2025-12-01T00:00:00.000Z",
    campaignName: "Sinos da Serra",
  },
];

describe("MestreNpcsPage", () => {
  beforeEach(() => {
    apiFetch.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("filters copies and guards delete by attachment", async () => {
    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/characters/npcs")) {
        return { ok: true, status: 200, json: async () => NPCS };
      }
      if (
        url.endsWith("/characters/npc-active/copy") &&
        init?.method === "POST"
      ) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            ...NPCS[1],
            id: "npc-copy-1",
            name: "Detetive Lúcia (Cópia)",
          }),
        };
      }
      if (url.endsWith("/characters/npc-draft") && init?.method === "DELETE") {
        return { ok: true, status: 204 };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const { container } = renderWithIntl(<MestreNpcsPage />);

    expect(await screen.findByText("Rascunho Sombrio")).toBeInTheDocument();
    expect(container.querySelector("header")?.className).toMatch(
      /border-double/,
    );

    const attachedCard = screen.getByText("Padre Bento").closest("article");
    const archivedCard = screen.getByText("Guardião Caído").closest("article");
    const draftCard = screen.getByText("Rascunho Sombrio").closest("article");
    expect(attachedCard?.textContent).not.toMatch(/Excluir/);
    expect(archivedCard?.textContent).not.toMatch(/Excluir/);
    expect(draftCard?.textContent).toMatch(/Excluir/);

    fireEvent.click(screen.getByRole("button", { name: "Rascunho" }));
    expect(screen.getByText("Rascunho Sombrio")).toBeInTheDocument();
    expect(screen.queryByText("Detetive Lúcia")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ativa" }));
    expect(screen.getByText("Detetive Lúcia")).toBeInTheDocument();
    expect(screen.queryByText("Padre Bento")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Vinculada" }));
    expect(screen.getByText("Padre Bento")).toBeInTheDocument();
    expect(screen.queryByText("Detetive Lúcia")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Arquivada" }));
    expect(screen.getByText("Guardião Caído")).toBeInTheDocument();
    expect(screen.queryByText("Padre Bento")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Todos" }));

    const activeCard = screen.getByText("Detetive Lúcia").closest("article");
    const copyButton = activeCard?.querySelector("button");
    expect(copyButton).toHaveTextContent("Copiar ficha");
    fireEvent.click(copyButton as HTMLButtonElement);

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/characters/npc-active/copy",
        { method: "POST" },
      ),
    );
    expect(
      await screen.findByText("Detetive Lúcia (Cópia)"),
    ).toBeInTheDocument();

    const deleteButton = screen
      .getByText("Rascunho Sombrio")
      .closest("article")
      ?.querySelectorAll("button")[1];
    fireEvent.click(deleteButton as HTMLButtonElement);
    expect(
      apiFetch.mock.calls.filter(([, init]) => init?.method === "DELETE"),
    ).toHaveLength(0);

    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar exclusão" }),
    );
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/characters/npc-draft",
        { method: "DELETE" },
      ),
    );
  });
});
