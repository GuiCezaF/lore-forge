import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import NpcTemplatePage from "@/app/(protected)/mestre/npcs/[templateId]/page";
import CampaignNpcEditPage from "@/app/(protected)/characters/[characterId]/edit/page";
import { NpcSheetEditor } from "./npc-template-editor";

const apiFetch = vi.hoisted(() => vi.fn());
const routerPush = vi.hoisted(() => vi.fn());
const routeParams = vi.hoisted(() => ({ characterId: "npc-attached-1" }));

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

const BASE_NPC = {
  id: "npc-1",
  name: "Dr. Arnaldo",
  concept: "Perito forense",
  appearance: "Sobretudo gasto",
  personality: "Cético",
  history: "Ex-legista",
  objective: "Proteger o laudo",
  playerNotes: "Esconde a chave",
  npcMode: "narrative" as const,
  imageAssetId: "asset-portrait-1",
  campaignId: null,
  status: "active",
  attributes: {
    agility: 2,
    strength: 1,
    intellect: 4,
    presence: 3,
    vigor: 2,
  },
};

const THREAT_STAT_BLOCK = {
  statBlock: {
    threatLevel: 40,
    hp: 85,
    defense: 18,
    fortitude: 8,
    reflex: 10,
    will: 12,
    perception: 9,
    movement: 12,
    size: "large",
    senses: "Visão no escuro",
    notes: "Ataca em bando",
  },
  attacks: [
    {
      name: "Garra Pútrida",
      test: "3d20+10",
      damage: "2d8+4",
      range: "Curto",
      critical: "19/x2",
      effect: "Sangramento",
    },
  ],
  resistances: [
    {
      damageType: "Balístico",
      value: 10,
      kind: "resistance" as const,
    },
    {
      damageType: "Fogo",
      value: 5,
      kind: "vulnerability" as const,
    },
    {
      damageType: "Medo",
      value: 0,
      kind: "immunity" as const,
    },
  ],
  abilities: [
    {
      name: "Grito Abissal",
      actionCost: "Padrão",
      description: "Testa Vontade DT 18.",
    },
  ],
};

describe("NpcSheetEditor and NPC edit routes", () => {
  beforeEach(() => {
    apiFetch.mockReset();
    routerPush.mockReset();
    sessionStorage.clear();
    routeParams.characterId = "npc-attached-1";
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders loading spinner while fetching npc", async () => {
    let resolveCharacter!: (value: unknown) => void;
    const pendingCharacter = new Promise((resolve) => {
      resolveCharacter = resolve;
    });
    apiFetch.mockImplementation((url: string) => {
      if (url.endsWith("/npc-stat-block")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            statBlock: null,
            attacks: [],
            resistances: [],
            abilities: [],
          }),
        });
      }
      return pendingCharacter;
    });

    const { unmount } = renderWithIntl(
      <NpcTemplatePage params={Promise.resolve({ templateId: "npc-1" })} />,
    );

    const status = await screen.findByRole("status");
    expect(status.querySelector(".lf-spinner")).not.toBeNull();
    unmount();

    renderWithIntl(<CampaignNpcEditPage />);
    const editStatus = await screen.findByRole("status");
    expect(editStatus.querySelector(".lf-spinner")).not.toBeNull();

    resolveCharacter({
      ok: true,
      status: 200,
      json: async () => BASE_NPC,
    });
    expect(await screen.findByDisplayValue("Dr. Arnaldo")).toBeInTheDocument();
  });

  it("renders hazard banner on load failure", async () => {
    apiFetch.mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ message: "Not found" }),
    });

    const { unmount } = renderWithIntl(
      <NpcTemplatePage params={Promise.resolve({ templateId: "missing" })} />,
    );

    const templateAlert = await screen.findByRole("alert");
    expect(templateAlert).toHaveTextContent(/Não foi possível carregar/i);
    unmount();

    apiFetch.mockRejectedValueOnce(new Error("Network down"));
    renderWithIntl(<CampaignNpcEditPage />);

    const editAlert = await screen.findByRole("alert");
    expect(editAlert).toHaveTextContent(/Não foi possível carregar/i);
  });

  it("renders narrative fields and portrait controls", () => {
    renderWithIntl(
      <NpcSheetEditor templateId="npc-1" initialValues={BASE_NPC} />,
    );

    const nameInput = screen.getByLabelText("Nome");
    expect(nameInput.tagName).toBe("INPUT");
    expect(nameInput).toHaveValue("Dr. Arnaldo");

    expect(screen.getByLabelText("Conceito")).toHaveValue("Perito forense");
    expect(screen.getByLabelText("Aparência")).toHaveValue("Sobretudo gasto");
    expect(screen.getByLabelText("Personalidade")).toHaveValue("Cético");
    expect(screen.getByLabelText("História")).toHaveValue("Ex-legista");
    expect(screen.getByLabelText("Objetivo")).toHaveValue("Proteger o laudo");
    expect(screen.getByLabelText("Notas privadas")).toHaveValue(
      "Esconde a chave",
    );

    expect(screen.getByLabelText("Retrato")).toHaveAttribute("type", "file");
    const removeButton = screen.getByRole("button", {
      name: "Remover retrato",
    });
    fireEvent.click(removeButton);
    expect(
      screen.queryByRole("button", { name: "Remover retrato" }),
    ).not.toBeInTheDocument();
  });

  it("hydrates and saves threat stat block arrays", async () => {
    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/characters/npc-threat-1/npc-stat-block")) {
        return { ok: true, status: 200, json: async () => THREAT_STAT_BLOCK };
      }
      if (
        url.endsWith("/characters/npc-threat-1") &&
        (!init?.method || init.method === "GET")
      ) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...BASE_NPC,
            id: "npc-threat-1",
            name: "Espreitador",
            npcMode: "threat",
          }),
        };
      }
      if (
        url.endsWith("/characters/npc-threat-1") &&
        init?.method === "PATCH"
      ) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: "npc-threat-1" }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(
      <NpcTemplatePage
        params={Promise.resolve({ templateId: "npc-threat-1" })}
      />,
    );

    expect(await screen.findByDisplayValue("Espreitador")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Garra Pútrida")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Visão no escuro")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Ataca em bando")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Balístico")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Fogo")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Medo")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Grito Abissal")).toBeInTheDocument();
    expect(screen.getByLabelText("Tamanho")).toHaveValue("large");

    fireEvent.click(screen.getByRole("button", { name: /Pág\. 03/i }));
    fireEvent.click(screen.getByRole("button", { name: /Adicionar ataque/i }));
    fireEvent.change(screen.getByLabelText("Nome do ataque 2"), {
      target: { value: "Mordida" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Adicionar resistência/i }),
    );
    fireEvent.change(screen.getByLabelText("Tipo de dano da resistência 4"), {
      target: { value: "Corte" },
    });
    fireEvent.change(screen.getByLabelText("Categoria da resistência 4"), {
      target: { value: "immunity" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Adicionar habilidade/i }),
    );
    fireEvent.change(screen.getByLabelText("Nome da habilidade 2"), {
      target: { value: "Regenerar" },
    });
    fireEvent.change(screen.getByLabelText("Descrição da habilidade 2"), {
      target: { value: "Recupera 5 PV por turno." },
    });

    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => {
      const patchCall = apiFetch.mock.calls.find(
        ([url, init]) =>
          String(url).endsWith("/characters/npc-threat-1") &&
          init?.method === "PATCH",
      );
      expect(patchCall).toBeDefined();
      const body = JSON.parse(String(patchCall?.[1]?.body));
      expect(body.npcStatBlock.size).toBe("large");
      expect(body.npcStatBlock.senses).toBe("Visão no escuro");
      expect(body.npcStatBlock.notes).toBe("Ataca em bando");
      expect(body.npcStatBlock.attacks).toHaveLength(2);
      expect(body.npcStatBlock.attacks[1].name).toBe("Mordida");
      expect(body.npcStatBlock.resistances).toHaveLength(4);
      expect(body.npcStatBlock.resistances[3]).toEqual({
        damageType: "Corte",
        value: 0,
        kind: "immunity",
      });
      expect(body.npcStatBlock.abilities).toHaveLength(2);
      expect(body.npcStatBlock.abilities[1].name).toBe("Regenerar");
    });
  });

  it("validates narrative and threat fields before save", async () => {
    renderWithIntl(
      <NpcSheetEditor
        templateId="npc-val-1"
        initialValues={{
          ...BASE_NPC,
          name: "",
          npcMode: "threat",
          npcStatBlock: {
            ...THREAT_STAT_BLOCK.statBlock,
            hp: -5,
            attacks: [
              {
                name: "   ",
                test: "",
                damage: "",
                range: "",
                critical: "",
                effect: "",
              },
            ],
            resistances: [{ damageType: "", value: 1.5, kind: "resistance" }],
            abilities: [{ name: "", actionCost: "", description: "" }],
          },
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Pág\. 03/i }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/nome/i);
    expect(alert).toHaveTextContent(/inteiro/i);
    expect(alert).toHaveTextContent(/ataque/i);
    expect(alert).toHaveTextContent(/resistência|tipo de dano/i);
    expect(alert).toHaveTextContent(/habilidade/i);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("tracks draft status and archives attached npc", async () => {
    vi.useFakeTimers();
    let resolveDraft!: (value: unknown) => void;
    apiFetch.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveDraft = resolve;
        }),
    );

    const { unmount } = renderWithIntl(<NpcSheetEditor />);
    expect(screen.getByText(/Rascunho local/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Agente Eco" },
    });

    await act(async () => {
      vi.advanceTimersByTime(650);
    });
    expect(screen.getByText(/salvando/i)).toBeInTheDocument();

    await act(async () => {
      resolveDraft({
        ok: true,
        status: 201,
        json: async () => ({ id: "draft-99" }),
      });
    });
    expect(screen.getByText(/salvo no servidor/i)).toBeInTheDocument();

    apiFetch.mockRejectedValueOnce(new Error("offline"));
    fireEvent.change(screen.getByLabelText("Conceito"), {
      target: { value: "Sem rede" },
    });
    await act(async () => {
      vi.advanceTimersByTime(650);
      await Promise.resolve();
    });
    expect(screen.getByText(/offline/i)).toBeInTheDocument();
    unmount();

    vi.useRealTimers();
    apiFetch.mockReset();
    apiFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    renderWithIntl(
      <NpcSheetEditor npcId="npc-attached-1" initialValues={BASE_NPC} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Arquivar" }));
    expect(apiFetch).not.toHaveBeenCalled();

    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar arquivamento" }),
    );
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        "http://api.test/characters/npc-attached-1/archive",
        { method: "POST" },
      ),
    );
  });
});
