"use client";

import type { useTranslations } from "next-intl";
import { AttributeStepper } from "@/app/components/attribute-stepper";
import { PortraitFrame3x4 } from "@/app/components/portrait-frame-3x4";
import {
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  selectClassName,
  surfaceClassName,
  textareaClassName,
} from "@/app/components/app-ui";
import { getNexOptions } from "@/lib/character-creation";
import {
  attributeKeys,
  type Character,
  type EditDraft,
  type Power,
  type RulesCatalog,
  type Skill,
} from "./character-sheet-types";

export function SheetTab({
  character,
  draft,
  rules,
  paths,
  onUpdate,
  onUpload,
  onRemovePortrait,
  t,
  apiUrl,
}: {
  character: Character | EditDraft;
  draft: EditDraft | null;
  rules: RulesCatalog | null;
  paths: Array<{ slug: string; name: string }>;
  onUpdate: (update: (current: EditDraft) => EditDraft) => void;
  onUpload: (file: File) => Promise<void>;
  onRemovePortrait?: () => void;
  t: ReturnType<typeof useTranslations>;
  apiUrl: string;
}) {
  const editable = draft !== null;
  const nexOptions = getNexOptions(rules?.nex);
  const set = (key: keyof EditDraft, value: string | number | null) =>
    onUpdate((current) => ({ ...current, [key]: value }));

  return (
    <div className="grid gap-6 lg:grid-cols-[200px_1fr]">
      <section
        className={`${surfaceClassName} flex flex-col items-center justify-start p-5`}
      >
        <PortraitFrame3x4
          src={
            character.imageAssetId
              ? `${apiUrl}/media/${character.imageAssetId}/file`
              : null
          }
          alt={t("portrait")}
          size="md"
          editable={editable}
          uploadLabel={t("uploadPortrait")}
          changeLabel={t("changePortrait")}
          removeLabel={t("removePortrait")}
          emptyLabel="Foto 3×4"
          onUpload={onUpload}
          onRemove={onRemovePortrait}
        />
      </section>

      <section className={`${surfaceClassName} space-y-4 p-5`}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label={t("name")}
            value={character.name}
            editable={editable}
            onChange={(value) => set("name", value)}
          />
          <SelectField
            label={t("origin")}
            value={character.origin ?? ""}
            editable={editable}
            options={rules?.origins ?? []}
            onChange={(value) => set("origin", value || null)}
          />
          <SelectField
            label={t("class")}
            value={character.characterClass ?? ""}
            editable={editable}
            options={rules?.classes ?? []}
            onChange={(value) => set("characterClass", value || null)}
          />
          <SelectField
            label={t("path")}
            value={character.path ?? ""}
            editable={editable}
            options={paths}
            onChange={(value) => set("path", value || null)}
          />
          <SelectField
            label={t("nex")}
            value={String(character.nex)}
            editable={editable}
            options={nexOptions.map((option) => ({
              slug: String(option),
              name: `${option}%`,
            }))}
            onChange={(value) => set("nex", Number(value))}
          />
        </div>
        <h2 className="font-display text-xl font-semibold text-paper">
          {t("attributes")}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {attributeKeys.map((key) => (
            <AttributeStepper
              key={key}
              label={t(`attribute.${key}`)}
              value={character.attributes[key]}
              min={0}
              max={5}
              editable={editable}
              onChange={(nextValue) =>
                onUpdate((current) => ({
                  ...current,
                  attributes: { ...current.attributes, [key]: nextValue },
                }))
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
}

export function BuildTab({
  draft,
  character,
  rules,
  onUpdate,
  t,
}: {
  draft: EditDraft | null;
  character: Character;
  rules: RulesCatalog | null;
  onUpdate: (update: (current: EditDraft) => EditDraft) => void;
  t: ReturnType<typeof useTranslations>;
}) {
  const build = draft ?? character;
  const toggleSkill = (name: string) =>
    onUpdate((current) => ({
      ...current,
      skills: current.skills.some((skill) => skill.name === name)
        ? current.skills.filter((skill) => skill.name !== name)
        : [...current.skills, { name, degree: "trained" }],
    }));
  const togglePower = (name: string) =>
    onUpdate((current) => ({
      ...current,
      powers: current.powers.some((power) => power.name === name)
        ? current.powers.filter((power) => power.name !== name)
        : [...current.powers, { name, rank: 1 }],
    }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <SelectionList
        title={t("skills")}
        entries={
          rules?.skills ??
          build.skills.map((skill) => ({ slug: skill.name, name: skill.name }))
        }
        selected={build.skills}
        editable={Boolean(draft)}
        onToggle={toggleSkill}
        onDegree={(name, degree) =>
          onUpdate((current) => ({
            ...current,
            skills: current.skills.map((skill) =>
              skill.name === name ? { ...skill, degree } : skill,
            ),
          }))
        }
      />
      <SelectionList
        title={t("powers")}
        entries={
          rules?.powers ??
          build.powers.map((power) => ({
            slug: power.name,
            name: power.name,
            maxRank: 5,
          }))
        }
        selected={build.powers}
        editable={Boolean(draft)}
        onToggle={togglePower}
        onRank={(name, rank) =>
          onUpdate((current) => ({
            ...current,
            powers: current.powers.map((power) =>
              power.name === name ? { ...power, rank } : power,
            ),
          }))
        }
      />
    </div>
  );
}

function SelectionList({
  title,
  entries,
  selected,
  editable,
  onToggle,
  onDegree,
  onRank,
}: {
  title: string;
  entries: Array<{ slug: string; name: string; maxRank?: number }>;
  selected: Skill[] | Power[];
  editable: boolean;
  onToggle: (name: string) => void;
  onDegree?: (name: string, degree: Skill["degree"]) => void;
  onRank?: (name: string, rank: number) => void;
}) {
  const isSkill = onDegree !== undefined;
  return (
    <section className={`${surfaceClassName} p-5`}>
      <h2 className="font-display text-xl font-semibold text-paper">{title}</h2>
      <ul className="mt-3 space-y-2">
        {entries.map((entry) => {
          const choice = selected.find((value) => value.name === entry.slug);
          return (
            <li
              key={entry.slug}
              className="flex flex-wrap items-center gap-2 rounded-sm border border-rule/60 bg-dossier/40 p-2 text-sm text-paper"
            >
              <input
                type="checkbox"
                checked={Boolean(choice)}
                disabled={!editable}
                onChange={() => onToggle(entry.slug)}
              />
              <span className="flex-1">{entry.name}</span>
              {choice && isSkill ? (
                <select
                  value={(choice as Skill).degree}
                  disabled={!editable}
                  onChange={(event) =>
                    onDegree?.(
                      entry.slug,
                      event.target.value as Skill["degree"],
                    )
                  }
                  className="rounded-sm border border-rule bg-dossier p-1 text-xs text-paper"
                >
                  <option value="trained">Treinada</option>
                  <option value="veteran">Veterana</option>
                  <option value="expert">Expert</option>
                </select>
              ) : choice ? (
                <input
                  type="number"
                  min="1"
                  max={entry.maxRank ?? 5}
                  value={(choice as Power).rank}
                  disabled={!editable}
                  onChange={(event) =>
                    onRank?.(entry.slug, Number(event.target.value))
                  }
                  className="w-14 rounded-sm border border-rule bg-dossier p-1 text-xs text-paper"
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function DescriptionTab({
  character,
  draft,
  onUpdate,
  showPlayerNotes = true,
  t,
}: {
  character: Character | EditDraft;
  draft: EditDraft | null;
  onUpdate: (update: (current: EditDraft) => EditDraft) => void;
  showPlayerNotes?: boolean;
  t: ReturnType<typeof useTranslations>;
}) {
  const editable = draft !== null;
  const allFields: Array<[keyof EditDraft, string, boolean]> = [
    ["concept", t("concept"), false],
    ["gender", "Gênero", false],
    ["age", "Idade", false],
    ["appearance", "Aparência", true],
    ["personality", "Personalidade", true],
    ["history", "História", true],
    ["objective", "Objetivo", true],
    ["playerNotes", "Notas do jogador", true],
  ];
  const fields = showPlayerNotes
    ? allFields
    : allFields.filter(([key]) => key !== "playerNotes");
  return (
    <section className={`${surfaceClassName} grid gap-4 p-5 sm:grid-cols-2`}>
      {fields.map(([key, label, multiline]) => (
        <label
          key={key}
          className={`${fieldLabelClassName} ${multiline ? "sm:col-span-2" : ""}`}
        >
          <span className={fieldCaptionClassName}>{label}</span>
          {multiline ? (
            <textarea
              value={String((character as Partial<EditDraft>)[key] ?? "")}
              readOnly={!editable}
              onChange={(event) =>
                onUpdate((current) => ({
                  ...current,
                  [key]: event.target.value,
                }))
              }
              className={textareaClassName}
            />
          ) : (
            <input
              type={key === "age" ? "number" : "text"}
              value={String((character as Partial<EditDraft>)[key] ?? "")}
              readOnly={!editable}
              onChange={(event) =>
                onUpdate((current) => ({
                  ...current,
                  [key]:
                    key === "age" && event.target.value
                      ? Number(event.target.value)
                      : event.target.value || null,
                }))
              }
              className={inputClassName}
            />
          )}
        </label>
      ))}
    </section>
  );
}

function Field({
  label,
  value,
  editable,
  onChange,
  type = "text",
  compactLabel = false,
}: {
  label: string;
  value: string;
  editable: boolean;
  onChange: (value: string) => void;
  type?: string;
  compactLabel?: boolean;
}) {
  return (
    <label
      className={`${fieldLabelClassName} flex h-full min-w-0 flex-col justify-between gap-1.5`}
    >
      <span
        className={`${fieldCaptionClassName} ${compactLabel ? "whitespace-nowrap tracking-[0.06em]" : ""}`}
      >
        {label}
      </span>
      <input
        type={type}
        value={value}
        readOnly={!editable}
        onChange={(event) => onChange(event.target.value)}
        className={`${inputClassName} min-w-0`}
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  editable,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ slug: string; name: string }>;
  editable: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label
      className={`${fieldLabelClassName} flex h-full min-w-0 flex-col justify-between gap-1.5`}
    >
      <span className={fieldCaptionClassName}>{label}</span>
      <select
        value={value}
        disabled={!editable}
        onChange={(event) => onChange(event.target.value)}
        className={`${selectClassName} min-w-0`}
      >
        <option value="">—</option>
        {options.map((option) => (
          <option key={option.slug} value={option.slug}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
}
