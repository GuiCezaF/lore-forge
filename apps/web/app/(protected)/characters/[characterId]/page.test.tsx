import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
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
  updatedAt: "2026-01-01T00:00:00.000Z",
  rituals: [{ slug: "decadencia", name: "Decadência", rank: 1, maxRank: 4 }],
};

const INVENTORY = {
  load: { capacity: 5, used: 2, excess: 0, isOverloaded: false },
  items: [
    {
      id: "inv-1",
      name: "Lanterna Tática",
      quantity: 1,
      spacePerUnit: 2,
      totalSpace: 2,
      isEquipped: true,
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
    },
  ],
};

function mockCharacterApis(draft = DRAFT_WITH_CONFLICTS) {
  apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
    if (
      url.endsWith("/characters/char-1/edit-draft") &&
      init?.method === "POST"
    ) {
      return { ok: true, status: 200, json: async () => draft };
    }
    if (url.endsWith("/characters/char-1/play-state")) {
      return { ok: true, status: 200, json: async () => PLAY_STATE };
    }
    if (url.endsWith("/characters/char-1/inventory")) {
      return { ok: true, status: 200, json: async () => INVENTORY };
    }
    if (url.endsWith("/characters/ruleset")) {
      return { ok: true, status: 200, json: async () => RULESET };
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
    expect(screen.getByText("Decadência")).toBeInTheDocument();
    expect(screen.getByText("Lanterna Tática")).toBeInTheDocument();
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
});
