import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ptBRMessages from "../../messages/pt-BR.json";
import TermsPage from "./page";

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn().mockResolvedValue((key: string) => {
    const license = ptBRMessages.license as Record<string, string>;
    return license[key] ?? key;
  }),
}));

describe("TermsPage", () => {
  it("renders termos, Ordem Paranormal license, essential cookie disclosure, and home link", async () => {
    const page = await TermsPage();
    render(page);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /termos de uso e cookies/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/cookies estritamente necessários/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Licença da Comunidade de Ordem Paranormal v1\.0/i)
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole("link", { name: /voltar ao início/i }),
    ).toHaveAttribute("href", "/");
  });
});
