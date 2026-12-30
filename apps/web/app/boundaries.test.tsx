import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ProtectedLoading from "./(protected)/loading";
import RouteError from "./error";
import GlobalError from "./global-error";
import Loading from "./loading";

describe("App Router loading and error boundaries", () => {
  it("renders public and protected loading boundaries", () => {
    const { unmount } = render(<Loading />);
    expect(screen.getByText(/carregando dossiê/i)).toBeInTheDocument();
    unmount();

    render(<ProtectedLoading />);
    expect(screen.getByText(/carregando registros/i)).toBeInTheDocument();
  });

  it("renders route error boundary with retry and home link", () => {
    const reset = vi.fn();
    const { unmount } = render(
      <RouteError error={new Error("boom")} reset={reset} />,
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /erro inesperado ao carregar/i,
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /tentar novamente/i }));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("link", { name: /voltar ao início/i }),
    ).toHaveAttribute("href", "/");
    unmount();
  });

  it("renders global error boundary with retry and home link", () => {
    const reset = vi.fn();
    render(<GlobalError error={new Error("fatal")} reset={reset} />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /falha ao carregar o loreforge/i,
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /tentar novamente/i }));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("link", { name: /voltar ao início/i }),
    ).toHaveAttribute("href", "/");
  });
});
