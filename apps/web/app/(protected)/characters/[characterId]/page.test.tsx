import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import CharacterDetailPage from "./page";

const apiFetch = vi.hoisted(() => vi.fn());
const routerPush = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api-client", () => ({ apiFetch }));
vi.mock("@/lib/api-url", () => ({
  getBrowserApiUrl: () => "http://api.test",
}));
vi.mock("next/navigation", () => ({
  useParams: () => ({ characterId: "char-1" }),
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

const BASE_CHARACTER = {
  id: "char-1",
  sourceCharacterId: null as string | null,
  name: "Helena Duarte",
  kind: "pc" as const,
  status: "active",
  campaignId: "camp-1",
  campaignName: "A Torre de Vidro",
  nex: 15,
  prestigePoints: 60,
  patent: {
    slug: "agente-especial" as const,
    name: "Agente Especial",
    minPrestigePoints: 50,
    creditLimit: "medium" as const,
    limitsByCategory: { 1: 3, 2: 2, 3: 1, 4: 0 },
  },
  origin: "academico",
  characterClass: "ocultista",
  path: null,
  concept: "Pesquisadora",
  gender: "Feminino",
  age: 29,
  appearance: "Óculos redondos",
  personality: "Curiosa",
  history: "Ex-docente",
  objective: "Selar a fenda",
  playerNotes: "Anotação secreta",
  imageAssetId: null,
  updatedAt: "2026-01-01T00:00:00.000Z",
  attributes: {
    agility: 1,
    strength: 1,
    intellect: 3,
    presence: 2,
    vigor: 2,
  },
  skills: [{ name: "ocultismo", degree: "trained" as const }],
  powers: [{ name: "olhar-sinistro", rank: 1 }],
  derived: {
    maxHp: 22,
    maxSan: 36,
    maxEp: 18,
    epLimit: 3,
    defense: 11,
    dodge: 16,
    block: 0,
    movement: 9,
    carryCapacity: 5,
  },
  permissions: {
    canCopy: true,
    canViewCampaignState: true,
    canEditPermanentData: true,
    canEditPlayState: true,
    canManageRituals: true,
    canManageInventory: true,
    isCampaignGm: false,
  },
  hasEditDraft: true,
};

const DRAFT_WITH_CONFLICTS = {
  ...BASE_CHARACTER,
  id: "draft-1",
  characterId: "char-1",
  rulesetVersion: "1.0",
  conflicts: [
    {
      code: "ATTR_CAP",
      field: "attributes",
      message: "Atributo excede o limite.",
    },
    {
      code: "NAME_EMPTY",
      field: "name",
      message: "Nome obrigatório.",
    },
    {
      code: "SKILL_LIMIT",
      field: "skills",
      message: "Perícias acima do limite.",
    },
    {
      code: "POWER_REQ",
      field: "powers",
      message: "Requisito não atendido.",
    },
  ],
};

const PLAY_STATE = {
  currentHp: 18,
  maxHp: 22,
  currentSan: 30,
  maxSan: 36,
  currentEp: 14,
  maxEp: 18,
  conditions: "Atordoada",
  temporaryEffects: "Proteção arcana",
  gmNotes: null,
  prestigePoints: 60,
  patent: {
    slug: "agente-especial" as const,
    name: "Agente Especial",
    minPrestigePoints: 50,
    creditLimit: "medium" as const,
    limitsByCategory: { 1: 3, 2: 2, 3: 1, 4: 0 },
  },
  updatedAt: "2026-01-01T00:00:00.000Z",
  rituals: [{ slug: "decadencia", name: "Decadência", rank: 1, maxRank: 4 }],
};

const INVENTORY = {
  load: { capacity: 5, used: 2, excess: 0, isOverloaded: false },
  patent: {
    usedByCategory: { 1: 0, 2: 0, 3: 0, 4: 0 },
    exceededCategories: [],
    isOverPatentLimit: false,
  },
  items: [
    {
      id: "inv-1",
      name: "Lanterna Tática",
      quantity: 1,
      spacePerUnit: 2,
      totalSpace: 2,
      isEquipped: true,
      category: 0,
      visibleNotes: "Bateria cheia",
      gmNotes: null,
    },
  ],
  clues: [],
};

const RULESET = {
  nex: { min: 5, max: 99, step: 5 },
  origins: [{ slug: "academico", name: "Acadêmico" }],
  classes: [
    {
      slug: "ocultista",
      name: "Ocultista",
      paths: [{ slug: "graduado", name: "Graduado" }],
    },
  ],
  skills: [{ slug: "ocultismo", name: "Ocultismo" }],
  powers: [{ slug: "olhar-sinistro", name: "Olhar Sinistro", maxRank: 3 }],
  rituals: [
    {
      slug: "decadencia",
      name: "Decadência",
      minNex: 5,
      maxRank: 4,
      requiredClassSlug: null,
      data: {
        schemaVersion: 1,
        circle: 1,
        baseCostPe: 1,
        elements: ["death"],
        execution: "Ação padrão",
        range: "Curto",
        target: "1 ser",
        duration: "Instantâneo",
        resistance: "Vigor",
        description: "A criatura apodrece diante de você.",
        discente: "Aumenta o alcance para médio.",
        verdadeiro: "Afeta todas as criaturas na área.",
        requiresPath99Slug: null,
      },
    },
    {
      slug: "purificacao",
      name: "Purificação",
      minNex: 10,
      maxRank: 3,
      requiredClassSlug: "guerreiro",
      data: {
        schemaVersion: 1,
        circle: 2,
        baseCostPe: 3,
        elements: ["energy"],
        execution: "Ação completa",
        range: "Pessoal",
        target: "Você",
        duration: "Cena",
        resistance: "Vontade",
        description: "Remove efeitos paranormais.",
        discente: "Cura mais PV.",
        verdadeiro: "Protege aliados próximos.",
        requiresPath99Slug: null,
      },
    },
  ],
};

function mockCharacterApis(
  draft = DRAFT_WITH_CONFLICTS,
  rules: typeof RULESET = RULESET,
) {
  apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
    if (
      url.endsWith("/characters/char-1/edit-draft") &&
      init?.method === "POST"
    ) {
      return { ok: true, status: 200, json: async () => draft };
    }
    if (
      url.endsWith("/characters/char-1/edit-draft") &&
      init?.method === "PUT"
    ) {
      return { ok: true, status: 200, json: async () => draft };
    }
    if (
      url.endsWith("/characters/char-1/edit-draft/publish") &&
      init?.method === "POST"
    ) {
      return { ok: true, status: 200, json: async () => ({}) };
    }
    if (url.endsWith("/characters/char-1/play-state")) {
      return { ok: true, status: 200, json: async () => PLAY_STATE };
    }
    if (url.endsWith("/characters/char-1/inventory")) {
      return { ok: true, status: 200, json: async () => INVENTORY };
    }
    if (url.endsWith("/characters/ruleset")) {
      return { ok: true, status: 200, json: async () => rules };
    }
    if (url.endsWith("/items")) {
      return { ok: true, status: 200, json: async () => [] };
    }
    if (url.endsWith("/characters/char-1")) {
      return { ok: true, status: 200, json: async () => BASE_CHARACTER };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });
}

describe("CharacterDetailPage", () => {
  beforeEach(() => {
    apiFetch.mockReset();
    routerPush.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders localized conflict banner above tabs", async () => {
    mockCharacterApis();
    renderWithIntl(<CharacterDetailPage />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Retomar edição" }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Conflitos a resolver");
    expect(alert).toHaveTextContent("Atributos");
    expect(alert).toHaveTextContent("Nome");
    expect(alert).toHaveTextContent("Perícias");
    expect(alert).toHaveTextContent("Poderes");
    expect(alert).not.toHaveTextContent(/\battributes\b/);
    expect(alert).not.toHaveTextContent(/\bskills\b/);

    const tabNav = screen.getByRole("navigation", { name: "Ficha" });
    expect(
      alert.compareDocumentPosition(tabNav) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const saveButton = screen.getByRole("button", {
      name: "Salvar alterações",
    });
    expect(saveButton).toBeDisabled();
    expect(saveButton.parentElement?.textContent).toMatch(/4 conflitos/i);
  });

  it("jumps to offending tab from conflict banner", async () => {
    mockCharacterApis();
    renderWithIntl(<CharacterDetailPage />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Retomar edição" }),
    );

    await screen.findByRole("alert");
    const buildJumpButtons = screen.getAllByRole("button", {
      name: "Ir para Perícias e poderes",
    });
    fireEvent.click(buildJumpButtons[0]);
    expect(
      screen.getByRole("tab", { name: /Perícias e poderes/i }),
    ).toHaveAttribute("aria-selected", "true");

    const sheetJumpButtons = screen.getAllByRole("button", {
      name: "Ir para Ficha",
    });
    fireEvent.click(sheetJumpButtons[0]);
    expect(screen.getByRole("tab", { name: /Ficha/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("links attached character back to campaign hub", async () => {
    mockCharacterApis();
    renderWithIntl(<CharacterDetailPage />);

    const campaignLink = await screen.findByRole("link", {
      name: /A Torre de Vidro/i,
    });
    expect(campaignLink).toHaveAttribute("href", "/campaigns/camp-1");
  });

  it("preserves sheet tabs state rituals and inventory inside the physical dossier", async () => {
    mockCharacterApis();
    const { container } = renderWithIntl(<CharacterDetailPage />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Helena Duarte" }),
    ).toBeInTheDocument();
    expect(screen.getByText("PV máximos")).toBeInTheDocument();
    expect(screen.getByText("22")).toBeInTheDocument();
    expect(screen.getByText("18 / 22")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Perícias e poderes/i }));
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Perícias" }),
      ).toBeInTheDocument(),
    );
    expect(
      screen.getByRole("heading", { name: "Poderes" }),
    ).toBeInTheDocument();
    expect(container.querySelector(".dossier-turn-leaf")).toHaveAttribute(
      "data-turn-direction",
      "forward",
    );

    fireEvent.click(
      screen.getByRole("tab", { name: /Descrição e histórico/i }),
    );
    expect(screen.getByDisplayValue("Pesquisadora")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Ex-docente")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Virar canto para próxima página" }),
    );
    expect(screen.getAllByText("Decadência").length).toBeGreaterThan(0);
    expect(screen.getByText("Lanterna Tática")).toBeInTheDocument();
  });

  it("patent summary displays API limits and sends prestigePoints on edit", async () => {
    mockCharacterApis({ ...DRAFT_WITH_CONFLICTS, conflicts: [] });
    renderWithIntl(<CharacterDetailPage />);

    const heading = await screen.findByRole("heading", {
      name: "Patente & Prestígio",
    });
    const card = heading.closest("section");
    if (!(card instanceof HTMLElement)) {
      throw new Error("Patent summary card not found");
    }

    const input = within(card).getByLabelText("Pontos de Prestígio (PP)");
    expect(input).toHaveValue(60);
    expect(input).toHaveAttribute("readonly");
    expect(within(card).getAllByText("Agente Especial").length).toBeGreaterThan(
      0,
    );
    expect(within(card).getAllByText("Médio").length).toBeGreaterThan(0);
    expect(within(card).getByText("Cat. I")).toBeInTheDocument();
    expect(within(card).getByText("Cat. II")).toBeInTheDocument();
    expect(within(card).getByText("Cat. III")).toBeInTheDocument();
    expect(within(card).getByText("Cat. IV")).toBeInTheDocument();
    expect(within(card).getByText("Recruta 0")).toBeInTheDocument();
    expect(within(card).getByText("Operador 20")).toBeInTheDocument();
    expect(within(card).getByText("Agente Especial 50")).toBeInTheDocument();
    expect(
      within(card).getByText("Oficial de Operações 100"),
    ).toBeInTheDocument();
    expect(within(card).getByText("Agente de Elite 200")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retomar edição" }));
    await waitFor(() =>
      expect(
        within(card).getByLabelText("Pontos de Prestígio (PP)"),
      ).not.toHaveAttribute("readonly"),
    );

    fireEvent.click(
      within(card).getByRole("button", { name: "Oficial de Operações 100" }),
    );
    expect(within(card).getByLabelText("Pontos de Prestígio (PP)")).toHaveValue(
      100,
    );
    expect(
      within(card).getAllByText("Oficial de Operações").length,
    ).toBeGreaterThan(0);

    await waitFor(
      () => {
        const putCall = apiFetch.mock.calls.find(
          ([url, init]) =>
            String(url).endsWith("/characters/char-1/edit-draft") &&
            (init as RequestInit | undefined)?.method === "PUT",
        );
        expect(putCall).toBeDefined();
        const body = JSON.parse(
          String((putCall?.[1] as RequestInit | undefined)?.body),
        ) as { prestigePoints?: number };
        expect(body.prestigePoints).toBe(100);
      },
      { timeout: 3000 },
    );
  });

  it("ritual dossier renders independent details cards with technical fields", async () => {
    mockCharacterApis();
    renderWithIntl(<CharacterDetailPage />);

    await screen.findByRole("heading", { level: 1, name: "Helena Duarte" });
    fireEvent.click(screen.getByRole("tab", { name: /Inventário e campo/i }));

    const details = Array.from(
      document.querySelectorAll<HTMLDetailsElement>(
        "details[data-ritual-slug]",
      ),
    );
    expect(details.length).toBeGreaterThanOrEqual(2);
    for (const element of details) {
      expect(element).not.toHaveAttribute("name");
      const summary = element.querySelector("summary");
      expect(summary).not.toBeNull();
      expect(summary?.querySelector("h1, h2, h3, h4, h5, h6")).toBeNull();
    }

    const decadencia = document.querySelector<HTMLDetailsElement>(
      'details[data-ritual-slug="decadencia"]',
    );
    if (!decadencia) {
      throw new Error("Decadência dossier not found");
    }
    const summary = decadencia.querySelector("summary");
    if (!summary) {
      throw new Error("Decadência summary not found");
    }
    expect(summary).toHaveTextContent("Decadência");
    expect(summary).toHaveTextContent("Morte");
    expect(summary).toHaveTextContent("1º Círculo");
    expect(summary).toHaveTextContent("1 PE");

    expect(decadencia).toHaveTextContent(
      "Execução: Ação padrão · Alcance: Curto · Alvo: 1 ser · Duração: Instantâneo · Resistência: Vigor",
    );
    expect(decadencia).toHaveTextContent("A criatura apodrece diante de você.");
    expect(decadencia).toHaveTextContent("Discente");
    expect(decadencia).toHaveTextContent("Aumenta o alcance para médio.");
    expect(decadencia).toHaveTextContent("Verdadeiro");
    expect(decadencia).toHaveTextContent("Afeta todas as criaturas na área.");

    const purificacao = document.querySelector<HTMLDetailsElement>(
      'details[data-ritual-slug="purificacao"]',
    );
    expect(purificacao).not.toBeNull();
    expect(purificacao).toHaveTextContent("Purificação");
    expect(purificacao).toHaveTextContent("Requer classe: guerreiro");
  });

  it("shows copy badge, 3x4 portrait summary, edge attribute steppers, and owner inventory without campaign", async () => {
    const copiedUnassigned = {
      ...BASE_CHARACTER,
      sourceCharacterId: "orig-1",
      campaignId: null,
      campaignName: null,
      permissions: {
        ...BASE_CHARACTER.permissions,
        canViewCampaignState: false,
        canEditPlayState: false,
        canManageRituals: false,
        canManageInventory: true,
        isCampaignGm: false,
      },
    };
    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (
        url.endsWith("/characters/char-1/edit-draft") &&
        init?.method === "POST"
      ) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...DRAFT_WITH_CONFLICTS,
            sourceCharacterId: "orig-1",
            conflicts: [],
          }),
        };
      }
      if (url.endsWith("/characters/char-1/inventory")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...INVENTORY,
            clues: [
              {
                id: "clue-1",
                title: "Carta do Farol",
                style: "Bilhete",
                totalSpace: 0,
                updatedAt: "2026-01-01T00:00:00.000Z",
              },
            ],
          }),
        };
      }
      if (url.endsWith("/characters/ruleset")) {
        return { ok: true, status: 200, json: async () => RULESET };
      }
      if (url.endsWith("/items")) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (url.endsWith("/characters/char-1")) {
        return { ok: true, status: 200, json: async () => copiedUnassigned };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(<CharacterDetailPage />);

    expect(await screen.findByText("Cópia de ficha")).toBeInTheDocument();
    expect(screen.getAllByText("Foto 3×4")).toHaveLength(1);

    fireEvent.click(screen.getByRole("tab", { name: /Inventário e campo/i }));
    expect(await screen.findByText("Lanterna Tática")).toBeInTheDocument();
    expect(screen.getByText("Carta do Farol")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Pistas" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText("Notas privadas (Somente Mestre)"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retomar edição" }));
    expect(
      await screen.findByRole("button", { name: "Aumentar Agilidade" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Diminuir Agilidade" }),
    ).not.toBeDisabled();
    expect(
      screen.getAllByRole("button", { name: "Enviar foto 3×4" }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("paginates rituals and resets to page 1 on search changes", async () => {
    const manyRituals = Array.from({ length: 12 }, (_, index) => {
      const number = String(index + 1).padStart(2, "0");
      return {
        ...RULESET.rituals[0],
        slug: `ritual-${number}`,
        name: `Ritual ${number}`,
      };
    });
    mockCharacterApis(DRAFT_WITH_CONFLICTS, {
      ...RULESET,
      rituals: manyRituals,
    });
    renderWithIntl(<CharacterDetailPage />);

    await screen.findByRole("heading", { level: 1, name: "Helena Duarte" });
    fireEvent.click(screen.getByRole("tab", { name: /Inventário e campo/i }));

    expect(
      await screen.findByText("Mostrando 1–10 de 12 rituais"),
    ).toBeInTheDocument();
    expect(document.querySelectorAll("details[data-ritual-slug]")).toHaveLength(
      10,
    );

    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(
      await screen.findByText("Mostrando 11–12 de 12 rituais"),
    ).toBeInTheDocument();
    expect(document.querySelectorAll("details[data-ritual-slug]")).toHaveLength(
      2,
    );

    fireEvent.change(screen.getByLabelText("Buscar ritual"), {
      target: { value: "Ritual" },
    });
    expect(
      await screen.findByText("Mostrando 1–10 de 12 rituais"),
    ).toBeInTheDocument();
    expect(document.querySelectorAll("details[data-ritual-slug]")).toHaveLength(
      10,
    );
  });
});
