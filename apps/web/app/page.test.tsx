import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ptBRMessages from "../messages/pt-BR.json";
import { renderWithIntl } from "../test/render-with-intl";

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn(async (namespace: string) => {
    const licenseMessages: Record<string, string> = ptBRMessages.license;
    const section = namespace === "license" ? licenseMessages : {};
    return (key: string) => section[key] ?? key;
  }),
}));

vi.mock("@/lib/public-env", () => ({
  getGoogleAuthUrl: () => "http://localhost:3000/auth/google",
  getAuthBypassUrl: () => "http://localhost:3000/auth/bypass",
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe("Home page", () => {
  it("renders tabloid landing page with masthead and license footer", async () => {
    const { default: Home } = await import("./page");
    const element = await Home({ searchParams: Promise.resolve({}) });

    const { container } = renderWithIntl(element);

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: /Lore\s*Forge/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(ptBRMessages.login.badge)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: ptBRMessages.login.signInGoogle }),
    ).toHaveAttribute("href", "http://localhost:3000/auth/google");

    const footer = screen.getByRole("contentinfo");
    expect(footer.querySelector("a")).toHaveAttribute(
      "href",
      "https://ordemparanormal.com.br/licenca",
    );

    expect(container.innerHTML).not.toContain("blur-[100px]");
    expect(container.innerHTML).not.toContain("animate-pulse");
  });
});
