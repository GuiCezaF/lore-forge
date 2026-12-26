import { cleanup, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ptBRMessages from "../../messages/pt-BR.json";
import { renderWithIntl } from "../../test/render-with-intl";
import ProtectedLayout from "./layout";

const apiFetch = vi.hoisted(() => vi.fn());
const routerPush = vi.hoisted(() => vi.fn());
const mockRouter = vi.hoisted(() => ({ push: routerPush }));
const mockPathname = vi.hoisted(() => vi.fn(() => "/campaigns"));
const toasterSpy = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api-client", () => ({ apiFetch }));
vi.mock("@/lib/api-url", () => ({
  getBrowserApiUrl: () => "http://api.test",
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => mockRouter,
  usePathname: () => mockPathname(),
  Link: ({
    href,
    children,
    className,
    "aria-current": ariaCurrent,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
    "aria-current"?: "page" | "step" | "location" | "date" | "time" | boolean;
  }) => (
    <a href={href} className={className} aria-current={ariaCurrent}>
      {children}
    </a>
  ),
}));
vi.mock("sonner", () => ({
  Toaster: (props: Record<string, unknown>) => {
    toasterSpy(props);
    return <div data-testid="sonner-toaster" />;
  },
}));

const mockUser = {
  id: "user-1",
  email: "investigator@loreforge.local",
  name: "Investigador Local",
  picture: "https://example.com/avatar.png",
  role: "player",
  plan: "free",
};

function mockAuthenticatedUser() {
  apiFetch.mockResolvedValueOnce({
    ok: true,
    json: async () => mockUser,
  });
}

describe("ProtectedLayout", () => {
  beforeEach(() => {
    apiFetch.mockReset();
    routerPush.mockReset();
    mockPathname.mockReturnValue("/campaigns");
    toasterSpy.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders accessible loading status while awaiting auth", () => {
    apiFetch.mockReturnValueOnce(new Promise(() => {}));

    renderWithIntl(
      <ProtectedLayout>
        <p>Conteúdo protegido</p>
      </ProtectedLayout>,
    );

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent(ptBRMessages.layout.loading);
    expect(status.querySelector(".lf-spinner")).not.toBeNull();
  });

  it("renders skip link main landmark and license footer", async () => {
    mockAuthenticatedUser();

    const { container } = renderWithIntl(
      <ProtectedLayout>
        <p>Conteúdo protegido</p>
      </ProtectedLayout>,
    );

    const main = await screen.findByRole("main");
    expect(main).toHaveAttribute("id", "main-content");
    expect(main).toHaveTextContent("Conteúdo protegido");

    const skipLink = screen.getByRole("link", {
      name: ptBRMessages.layout.skipToContent,
    });
    expect(skipLink).toHaveAttribute("href", "#main-content");
    expect(skipLink.className).toMatch(/\bvisually-hidden\b/);

    const firstFocusable = container.querySelector("a, button, [tabindex]");
    expect(firstFocusable).toBe(skipLink);

    const footer = screen.getByRole("contentinfo");
    expect(footer.querySelector("a")).toHaveAttribute(
      "href",
      "https://ordemparanormal.com.br/licenca",
    );
  });

  it("renders sharp avatar frame and accessible logout button", async () => {
    mockAuthenticatedUser();

    renderWithIntl(
      <ProtectedLayout>
        <p>Conteúdo protegido</p>
      </ProtectedLayout>,
    );

    await screen.findByRole("main");

    const avatar = screen.getByAltText(mockUser.name);
    expect(avatar.className).toMatch(/\brounded-sm\b/);
    expect(avatar.className).not.toMatch(/\brounded-full\b/);

    const logoutButton = screen.getByRole("button", {
      name: ptBRMessages.layout.logout,
    });
    expect(logoutButton).toHaveAttribute(
      "aria-label",
      ptBRMessages.layout.logout,
    );
    expect(logoutButton.className).toMatch(/\bmin-h-10\b/);
  });

  it("keeps primary navigation reachable on mobile viewports", async () => {
    mockAuthenticatedUser();

    renderWithIntl(
      <ProtectedLayout>
        <p>Conteúdo protegido</p>
      </ProtectedLayout>,
    );

    await screen.findByRole("main");

    const nav = screen.getByRole("navigation", {
      name: ptBRMessages.layout.primaryNav,
    });
    expect(nav.className).not.toMatch(/\bhidden\b/);
    expect(nav.className).not.toContain("hidden sm:flex");

    const homeLink = screen.getByRole("link", {
      name: ptBRMessages.layout.home,
    });
    expect(nav).toContainElement(homeLink);
    expect(homeLink.className).toMatch(/\bmin-h-10\b/);

    const campaignsLink = screen.getByRole("link", {
      name: ptBRMessages.layout.campaigns,
    });
    expect(nav).toContainElement(campaignsLink);
    expect(campaignsLink).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("link", { name: ptBRMessages.layout.characters }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: ptBRMessages.layout.monsters }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: ptBRMessages.layout.items }),
    ).toBeInTheDocument();
  });

  it("configures pressroom Sonner Toaster without richColors", async () => {
    mockAuthenticatedUser();

    renderWithIntl(
      <ProtectedLayout>
        <p>Conteúdo protegido</p>
      </ProtectedLayout>,
    );

    await waitFor(() => {
      expect(toasterSpy).toHaveBeenCalled();
    });

    const props = toasterSpy.mock.calls[0][0] as {
      position?: string;
      theme?: string;
      richColors?: boolean;
      toastOptions?: {
        unstyled?: boolean;
        classNames?: Record<string, string>;
      };
    };

    expect(props.position).toBe("top-right");
    expect(props.theme).toBe("dark");
    expect(props.richColors).toBeUndefined();
    expect(props.toastOptions?.classNames).toBeDefined();
    const classNames = props.toastOptions?.classNames ?? {};
    expect(Object.keys(classNames).length).toBeGreaterThan(0);

    const hasImportantOverrides = [
      "toast",
      "title",
      "description",
      "error",
      "warning",
      "success",
    ].every((key) => {
      const tokens = (classNames[key] ?? "")
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      return tokens.length > 0 && tokens.every((token) => token.endsWith("!"));
    });
    expect(props.toastOptions?.unstyled === true || hasImportantOverrides).toBe(
      true,
    );
  });

  it("omits redundant LoreForge brand, home link, and outer footer on /home", async () => {
    mockPathname.mockReturnValue("/home");
    mockAuthenticatedUser();

    renderWithIntl(
      <ProtectedLayout>
        <p>Quadro</p>
      </ProtectedLayout>,
    );

    await screen.findByRole("main");

    expect(
      screen.queryByRole("navigation", {
        name: ptBRMessages.layout.primaryNav,
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("link", { name: ptBRMessages.layout.home }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: ptBRMessages.layout.logout }),
    ).toBeInTheDocument();
  });
});
