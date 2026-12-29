"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { StampBadge } from "@/app/components/app-ui";
import { DiceIcon, resolveDiceSides } from "@/app/components/dice-icon";
import type { DiceRollResult, FeedEntry } from "@/lib/play-session-socket";

const ROLL_ANIMATION_MS = 720;
const AUTO_DISMISS_MS = 3400;
const REDUCED_MOTION_DISMISS_MS = 2800;
const PREVIEW_INTERVAL_MS = 90;
const PREVIEW_SEQUENCE = [1, 17, 6, 13, 4, 19, 9, 12] as const;

function getPrimaryDieSides(roll: DiceRollResult) {
  const firstDieTerm = roll.terms.find((term) => term.sides !== null);
  return resolveDiceSides(firstDieTerm?.sides ?? 20);
}

function getPrimaryDieFace(roll: DiceRollResult): number {
  if (roll.keptValue !== null) {
    return roll.keptValue;
  }
  const firstTermDie = roll.terms.find((term) => term.dice.length > 0)?.dice[0];
  if (firstTermDie !== undefined) {
    return firstTermDie;
  }
  return roll.total;
}

function getContextLabel(entry: FeedEntry, roll: DiceRollResult): string {
  if (entry.message && entry.message.trim()) {
    return entry.message;
  }
  if (roll.formula) {
    return roll.formula;
  }
  if (roll.skillSlug) {
    return roll.skillSlug;
  }
  if (roll.attribute) {
    return roll.attribute;
  }
  return "1d20";
}

function readPrefersReducedMotion(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function DiceRollOverlayBody({
  entry,
  roll,
  onDismiss,
}: {
  entry: FeedEntry;
  roll: DiceRollResult;
  onDismiss: () => void;
}) {
  const t = useTranslations("playSession");
  const prefersReducedMotion = readPrefersReducedMotion();
  const [phase, setPhase] = useState<"rolling" | "result">(
    prefersReducedMotion ? "result" : "rolling",
  );
  const [previewIndex, setPreviewIndex] = useState(0);

  useEffect(() => {
    const dismissDelay = prefersReducedMotion
      ? REDUCED_MOTION_DISMISS_MS
      : AUTO_DISMISS_MS;

    const dismissTimer = window.setTimeout(() => {
      onDismiss();
    }, dismissDelay);

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        onDismiss();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    if (prefersReducedMotion) {
      return () => {
        window.clearTimeout(dismissTimer);
        window.removeEventListener("keydown", handleKeyDown);
      };
    }

    const cycleTimer = window.setInterval(() => {
      setPreviewIndex((current) => (current + 1) % PREVIEW_SEQUENCE.length);
    }, PREVIEW_INTERVAL_MS);

    const settleTimer = window.setTimeout(() => {
      window.clearInterval(cycleTimer);
      setPhase("result");
    }, ROLL_ANIMATION_MS);

    return () => {
      window.clearInterval(cycleTimer);
      window.clearTimeout(settleTimer);
      window.clearTimeout(dismissTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onDismiss, prefersReducedMotion]);

  const primarySides = getPrimaryDieSides(roll);
  const settledFace = getPrimaryDieFace(roll);
  const previewRaw = PREVIEW_SEQUENCE[previewIndex] ?? 1;
  const displayedFace =
    phase === "rolling" ? ((previewRaw - 1) % primarySides) + 1 : settledFace;
  const actorName = entry.characterName ?? entry.authorName;
  const contextLabel = getContextLabel(entry, roll);
  const stageClass =
    phase === "rolling"
      ? "dice-stage dice-stage--rolling"
      : roll.isCritical
        ? "dice-stage dice-stage--result dice-stage--critical"
        : "dice-stage dice-stage--result";

  return (
    <div className="dice-overlay-host">
      <div
        role="status"
        aria-live="polite"
        data-dice-overlay="true"
        data-dice-phase={phase}
        className={`dice-overlay-card ${
          phase === "result" && roll.isCritical
            ? "dice-overlay-card--critical"
            : ""
        }`.trim()}
      >
        <div className="dice-overlay-card__inner">
          <div className={stageClass}>
            <DiceIcon sides={primarySides} value={displayedFace} size="lg" />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-xs font-semibold text-paper">
                {actorName}
              </span>
              {entry.visibility === "gm-only" ? (
                <StampBadge variant="danger">{t("gmOnlySeal")}</StampBadge>
              ) : null}
              {phase === "result" && roll.isCritical ? (
                <StampBadge variant="danger" tilted>
                  {t("criticalStamp")}
                </StampBadge>
              ) : null}
            </div>

            {phase === "rolling" ? (
              <p className="font-mono text-xs uppercase tracking-[0.12em] text-muted">
                {t("rollOverlayRolling")}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-baseline gap-2">
                  <strong className="dice-overlay-card__total">
                    {roll.total}
                  </strong>
                  <span className="text-xs text-muted">{contextLabel}</span>
                </div>

                {roll.dice.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {roll.dice.map((die, index) => (
                      <span
                        key={`${die.value}-${index}`}
                        className={`dice-overlay-card__die-chip ${
                          die.kept ? "" : "dice-overlay-card__die-chip--dropped"
                        }`.trim()}
                      >
                        {die.value}
                      </span>
                    ))}
                  </div>
                ) : roll.terms.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {roll.terms.map((term, index) => (
                      <span
                        key={`${term.expression}-${index}`}
                        className="dice-overlay-card__die-chip"
                      >
                        {term.expression}={term.subtotal}
                      </span>
                    ))}
                  </div>
                ) : null}

                {roll.damage ? (
                  <p className="font-mono text-xs text-paper">
                    {t("damageLabel")}: <strong>{roll.damage.total}</strong>{" "}
                    <span className="text-muted">({roll.damage.formula})</span>
                  </p>
                ) : null}
              </>
            )}
          </div>

          <button
            type="button"
            className="dice-overlay-card__close"
            aria-label={t("rollOverlayClose")}
            onClick={onDismiss}
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
}

export function DiceRollOverlay({
  entry,
  onDismiss,
}: {
  entry: FeedEntry | null;
  onDismiss: () => void;
}) {
  if (!entry || !entry.roll) {
    return null;
  }
  return (
    <DiceRollOverlayBody
      key={entry.id}
      entry={entry}
      roll={entry.roll}
      onDismiss={onDismiss}
    />
  );
}
