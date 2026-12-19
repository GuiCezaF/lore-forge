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
});
