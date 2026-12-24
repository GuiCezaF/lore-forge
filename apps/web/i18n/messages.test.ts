import { describe, expect, it } from "vitest";
import messages from "../messages/pt-BR.json";

describe("Brazilian Portuguese messages", () => {
  it("provides Portuguese labels for dynamic character values and generic CRUD failures", () => {
    expect(messages.characters.privateLabel).toBe("Rótulo privado da ficha");
    expect(messages.characters.derived.maxHp).toBe("PV máximos");
    expect(messages.characters.status.archived).toBe("Arquivada");
    expect(messages.crud.loadFailed).toBe(
      "Não foi possível carregar os dados.",
    );
  });

  it("defines tabloid shell and license messages", () => {
    expect(messages.login.edition).toBeTruthy();
    expect(messages.layout.skipToContent).toBeTruthy();
    expect(messages.layout.primaryNav).toBeTruthy();

    expect(messages.license.unofficial).toBeTruthy();
    expect(messages.license.community).toBeTruthy();
    expect(messages.license.linkLabel).toBeTruthy();
    expect(messages.license.url).toBe("https://ordemparanormal.com.br/licenca");
    expect(messages.license.rights).toBeTruthy();

    expect(messages.login.authError.failed).toBe(
      "Não foi possível concluir o login. Tente novamente.",
    );
    expect(messages.login.authError.missing).toBe(
      "Sessão de login inválida ou expirada. Tente novamente.",
    );
    expect(messages.login.authError.session).toBe(
      "Sua sessão expirou ou não pôde ser validada. Entre novamente.",
    );
    expect(messages.login.authError.config).toBe(
      "O frontend não está apontando para a API de produção. Configure NEXT_PUBLIC_API_URL na Vercel e faça redeploy.",
    );
  });

  it("defines complete monsters namespace in pt-BR", () => {
    const monsters = messages.monsters;
    expect(monsters.title).toBeTruthy();
    expect(monsters.edition).toBeTruthy();
    expect(monsters.stamp).toBeTruthy();
    expect(monsters.back).toBe("Voltar");
    expect(monsters.loading).toBeTruthy();
    expect(monsters.empty).toBeTruthy();
    expect(monsters.emptyFiltered).toBeTruthy();
    expect(monsters.loadFailed).toBeTruthy();
    expect(monsters.saveFailed).toBeTruthy();
    expect(monsters.cloneFailed).toBeTruthy();
    expect(monsters.deleteFailed).toBeTruthy();

    expect(Object.keys(monsters.scopes).sort()).toEqual([
      "all",
      "campaign",
      "system",
      "user",
    ]);
    expect(Object.keys(monsters.elements).sort()).toEqual([
      "blood",
      "death",
      "energy",
      "fear",
      "knowledge",
      "mundane",
    ]);
    expect(Object.keys(monsters.sizes).sort()).toEqual([
      "colossal",
      "huge",
      "large",
      "medium",
      "small",
      "tiny",
    ]);
    expect(Object.keys(monsters.attributes).sort()).toEqual([
      "agility",
      "intellect",
      "presence",
      "strength",
      "vigor",
    ]);
    expect(Object.keys(monsters.actionTypes).sort()).toEqual([
      "free",
      "full",
      "movement",
      "passive",
      "reaction",
      "standard",
    ]);

    expect(monsters.validation.nameRequired).toBeTruthy();
    expect(monsters.validation.campaignRequired).toBeTruthy();
    expect(monsters.validation.bloodiedExceedsMax).toBeTruthy();
    expect(monsters.validation.invalidPresenceDice).toBeTruthy();
    expect(monsters.validation.invalidAttackDice).toBeTruthy();
    expect(monsters.validation.duplicateSkillSlug).toBeTruthy();
    expect(monsters.validation.duplicateAttackId).toBeTruthy();
    expect(monsters.validation.duplicateAbilityId).toBeTruthy();
  });

  it("defines npc and campaign hub messages", () => {
    const npc = messages.npc;
    expect(npc.removePortrait).toBeTruthy();
    expect(npc.copy).toBe("Copiar ficha");
    expect(npc.offline).toBeTruthy();
    expect(npc.offline).not.toBe(npc.local);
    expect(Object.keys(npc.filters).sort()).toEqual([
      "active",
      "all",
      "archived",
      "attached",
      "draft",
    ]);
    expect(Object.keys(npc.resistanceKind).sort()).toEqual([
      "immunity",
      "resistance",
      "vulnerability",
    ]);
    expect(npc.field.size).toBeTruthy();
    expect(npc.field.senses).toBeTruthy();
    expect(npc.field.notes).toBeTruthy();
    expect(npc.validation.nameRequired).toBeTruthy();
    expect(npc.validation.attackNameRequired).toBeTruthy();
    expect(npc.validation.resistanceTypeRequired).toBeTruthy();
    expect(npc.validation.resistanceValueInt).toBeTruthy();
    expect(npc.validation.abilityNameRequired).toBeTruthy();
    expect(npc.validation.abilityDescriptionRequired).toBeTruthy();

    const campaigns = messages.campaigns;
    expect(campaigns.roles.gm).toBe("Mestre");
    expect(campaigns.roles.player).toBe("Jogador");
    expect(campaigns.hub.playSessionIdle).toBeTruthy();
    expect(campaigns.hub.clueBoardIdle).toBeTruthy();
    expect(campaigns.hub.attachNpc).toBe("Vincular NPC");
    expect(campaigns.hub.archiveRetired).toBe("Aposentar");
    expect(campaigns.hub.archiveDeceased).toBe("Registrar morte");
    expect(campaigns.hub.backToDirectory).toBeTruthy();
    expect(campaigns.hub.leaveCampaign).toBeTruthy();

    const characters = messages.characters;
    expect(characters.goToSheet).toBe("Ir para Ficha");
    expect(characters.goToBuild).toBe("Ir para Perícias e poderes");
    expect(Object.keys(characters.conflictFields).sort()).toEqual([
      "agility",
      "attributes",
      "characterClass",
      "intellect",
      "name",
      "nex",
      "origin",
      "path",
      "powers",
      "presence",
      "selections",
      "skills",
      "strength",
      "vigor",
    ]);
  });
});
