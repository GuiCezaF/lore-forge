"use client";

import { useId } from "react";
import { StampBadge } from "@/app/components/app-ui";
import {
  PATENT_PRESET_TIERS,
  computePatentPreview,
  getPatentCategoryLabel,
  getPatentCategoryOptions,
  getPatentCreditLimitLabel,
  hasMagnataBonus,
  type Patent,
} from "@/lib/ordem-patents";

const PRESTIGE_POINTS_MIN = 0;
const PRESTIGE_POINTS_MAX = 9999;

function clampPrestigePoints(value: number): number {
  if (!Number.isFinite(value)) return PRESTIGE_POINTS_MIN;
  return Math.min(
    PRESTIGE_POINTS_MAX,
    Math.max(PRESTIGE_POINTS_MIN, Math.trunc(value)),
  );
}

export function PatentSummaryCard({
  prestigePoints,
  origin,
  patent,
  editable = false,
  onChange,
}: {
  prestigePoints: number;
  origin?: string | null;
  patent?: Patent | null;
  editable?: boolean;
  onChange?: (prestigePoints: number) => void;
}) {
  const headingId = useId();
  const inputId = useId();
  const safePoints = clampPrestigePoints(prestigePoints);
  const previewWithOrigin = computePatentPreview(safePoints, origin);
  const previewBase = computePatentPreview(safePoints, null);
  // The API response is authoritative on read-only surfaces; editable surfaces
  // preview the tier for the unsaved PP value until the backend confirms it.
  const resolved = editable || !patent ? previewWithOrigin : patent;
  const activeTier =
    PATENT_PRESET_TIERS.find((tier) => tier.slug === resolved.slug) ??
    PATENT_PRESET_TIERS[0];
  const baseCreditLimit = previewBase.creditLimit;
  const hasMagnata = hasMagnataBonus(origin);
  const isInteractive = editable && typeof onChange === "function";

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-4 rounded-sm border border-rule bg-dossier/60 p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule/60 pb-2">
        <h2
          id={headingId}
          className="font-display text-lg font-semibold text-paper"
        >
          Patente &amp; Prestígio
        </h2>
        <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-hazard">
          {resolved.name}
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label htmlFor={inputId} className="block space-y-1">
          <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
            Pontos de Prestígio (PP)
          </span>
          <input
            id={inputId}
            type="number"
            min={PRESTIGE_POINTS_MIN}
            max={PRESTIGE_POINTS_MAX}
            step={1}
            inputMode="numeric"
            aria-label="Pontos de Prestígio (PP)"
            value={safePoints}
            readOnly={!isInteractive}
            onChange={(event) => {
              if (!isInteractive) return;
              const parsed = Number(event.target.value);
              if (!Number.isFinite(parsed)) return;
              onChange(clampPrestigePoints(parsed));
            }}
            className="min-h-11 w-28 rounded-sm border border-rule bg-ink px-3 py-2 text-center font-mono text-lg font-bold text-paper outline-none transition focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
          />
        </label>
        <p className="pb-1 text-sm text-muted">
          <span className="font-mono text-base font-bold text-paper">
            {safePoints} PP
          </span>{" "}
          · Patente atual:{" "}
          <span className="font-semibold text-paper">{resolved.name}</span>
        </p>
      </div>

      <div className="space-y-2">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
          Presets rápidos
        </p>
        <div className="flex flex-wrap gap-2">
          {PATENT_PRESET_TIERS.map((tier) => {
            const isActive = tier.slug === resolved.slug;
            if (!isInteractive) {
              return (
                <span
                  key={tier.slug}
                  className="inline-flex items-center gap-1"
                >
                  <StampBadge variant={isActive ? "hazard" : "archive"}>
                    {tier.label}
                  </StampBadge>
                  {isActive ? (
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-hazard">
                      Atual
                    </span>
                  ) : null}
                </span>
              );
            }
            return (
              <button
                key={tier.slug}
                type="button"
                aria-pressed={isActive}
                onClick={() => onChange(tier.minPrestigePoints)}
                className="inline-flex min-h-11 items-center gap-1 rounded-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
              >
                <StampBadge
                  variant={isActive ? "hazard" : "archive"}
                  className={isActive ? undefined : "hover:border-paper"}
                >
                  {tier.label}
                </StampBadge>
                {isActive ? (
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-hazard">
                    Atual
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <dl className="grid min-w-0 gap-2 break-words sm:grid-cols-3">
        <div className="min-w-0 break-words rounded-sm border border-rule/60 bg-ink/50 px-3 py-2">
          <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            Limite de crédito base
          </dt>
          <dd className="text-sm font-semibold text-paper">
            {getPatentCreditLimitLabel(baseCreditLimit)}
          </dd>
        </div>
        <div className="min-w-0 break-words rounded-sm border border-rule/60 bg-ink/50 px-3 py-2">
          <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            Bônus Magnata
          </dt>
          <dd className="text-sm font-semibold text-paper">
            {hasMagnata
              ? getPatentCreditLimitLabel(previewWithOrigin.creditLimit)
              : "—"}
          </dd>
        </div>
        <div className="min-w-0 break-words rounded-sm border border-rule/60 bg-ink/50 px-3 py-2">
          <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            Limite de crédito total
          </dt>
          <dd className="text-sm font-semibold text-hazard">
            {getPatentCreditLimitLabel(resolved.creditLimit)}
          </dd>
        </div>
      </dl>

      <div className="space-y-2">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
          Limites por categoria
        </p>
        <div className="grid min-w-0 grid-cols-2 gap-2 break-words sm:grid-cols-4">
          {getPatentCategoryOptions().map((category) => (
            <div
              key={category}
              className="min-w-0 break-words rounded-sm border border-rule/60 bg-ink/50 px-3 py-2 text-center"
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                {getPatentCategoryLabel(category)}
              </p>
              <p className="font-mono text-base font-bold text-paper">
                {resolved.limitsByCategory[category]}
              </p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-muted">
          {isInteractive
            ? `${activeTier.label} · a API valida e confirma a patente ao salvar.`
            : `${activeTier.label} · patente validada pela API.`}
        </p>
      </div>
    </section>
  );
}
