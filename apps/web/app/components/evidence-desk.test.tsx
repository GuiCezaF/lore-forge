import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ptBRMessages from "../../messages/pt-BR.json";
import { renderWithIntl } from "../../test/render-with-intl";
import { EvidenceDesk } from "./evidence-desk";

const routerPush = vi.hoisted(() => vi.fn());

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: routerPush }),
}));

function mockMatchMedia(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockReturnValue({
      matches,
      media: "(prefers-reduced-motion: reduce)",
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

describe("EvidenceDesk", () => {
  beforeEach(() => {
    routerPush.mockReset();
    vi.useFakeTimers();
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("renders LoreForge board header, 4 pinned paper links without inner buttons, and license notice", () => {
    renderWithIntl(<EvidenceDesk />);

    expect(
      screen.getByRole("heading", { level: 1, name: /LoreForge/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Caso aberto")).toBeInTheDocument();

    const expectedRoutes = [
      { name: /Campanhas/i, href: "/campaigns" },
      { name: /Fichas/i, href: "/characters" },
      { name: /Ameaças/i, href: "/monsters" },
      { name: /Equipamentos/i, href: "/items" },
    ];

    for (const item of expectedRoutes) {
      const link = screen.getByRole("link", { name: item.name });
      expect(link).toHaveAttribute("href", item.href);
      expect(link.querySelector("button")).toBeNull();
    }

    expect(
      screen.getByText(ptBRMessages.license.unofficial),
    ).toBeInTheDocument();
  });

  it("tears the clicked paper and navigates after animation delay", () => {
    renderWithIntl(<EvidenceDesk />);

    const campaignsLink = screen.getByRole("link", { name: /Campanhas/i });
    fireEvent.click(campaignsLink, { button: 0 });

    expect(campaignsLink).toHaveAttribute("aria-busy", "true");
    expect(campaignsLink.className).toContain("invisible");
    expect(routerPush).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(480);
    });

    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenCalledWith("/campaigns");
  });

  it("navigates immediately when prefers-reduced-motion is enabled", () => {
    mockMatchMedia(true);
    renderWithIntl(<EvidenceDesk />);

    const charactersLink = screen.getByRole("link", { name: /Fichas/i });
    fireEvent.click(charactersLink, { button: 0 });

    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenCalledWith("/characters");
  });

  it("ignores modified clicks so browser new-tab behavior is preserved", () => {
    renderWithIntl(<EvidenceDesk />);

    const monstersLink = screen.getByRole("link", { name: /Ameaças/i });
    fireEvent.click(monstersLink, { button: 0, ctrlKey: true });

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(routerPush).not.toHaveBeenCalled();
  });
});
