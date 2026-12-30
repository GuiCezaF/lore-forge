import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import type { Monster } from "@/app/types/entities";
import MonstersPage from "./page";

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

const CURRENT_USER = { id: "user-gm" };
const OWNED_CAMPAIGN = {
  id: "camp-owned",
  ownerUserId: "user-gm",
  name: "Ordem da Serra",
};
const MEMBER_CAMPAIGN = {
  id: "camp-member",
  ownerUserId: "other-gm",
  name: "Mesa Secreta de Outro",
};

const SYSTEM_MONSTER: Monster = {
  id: "11111111-1111-4111-8111-111111111111",
  ownerUserId: null,
  campaignId: null,
  scope: "system",
  name: "Aberração do Breu",
  description: "Criatura ancestral do sistema.",
  data: {
    vd: 120,
    element: "death",
    creatureType: "Espreitador",
    size: "large",
    defense: 24,
    hp: { max: 220, bloodied: 110 },
    presenceDisturbance: { dt: 22, damageFormula: "4d6", immunityNex: 50 },
    senses: "Percepção às cegas",
    movement: "12m",
    resistances: "Balístico 10",
    vulnerabilities: "Energia",
    attributes: {
      agility: 4,
      strength: 3,
      intellect: 2,
      presence: 3,
      vigor: 4,
    },
    skills: [{ slug: "Furtividade", bonus: 15 }],
    attacks: [
      {
        id: "atk-sys-1",
        name: "Toque Sombrio",
        attackAttribute: "agility",
        attackBonus: 18,
        damageFormula: "3d8+6",
        criticalRange: 19,
        criticalMultiplier: 2,
        damageType: "Morte",
        notes: "Alcance curto",
      },
    ],
    abilities: [
      {
        id: "ab-sys-1",
        name: "Véu de Cinzas",
        actionType: "passive",
        description: "Camuflagem em penumbra.",
      },
    ],
    fearEnigma: "O sino deve dobrar três vezes.",
  },
  imageAssetId: null,
  locked: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const USER_MONSTER: Monster = {
  id: "22222222-2222-4222-8222-222222222222",
  ownerUserId: "user-gm",
  campaignId: null,
  scope: "user",
  name: "Carniçal de Sangue",
  description: "Ameaça pessoal.",
  data: { hp: 45 },
  imageAssetId: null,
  locked: false,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const CAMPAIGN_MONSTER: Monster = {
  id: "33333333-3333-4333-8333-333333333333",
  ownerUserId: "user-gm",
  campaignId: "camp-owned",
  scope: "campaign",
  name: "Vulto da Capela",
  description: "Exclusivo da campanha.",
  data: {
    vd: 60,
    element: "knowledge",
    creatureType: "Assombração",
    size: "medium",
    defense: 18,
    hp: { max: 90, bloodied: 45 },
    presenceDisturbance: null,
    senses: "Visão no escuro",
    movement: "9m",
    resistances: "",
    vulnerabilities: "Sangue",
    attributes: {
      agility: 2,
      strength: 1,
      intellect: 4,
      presence: 3,
      vigor: 2,
    },
    skills: [],
    attacks: [],
    abilities: [],
    fearEnigma: null,
  },
  imageAssetId: null,
  locked: false,
  createdAt: "2026-01-03T00:00:00.000Z",
  updatedAt: "2026-01-03T00:00:00.000Z",
};

function mockInitialLoad({
  monsters = [SYSTEM_MONSTER, USER_MONSTER, CAMPAIGN_MONSTER],
  campaigns = [OWNED_CAMPAIGN, MEMBER_CAMPAIGN],
  user = CURRENT_USER,
}: {
  monsters?: Monster[];
  campaigns?: Array<{ id: string; ownerUserId: string; name: string }>;
  user?: { id: string };
} = {}) {
  apiFetch.mockImplementation(async (url: string) => {
    if (url.endsWith("/auth/me")) {
      return { ok: true, status: 200, json: async () => user };
    }
    if (url.endsWith("/campaigns")) {
      return { ok: true, status: 200, json: async () => campaigns };
    }
    if (url.endsWith("/monsters")) {
      return { ok: true, status: 200, json: async () => monsters };
    }
    return {
      ok: false,
      status: 404,
      json: async () => ({ message: "Not found" }),
    };
  });
}

describe("MonstersPage", () => {
  beforeEach(() => {
    apiFetch.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("loads via apiFetch shows spinner filters GM campaigns and omits raw JSON", async () => {
    let resolveMonsters!: (value: unknown) => void;
    const pendingMonsters = new Promise((resolve) => {
      resolveMonsters = resolve;
    });

    apiFetch.mockImplementation((url: string) => {
      if (url.endsWith("/auth/me")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => CURRENT_USER,
        });
      }
      if (url.endsWith("/campaigns")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => [OWNED_CAMPAIGN, MEMBER_CAMPAIGN],
        });
      }
      if (url.endsWith("/monsters")) {
        return pendingMonsters;
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { container } = renderWithIntl(<MonstersPage />);

    const status = screen.getByRole("status");
    expect(status.querySelector(".lf-spinner")).not.toBeNull();

    resolveMonsters({
      ok: true,
      status: 200,
      json: async () => [SYSTEM_MONSTER, USER_MONSTER, CAMPAIGN_MONSTER],
    });

    expect(
      await screen.findByRole("heading", { level: 1, name: /Monstros/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Voltar/i })).toHaveAttribute(
      "href",
      "/home",
    );
    expect(container.querySelector("header")?.className).toMatch(
      /border-double/,
    );

    expect(apiFetch).toHaveBeenCalledWith("http://api.test/auth/me");
    expect(apiFetch).toHaveBeenCalledWith("http://api.test/campaigns");
    expect(apiFetch).toHaveBeenCalledWith("http://api.test/monsters");

    expect(screen.queryByText(/JSON/i)).not.toBeInTheDocument();
    expect(container.querySelector('textarea[name="data"]')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Novo monstro/i }));
    fireEvent.change(screen.getByLabelText("Escopo"), {
      target: { value: "campaign" },
    });

    const campaignSelect = screen.getByLabelText("Campanha");
    expect(campaignSelect).toHaveTextContent("Ordem da Serra");
    expect(campaignSelect).not.toHaveTextContent("Mesa Secreta de Outro");
  });

  it("renders accessible empty and alert error states", async () => {
    mockInitialLoad({ monsters: [] });
    renderWithIntl(<MonstersPage />);

    expect(
      await screen.findByText(/Nenhum monstro cadastrado ainda/i),
    ).toBeInTheDocument();

    cleanup();
    apiFetch.mockReset();
    mockInitialLoad({ monsters: [USER_MONSTER] });
    renderWithIntl(<MonstersPage />);

    await screen.findByText("Carniçal de Sangue");
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "inexistente-xyz" },
    });
    expect(
      screen.getByText(/Nenhum monstro corresponde aos filtros/i),
    ).toBeInTheDocument();

    cleanup();
    apiFetch.mockReset();
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => CURRENT_USER };
      }
      if (url.endsWith("/campaigns")) {
        return { ok: true, status: 200, json: async () => [OWNED_CAMPAIGN] };
      }
      return {
        ok: false,
        status: 500,
        json: async () => ({ message: "Boom" }),
      };
    });

    renderWithIntl(<MonstersPage />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Não foi possível carregar os monstros/i);
  });

  it("filters monsters by scope tabs and search query", async () => {
    mockInitialLoad();
    renderWithIntl(<MonstersPage />);

    await screen.findByText("Aberração do Breu");
    expect(screen.getByText("Carniçal de Sangue")).toBeInTheDocument();
    expect(screen.getByText("Vulto da Capela")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sistema" }));
    expect(screen.getByText("Aberração do Breu")).toBeInTheDocument();
    expect(screen.queryByText("Carniçal de Sangue")).not.toBeInTheDocument();
    expect(screen.queryByText("Vulto da Capela")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pessoal" }));
    expect(screen.getByText("Carniçal de Sangue")).toBeInTheDocument();
    expect(screen.queryByText("Aberração do Breu")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Campanha" }));
    expect(screen.getByText("Vulto da Capela")).toBeInTheDocument();
    expect(screen.queryByText("Carniçal de Sangue")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Todos" }));
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "assombração" },
    });
    expect(screen.getByText("Vulto da Capela")).toBeInTheDocument();
    expect(screen.queryByText("Aberração do Breu")).not.toBeInTheDocument();
    expect(screen.queryByText("Carniçal de Sangue")).not.toBeInTheDocument();
  });

  it("shows read-only dossier for system and locked monsters and clones", async () => {
    const clonedMonster: Monster = {
      ...SYSTEM_MONSTER,
      id: "44444444-4444-4444-8444-444444444444",
      ownerUserId: "user-gm",
      campaignId: "camp-owned",
      sourceMonsterId: SYSTEM_MONSTER.id,
      scope: "campaign",
      name: "Breu da Serra",
      locked: false,
    };

    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => CURRENT_USER };
      }
      if (url.endsWith("/campaigns")) {
        return {
          ok: true,
          status: 200,
          json: async () => [OWNED_CAMPAIGN, MEMBER_CAMPAIGN],
        };
      }
      if (
        url.endsWith("/monsters") &&
        (!init?.method || init.method === "GET")
      ) {
        return {
          ok: true,
          status: 200,
          json: async () => [SYSTEM_MONSTER],
        };
      }
      if (url.endsWith(`/monsters/${SYSTEM_MONSTER.id}/clone`)) {
        return { ok: true, status: 201, json: async () => clonedMonster };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(<MonstersPage />);

    fireEvent.click(await screen.findByText("Aberração do Breu"));

    expect(screen.getByText("Pág. 01 / 03")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("tab", { name: /Combate, Habilidades & Enigma/i }),
    );
    expect(
      screen.getByText("O sino deve dobrar três vezes."),
    ).toBeInTheDocument();
    expect(screen.getByText("Toque Sombrio")).toBeInTheDocument();
    expect(screen.getByText("Véu de Cinzas")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Salvar alterações" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Excluir" }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("tab", { name: /Arquivo & Clonar Dossiê/i }),
    );
    fireEvent.change(screen.getByLabelText("Escopo do clone"), {
      target: { value: "campaign" },
    });
    fireEvent.change(screen.getByLabelText("Campanha do clone"), {
      target: { value: "camp-owned" },
    });
    fireEvent.change(screen.getByLabelText("Nome da cópia (opcional)"), {
      target: { value: "Breu da Serra" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Clonar monstro/i }));

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        `http://api.test/monsters/${SYSTEM_MONSTER.id}/clone`,
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            scope: "campaign",
            campaignId: "camp-owned",
            name: "Breu da Serra",
          }),
        }),
      ),
    );
    expect(
      await screen.findByDisplayValue("Breu da Serra"),
    ).toBeInTheDocument();
  });

  it("creates and edits structured monster with dynamic rows", async () => {
    const createdMonster: Monster = {
      id: "55555555-5555-4555-8555-555555555555",
      ownerUserId: "user-gm",
      campaignId: null,
      scope: "user",
      name: "Eco de Ferro",
      description: "Entidade mecânica.",
      data: {
        vd: 40,
        element: "energy",
        creatureType: "Construto",
        size: "medium",
        defense: 16,
        hp: { max: 70, bloodied: 35 },
        presenceDisturbance: { dt: 18, damageFormula: "2d6", immunityNex: 35 },
        senses: "Visão no escuro",
        movement: "9m",
        resistances: "Corte 5",
        vulnerabilities: "Conhecimento",
        attributes: {
          agility: 3,
          strength: 2,
          intellect: 1,
          presence: 2,
          vigor: 3,
        },
        skills: [{ slug: "Atletismo", bonus: 10 }],
        attacks: [
          {
            id: "atk-1",
            name: "Pistão",
            attackAttribute: "strength",
            attackBonus: 12,
            damageFormula: "2d8+4",
            criticalRange: 20,
            criticalMultiplier: 2,
            damageType: "Impacto",
            notes: "",
          },
        ],
        abilities: [
          {
            id: "ab-1",
            name: "Sobrecarga",
            actionType: "standard",
            description: "Explode em arco elétrico.",
          },
        ],
        fearEnigma: null,
      },
      imageAssetId: null,
      locked: false,
      createdAt: "2026-01-04T00:00:00.000Z",
      updatedAt: "2026-01-04T00:00:00.000Z",
    };

    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => CURRENT_USER };
      }
      if (url.endsWith("/campaigns")) {
        return { ok: true, status: 200, json: async () => [OWNED_CAMPAIGN] };
      }
      if (
        url.endsWith("/monsters") &&
        (!init?.method || init.method === "GET")
      ) {
        return { ok: true, status: 200, json: async () => [USER_MONSTER] };
      }
      if (url.endsWith("/monsters") && init?.method === "POST") {
        return { ok: true, status: 201, json: async () => createdMonster };
      }
      if (
        url.endsWith(`/monsters/${USER_MONSTER.id}`) &&
        init?.method === "PATCH"
      ) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...USER_MONSTER,
            name: "Carniçal Evoluído",
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(<MonstersPage />);

    await screen.findByText("Carniçal de Sangue");
    fireEvent.click(screen.getByRole("button", { name: /Novo monstro/i }));

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Eco de Ferro" },
    });
    fireEvent.change(screen.getByLabelText("VD"), {
      target: { value: "40" },
    });
    fireEvent.change(screen.getByLabelText("Elemento"), {
      target: { value: "energy" },
    });
    fireEvent.change(screen.getByLabelText("Tipo de criatura"), {
      target: { value: "Construto" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Pág\. 02/i }));
    fireEvent.change(screen.getByLabelText("PV máximos"), {
      target: { value: "70" },
    });
    fireEvent.change(screen.getByLabelText("PV machucado"), {
      target: { value: "35" },
    });
    fireEvent.click(screen.getByLabelText("Ativar presença perturbadora"));
    fireEvent.change(screen.getByLabelText("DT da presença"), {
      target: { value: "18" },
    });
    fireEvent.change(screen.getByLabelText("Dano mental"), {
      target: { value: "2d6" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Pág\. 03/i }));
    fireEvent.click(screen.getByRole("button", { name: /Adicionar perícia/i }));
    fireEvent.change(screen.getByLabelText("Perícia 1"), {
      target: { value: "Atletismo" },
    });
    fireEvent.change(screen.getByLabelText("Bônus da perícia 1"), {
      target: { value: "10" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Adicionar ataque/i }));
    fireEvent.change(screen.getByLabelText("Nome do ataque 1"), {
      target: { value: "Pistão" },
    });
    fireEvent.change(screen.getByLabelText("Fórmula de dano 1"), {
      target: { value: "2d8+4" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Adicionar habilidade/i }),
    );
    fireEvent.change(screen.getByLabelText("Nome da habilidade 1"), {
      target: { value: "Sobrecarga" },
    });
    fireEvent.change(screen.getByLabelText("Descrição da habilidade 1"), {
      target: { value: "Explode em arco elétrico." },
    });

    fireEvent.click(screen.getByRole("button", { name: /Pág\. 04/i }));
    fireEvent.click(screen.getByRole("button", { name: "Criar monstro" }));

    await waitFor(() => {
      const postCall = apiFetch.mock.calls.find(
        ([url, init]) =>
          String(url).endsWith("/monsters") && init?.method === "POST",
      );
      expect(postCall).toBeDefined();
      const body = JSON.parse(String(postCall?.[1]?.body));
      expect(body.name).toBe("Eco de Ferro");
      expect(body.data.element).toBe("energy");
      expect(body.data.hp).toEqual({ max: 70, bloodied: 35 });
      expect(body.data.presenceDisturbance.damageFormula).toBe("2d6");
      expect(body.data.skills).toEqual([{ slug: "Atletismo", bonus: 10 }]);
      expect(body.data.attacks[0].name).toBe("Pistão");
      expect(body.data.abilities[0].name).toBe("Sobrecarga");
    });

    fireEvent.click(await screen.findByText("Carniçal de Sangue"));
    fireEvent.click(screen.getByRole("button", { name: /Pág\. 02/i }));
    expect(screen.getByLabelText("PV máximos")).toHaveValue(45);
    expect(screen.getByLabelText("PV machucado")).toHaveValue(22);

    fireEvent.click(screen.getByRole("button", { name: /Pág\. 01/i }));
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Carniçal Evoluído" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Pág\. 04/i }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        `http://api.test/monsters/${USER_MONSTER.id}`,
        expect.objectContaining({ method: "PATCH" }),
      ),
    );
  });

  it("blocks invalid submit with inline feedback and confirms delete", async () => {
    apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/me")) {
        return { ok: true, status: 200, json: async () => CURRENT_USER };
      }
      if (url.endsWith("/campaigns")) {
        return { ok: true, status: 200, json: async () => [OWNED_CAMPAIGN] };
      }
      if (
        url.endsWith("/monsters") &&
        (!init?.method || init.method === "GET")
      ) {
        return { ok: true, status: 200, json: async () => [USER_MONSTER] };
      }
      if (
        url.endsWith(`/monsters/${USER_MONSTER.id}`) &&
        init?.method === "DELETE"
      ) {
        return { ok: true, status: 204 };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    renderWithIntl(<MonstersPage />);

    await screen.findByText("Carniçal de Sangue");
    fireEvent.click(screen.getByRole("button", { name: /Novo monstro/i }));
    fireEvent.change(screen.getByLabelText("Escopo"), {
      target: { value: "campaign" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Pág\. 02/i }));
    fireEvent.change(screen.getByLabelText("PV máximos"), {
      target: { value: "20" },
    });
    fireEvent.change(screen.getByLabelText("PV machucado"), {
      target: { value: "30" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Pág\. 04/i }));
    fireEvent.click(screen.getByRole("button", { name: "Criar monstro" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Informe o nome/i);
    expect(alert).toHaveTextContent(/Selecione uma campanha/i);
    expect(alert).toHaveTextContent(/PV machucado/i);

    const writeCalls = apiFetch.mock.calls.filter(
      ([, init]) => init?.method === "POST" || init?.method === "PATCH",
    );
    expect(writeCalls).toHaveLength(0);

    fireEvent.click(screen.getByText("Carniçal de Sangue"));
    fireEvent.click(screen.getByRole("button", { name: /Pág\. 04/i }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));

    const deleteCallsBeforeConfirm = apiFetch.mock.calls.filter(
      ([, init]) => init?.method === "DELETE",
    );
    expect(deleteCallsBeforeConfirm).toHaveLength(0);

    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar exclusão" }),
    );

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        `http://api.test/monsters/${USER_MONSTER.id}`,
        expect.objectContaining({ method: "DELETE" }),
      ),
    );
    await waitFor(() =>
      expect(screen.queryByText("Carniçal de Sangue")).not.toBeInTheDocument(),
    );
  });

  it("fixes movement overflow in vitals cards for long movement values", async () => {
    const longMovementMonster: Monster = {
      ...SYSTEM_MONSTER,
      id: "66666666-6666-4666-8666-666666666666",
      name: "Aranha do Vão",
      data: { ...SYSTEM_MONSTER.data, movement: "Voo 15m | 10q" },
    };

    mockInitialLoad({ monsters: [longMovementMonster] });
    renderWithIntl(<MonstersPage />);

    fireEvent.click(await screen.findByText("Aranha do Vão"));

    const movementValue = screen.getByText("Voo 15m | 10q");
    expect(movementValue.className).toContain(
      "text-base sm:text-lg leading-snug break-words",
    );
    const movementCard = movementValue.parentElement;
    expect(movementCard?.className).toContain("min-w-0 overflow-hidden");
    const movementCaption = movementCard?.querySelector("p");
    expect(movementCaption?.className).toContain("tracking-[0.06em]");
    expect(movementCaption?.className).toContain("break-words");

    const vitalsGrid = movementCard?.parentElement;
    expect(vitalsGrid?.className).toContain("grid-cols-2");
    expect(vitalsGrid?.className).toContain("xl:grid-cols-4");
    expect(vitalsGrid?.className).not.toContain("sm:grid-cols-4");
  });

  it("paginates monsters and resets to page 1 on search or scope changes", async () => {
    const manyMonsters: Monster[] = Array.from({ length: 12 }, (_, index) => {
      const number = String(index + 1).padStart(2, "0");
      return {
        ...USER_MONSTER,
        id: `60000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
        name: `Ameaça ${number}`,
        scope: "user",
      };
    });

    mockInitialLoad({ monsters: manyMonsters });
    renderWithIntl(<MonstersPage />);

    expect(
      await screen.findByText("Mostrando 1–10 de 12 monstros"),
    ).toBeInTheDocument();
    expect(screen.getByText("Ameaça 01")).toBeInTheDocument();
    expect(screen.queryByText("Ameaça 11")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(
      await screen.findByText("Mostrando 11–12 de 12 monstros"),
    ).toBeInTheDocument();
    expect(screen.getByText("Ameaça 11")).toBeInTheDocument();
    expect(screen.queryByText("Ameaça 01")).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "Ameaça" },
    });
    expect(
      await screen.findByText("Mostrando 1–10 de 12 monstros"),
    ).toBeInTheDocument();
    expect(screen.getByText("Ameaça 01")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.click(screen.getByRole("button", { name: "Pessoal" }));
    expect(
      await screen.findByText("Mostrando 1–10 de 12 monstros"),
    ).toBeInTheDocument();
    expect(screen.getByText("Ameaça 01")).toBeInTheDocument();
  });
});
