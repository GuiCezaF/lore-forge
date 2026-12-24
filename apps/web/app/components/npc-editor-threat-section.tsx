"use client";

import { useTranslations } from "next-intl";
import {
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  selectClassName,
  textareaClassName,
} from "@/app/components/app-ui";
import { NpcEditorThreatLists } from "./npc-editor-threat-lists";
import {
  NPC_ATTRIBUTE_KEYS,
  NPC_SIZE_OPTIONS,
  NPC_STAT_NUMBER_KEYS,
  type NpcEditorValues,
  type NpcSize,
  type NpcStatBlockValues,
} from "./npc-editor-types";

type NpcEditorThreatSectionProps = {
  values: NpcEditorValues;
  onUpdateAttribute: (
    key: (typeof NPC_ATTRIBUTE_KEYS)[number],
    value: number,
  ) => void;
  onUpdateStatBlock: (
    updater: (current: NpcStatBlockValues) => NpcStatBlockValues,
  ) => void;
};

export function NpcEditorThreatSection({
  values,
  onUpdateAttribute,
  onUpdateStatBlock,
}: NpcEditorThreatSectionProps) {
  const t = useTranslations("npc");
  const statBlock = values.npcStatBlock;

  return (
    <div className="space-y-6 border-t border-rule pt-6">
      <section className="space-y-3">
        <h3 className="font-display text-lg font-semibold text-paper">
          {t("threatAttributes")}
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {NPC_ATTRIBUTE_KEYS.map((field) => (
            <label key={field} className={fieldLabelClassName}>
              <span className={fieldCaptionClassName}>
                {t(`field.${field}`)}
              </span>
              <input
                type="number"
                value={values[field]}
                onChange={(event) =>
                  onUpdateAttribute(field, Number(event.target.value))
                }
                className={inputClassName}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="font-display text-lg font-semibold text-paper">
          {t("combatStats")}
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {NPC_STAT_NUMBER_KEYS.map((field) => (
            <label key={field} className={fieldLabelClassName}>
              <span className={fieldCaptionClassName}>
                {t(`field.${field}`)}
              </span>
              <input
                type="number"
                min={0}
                step={1}
                value={statBlock[field]}
                onChange={(event) =>
                  onUpdateStatBlock((current) => ({
                    ...current,
                    [field]: Number(event.target.value),
                  }))
                }
                className={inputClassName}
              />
            </label>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>{t("field.size")}</span>
            <select
              value={statBlock.size}
              onChange={(event) =>
                onUpdateStatBlock((current) => ({
                  ...current,
                  size: event.target.value as NpcSize,
                }))
              }
              className={selectClassName}
            >
              {NPC_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {t(`sizes.${size}`)}
                </option>
              ))}
            </select>
          </label>
          <label className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>{t("field.senses")}</span>
            <input
              type="text"
              value={statBlock.senses}
              onChange={(event) =>
                onUpdateStatBlock((current) => ({
                  ...current,
                  senses: event.target.value,
                }))
              }
              className={inputClassName}
            />
          </label>
          <label className={`${fieldLabelClassName} sm:col-span-2`}>
            <span className={fieldCaptionClassName}>{t("field.notes")}</span>
            <textarea
              value={statBlock.notes}
              onChange={(event) =>
                onUpdateStatBlock((current) => ({
                  ...current,
                  notes: event.target.value,
                }))
              }
              className={textareaClassName}
            />
          </label>
        </div>
      </section>

      <NpcEditorThreatLists
        statBlock={statBlock}
        onUpdateStatBlock={onUpdateStatBlock}
      />
    </div>
  );
}
