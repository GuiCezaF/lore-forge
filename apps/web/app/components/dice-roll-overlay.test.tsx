import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FeedEntry } from "@/lib/play-session-socket";
import { renderWithIntl } from "@/test/render-with-intl";
import { DiceRollOverlay } from "./dice-roll-overlay";

function createDiceEntry(overrides: Partial<FeedEntry> = {}): FeedEntry {
  return {
    id: "roll-1",
    sessionId: "sess-1",
    campaignId: "camp-1",
    sequence: 1,
    kind: "dice-roll",
    visibility: "table",
    authorUserId: "user-1",
    authorName: "Helena",
    characterId: "pc-1",
    characterName: "Agente Helena",
    message: null,
    roll: {
      mode: "attribute",
      attribute: "agility",
      attributeValue: 2,
      skillSlug: null,
      training: "untrained",
      trainingBonus: 0,
      effectivePool: 2,
      poolMode: "highest",
      dice: [
        { value: 20, kept: true },
        { value: 4, kept: false },
      ],
      keptValue: 20,
      flatModifier: 2,
      criticalRange: 20,
      criticalMultiplier: 2,
      isCritical: true,
      formula: null,
      terms: [],
      total: 22,
      damage: null,
    },
    createdAt: "2026-01-01T12:00:00.000Z",
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("DiceRollOverlay", () => {
  it("tumbles and settles on the authoritative server result", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();

    renderWithIntl(
      <DiceRollOverlay
        entry={createDiceEntry({ visibility: "gm-only" })}
        onDismiss={onDismiss}
      />,
    );

    const overlay = document.querySelector('[data-dice-overlay="true"]');
    expect(overlay).toHaveAttribute("data-dice-phase", "rolling");
    expect(screen.getByText("Rolando dados…")).toBeInTheDocument();
    expect(screen.getByText("SOMENTE MESTRE · RESTRITO")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(760);
    });

    expect(overlay).toHaveAttribute("data-dice-phase", "result");
    expect(screen.getByText("22")).toBeInTheDocument();
    expect(screen.getByText("Crítico")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("reveals result immediately when prefers-reduced-motion is active", () => {
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    const onDismiss = vi.fn();

    renderWithIntl(
      <DiceRollOverlay entry={createDiceEntry()} onDismiss={onDismiss} />,
    );

    const overlay = document.querySelector('[data-dice-overlay="true"]');
    expect(overlay).toHaveAttribute("data-dice-phase", "result");
    expect(screen.getByText("22")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Fechar resultado da rolagem" }),
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
