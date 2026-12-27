"use client";

import type { ReactNode } from "react";
import type { useTranslations } from "next-intl";
import { PortraitFrame3x4 } from "@/app/components/portrait-frame-3x4";
import type {
  CharacterAttributes,
  CharacterSkill,
} from "@/lib/character-creation";

type CharacterSelection = { category: "power"; name: string; rank: number };

type CharacterDerived = {
  maxHp: number | null;
  maxSan: number | null;
  maxEp: number | null;
  epLimit: number | null;
  defense: number | null;
  dodge: number | null;
  block: number | null;
  movement: number | null;
  carryCapacity: number | null;
};

const attributeKeys = [
  "agility",
  "strength",
  "intellect",
  "presence",
  "vigor",
] as const;

const derivedLabels = [
  "maxHp",
  "maxSan",
  "maxEp",
  "epLimit",
  "defense",
  "dodge",
  "block",
  "movement",
  "carryCapacity",
] as const satisfies readonly (keyof CharacterDerived)[];

type CharacterReviewStepProps = {
  values: {
    name: string;
    concept: string;
    nex: number;
    gender: string;
    age: string;
    appearance: string;
    personality: string;
    history: string;
    objective: string;
    playerNotes: string;
  };
  preview: string | null;
  origin: string;
  characterClass: string;
  path: string;
  derived: CharacterDerived | null;
  attributes: CharacterAttributes;
  attributeLabels: Record<keyof CharacterAttributes, string>;
  skills: CharacterSkill[];
  powers: CharacterSelection[];
  skillNames: Record<string, string>;
  powerNames: Record<string, string>;
  t: ReturnType<typeof useTranslations>;
};

export function CharacterReviewStep({
  values,
  preview,
  origin,
  characterClass,
  path,
  derived,
  attributes: characterAttributes,
  attributeLabels,
  skills,
  powers,
  skillNames,
  powerNames,
  t,
}: CharacterReviewStepProps) {
  const hasNarrative = Boolean(
    values.gender ||
    values.age ||
    values.appearance ||
    values.personality ||
    values.history ||
    values.objective ||
    values.playerNotes,
  );

  return (
    <div className="grid gap-6 text-sm text-paper">
      <p className="text-muted">
        {derived ? t("derivedHelp") : t("calculatingDerived")}
      </p>
      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <PortraitFrame3x4
          src={preview}
          alt={t("portrait")}
          size="sm"
          emptyLabel="Foto 3×4"
        />
        <dl className="grid content-start gap-3 sm:grid-cols-2">
          <ReviewValue label={t("name")} value={values.name || t("unnamed")} />
          <ReviewValue
            label={t("concept")}
            value={values.concept || t("notProvided")}
          />
        </dl>
      </div>
      {hasNarrative ? (
        <ReviewGroup title={t("tabDescription")}>
          {values.gender ? (
            <ReviewValue label="Gênero" value={values.gender} />
          ) : null}
          {values.age ? <ReviewValue label="Idade" value={values.age} /> : null}
          {values.appearance ? (
            <ReviewValue label="Aparência" value={values.appearance} />
          ) : null}
          {values.personality ? (
            <ReviewValue label="Personalidade" value={values.personality} />
          ) : null}
          {values.history ? (
            <ReviewValue label="História" value={values.history} />
          ) : null}
          {values.objective ? (
            <ReviewValue label="Objetivo" value={values.objective} />
          ) : null}
          {values.playerNotes ? (
            <ReviewValue label="Notas do jogador" value={values.playerNotes} />
          ) : null}
        </ReviewGroup>
      ) : null}
      <ReviewGroup title={t("originClass")}>
        <ReviewValue label={t("origin")} value={origin} />
        <ReviewValue label={t("class")} value={characterClass} />
        <ReviewValue label={t("path")} value={path} />
        <ReviewValue
          label={t("nex")}
          value={t("nexValue", { value: values.nex })}
        />
      </ReviewGroup>
      <ReviewGroup title={t("attributes")}>
        {attributeKeys.map((key) => (
          <ReviewValue
            key={key}
            label={attributeLabels[key]}
            value={String(characterAttributes[key])}
          />
        ))}
      </ReviewGroup>
      <ReviewGroup title={t("skills")}>
        {skills.map((skill) => (
          <ReviewValue
            key={skill.name}
            label={skillNames[skill.name] ?? skill.name}
            value={t(`degree.${skill.degree}`)}
          />
        ))}
      </ReviewGroup>
      <ReviewGroup title={t("powers")}>
        {powers.length > 0 ? (
          powers.map((power) => (
            <ReviewValue
              key={power.name}
              label={powerNames[power.name] ?? power.name}
              value={t("rank", { rank: power.rank })}
            />
          ))
        ) : (
          <ReviewValue label={t("powers")} value={t("noPowersSelected")} />
        )}
      </ReviewGroup>
      <ReviewGroup title={t("derivedValues")}>
        {derived ? (
          derivedLabels.map((key) => (
            <ReviewValue
              key={key}
              label={t(`derived.${key}`)}
              value={
                derived[key] === null ? t("notAvailable") : String(derived[key])
              }
            />
          ))
        ) : (
          <ReviewValue
            label={t("derivedValues")}
            value={t("calculatingDerived")}
          />
        )}
      </ReviewGroup>
    </div>
  );
}

function ReviewGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-sm border border-rule bg-ink/50 p-4">
      <h2 className="mb-3 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-muted">
        {title}
      </h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{children}</dl>
    </section>
  );
}

function ReviewValue({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-mono text-xs uppercase tracking-[0.12em] text-muted">
        {label}
      </dt>
      <dd className="mt-1 text-paper">{value}</dd>
    </div>
  );
}
