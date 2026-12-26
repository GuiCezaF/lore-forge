import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ptBRMessages from "../../../messages/pt-BR.json";
import SpectatePage, { metadata as spectateMetadata } from "./page";

const notFoundMock = vi.hoisted(() => vi.fn());
const fetchMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  notFound: notFoundMock,
}));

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

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn(async (namespace: string) => {
    const licenseMessages: Record<string, string> = ptBRMessages.license;
    const section = namespace === "license" ? licenseMessages : {};
    return (key: string) => section[key] ?? key;
  }),
}));

vi.mock("@/lib/api-url", () => ({
  getServerApiUrl: () => "http://api.test",
}));

describe("SpectatePage", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    notFoundMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("renders public campaign dossier with license and only public fields", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        name: "Sinos da Serra",
        description: "Uma névoa fria cobre a capela abandonada.",
        hasCoverImage: true,
        secretNotes: "SEGREDO",
        gmNotes: "NAO EXPOR",
      }),
    });

    const element = await SpectatePage({
      params: Promise.resolve({ token: "tok-1" }),
    });
    const { container } = render(element);

    expect(
      screen.getByRole("heading", { level: 1, name: "Sinos da Serra" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Uma névoa fria cobre a capela abandonada."),
    ).toBeInTheDocument();

    const cover = screen.getByRole("img", {
      name: "Capa da campanha Sinos da Serra",
    });
    expect(cover).toHaveAttribute(
      "src",
      "/api/backend/spectator-access/tok-1/cover",
    );

    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent(ptBRMessages.license.unofficial);
    expect(footer).toHaveTextContent(ptBRMessages.license.community);
    expect(footer.querySelector("a")).toHaveAttribute(
      "href",
      "https://ordemparanormal.com.br/licenca",
    );

    expect(container.querySelector(".evidence-board-shell")).not.toBeNull();
    expect(container.innerHTML).toContain("#080709");
    expect(container.innerHTML).toContain("#1d1718");
    expect(container.innerHTML).not.toContain("zinc-");
    expect(container.innerHTML).not.toContain("SEGREDO");
    expect(container.innerHTML).not.toContain("NAO EXPOR");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/spectator-access/tok-1",
      { cache: "no-store" },
    );
  });

  it("preserves noindex metadata and omits cover when absent", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        name: "Arquivo sem capa",
        description: null,
        hasCoverImage: false,
      }),
    });

    const element = await SpectatePage({
      params: Promise.resolve({ token: "tok-2" }),
    });
    render(element);

    expect(
      screen.getByRole("heading", { level: 1, name: "Arquivo sem capa" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: /Capa da campanha/ }),
    ).not.toBeInTheDocument();
    expect(spectateMetadata.robots).toEqual({ index: false, follow: false });
    expect(spectateMetadata.referrer).toBe("no-referrer");
  });

  it("calls notFound when the spectator token is invalid", async () => {
    fetchMock.mockResolvedValue({ ok: false });
    notFoundMock.mockImplementation(() => {
      throw new Error("NEXT_NOT_FOUND");
    });

    await expect(
      SpectatePage({ params: Promise.resolve({ token: "invalid-token" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalledTimes(1);
  });
});
