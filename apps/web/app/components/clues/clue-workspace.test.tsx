import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClueWorkspace } from "./clue-workspace";

const apiFetch = vi.hoisted(() => vi.fn());
const createObjectURL = vi.hoisted(() => vi.fn(() => "blob:clue-preview"));
const revokeObjectURL = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api-client", () => ({ apiFetch }));
vi.mock("@/lib/api-url", () => ({
  getBrowserApiUrl: () => "http://api.test",
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("./clue-editor", () => ({
  ClueEditor: () => <div data-testid="clue-editor" />,
}));
vi.mock("./clue-document", () => ({
  ClueDocument: () => <div data-testid="clue-document" />,
}));

const campaignId = "campaign-id";
const listResponse = { ok: true, json: async () => [] };

describe("ClueWorkspace Image Clues", () => {
  beforeEach(() => {
    apiFetch.mockReset();
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("previews a local image and sends multipart only when saved", async () => {
    apiFetch.mockResolvedValueOnce(listResponse).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "image-clue",
        campaignId,
        kind: "image",
        gmLabel: "Foto privada",
        title: null,
        privateNotes: null,
        altText: "Uma porta vermelha",
        transcription: null,
        image: {
          mimeType: "image/png",
          sizeBytes: 4,
          width: 2,
          height: 2,
        },
        createdAt: "2026-07-25T00:00:00.000Z",
        updatedAt: "2026-07-25T00:00:00.000Z",
      }),
    });

    render(<ClueWorkspace campaignId={campaignId} />);
    fireEvent.click(await screen.findByRole("button", { name: "Nova pista" }));
    fireEvent.click(screen.getByRole("button", { name: "Imagem" }));
    fireEvent.change(screen.getByLabelText("Label privada"), {
      target: { value: "Foto privada" },
    });
    fireEvent.change(screen.getByLabelText("Descrição alternativa"), {
      target: { value: "Uma porta vermelha" },
    });
    const file = new File([new Uint8Array([1, 2, 3, 4])], "clue.png", {
      type: "image/png",
    });
    fireEvent.change(
      screen.getByLabelText(/Imagem \(JPEG, PNG ou WebP; até 10 MiB\)/),
      { target: { files: [file] } },
    );

    expect(
      screen.getByRole("img", { name: "Uma porta vermelha" }),
    ).toHaveAttribute("src", "blob:clue-preview");
    expect(apiFetch).toHaveBeenCalledTimes(1);

    fireEvent.submit(
      screen.getByRole("button", { name: "Salvar pista" }).closest("form")!,
    );

    await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(2));
    const [url, request] = apiFetch.mock.calls[1] as [string, RequestInit];
    expect(url).toBe(`http://api.test/campaigns/${campaignId}/clues`);
    expect(request.method).toBe("POST");
    expect(request.headers).toBeUndefined();
    const payload = request.body as FormData;
    expect(payload.get("kind")).toBe("image");
    expect(payload.get("altText")).toBe("Uma porta vermelha");
    expect(payload.get("file")).toBe(file);
  });

  it("revokes the local preview and sends nothing when changes are discarded", async () => {
    apiFetch.mockResolvedValueOnce(listResponse);
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<ClueWorkspace campaignId={campaignId} />);
    fireEvent.click(await screen.findByRole("button", { name: "Nova pista" }));
    fireEvent.click(screen.getByRole("button", { name: "Imagem" }));
    const file = new File([new Uint8Array([1])], "clue.webp", {
      type: "image/webp",
    });
    fireEvent.change(
      screen.getByLabelText(/Imagem \(JPEG, PNG ou WebP; até 10 MiB\)/),
      { target: { files: [file] } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    await waitFor(() =>
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:clue-preview"),
    );
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("reports missing image validation accessibly without sending a request", async () => {
    apiFetch.mockResolvedValueOnce(listResponse);

    render(<ClueWorkspace campaignId={campaignId} />);
    fireEvent.click(await screen.findByRole("button", { name: "Nova pista" }));
    fireEvent.click(screen.getByRole("button", { name: "Imagem" }));
    fireEvent.change(screen.getByLabelText("Label privada"), {
      target: { value: "Foto privada" },
    });
    fireEvent.change(screen.getByLabelText("Descrição alternativa"), {
      target: { value: "Uma porta vermelha" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Salvar pista" }).closest("form")!,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Selecione uma imagem para esta pista.",
    );
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("loads an existing image through apiFetch instead of a public URL", async () => {
    const summary = {
      id: "saved-image",
      campaignId,
      kind: "image",
      gmLabel: "Imagem salva",
      title: null,
      image: {
        mimeType: "image/jpeg",
        sizeBytes: 10,
        width: 10,
        height: 10,
      },
      createdAt: "2026-07-25T00:00:00.000Z",
      updatedAt: "2026-07-25T00:00:00.000Z",
    };
    apiFetch
      .mockResolvedValueOnce({ ok: true, json: async () => [summary] })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ...summary,
          privateNotes: null,
          altText: "Descrição salva",
          transcription: null,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob([new Uint8Array([1, 2])]),
      });

    render(<ClueWorkspace campaignId={campaignId} />);
    fireEvent.click(await screen.findByText("Imagem salva"));

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(
        `http://api.test/campaigns/${campaignId}/clues/saved-image/image`,
      ),
    );
    expect(
      await screen.findByRole("img", { name: "Descrição salva" }),
    ).toHaveAttribute("src", "blob:clue-preview");
  });

  it("keeps the text payload discriminated when saving JSON", async () => {
    apiFetch.mockResolvedValueOnce(listResponse).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "text-clue",
        campaignId,
        kind: "text",
        gmLabel: "Carta",
        title: null,
        privateNotes: null,
        style: "plain-document",
        content: { type: "doc", content: [{ type: "paragraph" }] },
        createdAt: "2026-07-25T00:00:00.000Z",
        updatedAt: "2026-07-25T00:00:00.000Z",
      }),
    });

    render(<ClueWorkspace campaignId={campaignId} />);
    fireEvent.click(await screen.findByRole("button", { name: "Nova pista" }));
    fireEvent.change(screen.getByLabelText("Label privada"), {
      target: { value: "Carta" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Salvar pista" }).closest("form")!,
    );

    await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(2));
    const request = apiFetch.mock.calls[1][1] as RequestInit;
    expect(JSON.parse(request.body as string)).toMatchObject({
      kind: "text",
      gmLabel: "Carta",
    });
  });
});
