"use client";

import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import {
  getAttributeBudget,
  getAttributeCap,
  getAttributeSpent,
  getAvailablePaths,
  getAvailablePowers,
  getGrantedSkillNames,
  getNexOptions,
  getPowerSelectionLimit,
  getRequiredSkillCount,
  getTrainingUpgradeCount,
  getTrainingUpgradeLimit,
  normalizeAttributes,
  type CharacterAttributes,
  type CharacterClass,
  type CharacterOrigin,
  type CharacterPower,
  type CharacterSkill,
  type NexRules,
  type RulesetSkill,
} from "@/lib/character-creation";
import { useTranslations } from "next-intl";
import { DossierBookShell } from "@/app/components/dossier-book-shell";
import { AttributeStepper } from "@/app/components/attribute-stepper";
import { PortraitFrame3x4 } from "@/app/components/portrait-frame-3x4";
import { CharacterCreationSummary } from "./character-creation-summary";
import {
  CharacterDescriptionStep,
  type NarrativeValues,
} from "./character-description-step";
import { CharacterReviewStep } from "./character-review-step";
import { CharacterSkillsPowersStep } from "./character-skills-powers-step";

const attributes = [
  "agility",
  "strength",
  "intellect",
  "presence",
  "vigor",
] as const;
const DRAFT_KEY = "lore-forge:pc-creator-draft:v1";

type RulesCatalog = {
  nex: NexRules;
  origins: CharacterOrigin[];
  classes: CharacterClass[];
  skills: RulesetSkill[];
  powers: CharacterPower[];
};

type CharacterSelection = { category: "power"; name: string; rank: number };

type AttributeErrorField = keyof CharacterAttributes | "attributes";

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

type ApiErrorResponse = {
  field?: AttributeErrorField;
  message?:
    string | string[] | { field?: AttributeErrorField; message?: string };
};

export default function NewPlayerCharacterPage() {
  const t = useTranslations("characters");
  const router = useRouter();
  const apiUrl = getBrowserApiUrl();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [rules, setRules] = useState<RulesCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attributeError, setAttributeError] = useState<string | null>(null);
  const [attributeErrorField, setAttributeErrorField] =
    useState<AttributeErrorField | null>(null);
  const [values, setValues] = useState({
    name: "",
    concept: "",
    origin: "",
    characterClass: "",
    path: "",
    nex: 5,
    agility: 1,
    strength: 1,
    intellect: 1,
    presence: 1,
    vigor: 1,
    imageAssetId: "",
    gender: "",
    age: "",
    appearance: "",
    personality: "",
    history: "",
    objective: "",
    playerNotes: "",
  });
  const [skills, setSkills] = useState<CharacterSkill[]>([]);
  const [powers, setPowers] = useState<CharacterSelection[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [derived, setDerived] = useState<CharacterDerived | null>(null);
  const [draftStatus, setDraftStatus] = useState<"saving" | "saved" | "idle">(
    "idle",
  );
  const [draftId, setDraftId] = useState<string | null>(null);
  const derivedRef = useRef<CharacterDerived | null>(null);
  const characterAttributes = useMemo<CharacterAttributes>(
    () => ({
      agility: values.agility,
      strength: values.strength,
      intellect: values.intellect,
      presence: values.presence,
      vigor: values.vigor,
    }),
    [values],
  );
  const effectiveSkills = useMemo<CharacterSkill[]>(() => {
    if (!rules) return skills;

    const origin = rules.origins.find((item) => item.slug === values.origin);
    const characterClass = rules.classes.find(
      (item) => item.slug === values.characterClass,
    );
    const granted = getGrantedSkillNames(origin, characterClass);
    const knownSkills = new Set(rules.skills.map((skill) => skill.slug));
    const merged = new Map<string, CharacterSkill>(
      skills
        .filter((skill) => knownSkills.has(skill.name))
        .map((skill) => [skill.name, skill]),
    );

    granted.forEach((name) =>
      merged.set(name, merged.get(name) ?? { name, degree: "trained" }),
    );

    return [...merged.values()].map((skill) => ({
      ...skill,
      degree:
        skill.degree === "expert" && values.nex < 70
          ? "trained"
          : skill.degree === "veteran" && values.nex < 35
            ? "trained"
            : skill.degree,
    }));
  }, [rules, skills, values.origin, values.characterClass, values.nex]);
  const effectivePowers = useMemo<CharacterSelection[]>(() => {
    if (!rules) return powers;

    const availablePowerNames = new Set(
      getAvailablePowers(rules.powers, values.nex, values.characterClass).map(
        (power) => power.slug,
      ),
    );

    return powers
      .filter((selection) => availablePowerNames.has(selection.name))
      .slice(0, getPowerSelectionLimit(values.nex));
  }, [rules, powers, values.nex, values.characterClass]);
  const attributeBudget = getAttributeBudget(values.nex);
  const attributeCap = getAttributeCap(values.nex);
  const attributeSpent = getAttributeSpent(characterAttributes);
  const attributeAvailable = attributeBudget - attributeSpent;
  const update = (key: keyof typeof values, value: string | number) => {
    setDerived(null);
    setValues((current) => ({ ...current, [key]: value }));
  };
  function updateAttribute(key: keyof CharacterAttributes, value: number) {
    if (!Number.isInteger(value) || value < 0 || value > attributeCap) {
      setAttributeError(
        t("attributeCapError", {
          attribute: t(`attribute.${key}`),
          cap: attributeCap,
        }),
      );
      setAttributeErrorField(key);
      return;
    }
    const nextAttributes = { ...characterAttributes, [key]: value };
    if (getAttributeSpent(nextAttributes) > attributeBudget) {
      setAttributeError(
        t("attributeBudgetError", {
          attribute: t(`attribute.${key}`),
          budget: attributeBudget,
        }),
      );
      setAttributeErrorField(key);
      return;
    }
    setAttributeError(null);
    setAttributeErrorField(null);
    update(key, value);
  }
  function updateNex(nex: number) {
    const normalizedAttributes = normalizeAttributes(characterAttributes, nex);
    const didNormalize = attributes.some(
      (key) => normalizedAttributes[key] !== characterAttributes[key],
    );
    setDerived(null);
    setValues((current) => ({ ...current, nex, ...normalizedAttributes }));
    setAttributeError(didNormalize ? t("attributesNormalized", { nex }) : null);
    setAttributeErrorField(didNormalize ? "attributes" : null);
    if (
      !getAvailablePaths(selectedClass?.paths ?? [], nex).some(
        (path) => path.slug === values.path,
      )
    ) {
      update("path", "");
    }
  }
  function toggleSkill(name: string, isRequired: boolean) {
    if (isRequired) return;

    setSkills((current) =>
      current.some((skill) => skill.name === name)
        ? current.filter((skill) => skill.name !== name)
        : [...current, { name, degree: "trained" }],
    );
  }
  function updateSkillDegree(name: string, degree: CharacterSkill["degree"]) {
    setSkills((current) =>
      current.some((skill) => skill.name === name)
        ? current.map((skill) =>
            skill.name === name ? { ...skill, degree } : skill,
          )
        : [...current, { name, degree }],
    );
  }
  function togglePower(power: CharacterPower) {
    if (effectivePowers.some((selection) => selection.name === power.slug)) {
      setPowers((current) =>
        current.filter((selection) => selection.name !== power.slug),
      );
      return;
    }
    if (effectivePowers.length >= getPowerSelectionLimit(values.nex)) return;
    setPowers((current) => [
      ...current.filter((selection) => selection.name !== power.slug),
      { category: "power", name: power.slug, rank: 1 },
    ]);
  }
  function updatePowerRank(name: string, rank: number) {
    setPowers((current) =>
      current.some((selection) => selection.name === name)
        ? current.map((selection) =>
            selection.name === name ? { ...selection, rank } : selection,
          )
        : [...current, { category: "power", name, rank }],
    );
  }
  useEffect(() => {
    let isCancelled = false;

    void apiFetch(`${apiUrl}/characters/ruleset`).then(async (response) => {
      if (!response.ok || isCancelled) return;
      const catalog = (await response.json()) as RulesCatalog;
      if (!isCancelled) setRules(catalog);
    });

    const restoreTimer = window.setTimeout(() => {
      if (isCancelled) return;
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      try {
        const draft = JSON.parse(raw) as {
          values?: typeof values;
          skills?: CharacterSkill[];
          powers?: CharacterSelection[];
          preview?: string | null;
          step?: number;
          draftId?: string;
          derived?: CharacterDerived | null;
        };
        if (draft.values) {
          setValues((current) => ({ ...current, ...draft.values }));
        }
        if (draft.skills) setSkills(draft.skills);
        if (draft.powers) setPowers(draft.powers);
        if (draft.preview) setPreview(draft.preview);
        if (typeof draft.step === "number") setStep(draft.step);
        if (draft.draftId) setDraftId(draft.draftId);
        if (draft.derived) setDerived(draft.derived);
        setDraftStatus("saved");
      } catch {
        sessionStorage.removeItem(DRAFT_KEY);
      }
    }, 0);

    return () => {
      isCancelled = true;
      window.clearTimeout(restoreTimer);
    };
  }, [apiUrl]);
  useEffect(() => {
    derivedRef.current = derived;
  }, [derived]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDraftStatus("saving");
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          values,
          skills: effectiveSkills,
          powers: effectivePowers,
          preview,
          step,
          draftId,
          derived: derivedRef.current,
        }),
      );
      // Server drafts are the source of truth; session storage merely keeps the
      // form responsive while an expired session is being renewed.
      void (async () => {
        const parsedAge =
          values.age.trim() !== "" && Number.isInteger(Number(values.age))
            ? Number(values.age)
            : null;
        const body = {
          ...values,
          age: parsedAge,
          gender: values.gender.trim() || null,
          appearance: values.appearance.trim() || null,
          personality: values.personality.trim() || null,
          history: values.history.trim() || null,
          objective: values.objective.trim() || null,
          playerNotes: values.playerNotes.trim() || null,
          kind: "pc",
          skills: effectiveSkills,
          selections: effectivePowers,
          imageAssetId: values.imageAssetId || null,
        };
        const response = draftId
          ? await apiFetch(`${apiUrl}/characters/${draftId}/draft`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            })
          : await apiFetch(`${apiUrl}/characters/drafts`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            });
        if (response.ok) {
          const saved = (await response.json()) as {
            id: string;
            derived: CharacterDerived;
          };
          if (!draftId) setDraftId(saved.id);
          setDerived(saved.derived);
          sessionStorage.setItem(
            DRAFT_KEY,
            JSON.stringify({
              values,
              skills: effectiveSkills,
              powers: effectivePowers,
              preview,
              step,
              draftId: saved.id,
              derived: saved.derived,
            }),
          );
          setDraftStatus("saved");
        } else setDraftStatus("idle");
      })();
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    values,
    effectiveSkills,
    effectivePowers,
    preview,
    step,
    draftId,
    apiUrl,
  ]);
  async function uploadPortrait(file: File) {
    setError(null);
    const form = new FormData();
    form.append("file", file);
    const response = await apiFetch(`${apiUrl}/media`, {
      method: "POST",
      body: form,
    });
    if (!response.ok) {
      setError(t("uploadFailed"));
      return;
    }
    const asset = (await response.json()) as { id: string; url: string };
    // The draft update releases the old asset after its character reference is
    // changed. Deleting it here would briefly leave an already-saved draft
    // pointing at a soft-deleted portrait (and could break copied sheets).
    update("imageAssetId", asset.id);
    setPreview(`${apiUrl}${asset.url}`);
  }
  async function removePortrait() {
    update("imageAssetId", "");
    setPreview(null);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setAttributeError(null);
    setAttributeErrorField(null);
    const parsedAge =
      values.age.trim() !== "" && Number.isInteger(Number(values.age))
        ? Number(values.age)
        : null;
    const body = JSON.stringify({
      ...values,
      age: parsedAge,
      gender: values.gender.trim() || null,
      appearance: values.appearance.trim() || null,
      personality: values.personality.trim() || null,
      history: values.history.trim() || null,
      objective: values.objective.trim() || null,
      playerNotes: values.playerNotes.trim() || null,
      kind: "pc",
      status: "active",
      skills: effectiveSkills,
      selections: effectivePowers,
      imageAssetId: values.imageAssetId || null,
    });
    const response = draftId
      ? await apiFetch(`${apiUrl}/characters/${draftId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body,
        })
      : await apiFetch(`${apiUrl}/characters`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });
    if (!response.ok) {
      const payload = (await response
        .json()
        .catch(() => null)) as ApiErrorResponse | null;
      const details =
        payload &&
        typeof payload.message === "object" &&
        !Array.isArray(payload.message)
          ? payload.message
          : payload;
      const message =
        typeof details?.message === "string"
          ? details.message
          : Array.isArray(details?.message)
            ? details.message.join(" ")
            : undefined;
      if (details?.field) {
        setAttributeError(message ?? t("validation"));
        setAttributeErrorField(details.field);
        setStep(2);
      } else {
        setError(message ?? t("validation"));
      }
      setSaving(false);
      return;
    }
    sessionStorage.removeItem(DRAFT_KEY);
    router.push("/characters");
  }
  const selectedClass = rules?.classes.find(
    (item) => item.slug === values.characterClass,
  );
  const selectedOrigin = rules?.origins.find(
    (item) => item.slug === values.origin,
  );
  const availablePaths = getAvailablePaths(
    selectedClass?.paths ?? [],
    values.nex,
  );
  const selectedPath = availablePaths.find((path) => path.slug === values.path);
  const grantedSkillNames = getGrantedSkillNames(selectedOrigin, selectedClass);
  const requiredSkillCount = getRequiredSkillCount(
    selectedOrigin,
    selectedClass,
    values.intellect,
  );
  const trainingUpgradeLimit = getTrainingUpgradeLimit(
    selectedClass,
    values.intellect,
  );
  const trainingUpgradeCount = getTrainingUpgradeCount(effectiveSkills);
  const choiceGroups = [
    ...(selectedOrigin?.skillChoices ?? []),
    ...(selectedClass?.skillChoices ?? []),
  ];
  const choiceSkillNames = new Set(
    choiceGroups.flatMap((group) => group.skills),
  );
  const selectedSkillNames = new Set(
    effectiveSkills.map((skill) => skill.name),
  );
  const freeSkillNames = (rules?.skills ?? [])
    .map((skill) => skill.slug)
    .filter(
      (name) =>
        !grantedSkillNames.includes(name) && !choiceSkillNames.has(name),
    );
  const selectedFreeCount = effectiveSkills.filter(
    (skill) =>
      !grantedSkillNames.includes(skill.name) &&
      !choiceSkillNames.has(skill.name),
  ).length;
  const freeSkillCount = selectedClass
    ? selectedClass.trainedSkills + Math.max(0, values.intellect)
    : 0;
  const availablePowers = getAvailablePowers(
    rules?.powers ?? [],
    values.nex,
    values.characterClass,
  );
  const powerSelectionLimit = getPowerSelectionLimit(values.nex);
  const nexOptions = getNexOptions(rules?.nex);
  const steps = [
    t("identity"),
    t("originClass"),
    t("attributes"),
    t("tabDescription"),
    t("review"),
  ];
  const dossierPages = steps.map((label, index) => ({
    id: `pc-step-${index}`,
    number: `0${index + 1}`,
    label,
  }));
  const narrativeValues: NarrativeValues = {
    gender: values.gender,
    age: values.age,
    appearance: values.appearance,
    personality: values.personality,
    history: values.history,
    objective: values.objective,
    playerNotes: values.playerNotes,
  };
  const summaryPanel = (
    <CharacterCreationSummary
      preview={preview}
      name={values.name}
      originName={selectedOrigin?.name ?? t("notSelected")}
      classNameLabel={selectedClass?.name ?? t("noClass")}
      pathName={selectedPath?.name ?? ""}
      nex={values.nex}
      attributes={characterAttributes}
      derived={derived}
      skillCount={effectiveSkills.length}
      powerCount={effectivePowers.length}
      t={t}
    />
  );

  return (
    <form
      onSubmit={submit}
      className="mx-auto flex w-full max-w-6xl flex-col gap-4 py-2"
    >
      <Link
        href="/characters"
        className="inline-flex min-h-8 w-fit items-center gap-1 font-mono text-xs uppercase tracking-[0.16em] text-muted transition hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
      >
        ← {t("sheets")}
      </Link>
      <h1 className="visually-hidden">{t("createTitle")}</h1>
      <DossierBookShell
        code={t("guided")}
        title={t("createTitle")}
        subtitle={`${t("draft")} ${draftStatus === "saving" ? t("saving") : draftStatus === "saved" ? t("saved") : ""}`.trim()}
        pages={dossierPages}
        activePageIndex={step}
        onPageChange={setStep}
        summaryPanel={summaryPanel}
        navigationLabels={{
          previous: t("back"),
          next: t("continue"),
          pageListLabel: "Páginas da ficha de personagem",
        }}
        primaryAction={
          <button
            type="submit"
            disabled={saving}
            className="evidence-stamp-button min-h-11 px-5 py-2 text-sm uppercase tracking-[0.08em]"
          >
            {saving ? t("saving") : t("finalize")}
          </button>
        }
      >
        <section className="space-y-4">
          {step === 0 && (
            <div className="grid gap-6 md:grid-cols-[auto_1fr]">
              <PortraitFrame3x4
                src={preview}
                alt={t("portrait")}
                size="md"
                editable
                uploadLabel={t("uploadPortrait")}
                changeLabel={t("changePortrait")}
                removeLabel={t("removePortrait")}
                emptyLabel="Foto 3×4"
                onUpload={uploadPortrait}
                onRemove={removePortrait}
              />
              <div className="grid content-start gap-4">
                <Field
                  label={t("name")}
                  value={values.name}
                  onChange={(value) => update("name", value)}
                  required
                />
                <Field
                  label={t("concept")}
                  value={values.concept}
                  onChange={(value) => update("concept", value)}
                />
              </div>
            </div>
          )}
          {step === 1 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm text-paper">
                {t("origin")}
                <select
                  required
                  value={values.origin}
                  onChange={(event) => update("origin", event.target.value)}
                  className="w-full rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                >
                  <option value="">{t("selectOrigin")}</option>
                  {rules?.origins.map((origin) => (
                    <option key={origin.slug} value={origin.slug}>
                      {origin.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm text-paper">
                {t("class")}
                <select
                  required
                  value={values.characterClass}
                  onChange={(event) => {
                    update("characterClass", event.target.value);
                    update("path", "");
                  }}
                  className="w-full rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                >
                  <option value="">{t("selectClass")}</option>
                  {rules?.classes.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              {availablePaths.length > 0 && (
                <label className="grid gap-2 text-sm text-paper">
                  {t("path")}
                  <select
                    required
                    value={values.path}
                    onChange={(event) => update("path", event.target.value)}
                    className="w-full rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                  >
                    <option value="">{t("selectPath")}</option>
                    {availablePaths.map((path) => (
                      <option key={path.slug} value={path.slug}>
                        {path.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="grid gap-2 text-sm text-paper">
                {t("nex")}
                <select
                  value={values.nex}
                  onChange={(event) => updateNex(Number(event.target.value))}
                  className="w-full rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                >
                  {nexOptions.map((nex) => (
                    <option key={nex} value={nex}>
                      {nex}%
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {step === 2 && (
            <div className="grid gap-8">
              <div>
                <p className="mb-4 text-sm text-muted">
                  {t("attributeHelp", {
                    spent: attributeSpent,
                    budget: attributeBudget,
                    available: attributeAvailable,
                    cap: attributeCap,
                  })}
                </p>
                {attributeError && (
                  <p
                    className="mb-4 rounded-sm border border-blood bg-ink p-3 text-sm text-blood"
                    role="alert"
                  >
                    {attributeError}
                  </p>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                  {attributes.map((key) => (
                    <AttributeStepper
                      key={key}
                      label={t(`attribute.${key}`)}
                      value={values[key]}
                      min={0}
                      max={attributeCap}
                      hasError={attributeErrorField === key}
                      onChange={(nextValue) => updateAttribute(key, nextValue)}
                    />
                  ))}
                </div>
              </div>
              <CharacterSkillsPowersStep
                skills={effectiveSkills}
                powers={effectivePowers}
                grantedSkillNames={grantedSkillNames}
                choiceGroups={choiceGroups}
                freeSkillNames={freeSkillNames}
                selectedSkillNames={selectedSkillNames}
                selectedFreeCount={selectedFreeCount}
                freeSkillCount={freeSkillCount}
                requiredSkillCount={requiredSkillCount}
                trainingUpgradeCount={trainingUpgradeCount}
                trainingUpgradeLimit={trainingUpgradeLimit}
                availablePowers={availablePowers}
                powerSelectionLimit={powerSelectionLimit}
                skillNames={Object.fromEntries(
                  (rules?.skills ?? []).map((skill) => [
                    skill.slug,
                    skill.name,
                  ]),
                )}
                nex={values.nex}
                onToggleSkill={toggleSkill}
                onUpdateSkillDegree={updateSkillDegree}
                onTogglePower={togglePower}
                onUpdatePowerRank={updatePowerRank}
                t={t}
              />
            </div>
          )}
          {step === 3 && (
            <CharacterDescriptionStep
              values={narrativeValues}
              onChange={(key, value) => update(key, value)}
              t={t}
            />
          )}
          {step === 4 && (
            <CharacterReviewStep
              values={values}
              preview={preview}
              origin={selectedOrigin?.name ?? t("notSelected")}
              characterClass={selectedClass?.name ?? t("noClass")}
              path={selectedPath?.name ?? t("notSelected")}
              derived={derived}
              attributes={characterAttributes}
              attributeLabels={
                Object.fromEntries(
                  attributes.map((key) => [key, t(`attribute.${key}`)]),
                ) as Record<keyof CharacterAttributes, string>
              }
              skills={effectiveSkills}
              powers={effectivePowers}
              skillNames={Object.fromEntries(
                (rules?.skills ?? []).map((skill) => [skill.slug, skill.name]),
              )}
              powerNames={Object.fromEntries(
                (rules?.powers ?? []).map((power) => [power.slug, power.name]),
              )}
              t={t}
            />
          )}
        </section>
        {error && (
          <p
            role="alert"
            className="rounded-sm border-2 border-[#9d1d2b] bg-white p-3 text-sm font-semibold text-[#7a1622]"
          >
            {error}
          </p>
        )}
      </DossierBookShell>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="grid gap-2 text-sm text-paper">
      {label}
      <input
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
      />
    </label>
  );
}
