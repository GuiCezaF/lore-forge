import { beforeEach, describe, expect, it, vi } from "vitest";
import JogadorPage from "./jogador/page";
import MestrePage from "./mestre/page";

const redirectMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

describe("Protected legacy route redirects", () => {
  beforeEach(() => {
    redirectMock.mockReset();
  });

  it("redirects /jogador to /characters", () => {
    JogadorPage();
    expect(redirectMock).toHaveBeenCalledWith("/characters");
  });

  it("redirects /mestre to /campaigns", () => {
    MestrePage();
    expect(redirectMock).toHaveBeenCalledWith("/campaigns");
  });
});
