import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { DiceTray } from "./dice-tray";

afterEach(() => {
  cleanup();
});

describe("DiceTray", () => {
  it("renders all seven polyhedral dice and rolls with one click", async () => {
    const onRollFormula = vi.fn().mockResolvedValue(true);

    renderWithIntl(
      <DiceTray disabled={false} isGm={false} onRollFormula={onRollFormula} />,
    );

    for (const sides of [4, 6, 8, 10, 12, 20, 100]) {
      expect(
        screen.getByRole("button", { name: `Rolar 1d${sides}` }),
      ).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole("button", { name: "Rolar 1d20" }));

    await waitFor(() => {
      expect(onRollFormula).toHaveBeenCalledWith({ formula: "1d20" });
    });
  });

  it("builds formulas using quantity and modifier steppers without typing", async () => {
    const onRollFormula = vi.fn().mockResolvedValue(true);

    renderWithIntl(
      <DiceTray disabled={false} isGm={false} onRollFormula={onRollFormula} />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Aumentar quantidade de dados" }),
    );
    for (let index = 0; index < 4; index += 1) {
      fireEvent.click(
        screen.getByRole("button", { name: "Aumentar modificador" }),
      );
    }

    const d8Button = screen.getByRole("button", { name: "Rolar 2d8+4" });
    fireEvent.click(d8Button);

    await waitFor(() => {
      expect(onRollFormula).toHaveBeenCalledWith({ formula: "2d8+4" });
    });

    fireEvent.click(screen.getByRole("button", { name: "Zerar" }));
    expect(screen.getByTestId("dice-tray-count")).toHaveTextContent("1");
    expect(screen.getByTestId("dice-tray-modifier")).toHaveTextContent("0");
  });

  it("shows permanent gm privacy badge and disables buttons when inactive", () => {
    const onRollFormula = vi.fn().mockResolvedValue(true);

    renderWithIntl(
      <DiceTray disabled={true} isGm={true} onRollFormula={onRollFormula} />,
    );

    expect(
      screen.getByText("Rolagens do Mestre: privadas"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rolar 1d20" })).toBeDisabled();
  });
});
