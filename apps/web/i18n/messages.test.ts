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
});
