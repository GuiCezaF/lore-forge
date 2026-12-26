import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Item } from "@/app/types/entities";
import { renderWithIntl } from "@/test/render-with-intl";
import ItemsPage from "./page";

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

const SYSTEM_ITEM: Item = {
  id: "11111111-1111-4111-8111-111111111111",
  ownerUserId: null,
  campaignId: null,
  scope: "system",
  kind: "item",
  name: "Lanterna Tática",
  description: "Ilumina áreas escuras.",
  space: 1,
  data: {
    schemaVersion: 1,
    equipmentType: "general",
    category: 0,
    effects: [{ name: "Facho Forte", summary: "Anula penumbra." }],
    notes: "Bateria de 8 horas.",
  },
  locked: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("ItemsPage structured dossier", () => {
  beforeEach(() => {
    apiFetch.mockReset();
    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => ({ id: "gm-1" }) };
      }
      if (url.endsWith("/campaigns")) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: "camp-1", ownerUserId: "gm-1", name: "Estação Vazia" },
          ],
        };
      }
      if (url.endsWith("/items") && (!init?.method || init.method === "GET")) {
        return { ok: true, status: 200, json: async () => [SYSTEM_ITEM] };
      }
      if (url.endsWith("/items") && init?.method === "POST") {
        const parsed = JSON.parse(String(init.body)) as Record<string, unknown>;
        return {
          ok: true,
          status: 201,
          json: async () => ({
            ...parsed,
            id: "22222222-2222-4222-8222-222222222222",
            ownerUserId: "gm-1",
            locked: false,
            createdAt: "2026-01-02T00:00:00.000Z",
            updatedAt: "2026-01-02T00:00:00.000Z",
          }),
        };
      }
      if (url.endsWith("/clone") && init?.method === "POST") {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            ...SYSTEM_ITEM,
            id: "33333333-3333-4333-8333-333333333333",
            scope: "user",
            locked: false,
            name: "Lanterna Tática (cópia)",
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("creates a weapon through the 3-page dossier with zero raw JSON input", async () => {
    renderWithIntl(<ItemsPage />);

    expect(await screen.findByText("Lanterna Tática")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Novo dossiê/i }));
    expect(screen.queryByText(/JSON/i)).toBeNull();
    expect(screen.getByText("Pág. 01 / 03")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Nome do equipamento/i), {
      target: { value: "Revólver de Serviço" },
    });
    fireEvent.change(screen.getByLabelText(/Tipo de equipamento/i), {
      target: { value: "weapon" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    expect(screen.getByText("Pág. 02 / 03")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Fórmula de dano/i), {
      target: { value: "2d6" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    expect(screen.getByText("Pág. 03 / 03")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Criar Equipamento/i }));

    await waitFor(() => {
      const postCall = apiFetch.mock.calls.find(
        (call) =>
          String(call[0]).endsWith("/items") && call[1]?.method === "POST",
      );
      expect(postCall).toBeDefined();
      const body = JSON.parse(String(postCall?.[1]?.body)) as {
        name: string;
        data: { equipmentType: string; weapon?: { damageFormula: string } };
      };
      expect(body.name).toBe("Revólver de Serviço");
      expect(body.data.equipmentType).toBe("weapon");
      expect(body.data.weapon?.damageFormula).toBe("2d6");
    });
  });

  it("clones a system dossier into the user scope", async () => {
    renderWithIntl(<ItemsPage />);

    fireEvent.click(await screen.findByText("Lanterna Tática"));
    expect(screen.getByText("Arquivo Protegido")).toBeInTheDocument();
    expect(screen.getByText("Pág. 01 / 03")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("tab", { name: /Efeitos, Notas & Clonar/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Clonar dossiê/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue("Lanterna Tática (cópia)")).toBeVisible();
    });
  });
});
