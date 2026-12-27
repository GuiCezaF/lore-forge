"use client";

import { useId } from "react";

type AttributeStepperProps = {
  id?: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  editable?: boolean;
  hasError?: boolean;
  onChange: (nextValue: number) => void;
};

export function AttributeStepper({
  id,
  label,
  value,
  min = 0,
  max = 5,
  editable = true,
  hasError = false,
  onChange,
}: AttributeStepperProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const canDecrement = value > min;
  const canIncrement = value < max;

  return (
    <div
      className={`flex h-full min-w-0 flex-col justify-between gap-2 rounded-sm border bg-[#efe6e3] p-3 text-[#1f1719] ${
        hasError ? "border-[#9d1d2b]" : "border-[#9e8f86]"
      }`}
    >
      <label
        htmlFor={inputId}
        className="whitespace-nowrap text-center font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#4f4144]"
      >
        {label}
      </label>

      {editable ? (
        <div className="flex w-full min-w-0 items-center justify-between gap-2">
          <button
            type="button"
            disabled={!canDecrement}
            aria-label={`Diminuir ${label}`}
            onClick={() => onChange(value - 1)}
            className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-sm border border-[#7c6d65] bg-[#f8f4ef] font-mono text-base font-bold text-[#1f1719] shadow-[1px_1px_0_rgb(20_14_12/25%)] transition hover:bg-[#e7dad5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719] disabled:cursor-not-allowed disabled:opacity-40"
          >
            −
          </button>

          <input
            id={inputId}
            type="number"
            min={min}
            max={max}
            value={value}
            aria-invalid={hasError || undefined}
            onChange={(event) => {
              const parsed = Number(event.target.value);
              if (Number.isInteger(parsed)) {
                onChange(parsed);
              }
            }}
            className="dossier-stepper-input min-h-9 w-full min-w-[2.25rem] flex-1 rounded-sm border border-[#7c6d65] bg-white px-1 py-1 text-center font-mono text-base font-bold text-[#1f1719] outline-none transition focus:border-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
          />

          <button
            type="button"
            disabled={!canIncrement}
            aria-label={`Aumentar ${label}`}
            onClick={() => onChange(value + 1)}
            className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-sm border border-[#7c6d65] bg-[#f8f4ef] font-mono text-base font-bold text-[#1f1719] shadow-[1px_1px_0_rgb(20_14_12/25%)] transition hover:bg-[#e7dad5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719] disabled:cursor-not-allowed disabled:opacity-40"
          >
            +
          </button>
        </div>
      ) : (
        <div
          id={inputId}
          aria-label={label}
          className="flex min-h-9 w-full items-center justify-center rounded-sm border border-[#bfb1a7] bg-white/80 font-mono text-base font-bold text-[#1f1719]"
        >
          {value}
        </div>
      )}
    </div>
  );
}
