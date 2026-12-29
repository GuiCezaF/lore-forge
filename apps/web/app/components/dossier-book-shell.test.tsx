import { cleanup, fireEvent, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { DossierBookShell } from "./dossier-book-shell";

const PAGES = [
  { id: "p1", number: "01", label: "Capa & Dados" },
  { id: "p2", number: "02", label: "Evidências" },
  { id: "p3", number: "03", label: "Conclusão" },
] as const;

function Harness({ useTabListRole = false }: { useTabListRole?: boolean }) {
  const [index, setIndex] = useState(0);
  return (
    <DossierBookShell
      code="Arquivo 07"
      title="Caso da Estação"
      stampLabel="Confidencial"
      pages={PAGES}
      activePageIndex={index}
      onPageChange={setIndex}
      useTabListRole={useTabListRole}
      navigationLabels={{
        previous: "Página anterior",
        next: "Próxima página",
      }}
    >
      <p>Conteúdo da página {PAGES[index]?.number}</p>
    </DossierBookShell>
  );
}

describe("DossierBookShell", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders physical folder structure, stamp, stacked edge depth, and 3D turn leaf direction", () => {
    const { container } = renderWithIntl(<Harness />);

    expect(screen.getByText("Confidencial")).toBeInTheDocument();
    expect(screen.getByText("Pág. 01 / 03")).toBeInTheDocument();
    expect(container.querySelectorAll(".dossier-ring")).toHaveLength(3);
    expect(container.querySelector(".dossier-stack")).toHaveAttribute(
      "data-pages-ahead",
      "2",
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Virar canto para próxima página" }),
    );
    expect(screen.getByText("Pág. 02 / 03")).toBeInTheDocument();
    const forwardLeaf = container.querySelector(".dossier-turn-leaf");
    expect(forwardLeaf).toHaveAttribute("data-turn-direction", "forward");
    expect(container.querySelector(".dossier-stack")).toHaveAttribute(
      "data-pages-ahead",
      "1",
    );

    fireEvent.animationEnd(forwardLeaf as Element);
    expect(container.querySelector(".dossier-turn-leaf")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Virar canto para página anterior" }),
    );
    expect(screen.getByText("Pág. 01 / 03")).toBeInTheDocument();
    expect(container.querySelector(".dossier-turn-leaf")).toHaveAttribute(
      "data-turn-direction",
      "backward",
    );
  });

  it("supports ARIA tablist and arrow/home/end navigation when useTabListRole is enabled", () => {
    renderWithIntl(<Harness useTabListRole />);

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(3);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(screen.getByText("Pág. 02 / 03")).toBeInTheDocument();
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(tabs[1], { key: "End" });
    expect(screen.getByText("Pág. 03 / 03")).toBeInTheDocument();
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(tabs[2], { key: "Home" });
    expect(screen.getByText("Pág. 01 / 03")).toBeInTheDocument();
  });
});
