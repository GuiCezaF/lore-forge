import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttributeStepper } from "./attribute-stepper";

describe("AttributeStepper", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders minus and plus buttons at the edges and updates value", () => {
    const onChange = vi.fn();
    render(
      <AttributeStepper
        label="Agilidade"
        value={2}
        min={0}
        max={5}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Diminuir Agilidade" }));
    fireEvent.click(screen.getByRole("button", { name: "Aumentar Agilidade" }));

    expect(onChange).toHaveBeenNthCalledWith(1, 1);
    expect(onChange).toHaveBeenNthCalledWith(2, 3);
  });

  it("disables decrement at min and increment at max", () => {
    const { rerender } = render(
      <AttributeStepper
        label="Vigor"
        value={0}
        min={0}
        max={3}
        onChange={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Diminuir Vigor" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Aumentar Vigor" }),
    ).not.toBeDisabled();

    rerender(
      <AttributeStepper
        label="Vigor"
        value={3}
        min={0}
        max={3}
        onChange={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Aumentar Vigor" }),
    ).toBeDisabled();
  });

  it("renders a read-only readout when editable is false", () => {
    render(
      <AttributeStepper
        label="Intelecto"
        value={4}
        editable={false}
        onChange={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
  });

  it("disables increment when disableIncrement is true", () => {
    render(
      <AttributeStepper
        label="Força"
        value={2}
        min={0}
        max={5}
        disableIncrement
        onChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Aumentar Força" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Diminuir Força" }),
    ).not.toBeDisabled();
  });
});
