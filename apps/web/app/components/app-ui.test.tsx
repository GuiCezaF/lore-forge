import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as appUi from "./app-ui";

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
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

describe("app-ui tabloid primitives", () => {
  it("preserves all 16 existing app-ui exports", () => {
    expect(typeof appUi.cx).toBe("function");
    expect(appUi.cx("a", false, null, undefined, "b")).toBe("a b");

    const stringExports = [
      "pageClassName",
      "surfaceClassName",
      "sectionHeaderClassName",
      "fieldLabelClassName",
      "fieldCaptionClassName",
      "inputClassName",
      "textareaClassName",
      "selectClassName",
      "primaryButtonClassName",
      "secondaryButtonClassName",
      "subtleButtonClassName",
      "dangerButtonClassName",
    ] as const;

    for (const exportName of stringExports) {
      expect(typeof appUi[exportName], `${exportName} should be string`).toBe(
        "string",
      );
      expect(
        appUi[exportName].length,
        `${exportName} should be non-empty`,
      ).toBeGreaterThan(0);
    }

    expect(typeof appUi.PageBackLink).toBe("function");
    expect(typeof appUi.PageSection).toBe("function");
    expect(typeof appUi.TabButton).toBe("function");

    render(
      <>
        <appUi.PageBackLink href="/home">Voltar</appUi.PageBackLink>
        <appUi.PageSection title="Seção">
          <p>Conteúdo</p>
        </appUi.PageSection>
      </>,
    );

    expect(screen.getByRole("link", { name: "Voltar" })).toHaveAttribute(
      "href",
      "/home",
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Seção" }),
    ).toBeInTheDocument();
  });

  it("TabButton reflects active state via aria-pressed", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <appUi.TabButton active={true} onClick={onClick}>
        Pistas
      </appUi.TabButton>,
    );

    const activeButton = screen.getByRole("button", { name: "Pistas" });
    expect(activeButton).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(activeButton);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <appUi.TabButton active={false} onClick={onClick}>
        Pistas
      </appUi.TabButton>,
    );
    expect(screen.getByRole("button", { name: "Pistas" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("primaryButtonClassName uses blood-deep with paper text", () => {
    expect(appUi.primaryButtonClassName).toMatch(/\bbg-blood-deep\b/);
    expect(appUi.primaryButtonClassName).toMatch(/\bhover:bg-blood-hover\b/);
    expect(appUi.primaryButtonClassName).toMatch(/\btext-paper\b/);
    expect(appUi.primaryButtonClassName).not.toMatch(
      /(?:^|\s)bg-blood(?=$|\s)/,
    );
    expect(appUi.inputClassName).toContain("placeholder:text-muted");
    expect(appUi.inputClassName).not.toContain("placeholder:text-muted/70");
  });

  it("StampBadge renders all variants without intl provider", () => {
    const variants = ["classified", "danger", "hazard", "archive"] as const;

    render(
      <div>
        {variants.map((variant) => (
          <appUi.StampBadge
            key={variant}
            variant={variant}
            tilted={variant === "classified"}
            icon={<span data-testid={`icon-${variant}`} aria-hidden="true" />}
          >
            {`Selo ${variant}`}
          </appUi.StampBadge>
        ))}
      </div>,
    );

    for (const variant of variants) {
      expect(screen.getByText(`Selo ${variant}`)).toBeInTheDocument();
      expect(screen.getByTestId(`icon-${variant}`)).toBeInTheDocument();
    }

    expect(screen.getByText("Selo classified").className).toMatch(/-rotate-/);
  });

  it("HazardBanner defaults error tone to alert role", () => {
    render(
      <appUi.HazardBanner tone="error" title="Falha">
        Erro de acesso
      </appUi.HazardBanner>,
    );

    const banner = screen.getByRole("alert");
    expect(banner).toHaveTextContent("Falha");
    expect(banner).toHaveTextContent("Erro de acesso");
    const icon = banner.querySelector("svg");
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute("aria-hidden", "true");
  });

  it("HazardBanner defaults warning and info tones to status role", () => {
    const { rerender } = render(
      <appUi.HazardBanner tone="warning">Atenção</appUi.HazardBanner>,
    );

    let banner = screen.getByRole("status");
    expect(banner).toHaveTextContent("Atenção");
    expect(banner.querySelector("svg")).toHaveAttribute("aria-hidden", "true");

    rerender(<appUi.HazardBanner tone="info">Informação</appUi.HazardBanner>);
    banner = screen.getByRole("status");
    expect(banner).toHaveTextContent("Informação");
    expect(banner.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("EditorialMasthead renders heading levels slots and alignment", () => {
    const { container, rerender } = render(
      <appUi.EditorialMasthead
        title="LoreForge"
        edition="Edição Extra"
        subtitle="Arquivo reservado"
        stamp={<span>Confidencial</span>}
        align="center"
        headingLevel="h1"
      />,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "LoreForge" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Edição Extra")).toBeInTheDocument();
    expect(screen.getByText("Arquivo reservado")).toBeInTheDocument();
    expect(screen.getByText("Confidencial")).toBeInTheDocument();
    expect(container.querySelector("header")?.className).toMatch(/text-center/);
    expect(container.querySelector("header")?.className).toMatch(
      /border-double/,
    );

    rerender(
      <appUi.EditorialMasthead title="Dossiê" align="left" headingLevel="h2" />,
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Dossiê" }),
    ).toBeInTheDocument();
    expect(container.querySelector("header")?.className).toMatch(/text-left/);
  });

  it("LicenseDisclaimerFooter renders semantic footer and external license link", () => {
    render(
      <appUi.LicenseDisclaimerFooter
        unofficialNotice="LoreForge é uma plataforma não oficial."
        licenseNotice="Opera sob a Licença da Comunidade v1.0."
        licenseLinkLabel="Licença oficial"
        licenseUrl="https://ordemparanormal.com.br/licenca"
        rightsNotice="Direitos reservados aos titulares."
      />,
    );

    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent("LoreForge é uma plataforma não oficial.");
    expect(footer).toHaveTextContent("Opera sob a Licença da Comunidade v1.0.");
    expect(footer).toHaveTextContent("Direitos reservados aos titulares.");

    const link = screen.getByRole("link", { name: "Licença oficial" });
    expect(link).toHaveAttribute(
      "href",
      "https://ordemparanormal.com.br/licenca",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});
