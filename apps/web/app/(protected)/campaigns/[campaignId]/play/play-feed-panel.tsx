"use client";

import { useId, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
  StampBadge,
  inputClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/app/components/app-ui";
import { DiceIcon, resolveDiceSides } from "@/app/components/dice-icon";
import { DiceTray } from "@/app/components/dice-tray";
import type {
  DiceRollResult,
  FeedEntry,
  PlaySessionSummary,
} from "@/lib/play-session-socket";
import { formatSigned } from "./play-workspace-types";

function formatTime(createdAt: string): { iso: string; label: string } {
  const parsed = new Date(createdAt);
  if (Number.isNaN(parsed.getTime())) {
    return { iso: createdAt, label: createdAt };
  }
  return {
    iso: parsed.toISOString(),
    label: parsed.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

function DiceRollCard({
  roll,
  authorName,
  characterName,
  message,
  visibility,
  time,
}: {
  roll: DiceRollResult;
  authorName: string;
  characterName: string | null;
  message: string | null;
  visibility: FeedEntry["visibility"];
  time: { iso: string; label: string };
}) {
  const t = useTranslations("playSession");
  const primarySides = resolveDiceSides(
    roll.terms.find((term) => term.sides !== null)?.sides ?? 20,
  );

  return (
    <article
      className="space-y-3 border border-rule/80 bg-ink/80 p-3"
      data-entry-kind="dice-roll"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-paper">
            {characterName ?? authorName}
          </span>
          {characterName ? (
            <span className="text-muted">
              {t("byAuthor", { name: authorName })}
            </span>
          ) : null}
          <time dateTime={time.iso} className="font-mono text-muted">
            {time.label}
          </time>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {visibility === "gm-only" ? (
            <StampBadge variant="danger">{t("gmOnlySeal")}</StampBadge>
          ) : null}
          {roll.isCritical ? (
            <StampBadge variant="danger" tilted>
              {t("criticalStamp")}
            </StampBadge>
          ) : null}
        </div>
      </header>

      {message ? (
        <p className="text-xs font-semibold text-paper">{message}</p>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-2">
          <DiceIcon sides={primarySides} size="md" />
          <div>
            <span className="block font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
              {t("totalLabel")}
            </span>
            <strong className="font-display text-3xl text-paper">
              {roll.total}
            </strong>
          </div>
        </div>
        {roll.formula ? (
          <div>
            <span className="block font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
              {t("formulaLabel")}
            </span>
            <code className="text-sm text-paper">{roll.formula}</code>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-1.5">
          {roll.flatModifier !== 0 ? (
            <span className="inline-flex items-center gap-1 rounded-sm border border-rule bg-dossier px-2 py-1 text-xs text-paper">
              <span className="text-muted">{t("flatModifierLabel")}:</span>
              <strong>{formatSigned(roll.flatModifier)}</strong>
            </span>
          ) : null}
          {roll.trainingBonus !== null ? (
            <span className="inline-flex items-center gap-1 rounded-sm border border-rule bg-dossier px-2 py-1 text-xs text-paper">
              <span className="text-muted">{t("trainingBonusLabel")}:</span>
              <strong>{formatSigned(roll.trainingBonus)}</strong>
            </span>
          ) : null}
        </div>
      </div>

      {roll.dice.length > 0 ? (
        <div className="space-y-1.5">
          <span className="block font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
            {t("diceLabel")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {roll.dice.map((die, index) => (
              <span
                key={`${die.value}-${index}`}
                className={`play-die ${
                  die.kept ? "play-die--kept" : "play-die--dropped"
                }`}
                data-kept={die.kept ? "true" : "false"}
              >
                <span className="play-die__value">{die.value}</span>
                <span className="play-die__state">
                  {die.kept ? t("keptLabel") : t("discardedLabel")}
                </span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {roll.terms.length > 0 ? (
        <div className="space-y-1">
          <span className="block font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
            {t("termsLabel")}
          </span>
          <ul className="flex flex-wrap gap-1.5 text-xs text-muted">
            {roll.terms.map((term, index) => (
              <li
                key={`${term.expression}-${index}`}
                className="rounded-sm border border-rule/70 px-2 py-0.5 font-mono"
              >
                {term.expression} = {term.subtotal}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {roll.damage ? (
        <div
          className="space-y-2 border-t border-rule/70 pt-3"
          data-damage="true"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
              {t("damageLabel")}
            </span>
            <strong className="font-display text-xl text-paper">
              {roll.damage.total}
            </strong>
            <code className="text-xs text-paper">{roll.damage.formula}</code>
            {roll.damage.damageType ? (
              <span className="text-xs text-muted">
                {t("damageTypeLabel")}: {roll.damage.damageType}
              </span>
            ) : null}
            {roll.damage.isCritical ? (
              <StampBadge variant="danger">
                {t("criticalStamp")} ×{roll.damage.criticalMultiplier}
              </StampBadge>
            ) : null}
          </div>
          {roll.damage.terms.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5 text-xs text-muted">
              {roll.damage.terms.map((term, index) => (
                <li
                  key={`${term.expression}-${index}`}
                  className="rounded-sm border border-rule/70 px-2 py-0.5 font-mono"
                >
                  {term.expression} = {term.subtotal}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function FeedEntryCard({ entry }: { entry: FeedEntry }) {
  const t = useTranslations("playSession");
  const time = formatTime(entry.createdAt);

  if (entry.kind === "dice-roll" && entry.roll) {
    return (
      <DiceRollCard
        roll={entry.roll}
        authorName={entry.authorName}
        characterName={entry.characterName}
        message={entry.message}
        visibility={entry.visibility}
        time={time}
      />
    );
  }

  return (
    <article
      className="space-y-2 border border-rule/80 bg-ink/80 p-3"
      data-entry-kind={entry.kind}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-paper">
            {entry.characterName ?? entry.authorName}
          </span>
          {entry.characterName ? (
            <span className="text-muted">
              {t("byAuthor", { name: entry.authorName })}
            </span>
          ) : null}
          <time dateTime={time.iso} className="font-mono text-muted">
            {time.label}
          </time>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {entry.kind === "combat-event" ? (
            <StampBadge variant="classified">
              {t("combatEventBadge")}
            </StampBadge>
          ) : null}
          {entry.visibility === "gm-only" ? (
            <StampBadge variant="danger">{t("gmOnlySeal")}</StampBadge>
          ) : null}
        </div>
      </header>
      <p className="whitespace-pre-wrap text-sm text-paper">
        {entry.message ?? entry.kind}
      </p>
    </article>
  );
}

export function PlayFeedPanel({
  session,
  entries,
  viewerRole,
  hasOlder,
  isLoadingOlder,
  error,
  onSendCommand,
  onRollFormula,
  onLoadOlder,
}: {
  session: PlaySessionSummary | null;
  entries: FeedEntry[];
  viewerRole: "gm" | "player";
  hasOlder: boolean;
  isLoadingOlder: boolean;
  error: string | null;
  onSendCommand: (input: {
    text: string;
    visibility: "table" | "gm-only";
  }) => Promise<boolean>;
  onRollFormula: (input: {
    formula: string;
    label?: string;
  }) => Promise<boolean>;
  onLoadOlder: () => Promise<void>;
}) {
  const t = useTranslations("playSession");
  const headingId = useId();
  const [input, setInput] = useState("");
  const [isSecret, setIsSecret] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isGm = viewerRole === "gm";
  const canInteract = session?.status === "active";

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    if (!canInteract || isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      const sent = await onSendCommand({
        text: input,
        visibility: isGm && isSecret ? "gm-only" : "table",
      });
      if (sent) {
        setInput("");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby={headingId}
      className="play-panel play-panel--pinned h-full p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rule/70 pb-3">
        <h2
          id={headingId}
          className="font-display text-xl font-semibold text-paper"
        >
          {t("feedTitle")}
        </h2>
        {hasOlder ? (
          <button
            type="button"
            className={secondaryButtonClassName}
            disabled={isLoadingOlder}
            onClick={() => {
              void onLoadOlder();
            }}
          >
            {isLoadingOlder ? t("loadingOlder") : t("loadOlder")}
          </button>
        ) : null}
      </div>

      <div className="mb-3">
        <DiceTray
          disabled={!canInteract}
          isGm={isGm}
          onRollFormula={onRollFormula}
        />
      </div>

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="mb-3 space-y-2"
      >
        <label htmlFor={`${headingId}-command`} className="sr-only">
          {t("commandLabel")}
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id={`${headingId}-command`}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={t("commandPlaceholder")}
            className={`${inputClassName} min-w-0 flex-1`}
            disabled={!canInteract}
          />
          <button
            type="submit"
            className={primaryButtonClassName}
            disabled={!canInteract || isSubmitting}
          >
            {t("send")}
          </button>
        </div>
        {isGm ? (
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={isSecret}
              onChange={(event) => setIsSecret(event.target.checked)}
              className="h-4 w-4 accent-hazard"
              disabled={!canInteract}
            />
            {t("secretToggle")}
          </label>
        ) : null}
        {!canInteract ? (
          <p className="text-xs text-muted">{t("feedInactive")}</p>
        ) : null}
      </form>

      {error ? (
        <p
          role="alert"
          className="mb-3 border border-blood bg-blood/10 px-3 py-2 text-xs text-paper"
        >
          {error}
        </p>
      ) : null}

      <div className="play-panel__scroll space-y-2">
        {entries.length === 0 ? (
          <p className="text-sm text-muted">{t("feedEmpty")}</p>
        ) : (
          entries.map((entry) => <FeedEntryCard key={entry.id} entry={entry} />)
        )}
      </div>
    </section>
  );
}
