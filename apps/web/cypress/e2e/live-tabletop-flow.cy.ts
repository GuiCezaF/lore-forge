type BypassProfile = "gm" | "player";

type ApiUser = {
  id: string;
  name: string;
  shortCode: string;
};

type CreatedCharacter = {
  id: string;
  name: string;
  status: string;
};

const BYPASS_PROFILE = {
  GM: "gm" as const,
  PLAYER: "player" as const,
};

function getApiUrl(): string {
  const value: unknown = Cypress.env("apiUrl");
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("Cypress apiUrl environment variable is not configured");
  }
  return value;
}

function getBaseUrl(): string {
  const value: unknown = Cypress.config("baseUrl");
  return typeof value === "string" && value.length > 0
    ? value
    : "http://localhost:3001";
}

function loginWithProfile(profile: BypassProfile): void {
  cy.clearCookies();
  cy.request({
    url: `${getApiUrl()}/auth/bypass?profile=${encodeURIComponent(profile)}`,
    followRedirect: false,
  }).then((response) => {
    expect(response.status, "bypass redirect status").to.eq(302);
    const location: unknown = response.headers.location;
    if (typeof location !== "string" || location.length === 0) {
      throw new Error("Auth bypass did not return a redirect location");
    }
    const redirectUrl = new URL(location, getBaseUrl());
    cy.visit(`${redirectUrl.pathname}${redirectUrl.search}`);
  });
  cy.location("pathname").should("eq", "/home");
}

describe("live tabletop flow", () => {
  it("runs the complete GM and player investigation session", () => {
    cy.viewport(1440, 900);
    const runId = Date.now();
    const campaignName = `Caso E2E ${runId}`;
    const campaignDescription = `Caso de teste ponta a ponta ${runId}`;
    const monsterName = `Ameaça E2E ${runId}`;
    const monsterDescription = `Ameaça estruturada do caso ${runId}`;
    const monsterFear = `Enigma do sino ${runId}`;
    const attackName = `Garras E2E ${runId}`;
    const pcName = `Agente E2E ${runId}`;
    const chatMessage = `Mensagem de mesa ${runId}`;
    const tableFormula = "2d20+5";
    const secretModifier = 100 + (runId % 800);
    const secretFormula = `1d20+${secretModifier}`;
    const clueLabel = `Rascunho privado ${runId}`;
    const clueTitle = `Pista do sino ${runId}`;
    const clueBody = `O sino tocou antes do amanhecer ${runId}.`;
    const cluePrivateNote = `Nota privada do Mestre ${runId}`;
    const state = {
      campaignId: "",
      playerShortCode: "",
    };

    loginWithProfile(BYPASS_PROFILE.GM);
    cy.window().then((win) => {
      expect(win.document.documentElement.scrollHeight).to.be.lte(
        win.innerHeight,
      );
    });

    cy.get('section[aria-label="Arquivos do quadro de investigação"]').within(
      () => {
        cy.contains("Campanhas").should("be.visible");
        cy.contains("Fichas").should("be.visible");
        cy.contains("Ameaças").should("be.visible");
        cy.contains("Equipamentos").should("be.visible");
      },
    );

    cy.visit("/campaigns");
    cy.get("footer")
      .should("be.visible")
      .then(($footer) => {
        const footer = $footer.get(0);
        if (!footer) {
          throw new Error("Expected the license footer to render");
        }
        expect(footer.getBoundingClientRect().height).to.be.lte(64);
      });
    cy.contains("h1", "Campanhas").should("be.visible");
    cy.contains("Carregando…").should("not.exist");
    cy.get("body").then(($body) => {
      const isComposerOpen = $body
        .find("form")
        .toArray()
        .some((form) => form.textContent?.includes("Nova campanha"));
      if (!isComposerOpen) {
        cy.contains("button", "Nova campanha").click();
      }
    });
    cy.contains("form", "Nova campanha").within(() => {
      cy.contains("Nó 01").should("be.visible");
      cy.contains("Nó 02").should("be.visible");
      cy.contains("Nó 03").should("be.visible");
      cy.get("#campaign-board-name").type(campaignName);
      cy.get("#campaign-board-description").type(campaignDescription);
      cy.contains("button", "Criar Campanha").click();
    });

    cy.location("pathname")
      .should("match", /^\/campaigns\/[0-9a-f-]+$/i)
      .then((pathname) => {
        const campaignId = pathname.split("/")[2] ?? "";
        expect(campaignId, "created campaign id").not.to.eq("");
        state.campaignId = campaignId;
        cy.contains("p", "Central da Campanha · Dossiê de Mesa").should(
          "be.visible",
        );
        cy.contains("h1", campaignName).should("be.visible");
        cy.contains("button", "Jogar").should("be.visible");

        cy.visit("/campaigns");
        cy.contains("article", campaignName)
          .should("be.visible")
          .within(() => {
            cy.contains("a", "Abrir dossiê").click();
          });
        cy.location("pathname").should("eq", `/campaigns/${campaignId}`);
        cy.contains("h1", campaignName).should("be.visible");
      });

    cy.visit("/items");
    cy.contains(
      "nav[aria-label='Navegação principal'] a",
      "Equipamentos",
    ).should("have.attr", "aria-current", "page");
    cy.contains("button", "Novo dossiê").click();
    cy.contains("Pág. 01 / 03").should("be.visible");
    cy.contains("JSON").should("not.exist");
    cy.get("#item-name").type(`Kit E2E ${runId}`);
    cy.contains("button", "Próxima página").click();
    cy.contains("Pág. 02 / 03").should("be.visible");
    cy.contains("button", "Próxima página").click();
    cy.contains("Pág. 03 / 03").should("be.visible");
    cy.contains("button", "Criar Equipamento").click();
    cy.contains("h2", "Editar Equipamento").should("be.visible");
    cy.contains("button", /Pág\. 03/i).click();
    cy.contains("button", "Salvar Dossiê").should("be.visible");

    cy.visit("/monsters");
    cy.contains("button", "Novo monstro").click();
    cy.get('form[aria-labelledby="monster-editor-heading"]').should(($form) => {
      const rawJsonFields = $form
        .find("input, textarea, select")
        .filter((_, element) => {
          const descriptor = [
            element.id,
            element.getAttribute("name") ?? "",
            element.getAttribute("placeholder") ?? "",
            element.getAttribute("aria-label") ?? "",
          ].join(" ");
          return /json/i.test(descriptor);
        });
      expect(rawJsonFields.length, "raw JSON fields").to.eq(0);
      const rawJsonLabels = $form
        .find("label")
        .filter((_, element) => /json/i.test(element.textContent ?? ""));
      expect(rawJsonLabels.length, "raw JSON labels").to.eq(0);
    });
    cy.get("#monster-name").should("be.visible").type(monsterName);
    cy.get("#monster-description")
      .should("be.visible")
      .type(monsterDescription);
    cy.contains("button", /Pág\. 02/i).click();
    cy.get("#monster-hp-max").should("be.visible").clear().type("30");
    cy.get("#monster-hp-bloodied").clear().type("15");
    cy.get("#monster-fear-enigma").should("be.visible").type(monsterFear);
    cy.contains("button", /Pág\. 03/i).click();
    cy.contains("button", "Adicionar ataque").click();
    cy.get("#monster-attack-name-0").type(attackName);
    cy.get("#monster-attack-bonus-0").clear().type("8");
    cy.get("#monster-attack-damage-0").clear().type("2d6+4");
    cy.contains("button", /Pág\. 04/i).click();
    cy.contains("button", "Criar monstro").click();
    cy.contains("h2", "Editar monstro").should("be.visible");
    cy.contains("button", /Pág\. 04/i).click();
    cy.contains("button", "Salvar alterações").should("be.visible");
    cy.contains("button", monsterName).should("be.visible");

    loginWithProfile(BYPASS_PROFILE.PLAYER);
    cy.request<ApiUser>({
      method: "GET",
      url: `${getApiUrl()}/auth/me`,
    }).then((response) => {
      expect(response.status).to.eq(200);
      state.playerShortCode = response.body.shortCode;
      expect(state.playerShortCode).to.match(/^lf-/);
    });
    cy.request<CreatedCharacter>({
      method: "POST",
      url: `${getApiUrl()}/characters`,
      body: {
        name: pcName,
        origin: "academico",
        characterClass: "combatente",
        path: null,
        nex: 5,
        agility: 2,
        strength: 2,
        intellect: 1,
        presence: 2,
        vigor: 2,
        skills: [
          { name: "ciencia" },
          { name: "investigacao" },
          { name: "luta" },
          { name: "fortitude" },
          { name: "atletismo" },
          { name: "percepcao" },
        ],
        selections: [],
        status: "active",
      },
    }).then((response) => {
      expect(response.status).to.be.oneOf([200, 201]);
      expect(response.body.status).to.eq("active");
      expect(response.body.name).to.eq(pcName);
    });
    cy.visit("/characters");
    cy.contains(pcName).should("be.visible");

    loginWithProfile(BYPASS_PROFILE.GM);
    cy.then(() => {
      cy.visit(`/campaigns/${state.campaignId}`);
    });
    cy.contains("h1", campaignName).should("be.visible");
    cy.then(() => {
      cy.get('input[aria-label="Convidar jogador"]').type(
        state.playerShortCode,
      );
    });
    cy.contains("button", "Convidar").click();
    cy.contains("Convite enviado.").should("be.visible");

    loginWithProfile(BYPASS_PROFILE.PLAYER);
    cy.visit("/campaigns");
    cy.contains("h2", "Convites pendentes").should("be.visible");
    cy.contains("article", campaignName).within(() => {
      cy.contains("button", "Aceitar").click();
    });
    cy.contains("Entrou na campanha.").should("be.visible");
    cy.contains("Carregando…").should("not.exist");
    cy.contains("article", campaignName).within(() => {
      cy.contains("a", "Abrir dossiê").click();
    });
    cy.contains("h1", campaignName).should("be.visible");
    cy.contains("h2", "Sua ficha ativa").should("be.visible");
    cy.contains("button", `Usar ${pcName}`).click();
    cy.contains("Ficha ativa vinculada à campanha.").should("be.visible");
    cy.contains("a", pcName).should("be.visible");

    loginWithProfile(BYPASS_PROFILE.GM);
    cy.then(() => {
      cy.visit(`/campaigns/${state.campaignId}/play`);
    });
    cy.contains("h1", campaignName).should("be.visible");
    cy.contains("button", "Iniciar sessão").click();
    cy.contains("Sessão ativa").should("be.visible");
    cy.contains("button", "Encerrar sessão").should("be.visible");
    cy.get('input[placeholder="Escreva uma mensagem no chat…"]').should(
      "be.enabled",
    );

    cy.get("#play-panel-feed").within(() => {
      cy.get('input[placeholder="Escreva uma mensagem no chat…"]')
        .clear()
        .type(chatMessage);
      cy.contains("button", "Enviar").click();
      cy.contains('article[data-entry-kind="chat"]', chatMessage).should(
        "be.visible",
      );
    });

    cy.get("#play-panel-feed").within(() => {
      cy.contains("Rolagens do Mestre: privadas").should("be.visible");
      cy.get('button[data-die-sides="20"]').click();
      cy.contains('article[data-entry-kind="dice-roll"]', "1d20")
        .scrollIntoView()
        .should("be.visible")
        .within(() => {
          cy.contains("Total").should("be.visible");
          cy.contains("SOMENTE MESTRE · RESTRITO").should("be.visible");
        });
    });
    cy.get('[data-dice-overlay="true"]').should("be.visible");
    cy.get('button[aria-label="Fechar resultado da rolagem"]').click();

    cy.get("#play-panel-feed").within(() => {
      cy.get('input[placeholder="Escreva uma mensagem no chat…"]')
        .clear()
        .type(`/r ${tableFormula}`);
      cy.contains("button", "Enviar").click();
      cy.contains('article[data-entry-kind="dice-roll"]', tableFormula)
        .scrollIntoView()
        .should("be.visible")
        .within(() => {
          cy.contains("Total").should("be.visible");
          cy.contains("Termos").should("be.visible");
          cy.contains("SOMENTE MESTRE · RESTRITO").should("be.visible");
          cy.contains("li", /2d20\s*=\s*\d+/).should("be.visible");
          cy.contains("li", "5 = 5").should("be.visible");
        });
    });
    cy.get('button[aria-label="Fechar resultado da rolagem"]').click();

    cy.get("#play-panel-feed").within(() => {
      cy.get('input[placeholder="Escreva uma mensagem no chat…"]')
        .clear()
        .type(`/r ${secretFormula}`);
      cy.contains("button", "Enviar").click();
      cy.contains('article[data-entry-kind="dice-roll"]', secretFormula)
        .scrollIntoView()
        .should("be.visible")
        .within(() => {
          cy.contains("SOMENTE MESTRE · RESTRITO").should("be.visible");
        });
    });
    cy.get('button[aria-label="Fechar resultado da rolagem"]').click();

    cy.get("#play-panel-encounter").should("not.exist");
    cy.contains("button", "Combate").click();
    cy.get("#play-panel-encounter").within(() => {
      cy.contains("button", "Iniciar encontro").click();
      cy.contains("h3", "Adicionar combatente").should("not.exist");
      cy.contains("button", "+ Adicionar combatente").click();
      cy.get('input[aria-label="Rótulo (opcional)"]').should("not.exist");
      cy.get('select[aria-label="Tipo de combatente"]').select("pc");
      cy.get('select[aria-label="Selecionar personagem"]').select(pcName);
      cy.contains("button", "Adicionar combatente").click();
      cy.get("ol li.play-combatant")
        .should("have.length", 1)
        .and("contain", pcName);
      cy.get('select[aria-label="Tipo de combatente"]').select(
        "monster-instance",
      );
      cy.get('select[aria-label="Selecionar monstro"]').select(monsterName);
      cy.contains("button", "Adicionar combatente").click();
      cy.get("ol li.play-combatant")
        .should("have.length", 2)
        .and("contain", monsterName);
      cy.contains("button", "Ocultar formulário").click();
      cy.contains("li.play-combatant", monsterName).within(() => {
        cy.contains(`${monsterName} #1`).should("be.visible");
        cy.contains("Monstro").should("be.visible");
        cy.contains("label", "PV visível para jogadores")
          .find('input[type="checkbox"]')
          .should("not.be.checked");
        cy.get('input[type="number"]').should("have.value", "30");
        cy.contains("Enigma do Medo").scrollIntoView().should("be.visible");
        cy.contains(monsterFear).scrollIntoView().should("be.visible");
        cy.contains("Ataques").scrollIntoView().should("be.visible");
        cy.contains("button", attackName).scrollIntoView().should("be.visible");
      });
      cy.contains("button", "Rolar iniciativa").click();
      cy.get("li.play-combatant").should(($cards) => {
        expect($cards).to.have.length(2);
        $cards.each((_, card) => {
          expect(card.textContent ?? "").to.match(/Iniciativa: -?\d+/);
        });
      });
      cy.contains("button", "Próximo turno").click();
      cy.get('li.play-combatant[data-active="true"]')
        .should("have.length", 1)
        .and("contain", "Turno ativo");
    });

    cy.get('#play-panel-feed article[data-entry-kind="combat-event"]')
      .scrollIntoView()
      .should("be.visible")
      .invoke("text")
      .should("match", /Ordem de iniciativa rolada: .+\(-?\d+/);

    cy.get('li.play-combatant[data-active="true"]').then(($active) => {
      const previousActiveText = $active.text();
      cy.contains("button", "Próximo turno").click();
      cy.get('li.play-combatant[data-active="true"]').should(($next) => {
        expect($next).to.have.length(1);
        expect($next.text()).not.to.eq(previousActiveText);
      });
    });

    cy.contains("li.play-combatant", monsterName).within(() => {
      cy.contains("button", attackName).click();
    });
    cy.get('#play-panel-feed [data-damage="true"]')
      .scrollIntoView()
      .should("be.visible")
      .and("contain", "2d6+4")
      .and("contain", "Cortante");
    cy.get('#play-panel-feed article[data-entry-kind="dice-roll"]')
      .last()
      .should("contain", "SOMENTE MESTRE · RESTRITO");

    cy.contains("a", "Voltar à campanha").scrollIntoView().click();
    cy.contains("h1", campaignName).should("be.visible");
    cy.then(() => {
      cy.get(`a[href="/campaigns/${state.campaignId}/clues"]`).click();
    });
    cy.contains("h1", "Gerenciar pistas").should("be.visible");
    cy.contains("button", "Nova pista").click();
    cy.contains("button", "Texto")
      .should("have.attr", "aria-pressed", "true")
      .and("be.visible");
    cy.contains("label", /^Label privada$/)
      .find("input")
      .type(clueLabel);
    cy.contains("label", /^Título da pista$/)
      .find("input")
      .type(clueTitle);
    cy.contains("label", /^Notas privadas$/)
      .find("textarea")
      .type(cluePrivateNote);
    cy.get(".clue-editor-content").should("be.visible").type(clueBody);
    cy.contains("button", "Salvar pista").click();
    cy.contains("button", clueTitle).should("be.visible");
    cy.contains(clueLabel).should("be.visible");
    cy.reload();
    cy.contains("button", clueTitle).should("be.visible");
    cy.contains("Sob custódia do Mestre").should("be.visible");

    cy.then(() => {
      cy.visit(`/campaigns/${state.campaignId}/play`);
    });
    cy.contains("h1", campaignName).should("be.visible");
    cy.get("#play-panel-sheet").should("not.exist");
    cy.contains("button", "Fichas").click();
    cy.get("dialog.play-sheet-modal")
      .should("be.visible")
      .within(() => {
        cy.contains("h4", "Entregar pista")
          .scrollIntoView()
          .should("be.visible");
        cy.get('select[aria-label="Pista"]').should("contain.text", clueLabel);
        cy.get('select[aria-label="Personagem"]').select(pcName);
        cy.contains("button", "Entregar pista").scrollIntoView().click();
        cy.contains("Pista entregue.").should("exist");
        cy.contains("label", "Notas privadas do Mestre")
          .invoke("attr", "for")
          .then((id) => {
            cy.get(`#${id}`)
              .scrollIntoView()
              .clear()
              .type("Plano privado em jogo");
          });
        cy.wait(400);
        cy.contains("button", "Fechar").click();
      });
    cy.get("dialog.play-sheet-modal").should("not.exist");
    cy.contains("button", "Fichas").click();
    cy.get("dialog.play-sheet-modal")
      .should("be.visible")
      .within(() => {
        cy.contains("label", "Notas privadas do Mestre")
          .invoke("attr", "for")
          .then((id) => {
            cy.get(`#${id}`).should("have.value", "Plano privado em jogo");
          });
        cy.contains("button", "Fechar").click();
      });
    cy.get("dialog.play-sheet-modal").should("not.exist");
    cy.get("#play-panel-clue-board").should("not.exist");
    cy.contains("button", /Quadro de Investigação/).click();
    cy.get("dialog.clue-board-modal")
      .should("be.visible")
      .within(() => {
        cy.get('select[aria-label="Pista para publicar"]').select(clueTitle);
        cy.contains("button", "+ Colar Pista").click();
        cy.contains("h3", clueTitle).should("be.visible");

        cy.contains("button", "+ Novo Post-it").click();
        cy.contains("button", "Salvar").should("not.exist");
        cy.contains("label", "Texto do Post-it")
          .invoke("attr", "for")
          .then((id) => {
            cy.get(`#${id}`).as("noteTextarea");
          });
        cy.get("@noteTextarea")
          .should("have.css", "background-color", "rgba(0, 0, 0, 0)")
          .clear()
          .type("Suspeita principal");

        cy.get('button[aria-label="Opções do Post-it"]').click();
        cy.get('button[aria-label="Cor do papel: Carmesim desbotado"]').click();
        cy.get('button[aria-label="Cor do texto: Giz claro"]').click();
        cy.get("@noteTextarea")
          .should("have.css", "background-color", "rgba(0, 0, 0, 0)")
          .and("have.css", "color", "rgb(244, 238, 226)");
        cy.wait(450);
        cy.get('button[aria-label="Opções do Post-it"]').click();

        cy.get("[data-note-drag-handle]")
          .first()
          .then(($handle) => {
            const handleEl = $handle[0];
            const cardEl = handleEl?.closest("article");
            const beforeTransform = cardEl?.style.transform ?? "";
            const rect = handleEl.getBoundingClientRect();
            const startX = rect.left + rect.width / 2;
            const startY = rect.top + rect.height / 2;
            cy.wrap($handle).trigger("pointerdown", {
              button: 0,
              pointerId: 1,
              clientX: startX,
              clientY: startY,
              force: true,
            });
            cy.window().trigger("pointermove", {
              button: 0,
              pointerId: 1,
              clientX: startX + 120,
              clientY: startY + 70,
              force: true,
            });
            cy.window().trigger("pointerup", {
              button: 0,
              pointerId: 1,
              clientX: startX + 120,
              clientY: startY + 70,
              force: true,
            });
            cy.get("[data-note-drag-handle]")
              .first()
              .closest("article")
              .should(($afterCard) => {
                expect($afterCard[0]?.style.transform).to.not.eq(
                  beforeTransform,
                );
              });
          });

        cy.get(
          `button[aria-label="Conectar fio a partir de ${clueTitle}"]`,
        ).click();
        cy.get(
          'button[aria-label*="Conectar fio a partir do Post-it"]',
        ).click();
        cy.get('button[aria-label="Editar fio sem rótulo"]').click();
        cy.contains("label", "Rótulo curto (opcional)")
          .find("input")
          .type("mesmo símbolo");
        cy.get('button[aria-label="Cor do fio: Conhecimento"]').click();
        cy.contains("button", "Salvar").click();
        cy.contains("button", "mesmo símbolo").should("be.visible");
        cy.contains("button", "Fechar").click();
      });
    cy.get("dialog.clue-board-modal").should("not.exist");

    loginWithProfile(BYPASS_PROFILE.PLAYER);
    cy.then(() => {
      cy.visit(`/campaigns/${state.campaignId}`);
    });
    cy.contains("h1", campaignName).should("be.visible");
    cy.then(() => {
      cy.get(`a[href="/campaigns/${state.campaignId}/play"]`).first().click();
    });
    cy.contains("h1", campaignName).should("be.visible");
    cy.contains("Sessão ativa").should("be.visible");

    cy.get("#play-panel-feed").within(() => {
      cy.contains('article[data-entry-kind="chat"]', chatMessage)
        .scrollIntoView()
        .should("be.visible");
      cy.contains(tableFormula).should("not.exist");
      cy.contains(secretFormula).should("not.exist");
      cy.contains("2d6+4").should("not.exist");
      cy.contains("SOMENTE MESTRE · RESTRITO").should("not.exist");
      cy.contains("Rolagens do Mestre: privadas").should("not.exist");
      cy.get('button[data-die-sides="20"]').click();
      cy.contains('article[data-entry-kind="dice-roll"]', "1d20")
        .scrollIntoView()
        .should("be.visible");
    });
    cy.get('[data-dice-overlay="true"]').should("be.visible");
    cy.get('button[aria-label="Fechar resultado da rolagem"]').click();

    cy.contains("button", /Quadro de Investigação/).click();
    cy.get("dialog.clue-board-modal")
      .should("be.visible")
      .within(() => {
        cy.contains("h3", clueTitle).should("be.visible");
        cy.contains("Suspeita principal").should("be.visible");
        cy.contains("button", "mesmo símbolo").should("be.visible");
        cy.contains(clueLabel).should("not.exist");
        cy.contains("Notas privadas").should("not.exist");
        cy.contains("button", "+ Colar Pista").should("not.exist");
        cy.contains("button", "Limpar lousa").should("not.exist");
        cy.get(`button[aria-label="Inspecionar pista ${clueTitle}"]`).click();
      });
    cy.get("dialog.play-clue-dialog")
      .should("be.visible")
      .within(() => {
        cy.contains(clueTitle).should("be.visible");
        cy.contains(clueBody).should("be.visible");
        cy.contains(clueLabel).should("not.exist");
        cy.contains(cluePrivateNote).should("not.exist");
        cy.contains("button", "Fechar").click();
      });
    cy.get("dialog.play-clue-dialog").should("not.exist");
    cy.get("dialog.clue-board-modal").within(() => {
      cy.contains("button", "Fechar").click();
    });
    cy.get("dialog.clue-board-modal").should("not.exist");

    cy.get("#play-panel-encounter").within(() => {
      cy.contains("li.play-combatant", monsterName).within(() => {
        cy.contains("Oculto").scrollIntoView().should("be.visible");
        cy.contains("Enigma do Medo").should("not.exist");
        cy.contains(monsterFear).should("not.exist");
        cy.contains("Notas do Mestre").should("not.exist");
        cy.contains("Ataques").should("not.exist");
        cy.contains(attackName).should("not.exist");
        cy.get("button").should("not.exist");
      });
      cy.get('select[aria-label="Tipo de combatente"]').should("not.exist");
      cy.get("input").should("not.exist");
      cy.contains("PV visível para jogadores").should("not.exist");
    });
    cy.contains("h4", "Notas privadas do Mestre").should("not.exist");
    cy.contains("label", "Notas privadas do Mestre").should("not.exist");
    cy.get('textarea[aria-label="Notas privadas do Mestre"]').should(
      "not.exist",
    );
    cy.contains("Plano privado em jogo").should("not.exist");
    cy.contains("button", "Encerrar sessão").should("not.exist");
    cy.contains("button", "Iniciar encontro").should("not.exist");
    cy.contains("button", "Encerrar encontro").should("not.exist");
    cy.contains("button", "Rolar iniciativa").should("not.exist");
    cy.contains("button", "Próximo turno").should("not.exist");
    cy.contains("button", "Adicionar combatente").should("not.exist");
    cy.contains("button", "Entregar pista").should("not.exist");
    cy.contains("button", "Publicar selecionada").should("not.exist");

    loginWithProfile(BYPASS_PROFILE.GM);
    cy.then(() => {
      cy.visit(`/campaigns/${state.campaignId}/play`);
    });
    cy.contains("h1", campaignName).should("be.visible");
    cy.contains("button", "Encerrar sessão").click();
    cy.get("dialog[open]")
      .should("be.visible")
      .within(() => {
        cy.contains("h2", "Encerrar sessão?").should("be.visible");
        cy.contains(
          "A sessão será encerrada e o feed ficará preservado como histórico.",
        ).should("be.visible");
        cy.contains("button", "Confirmar encerramento").click();
      });
    cy.contains("Sessão encerrada").should("be.visible");
    cy.get("dialog[open]").should("not.exist");
    cy.contains("button", "Encerrar sessão").should("not.exist");
    cy.contains("button", "Iniciar sessão").should("be.visible");
    cy.contains('article[data-entry-kind="chat"]', chatMessage)
      .scrollIntoView()
      .should("be.visible");
  });
});
