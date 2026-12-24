"use client";

import { useTranslations } from "next-intl";
import {
  HazardBanner,
  secondaryButtonClassName,
} from "@/app/components/app-ui";
import type { CharacterTabKey, Conflict } from "./character-sheet-types";

const BUILD_CONFLICT_FIELDS = new Set(["skills", "powers", "selections"]);

const LOCALIZED_CONFLICT_FIELDS = new Set([
  "name",
  "nex",
  "origin",
  "characterClass",
  "path",
  "attributes",
  "agility",
  "strength",
  "intellect",
  "presence",
  "vigor",
  "skills",
  "powers",
  "selections",
]);

function groupConflictsByField(
  conflicts: Conflict[],
): Array<[string, Conflict[]]> {
  const grouped = new Map<string, Conflict[]>();
  for (const conflict of conflicts) {
    const existing = grouped.get(conflict.field);
    if (existing) {
      existing.push(conflict);
    } else {
      grouped.set(conflict.field, [conflict]);
    }
  }
  return Array.from(grouped.entries());
}

export function ConflictList({
  conflicts,
  onJumpToTab,
}: {
  conflicts: Conflict[];
  onJumpToTab: (tab: CharacterTabKey) => void;
}) {
  const t = useTranslations("characters");
  const groups = groupConflictsByField(conflicts);

  return (
    <HazardBanner tone="error" role="alert" title={t("conflictTitle")}>
      <div className="mt-2 space-y-3">
        {groups.map(([field, fieldConflicts]) => {
          const isBuildField = BUILD_CONFLICT_FIELDS.has(field);
          const targetTab: CharacterTabKey = isBuildField ? "build" : "sheet";
          const label = LOCALIZED_CONFLICT_FIELDS.has(field)
            ? t(`conflictFields.${field}`)
            : field;

          return (
            <div
              key={field}
              className="rounded-sm border border-rule/60 bg-dossier/60 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-paper">{label}</h3>
                <button
                  type="button"
                  onClick={() => onJumpToTab(targetTab)}
                  className={secondaryButtonClassName}
                >
                  {isBuildField ? t("goToBuild") : t("goToSheet")}
                </button>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-paper">
                {fieldConflicts.map((conflict) => (
                  <li key={`${conflict.code}-${conflict.optionId ?? ""}`}>
                    {conflict.message}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </HazardBanner>
  );
}
