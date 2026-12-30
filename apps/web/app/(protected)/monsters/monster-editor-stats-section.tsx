"use client";

import { useTranslations } from "next-intl";
import {
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  selectClassName,
  textareaClassName,
} from "@/app/components/app-ui";
import type {
  CreatureSize,
  MonsterAttackAttribute,
  ParanormalElement,
} from "@/app/types/entities";
import {
  CREATURE_SIZES,
  MONSTER_ATTRIBUTES,
  PARANORMAL_ELEMENTS,
  type MonsterFormValues,
} from "./monster-form";

type MonsterEditorStatsSectionProps = {
  values: MonsterFormValues;
  invalidFieldIds: ReadonlySet<string>;
  onUpdateField: <K extends keyof MonsterFormValues>(
    field: K,
    nextValue: MonsterFormValues[K],
  ) => void;
  onUpdateAttribute: (attr: MonsterAttackAttribute, nextValue: string) => void;
};

export function MonsterEditorStatsSection({
  values,
  invalidFieldIds,
  onUpdateField,
  onUpdateAttribute,
}: MonsterEditorStatsSectionProps) {
  const t = useTranslations("monsters");

  return (
    <>
      <fieldset className="space-y-4 rounded-sm border border-rule p-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-[0.16em] text-muted">
          {t("editor.statsLegend")}
        </legend>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label htmlFor="monster-vd" className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>{t("editor.vd")}</span>
            <input
              id="monster-vd"
              name="vd"
              type="number"
              min={0}
              max={999}
              aria-invalid={invalidFieldIds.has("monster-vd")}
              value={values.vd}
              onChange={(event) => onUpdateField("vd", event.target.value)}
              className={inputClassName}
            />
          </label>

          <label htmlFor="monster-element" className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>{t("editor.element")}</span>
            <select
              id="monster-element"
              name="element"
              value={values.element}
              onChange={(event) => {
                const nextElement = event.target.value as ParanormalElement;
                onUpdateField("element", nextElement);
                onUpdateField(
                  "secondaryElements",
                  values.secondaryElements.filter(
                    (entry) => entry !== nextElement,
                  ),
                );
              }}
              className={selectClassName}
            >
              {PARANORMAL_ELEMENTS.map((element) => (
                <option key={element} value={element}>
                  {t(`elements.${element}`)}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="monster-size" className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>{t("editor.size")}</span>
            <select
              id="monster-size"
              name="size"
              value={values.size}
              onChange={(event) =>
                onUpdateField("size", event.target.value as CreatureSize)
              }
              className={selectClassName}
            >
              {CREATURE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {t(`sizes.${size}`)}
                </option>
              ))}
            </select>
          </label>

          <label
            htmlFor="monster-creature-type"
            className={fieldLabelClassName}
          >
            <span className={fieldCaptionClassName}>
              {t("editor.creatureType")}
            </span>
            <input
              id="monster-creature-type"
              name="creatureType"
              type="text"
              aria-invalid={invalidFieldIds.has("monster-creature-type")}
              value={values.creatureType}
              onChange={(event) =>
                onUpdateField("creatureType", event.target.value)
              }
              className={inputClassName}
            />
          </label>

          <label htmlFor="monster-hp-max" className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>{t("editor.hpMax")}</span>
            <input
              id="monster-hp-max"
              name="hpMax"
              type="number"
              min={1}
              max={100000}
              aria-invalid={invalidFieldIds.has("monster-hp-max")}
              value={values.hpMax}
              onChange={(event) => onUpdateField("hpMax", event.target.value)}
              className={inputClassName}
            />
          </label>

          <label htmlFor="monster-hp-bloodied" className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>
              {t("editor.hpBloodied")}
            </span>
            <input
              id="monster-hp-bloodied"
              name="hpBloodied"
              type="number"
              min={0}
              max={100000}
              aria-invalid={invalidFieldIds.has("monster-hp-bloodied")}
              value={values.hpBloodied}
              onChange={(event) =>
                onUpdateField("hpBloodied", event.target.value)
              }
              className={inputClassName}
            />
          </label>

          <label htmlFor="monster-defense" className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>{t("editor.defense")}</span>
            <input
              id="monster-defense"
              name="defense"
              type="number"
              min={0}
              max={200}
              aria-invalid={invalidFieldIds.has("monster-defense")}
              value={values.defense}
              onChange={(event) => onUpdateField("defense", event.target.value)}
              className={inputClassName}
            />
          </label>

          <label htmlFor="monster-movement" className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>
              {t("editor.movement")}
            </span>
            <input
              id="monster-movement"
              name="movement"
              type="text"
              aria-invalid={invalidFieldIds.has("monster-movement")}
              value={values.movement}
              onChange={(event) =>
                onUpdateField("movement", event.target.value)
              }
              className={inputClassName}
            />
          </label>

          <label
            htmlFor="monster-senses"
            className={`${fieldLabelClassName} sm:col-span-2`}
          >
            <span className={fieldCaptionClassName}>{t("editor.senses")}</span>
            <input
              id="monster-senses"
              name="senses"
              type="text"
              value={values.senses}
              onChange={(event) => onUpdateField("senses", event.target.value)}
              className={inputClassName}
            />
          </label>

          <label
            htmlFor="monster-resistances"
            className={`${fieldLabelClassName} sm:col-span-2`}
          >
            <span className={fieldCaptionClassName}>
              {t("editor.resistances")}
            </span>
            <input
              id="monster-resistances"
              name="resistances"
              type="text"
              value={values.resistances}
              onChange={(event) =>
                onUpdateField("resistances", event.target.value)
              }
              className={inputClassName}
            />
          </label>

          <label
            htmlFor="monster-vulnerabilities"
            className={`${fieldLabelClassName} sm:col-span-2`}
          >
            <span className={fieldCaptionClassName}>
              {t("editor.vulnerabilities")}
            </span>
            <input
              id="monster-vulnerabilities"
              name="vulnerabilities"
              type="text"
              value={values.vulnerabilities}
              onChange={(event) =>
                onUpdateField("vulnerabilities", event.target.value)
              }
              className={inputClassName}
            />
          </label>
        </div>
      </fieldset>

      <fieldset className="rounded-sm border border-rule p-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-[0.16em] text-muted">
          {t("editor.attributesLegend")}
        </legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {MONSTER_ATTRIBUTES.map((attr) => {
            const id = `monster-attr-${attr}`;
            return (
              <label key={attr} htmlFor={id} className={fieldLabelClassName}>
                <span className={fieldCaptionClassName}>
                  {t(`attributes.${attr}`)}
                </span>
                <input
                  id={id}
                  name={attr}
                  type="number"
                  min={-5}
                  max={20}
                  aria-invalid={invalidFieldIds.has(id)}
                  value={values.attributes[attr]}
                  onChange={(event) =>
                    onUpdateAttribute(attr, event.target.value)
                  }
                  className={inputClassName}
                />
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-sm border border-rule p-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-[0.16em] text-muted">
          {t("editor.presenceLegend")}
        </legend>

        <label
          htmlFor="monster-presence-enabled"
          className="flex cursor-pointer items-center gap-3 text-sm text-paper"
        >
          <input
            id="monster-presence-enabled"
            name="presenceEnabled"
            type="checkbox"
            checked={values.presenceEnabled}
            onChange={(event) =>
              onUpdateField("presenceEnabled", event.target.checked)
            }
            className="h-4 w-4 accent-blood-deep"
          />
          <span>{t("editor.presenceEnabled")}</span>
        </label>

        {values.presenceEnabled ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <label
              htmlFor="monster-presence-dt"
              className={fieldLabelClassName}
            >
              <span className={fieldCaptionClassName}>
                {t("editor.presenceDt")}
              </span>
              <input
                id="monster-presence-dt"
                name="presenceDt"
                type="number"
                min={0}
                max={100}
                aria-invalid={invalidFieldIds.has("monster-presence-dt")}
                value={values.presenceDt}
                onChange={(event) =>
                  onUpdateField("presenceDt", event.target.value)
                }
                className={inputClassName}
              />
            </label>

            <label
              htmlFor="monster-presence-damage"
              className={fieldLabelClassName}
            >
              <span className={fieldCaptionClassName}>
                {t("editor.presenceDamage")}
              </span>
              <input
                id="monster-presence-damage"
                name="presenceDamageFormula"
                type="text"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={invalidFieldIds.has("monster-presence-damage")}
                value={values.presenceDamageFormula}
                onChange={(event) =>
                  onUpdateField("presenceDamageFormula", event.target.value)
                }
                className={inputClassName}
              />
            </label>

            <label
              htmlFor="monster-presence-immunity"
              className={fieldLabelClassName}
            >
              <span className={fieldCaptionClassName}>
                {t("editor.presenceImmunityNex")}
              </span>
              <input
                id="monster-presence-immunity"
                name="presenceImmunityNex"
                type="number"
                min={5}
                max={99}
                aria-invalid={invalidFieldIds.has("monster-presence-immunity")}
                value={values.presenceImmunityNex}
                onChange={(event) =>
                  onUpdateField("presenceImmunityNex", event.target.value)
                }
                className={inputClassName}
              />
            </label>
          </div>
        ) : null}
      </fieldset>

      <fieldset className="space-y-2 rounded-sm border border-rule p-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-[0.16em] text-muted">
          {t("editor.enigmaLegend")}
        </legend>
        <label htmlFor="monster-fear-enigma" className={fieldLabelClassName}>
          <span className={fieldCaptionClassName}>
            {t("editor.fearEnigma")}
          </span>
          <textarea
            id="monster-fear-enigma"
            name="fearEnigma"
            aria-describedby="monster-fear-enigma-hint"
            aria-invalid={invalidFieldIds.has("monster-fear-enigma")}
            value={values.fearEnigma}
            onChange={(event) =>
              onUpdateField("fearEnigma", event.target.value)
            }
            className={textareaClassName}
          />
        </label>
        <p id="monster-fear-enigma-hint" className="text-xs text-muted">
          {t("editor.fearEnigmaHint")}
        </p>
      </fieldset>
    </>
  );
}
