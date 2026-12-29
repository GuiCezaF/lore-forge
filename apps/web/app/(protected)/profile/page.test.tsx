import { cleanup, fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import ProfilePage from "./page";

const PROFILE = {
  id: "user-1",
  email: "investigator@loreforge.test",
  shortCode: "lf-test",
  name: "Investigador Local",
  picture: "https://example.com/avatar.png",
  provider: "google",
  role: "user",
  plan: "free",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  deletedAt: null,
  lastLoginAt: "2026-01-01T00:00:00.000Z",
};

vi.mock("@/lib/api-url", () => ({
  getBrowserApiUrl: () => "http://api.test",
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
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

describe("ProfilePage", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (
        url === "http://api.test/users/me" &&
        (!init?.method || init.method === "GET")
      ) {
        return { ok: true, status: 200, json: async () => PROFILE };
      }
      if (url === "http://api.test/users/me" && init?.method === "PATCH") {
        const body = JSON.parse(String(init.body)) as { name: string };
        return {
          ok: true,
          status: 200,
          json: async () => ({ ...PROFILE, name: body.name }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("keeps the profile form open without an edit button or photo input and sends only the name", async () => {
    renderWithIntl(<ProfilePage />);

    const nameInput = await screen.findByDisplayValue("Investigador Local");

    expect(
      screen.getByRole("heading", { name: "Editar perfil" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Editar/i })).toBeNull();
    expect(screen.queryByLabelText(/Foto/i)).toBeNull();
    expect(screen.queryByText("Clique no nome ou na foto")).toBeNull();
    expect(screen.getByText("investigator@loreforge.test")).toBeInTheDocument();

    fireEvent.change(nameInput, { target: { value: "  Novo Nome  " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Perfil salvo.",
    );
    expect(
      screen.getByRole("heading", { name: "Editar perfil" }),
    ).toBeInTheDocument();
    expect(nameInput).toHaveValue("Novo Nome");

    const patchCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === "http://api.test/users/me" &&
        (init as RequestInit | undefined)?.method === "PATCH",
    );
    expect(patchCall).toBeDefined();
    const body = JSON.parse(
      String((patchCall?.[1] as RequestInit | undefined)?.body),
    ) as Record<string, unknown>;
    expect(body).toEqual({ name: "Novo Nome" });
  });

  it("disables Cancelar when unchanged and restores the saved name when clicked", async () => {
    renderWithIntl(<ProfilePage />);

    const nameInput = await screen.findByDisplayValue("Investigador Local");
    const cancelButton = screen.getByRole("button", { name: "Cancelar" });
    expect(cancelButton).toBeDisabled();

    fireEvent.change(nameInput, { target: { value: "Outro Nome" } });
    expect(cancelButton).toBeEnabled();

    fireEvent.click(cancelButton);
    expect(nameInput).toHaveValue("Investigador Local");
    expect(cancelButton).toBeDisabled();

    const patchCalled = fetchMock.mock.calls.some(
      ([, init]) => (init as RequestInit | undefined)?.method === "PATCH",
    );
    expect(patchCalled).toBe(false);
  });

  it("shows an accessible error and keeps the form open when saving fails", async () => {
    fetchMock.mockImplementation(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (
          url === "http://api.test/users/me" &&
          (!init?.method || init.method === "GET")
        ) {
          return { ok: true, status: 200, json: async () => PROFILE };
        }
        if (url === "http://api.test/users/me" && init?.method === "PATCH") {
          return { ok: false, status: 500, json: async () => ({}) };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      },
    );

    renderWithIntl(<ProfilePage />);

    const nameInput = await screen.findByDisplayValue("Investigador Local");
    fireEvent.change(nameInput, { target: { value: "Novo Nome" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível salvar o perfil.",
    );
    expect(
      screen.getByRole("heading", { name: "Editar perfil" }),
    ).toBeInTheDocument();
  });
});
