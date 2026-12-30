import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import {
  computePatentPreview,
  summarizePatentInventoryLimits,
} from "@/lib/ordem-patents";
import {
  CampaignInventoryPanel,
  type CampaignInventory,
} from "./campaign-inventory-panel";

const apiFetch = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api-client", () => ({ apiFetch }));
vi.mock("@/lib/api-url", () => ({
  getBrowserApiUrl: () => "http://api.test",
}));

const PATENT = computePatentPreview(60);

function createInventory(): CampaignInventory {
  const items: CampaignInventory["items"] = [
    {
      id: "inv-1",
      name: "Poção de Cura",
      quantity: 3,
      spacePerUnit: 1,
      totalSpace: 3,
      isEquipped: false,
      category: 2,
      visibleNotes: "Frasco âmbar",
      gmNotes: null,
    },
  ];
  return {
    load: { capacity: 5, used: 3, excess: 0, isOverloaded: false },
    patent: summarizePatentInventoryLimits(
      PATENT,
      items.map((item) => ({
        category: item.category ?? 0,
        quantity: item.quantity,
      })),
    ),
    items,
    clues: [],
  };
}

describe("CampaignInventoryPanel patent limits", () => {
  beforeEach(() => {
    apiFetch.mockReset();
    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/items") && (!init?.method || init.method === "GET")) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (
        url.endsWith("/characters/char-1/inventory/inv-1") &&
        init?.method === "PATCH"
      ) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ...createInventory().items[0], category: 1 }),
        };
      }
      if (
        url.endsWith("/characters/char-1/inventory") &&
        init?.method === "POST"
      ) {
        return { ok: true, status: 201, json: async () => ({}) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("renders dual patent header, category override and non-blocking hazard badge", async () => {
    const onChanged = vi.fn().mockResolvedValue(undefined);
    renderWithIntl(
      <CampaignInventoryPanel
        characterId="char-1"
        inventory={createInventory()}
        patent={PATENT}
        canManage
        canEditGmNotes={false}
        isHistorical={false}
        onChanged={onChanged}
      />,
    );

    const heading = screen.getByRole("heading", { name: "Inventário" });
    const header = heading.closest("header");
    if (!(header instanceof HTMLElement)) {
      throw new Error("Inventory header not found");
    }
    expect(header).toHaveTextContent("Carga: 3 / 5");
    expect(header).toHaveTextContent("Patente Agente Especial:");
    expect(header).toHaveTextContent("Cat. I 0/3");
    expect(header).toHaveTextContent("Cat. II 3/2");
    expect(header).toHaveTextContent("Cat. III 0/1");
    expect(header).toHaveTextContent("Cat. IV 0/0");
    expect(within(header).getByText("Limite excedido")).toBeInTheDocument();

    const itemRow = screen.getByText("Poção de Cura").closest("li");
    if (!(itemRow instanceof HTMLElement)) {
      throw new Error("Inventory item row not found");
    }
    expect(within(itemRow).getAllByText("Cat. II").length).toBeGreaterThan(0);

    const categorySelect = within(itemRow).getByLabelText(
      "Categoria de Poção de Cura",
    );
    expect(categorySelect).toHaveValue("2");
    fireEvent.change(categorySelect, { target: { value: "1" } });

    await waitFor(() => {
      const patchCall = apiFetch.mock.calls.find(
        ([url, init]) =>
          String(url).endsWith("/characters/char-1/inventory/inv-1") &&
          (init as RequestInit | undefined)?.method === "PATCH",
      );
      expect(patchCall).toBeDefined();
      const body = JSON.parse(
        String((patchCall?.[1] as RequestInit | undefined)?.body),
      ) as { category?: number };
      expect(body).toEqual({ category: 1 });
      expect(onChanged).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.getByRole("button", { name: "Adicionar item" }),
    ).toBeEnabled();

    fireEvent.click(screen.getByLabelText("Entrada avulsa"));
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Kit de primeiros socorros" },
    });
    fireEvent.change(screen.getByLabelText("Espaço por unidade"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar item" }));

    await waitFor(() => {
      const postCall = apiFetch.mock.calls.find(
        ([url, init]) =>
          String(url).endsWith("/characters/char-1/inventory") &&
          (init as RequestInit | undefined)?.method === "POST",
      );
      expect(postCall).toBeDefined();
    });
  });

  it("hides category override and add form for historical or non-manager inventory", () => {
    renderWithIntl(
      <CampaignInventoryPanel
        characterId="char-1"
        inventory={createInventory()}
        patent={PATENT}
        canManage
        isHistorical
        onChanged={vi.fn()}
      />,
    );

    expect(
      screen.queryByLabelText("Categoria de Poção de Cura"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Adicionar item" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Inventário somente leitura.")).toBeInTheDocument();
  });
});
