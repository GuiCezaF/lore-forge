"use client";

import { useId } from "react";

type AttributeStepperProps = {
  id?: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  disableIncrement?: boolean;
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
  disableIncrement = false,
  editable = true,
  hasError = false,
  onChange,
}: AttributeStepperProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const canDecrement = value > min;
  const canIncrement = !disableIncrement && value < max;

  return (
    <div
      className={`flex h-full min-w-0 flex-col justify-between gap-2.5 rounded-sm border bg-[#ebe2de] px-3.5 py-3 text-[#1f1719] ${
        hasError ? "border-[#9d1d2b]" : "border-[#b5a79e]"
      }`}
    >
      <label
        htmlFor={inputId}
        className="whitespace-nowrap text-center font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#4f4144]"
      >
        {label}
      </label>

      {editable ? (
        <div className="flex w-full min-w-0 items-center justify-between gap-2.5">
          <button
            type="button"
            disabled={!canDecrement}
            aria-label={`Diminuir ${label}`}
            onClick={() => onChange(value - 1)}
            className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-sm border border-[#6e5e56] bg-transparent font-mono text-base font-bold text-[#1f1719] transition hover:bg-[#1f1719]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719] disabled:cursor-not-allowed disabled:opacity-35"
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
            className="dossier-stepper-input h-9 w-12 flex-none rounded-sm border border-[#9e8f86] bg-white/90 px-1 text-center font-mono text-base font-bold text-[#1f1719] outline-none transition focus:border-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
          />

          <button
            type="button"
            disabled={!canIncrement}
            aria-label={`Aumentar ${label}`}
            onClick={() => onChange(value + 1)}
            className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-sm border border-[#6e5e56] bg-transparent font-mono text-base font-bold text-[#1f1719] transition hover:bg-[#1f1719]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719] disabled:cursor-not-allowed disabled:opacity-35"
          >
            +
          </button>
        </div>
      ) : (
        <div
          id={inputId}
          aria-label={label}
          className="flex h-9 w-full items-center justify-center rounded-sm border border-[#b5a79e] bg-white/75 font-mono text-base font-bold text-[#1f1719]"
        >
          {value}
        </div>
      )}
    </div>
  );
}
