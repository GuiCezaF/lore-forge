"use client";

import { useState } from "react";
import type { useTranslations } from "next-intl";
import {
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
  selectClassName,
  surfaceClassName,
  textareaClassName,
} from "@/app/components/app-ui";
import {
  LOW_RESOURCE_PERCENTAGE,
  resourceDefinitions,
  type PlayState,
  type RulesCatalog,
} from "./character-sheet-types";

export function ResourcePanel({
  state,
  canEdit,
  onChange,
  t,
}: {
  state: PlayState;
  canEdit: boolean;
  onChange: (patch: Record<string, number>) => void;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <section className={`${surfaceClassName} p-5`}>
      <h2 className="font-display text-xl font-semibold text-paper">
        {t("state")}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {resourceDefinitions.map(
          ({ currentKey, maximumKey, colorClass, label }) => {
            const current = state[currentKey];
            const maximum = state[maximumKey];
            if (current === null || maximum === null) return null;
            const percentage = maximum ? (current / maximum) * 100 : 0;
            const status =
              current === 0
                ? "Crítico"
                : percentage <= LOW_RESOURCE_PERCENTAGE
                  ? "Baixo"
                  : null;
            return (
              <div
                key={currentKey}
                className="rounded-sm border border-rule bg-dossier/50 p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-xs font-semibold uppercase tracking-widest text-muted">
                    {label}
                  </span>
                  <span className="text-sm text-paper">
                    {current} / {maximum}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={label}
                  aria-valuemin={0}
                  aria-valuemax={maximum}
                  aria-valuenow={current}
                  className="mt-2 h-3 overflow-hidden rounded-sm bg-ink"
                >
                  <div
                    className={`h-full ${colorClass}`}
                    style={{ width: `${Math.min(percentage, 100)}%` }}
                  />
                </div>
                {status ? (
                  <p
                    className={`mt-2 text-xs font-semibold ${
                      current === 0 ? "text-blood" : "text-hazard"
                    }`}
                  >
                    {status}
                  </p>
                ) : null}
                {canEdit ? (
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Diminuir ${label}`}
                      onClick={() =>
                        onChange({ [currentKey]: Math.max(0, current - 1) })
                      }
                      className={secondaryButtonClassName}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min="0"
                      max={maximum}
                      value={current}
                      onChange={(event) =>
                        onChange({ [currentKey]: Number(event.target.value) })
                      }
                      className={`${inputClassName} min-w-0 flex-1 text-center`}
                    />
                    <button
                      type="button"
                      aria-label={`Aumentar ${label}`}
                      onClick={() =>
                        onChange({
                          [currentKey]: Math.min(maximum, current + 1),
                        })
                      }
                      className={secondaryButtonClassName}
                    >
                      +
                    </button>
                  </div>
                ) : null}
              </div>
            );
          },
        )}
      </div>
    </section>
  );
}

export function EffectsPanel({
  state,
  canEdit,
  onChange,
  t,
}: {
  state: PlayState;
  canEdit: boolean;
  onChange: (patch: Record<string, string>) => void;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <section className={`${surfaceClassName} space-y-4 p-5`}>
      <h2 className="font-display text-xl font-semibold text-paper">
        {t("effectsTitle")}
      </h2>
      <label className={fieldLabelClassName}>
        <span className={fieldCaptionClassName}>{t("conditions")}</span>
        <textarea
          key={`conditions-${state.updatedAt}`}
          defaultValue={state.conditions}
          readOnly={!canEdit}
          onBlur={(event) =>
            canEdit && onChange({ conditions: event.target.value })
          }
          className={textareaClassName}
        />
      </label>
      <label className={fieldLabelClassName}>
        <span className={fieldCaptionClassName}>{t("temporaryEffects")}</span>
        <textarea
          key={`temporary-effects-${state.updatedAt}`}
          defaultValue={state.temporaryEffects}
          readOnly={!canEdit}
          onBlur={(event) =>
            canEdit && onChange({ temporaryEffects: event.target.value })
          }
          className={textareaClassName}
        />
      </label>
    </section>
  );
}

export function RitualPanel({
  state,
  rules,
  characterClass,
  nex,
  canManage,
  onPut,
  onRemove,
  t,
}: {
  state: PlayState;
  rules: RulesCatalog | null;
  characterClass: string | null;
  nex: number;
  canManage: boolean;
  onPut: (slug: string, rank: number) => Promise<void>;
  onRemove: (slug: string) => Promise<void>;
  t: ReturnType<typeof useTranslations>;
}) {
  const [selectedSlug, setSelectedSlug] = useState("");
  const availableRituals = (rules?.rituals ?? []).filter(
    (ritual) =>
      ritual.minNex <= nex &&
      (!ritual.requiredClassSlug ||
        ritual.requiredClassSlug === characterClass),
  );
  const selected = availableRituals.find(
    (ritual) => ritual.slug === selectedSlug,
  );

  return (
    <section className={`${surfaceClassName} space-y-4 p-5`}>
      <h2 className="font-display text-xl font-semibold text-paper">
        {t("ritualsTitle")}
      </h2>
      <ul className="space-y-2">
        {state.rituals.map((ritual) => (
          <li
            key={ritual.slug}
            className="flex items-center gap-2 rounded-sm border border-rule/60 bg-dossier/40 p-2 text-sm text-paper"
          >
            <span className="flex-1">{ritual.name}</span>
            {canManage ? (
              <select
                aria-label={`Grau de ${ritual.name}`}
                value={ritual.rank}
                onChange={(event) =>
                  void onPut(ritual.slug, Number(event.target.value))
                }
                className="rounded-sm border border-rule bg-dossier p-1 text-xs text-paper"
              >
                {Array.from(
                  { length: ritual.maxRank },
                  (_, index) => index + 1,
                ).map((rank) => (
                  <option key={rank} value={rank}>
                    {rank}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-muted">Grau {ritual.rank}</span>
            )}
            {canManage ? (
              <button
                type="button"
                onClick={() => void onRemove(ritual.slug)}
                className="text-xs font-semibold text-blood"
              >
                {t("remove")}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {canManage && rules ? (
        <div className="flex gap-2">
          <select
            value={selectedSlug}
            onChange={(event) => setSelectedSlug(event.target.value)}
            className={`${selectClassName} min-w-0 flex-1`}
          >
            <option value="">{t("selectRitual")}</option>
            {availableRituals
              .filter(
                (ritual) =>
                  !state.rituals.some((entry) => entry.slug === ritual.slug),
              )
              .map((ritual) => (
                <option key={ritual.slug} value={ritual.slug}>
                  {ritual.name}
                </option>
              ))}
          </select>
          <button
            type="button"
            disabled={!selected}
            onClick={() => selected && void onPut(selected.slug, 1)}
            className={primaryButtonClassName}
          >
            {t("add")}
          </button>
        </div>
      ) : null}
    </section>
  );
}
