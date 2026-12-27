"use client";

import type { useTranslations } from "next-intl";
import { PortraitFrame3x4 } from "@/app/components/portrait-frame-3x4";
import type { CharacterAttributes } from "@/lib/character-creation";

type DerivedPreview = {
  maxHp: number | null;
  maxSan: number | null;
  maxEp: number | null;
  defense: number | null;
  movement: number | null;
  carryCapacity: number | null;
} | null;

type CharacterCreationSummaryProps = {
  preview: string | null;
  name: string;
  originName: string;
  classNameLabel: string;
  pathName: string;
  nex: number;
  attributes: CharacterAttributes;
  derived: DerivedPreview;
  skillCount: number;
  powerCount: number;
  onUpload?: (file: File) => void | Promise<void>;
  onRemove?: () => void | Promise<void>;
  t: ReturnType<typeof useTranslations>;
};

const shortAttributeLabels: ReadonlyArray<
  readonly [keyof CharacterAttributes, string]
> = [
  ["agility", "AGI"],
  ["strength", "FOR"],
  ["intellect", "INT"],
  ["presence", "PRE"],
  ["vigor", "VIG"],
];

export function CharacterCreationSummary({
  preview,
  name,
  originName,
  classNameLabel,
  pathName,
  nex,
  attributes,
  derived,
  skillCount,
  powerCount,
  onUpload,
  onRemove,
  t,
}: CharacterCreationSummaryProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col items-center gap-2 border-b border-[#5f5349] pb-3 text-center">
        <PortraitFrame3x4
          src={preview}
          alt={t("portrait")}
          size="sm"
          editable={Boolean(onUpload)}
          uploadLabel={t("uploadPortrait")}
          changeLabel={t("changePortrait")}
          removeLabel={t("removePortrait")}
          emptyLabel="Foto 3×4"
          onUpload={onUpload}
          onRemove={onRemove}
        />
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#7a1622]">
          {t("pc")}
        </p>
        <p className="font-display text-lg font-bold leading-tight text-[#1f1719]">
          {name.trim() || t("unnamed")}
        </p>
        <p className="text-xs text-[#4f4144]">
          {classNameLabel} · {t("nexValue", { value: nex })}
        </p>
        <p className="text-[11px] text-[#5c4f4c]">
          {originName}
          {pathName ? ` · ${pathName}` : ""}
        </p>
      </div>

      <div>
        <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#4f4144]">
          {t("attributes")}
        </p>
        <div className="grid grid-cols-5 gap-1 text-center">
          {shortAttributeLabels.map(([key, label]) => (
            <div
              key={key}
              className="rounded-sm border border-[#9e8f86] bg-[#f8f4ef] px-1 py-1.5"
            >
              <span className="block font-mono text-[9px] font-bold text-[#5c4f4c]">
                {label}
              </span>
              <span className="font-mono text-xs font-bold text-[#1f1719]">
                {attributes[key]}
              </span>
            </div>
          ))}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-1.5 border-t border-[#8a786d] pt-2 text-xs text-[#1f1719]">
        <SummaryStat label="PV" value={derived?.maxHp} />
        <SummaryStat label="SAN" value={derived?.maxSan} />
        <SummaryStat label="PE" value={derived?.maxEp} />
        <SummaryStat label="DEF" value={derived?.defense} />
        <SummaryStat label="DESL" value={derived?.movement} />
        <SummaryStat label="CARGA" value={derived?.carryCapacity} />
      </dl>

      <div className="flex justify-between gap-2 border-t border-[#8a786d] pt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#4f4144]">
        <span>
          {t("skills")}:{" "}
          <strong className="text-[#1f1719]">{skillCount}</strong>
        </span>
        <span>
          {t("powers")}:{" "}
          <strong className="text-[#1f1719]">{powerCount}</strong>
        </span>
      </div>
    </div>
  );
}

function SummaryStat({
  label,
  value,
}: {
  label: string;
  value: number | null | undefined;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-sm border border-[#9e8f86] bg-[#f8f4ef] px-2 py-1">
      <dt className="font-mono text-[10px] font-bold uppercase text-[#4f4144]">
        {label}
      </dt>
      <dd className="font-mono font-bold text-[#1f1719]">{value ?? "—"}</dd>
    </div>
  );
}
