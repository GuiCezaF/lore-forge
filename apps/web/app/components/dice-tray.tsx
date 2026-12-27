"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { StampBadge } from "@/app/components/app-ui";
import {
  DICE_SIDES_OPTIONS,
  DiceIcon,
  type DiceSides,
} from "@/app/components/dice-icon";

const MIN_DICE_COUNT = 1;
const MAX_DICE_COUNT = 10;
const MIN_MODIFIER = -20;
const MAX_MODIFIER = 20;

function formatFormula(
  count: number,
  sides: DiceSides,
  modifier: number,
): string {
  if (modifier === 0) {
    return `${count}d${sides}`;
  }
  const signed = modifier > 0 ? `+${modifier}` : `${modifier}`;
  return `${count}d${sides}${signed}`;
}

export function DiceTray({
  disabled,
  isRolling = false,
  isGm,
  onRollFormula,
}: {
  disabled: boolean;
  isRolling?: boolean;
  isGm: boolean;
  onRollFormula: (input: {
    formula: string;
    label?: string;
  }) => Promise<boolean>;
}) {
  const t = useTranslations("playSession");
  const [count, setCount] = useState(1);
  const [modifier, setModifier] = useState(0);
  const [pendingSides, setPendingSides] = useState<DiceSides | null>(null);

  const isBusy = disabled || isRolling || pendingSides !== null;
  const hasCustomSettings = count !== 1 || modifier !== 0;

  async function handleQuickRoll(sides: DiceSides): Promise<void> {
    if (isBusy) {
      return;
    }
    const formula = formatFormula(count, sides, modifier);
    setPendingSides(sides);
    try {
      await onRollFormula({ formula });
    } finally {
      setPendingSides(null);
    }
  }

  const formattedModifier = modifier > 0 ? `+${modifier}` : `${modifier}`;

  return (
    <section className="dice-tray" aria-label={t("diceTrayTitle")}>
      <div className="dice-tray__header">
        <span className="dice-tray__title">
          <DiceIcon sides={20} size="sm" />
          {t("diceTrayTitle")}
        </span>
        {isGm ? (
          <StampBadge variant="danger">{t("diceTrayGmPrivate")}</StampBadge>
        ) : null}
      </div>

      <div className="dice-tray__controls">
        <div
          className="dice-tray__stepper"
          role="group"
          aria-label={t("diceTrayQuantity")}
        >
          <button
            type="button"
            className="dice-tray__stepper-btn"
            aria-label={t("decreaseQuantity")}
            disabled={isBusy || count <= MIN_DICE_COUNT}
            onClick={() =>
              setCount((current) => Math.max(MIN_DICE_COUNT, current - 1))
            }
          >
            −
          </button>
          <span className="dice-tray__stepper-label">
            {t("diceTrayQuantity")}
          </span>
          <span
            className="dice-tray__stepper-value"
            data-testid="dice-tray-count"
          >
            {count}
          </span>
          <button
            type="button"
            className="dice-tray__stepper-btn"
            aria-label={t("increaseQuantity")}
            disabled={isBusy || count >= MAX_DICE_COUNT}
            onClick={() =>
              setCount((current) => Math.min(MAX_DICE_COUNT, current + 1))
            }
          >
            +
          </button>
        </div>

        <div
          className="dice-tray__stepper"
          role="group"
          aria-label={t("diceTrayModifier")}
        >
          <button
            type="button"
            className="dice-tray__stepper-btn"
            aria-label={t("decreaseModifier")}
            disabled={isBusy || modifier <= MIN_MODIFIER}
            onClick={() =>
              setModifier((current) => Math.max(MIN_MODIFIER, current - 1))
            }
          >
            −
          </button>
          <span className="dice-tray__stepper-label">
            {t("diceTrayModifier")}
          </span>
          <span
            className="dice-tray__stepper-value"
            data-testid="dice-tray-modifier"
          >
            {formattedModifier}
          </span>
          <button
            type="button"
            className="dice-tray__stepper-btn"
            aria-label={t("increaseModifier")}
            disabled={isBusy || modifier >= MAX_MODIFIER}
            onClick={() =>
              setModifier((current) => Math.min(MAX_MODIFIER, current + 1))
            }
          >
            +
          </button>
        </div>

        {hasCustomSettings ? (
          <button
            type="button"
            className="dice-tray__reset"
            disabled={isBusy}
            onClick={() => {
              setCount(1);
              setModifier(0);
            }}
          >
            {t("diceTrayReset")}
          </button>
        ) : null}
      </div>

      <div className="dice-tray__grid">
        {DICE_SIDES_OPTIONS.map((sides) => {
          const formula = formatFormula(count, sides, modifier);
          return (
            <button
              key={sides}
              type="button"
              className="dice-tray__btn"
              aria-label={t("diceTrayRoll", { formula })}
              disabled={isBusy}
              data-die-sides={sides}
              onClick={() => {
                void handleQuickRoll(sides);
              }}
            >
              <DiceIcon sides={sides} size="md" />
              <span className="dice-tray__formula">{formula}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
