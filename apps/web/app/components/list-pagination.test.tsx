import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ListPagination } from "./list-pagination";

type PaginationHarnessProps = {
  initialPage?: number;
  totalItems: number;
  pageSize: number;
  variant?: "board" | "paper";
};

function PaginationHarness({
  initialPage = 1,
  totalItems,
  pageSize,
  variant = "board",
}: PaginationHarnessProps) {
  const [page, setPage] = useState(initialPage);

  return (
    <ListPagination
      currentPage={page}
      totalItems={totalItems}
      pageSize={pageSize}
      onPageChange={setPage}
      itemLabel="monstros"
      variant={variant}
    />
  );
}

afterEach(() => {
  cleanup();
});

describe("ListPagination", () => {
  it("hides when totalItems is within pageSize", () => {
    const { container, rerender } = render(
      <ListPagination
        currentPage={1}
        totalItems={10}
        pageSize={10}
        onPageChange={vi.fn()}
        itemLabel="monstros"
      />,
    );

    expect(
      screen.queryByRole("navigation", { name: "Paginação" }),
    ).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();

    rerender(
      <ListPagination
        currentPage={1}
        totalItems={0}
        pageSize={10}
        onPageChange={vi.fn()}
        itemLabel="monstros"
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("paginates and clamps out-of-range pages with accessible controls", () => {
    const { rerender } = render(
      <PaginationHarness initialPage={999} totalItems={120} pageSize={10} />,
    );

    const nav = screen.getByRole("navigation", { name: "Paginação" });
    expect(nav.className).toContain("bg-[#080709]");
    expect(nav.className).toContain("text-[#f2e9e8]");
    expect(nav).toHaveTextContent("Mostrando 111–120 de 120 monstros");

    const activeLastPage = screen.getByRole("button", { name: "12" });
    expect(activeLastPage).toHaveAttribute("aria-current", "page");
    expect(activeLastPage.className).toContain("bg-[#9d1d2b]");
    expect(activeLastPage.className).toContain("min-h-11");
    expect(activeLastPage.className).toContain("focus-visible:outline-2");
    expect(screen.getByRole("button", { name: "Próxima" })).toBeDisabled();
    expect(screen.getAllByText("…").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Anterior" }));
    expect(nav).toHaveTextContent("Mostrando 101–110 de 120 monstros");

    fireEvent.click(screen.getByRole("button", { name: "1" }));
    expect(nav).toHaveTextContent("Mostrando 1–10 de 120 monstros");
    expect(screen.getByRole("button", { name: "1" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(nav).toHaveTextContent("Mostrando 11–20 de 120 monstros");
    expect(screen.getByRole("button", { name: "2" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    rerender(
      <PaginationHarness
        initialPage={999}
        totalItems={120}
        pageSize={10}
        variant="paper"
      />,
    );
    const paperNav = screen.getByRole("navigation", { name: "Paginação" });
    expect(paperNav.className).toContain("bg-[#c7bcb5]");
    expect(paperNav.className).toContain("text-[#1f1719]");
  });
});
