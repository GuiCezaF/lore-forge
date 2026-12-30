import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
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
  let postCounter = 0;

  beforeEach(() => {
    apiFetch.mockReset();
    postCounter = 0;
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
        postCounter += 1;
        const parsed = JSON.parse(String(init.body)) as Record<string, unknown>;
        const suffix = String(postCounter).padStart(12, "0");
        return {
          ok: true,
          status: 201,
          json: async () => ({
            ...parsed,
            id: `22222222-2222-4222-8222-${suffix}`,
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

  it("filters modification and curse dossiers and clears empty filters", async () => {
    renderWithIntl(<ItemsPage />);

    expect(await screen.findByText("Lanterna Tática")).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Modificação" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Maldição" }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Tipo"), {
      target: { value: "modification" },
    });
    expect(
      await screen.findByText("Nenhum item corresponde aos filtros."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(await screen.findByText("Lanterna Tática")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Tipo"), {
      target: { value: "curse" },
    });
    expect(
      await screen.findByText("Nenhum item corresponde aos filtros."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(await screen.findByText("Lanterna Tática")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Buscar"), {
      target: { value: "maldição" },
    });
    expect(
      await screen.findByText("Nenhum item corresponde aos filtros."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(await screen.findByText("Lanterna Tática")).toBeInTheDocument();
  });

  it("creates a curse modification with structured fields and views it in the dossier", async () => {
    renderWithIntl(<ItemsPage />);
    await screen.findByText("Lanterna Tática");

    fireEvent.click(screen.getByRole("button", { name: /Novo dossiê/i }));
    fireEvent.change(screen.getByLabelText(/Nome do equipamento/i), {
      target: { value: "Maldição de Ferrugem" },
    });
    fireEvent.change(screen.getByLabelText(/Tipo de equipamento/i), {
      target: { value: "curse" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    expect(screen.getByText("Pág. 02 / 03")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Tipos-alvo/i), {
      target: { value: "Arma, Proteção" },
    });
    fireEvent.change(screen.getByLabelText(/Delta de categoria/i), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText(/Elemento \(opcional\)/i), {
      target: { value: "death" },
    });
    fireEvent.change(screen.getByLabelText(/Pré-requisitos/i), {
      target: { value: "Força 2\nTreinado em Armas" },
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
        data: {
          equipmentType: string;
          modification?: {
            targetTypes: string[];
            categoryDelta: number;
            element?: string;
            prerequisites: string[];
          };
        };
      };
      expect(body.name).toBe("Maldição de Ferrugem");
      expect(body.data.equipmentType).toBe("curse");
      expect(body.data.modification).toEqual({
        targetTypes: ["Arma", "Proteção"],
        categoryDelta: 2,
        element: "death",
        prerequisites: ["Força 2", "Treinado em Armas"],
      });
    });

    fireEvent.click(await screen.findByRole("button", { name: "Ler dossiê" }));
    fireEvent.click(
      await screen.findByRole("tab", {
        name: /Especificações Técnicas/i,
      }),
    );
    const dossier = document.querySelector(".dossier-folder");
    if (!(dossier instanceof HTMLElement)) {
      throw new Error("Item dossier not found");
    }
    expect(
      await within(dossier).findByText("Ficha de Maldição"),
    ).toBeInTheDocument();
    expect(within(dossier).getByText("+2")).toBeInTheDocument();
    expect(within(dossier).getByText("Morte")).toBeInTheDocument();
    expect(within(dossier).getByText("Proteção")).toBeInTheDocument();
    expect(within(dossier).getByText("Força 2")).toBeInTheDocument();
    expect(within(dossier).getByText("Treinado em Armas")).toBeInTheDocument();
  });

  it("persists versatile weapon modification fields and displays them in the dossier", async () => {
    renderWithIntl(<ItemsPage />);
    await screen.findByText("Lanterna Tática");

    fireEvent.click(screen.getByRole("button", { name: /Novo dossiê/i }));
    fireEvent.change(screen.getByLabelText(/Nome do equipamento/i), {
      target: { value: "Espada Longa" },
    });
    fireEvent.change(screen.getByLabelText(/Tipo de equipamento/i), {
      target: { value: "weapon" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    fireEvent.change(screen.getByLabelText(/Dano versátil/i), {
      target: { value: "1d10+2" },
    });
    fireEvent.change(screen.getByLabelText(/Propriedades da arma/i), {
      target: { value: "Versátil, Duas mãos" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    fireEvent.click(screen.getByRole("button", { name: /Criar Equipamento/i }));

    await waitFor(() => {
      const postCall = apiFetch.mock.calls.find(
        (call) =>
          String(call[0]).endsWith("/items") && call[1]?.method === "POST",
      );
      expect(postCall).toBeDefined();
      const body = JSON.parse(String(postCall?.[1]?.body)) as {
        name: string;
        data: {
          equipmentType: string;
          weapon?: {
            secondaryDamageFormula?: string;
            properties?: string[];
          };
        };
      };
      expect(body.name).toBe("Espada Longa");
      expect(body.data.equipmentType).toBe("weapon");
      expect(body.data.weapon?.secondaryDamageFormula).toBe("1d10+2");
      expect(body.data.weapon?.properties).toEqual(["Versátil", "Duas mãos"]);
    });

    fireEvent.click(await screen.findByRole("button", { name: "Ler dossiê" }));
    fireEvent.click(
      await screen.findByRole("tab", {
        name: /Especificações Técnicas/i,
      }),
    );
    const dossier = document.querySelector(".dossier-folder");
    if (!(dossier instanceof HTMLElement)) {
      throw new Error("Item dossier not found");
    }
    expect(
      await within(dossier).findByText("Dano versátil"),
    ).toBeInTheDocument();
    expect(within(dossier).getByText("1d10+2")).toBeInTheDocument();
    expect(within(dossier).getByText("Propriedades")).toBeInTheDocument();
    expect(within(dossier).getByText("Versátil")).toBeInTheDocument();
    expect(within(dossier).getByText("Duas mãos")).toBeInTheDocument();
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

  it("paginates items and resets to page 1 on search, type, scope and clear filters", async () => {
    const manyItems: Item[] = Array.from({ length: 12 }, (_, index) => {
      const number = String(index + 1).padStart(2, "0");
      return {
        ...SYSTEM_ITEM,
        id: `70000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
        name: `Item ${number}`,
        scope: "system",
      };
    });

    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => ({ id: "gm-1" }) };
      }
      if (url.endsWith("/campaigns")) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (url.endsWith("/items") && (!init?.method || init.method === "GET")) {
        return { ok: true, status: 200, json: async () => manyItems };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(<ItemsPage />);

    expect(
      await screen.findByText("Mostrando 1–10 de 12 itens"),
    ).toBeInTheDocument();
    expect(screen.getByText("Item 01")).toBeInTheDocument();
    expect(screen.queryByText("Item 11")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(
      await screen.findByText("Mostrando 11–12 de 12 itens"),
    ).toBeInTheDocument();
    expect(screen.getByText("Item 11")).toBeInTheDocument();
    expect(screen.queryByText("Item 01")).toBeNull();

    fireEvent.change(screen.getByLabelText("Buscar"), {
      target: { value: "Item" },
    });
    expect(
      await screen.findByText("Mostrando 1–10 de 12 itens"),
    ).toBeInTheDocument();
    expect(screen.getByText("Item 01")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.change(screen.getByLabelText("Tipo"), {
      target: { value: "general" },
    });
    expect(
      await screen.findByText("Mostrando 1–10 de 12 itens"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.change(screen.getByLabelText("Escopo"), {
      target: { value: "system" },
    });
    expect(
      await screen.findByText("Mostrando 1–10 de 12 itens"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.change(screen.getByLabelText("Buscar"), {
      target: { value: "inexistente" },
    });
    expect(
      await screen.findByText("Nenhum item corresponde aos filtros."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(
      await screen.findByText("Mostrando 1–10 de 12 itens"),
    ).toBeInTheDocument();
  });
});
