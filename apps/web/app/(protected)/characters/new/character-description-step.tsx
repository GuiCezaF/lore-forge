"use client";

import type { useTranslations } from "next-intl";

export type NarrativeValues = {
  gender: string;
  age: string;
  appearance: string;
  personality: string;
  history: string;
  objective: string;
  playerNotes: string;
};

type CharacterDescriptionStepProps = {
  values: NarrativeValues;
  onChange: (key: keyof NarrativeValues, value: string) => void;
  t: ReturnType<typeof useTranslations>;
};

export function CharacterDescriptionStep({
  values,
  onChange,
  t,
}: CharacterDescriptionStepProps) {
  const fields: Array<{
    key: keyof NarrativeValues;
    label: string;
    multiline: boolean;
    type?: "text" | "number";
  }> = [
    { key: "gender", label: "Gênero", multiline: false },
    { key: "age", label: "Idade", multiline: false, type: "number" },
    { key: "appearance", label: "Aparência", multiline: true },
    { key: "personality", label: "Personalidade", multiline: true },
    { key: "history", label: "História", multiline: true },
    { key: "objective", label: "Objetivo", multiline: true },
    { key: "playerNotes", label: "Notas do jogador", multiline: true },
  ];

  return (
    <div className="space-y-4">
      <p className="rounded-sm border border-[#9e8f86] bg-[#e6dcd8] px-3.5 py-2.5 text-sm text-[#4f4144]">
        {t("optionalStepHint")}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(({ key, label, multiline, type }) => (
          <label
            key={key}
            className={`grid gap-1.5 text-sm text-[#1f1719] ${
              multiline ? "sm:col-span-2" : ""
            }`}
          >
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#4f4144]">
              {label}
            </span>
            {multiline ? (
              <textarea
                rows={key === "history" ? 4 : 3}
                value={values[key]}
                onChange={(event) => onChange(key, event.target.value)}
                className="dossier-paper__input min-h-24 w-full rounded-sm border border-[#7c6d65] bg-white px-3 py-2 text-sm text-[#1f1719] outline-none transition focus:border-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
              />
            ) : (
              <input
                type={type ?? "text"}
                min={type === "number" ? 0 : undefined}
                value={values[key]}
                onChange={(event) => onChange(key, event.target.value)}
                className="dossier-paper__input min-h-10 w-full rounded-sm border border-[#7c6d65] bg-white px-3 py-2 text-sm text-[#1f1719] outline-none transition focus:border-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
              />
            )}
          </label>
        ))}
      </div>
    </div>
  );
}
