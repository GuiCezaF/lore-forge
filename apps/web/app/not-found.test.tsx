import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import NotFound from "./not-found";

afterEach(() => {
  cleanup();
});

describe("NotFound page", () => {
  it("renders a framed 404 dossier with a link back to /", () => {
    const { container } = render(<NotFound />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Página não encontrada",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Erro 404")).toBeInTheDocument();

    const returnLink = screen.getByRole("link", { name: "Voltar ao início" });
    expect(returnLink).toHaveAttribute("href", "/");

    expect(container.querySelector(".evidence-board-shell")).not.toBeNull();
    expect(container.querySelector(".evidence-dossier-surface")).not.toBeNull();
    expect(container.innerHTML).toContain("#080709");
    expect(container.innerHTML).toContain("#1d1718");
    expect(container.innerHTML).not.toContain("zinc-");

    const footer = screen.getByRole("contentinfo");
    expect(footer.querySelector("a")).toHaveAttribute(
      "href",
      "https://ordemparanormal.com.br/licenca",
    );
  });
});
