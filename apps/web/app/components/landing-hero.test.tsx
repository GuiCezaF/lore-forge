import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LandingHero } from "./landing-hero";
import { renderWithIntl } from "../../test/render-with-intl";
import ptBRMessages from "../../messages/pt-BR.json";

afterEach(() => {
  cleanup();
});

describe("LandingHero", () => {
  it("renders the product message and call to action in pt-BR", () => {
    const authUrl = "http://localhost:3000/auth/google";
    const bypassUrl = "http://localhost:3000/auth/bypass";

    renderWithIntl(
      <LandingHero authUrl={authUrl} bypassUrl={bypassUrl} isDev={true} />,
    );

    expect(
      screen.getByRole("heading", {
        name: /Lore\s*Forge/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(ptBRMessages.login.tagline)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: ptBRMessages.login.signInGoogle }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: ptBRMessages.login.signInGoogle }),
    ).toHaveAttribute("href", authUrl);
    expect(
      screen.getByRole("link", { name: ptBRMessages.login.devBypass }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: ptBRMessages.login.devBypass }),
    ).toHaveAttribute("href", bypassUrl);
  });

  it("renders alert banner for each known authError code", () => {
    const codes = [
      "failed",
      "missing",
      "session",
      "config",
      "forbidden",
    ] as const;

    for (const code of codes) {
      const { unmount } = renderWithIntl(
        <LandingHero
          authUrl="http://localhost:3000/auth/google"
          bypassUrl="http://localhost:3000/auth/bypass"
          isDev={false}
          authError={code}
        />,
      );

      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent(ptBRMessages.login.authError[code]);
      unmount();
    }
  });

  it("omits alert banner when authError is missing or unknown", () => {
    const { rerender } = renderWithIntl(
      <LandingHero
        authUrl="http://localhost:3000/auth/google"
        bypassUrl="http://localhost:3000/auth/bypass"
        isDev={false}
      />,
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    rerender(
      <LandingHero
        authUrl="http://localhost:3000/auth/google"
        bypassUrl="http://localhost:3000/auth/bypass"
        isDev={false}
        authError="unexpected"
      />,
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders hazard-styled dev bypass link when isDev is true", () => {
    const bypassUrl = "http://localhost:3000/auth/bypass";
    renderWithIntl(
      <LandingHero
        authUrl="http://localhost:3000/auth/google"
        bypassUrl={bypassUrl}
        isDev={true}
      />,
    );

    const bypassLink = screen.getByRole("link", {
      name: ptBRMessages.login.devBypass,
    });
    expect(bypassLink).toHaveAttribute("href", bypassUrl);
    expect(bypassLink.className).toMatch(/\bborder-hazard\b/);
    expect(bypassLink.className).toMatch(/\bbg-hazard-deep\b/);
    expect(bypassLink.className).toMatch(/\btext-hazard\b/);
  });

  it("omits dev bypass link when isDev is false", () => {
    renderWithIntl(
      <LandingHero
        authUrl="http://localhost:3000/auth/google"
        bypassUrl="http://localhost:3000/auth/bypass"
        isDev={false}
      />,
    );

    expect(
      screen.queryByRole("link", { name: ptBRMessages.login.devBypass }),
    ).not.toBeInTheDocument();
  });

  it("renders a link to /termos below the login actions", () => {
    renderWithIntl(
      <LandingHero
        authUrl="http://localhost:3000/auth/google"
        bypassUrl="http://localhost:3000/auth/bypass"
        isDev={false}
      />,
    );

    expect(
      screen.getByRole("link", {
        name: /termos de uso e política de cookies/i,
      }),
    ).toHaveAttribute("href", "/termos");
  });
});
