"use client";

import { useTranslations } from "next-intl";
import {
  StampBadge,
  secondaryButtonClassName,
  selectClassName,
} from "@/app/components/app-ui";
import {
  formatCategoryBadge,
  getPatentCategoryOptions,
  type computePatentPreview,
  type summarizePatentInventoryLimits,
} from "@/lib/ordem-patents";
import type { PlayInventory } from "./play-workspace-types";

export function PlaySheetInventorySection({
  characterId,
  inventory,
  patentName,
  patentLimits,
  patentUsage,
  isOverPatentLimit,
  isGm,
  canManageInventory,
  publishedClueIds,
  onUpdateInventoryCategory,
  onOpenClue,
  onPublishClue,
}: {
  characterId: string;
  inventory: PlayInventory;
  patentName: string | null;
  patentLimits: ReturnType<typeof computePatentPreview>;
  patentUsage: ReturnType<typeof summarizePatentInventoryLimits> | null;
  isOverPatentLimit: boolean;
  isGm: boolean;
  canManageInventory: boolean;
  publishedClueIds: string[];
  onUpdateInventoryCategory: (
    characterId: string,
    itemId: string,
    category: number,
  ) => Promise<void>;
  onOpenClue: (input: {
    source: "inventory";
    characterId: string;
    clueId: string;
    fallbackTitle?: string;
  }) => void;
  onPublishClue: (clueId: string) => Promise<void>;
}) {
  const t = useTranslations("playSession");

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
          {t("inventoryTitle")}
        </h4>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[0.68rem] text-muted">
            {t("inventoryLoad", {
              used: inventory.load.used,
              capacity: inventory.load.capacity,
            })}
          </span>
          {isOverPatentLimit ? (
            <StampBadge variant="hazard">Limite excedido</StampBadge>
          ) : null}
        </div>
      </div>
      {patentUsage ? (
        <p className="font-mono text-[0.65rem] uppercase tracking-[0.08em] text-muted">
          Patente{patentName ? ` ${patentName}` : ""}:{" "}
          {getPatentCategoryOptions().map((category, index) => (
            <span key={category}>
              {index > 0 ? " · " : null}
              <span className="text-paper">
                {formatCategoryBadge(category)}{" "}
                {patentUsage.usedByCategory[category]}/
                {patentLimits.limitsByCategory[category]}
              </span>
            </span>
          ))}
        </p>
      ) : null}
      {inventory.items.length === 0 ? (
        <p className="text-xs text-muted">{t("inventoryEmpty")}</p>
      ) : (
        <ul className="space-y-1.5">
          {inventory.items.map((item) => (
            <li
              key={item.id}
              className="border border-rule/70 bg-ink/60 px-2.5 py-1.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-paper">
                  {item.name} ×{item.quantity}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StampBadge variant="classified">
                    {formatCategoryBadge(item.category ?? 0)}
                  </StampBadge>
                  {item.isEquipped ? (
                    <StampBadge variant="classified">
                      {t("equippedLabel")}
                    </StampBadge>
                  ) : null}
                </div>
              </div>
              {canManageInventory ? (
                <label className="mt-1 flex items-center gap-2 text-[0.65rem] text-muted">
                  <span>Categoria</span>
                  <select
                    aria-label={`Categoria de ${item.name}`}
                    className={`${selectClassName} min-h-11 py-1 text-xs`}
                    value={item.category ?? 0}
                    onChange={(event) =>
                      void onUpdateInventoryCategory(
                        characterId,
                        item.id,
                        Number(event.target.value),
                      )
                    }
                  >
                    <option value={0}>Cat. 0</option>
                    {getPatentCategoryOptions().map((category) => (
                      <option key={category} value={category}>
                        {formatCategoryBadge(category)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {item.visibleNotes ? (
                <p className="mt-1 text-muted">{item.visibleNotes}</p>
              ) : null}
              {isGm && item.gmNotes ? (
                <p className="mt-1 border-l-2 border-blood pl-2 text-blood">
                  {t("gmNotes")}: {item.gmNotes}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <h4 className="pt-1 font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
        {t("cluesTitle")}
      </h4>
      {inventory.clues.length === 0 ? (
        <p className="text-xs text-muted">{t("cluesEmpty")}</p>
      ) : (
        <ul className="space-y-1.5">
          {inventory.clues.map((clue) => {
            const title = clue.title || t("clueNamedFallback");
            const isPublished = publishedClueIds.includes(clue.id);
            return (
              <li
                key={clue.id}
                className="space-y-2 border border-rule/70 bg-ink/60 px-2.5 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-paper">{title}</span>
                  <span className="font-mono text-[0.65rem] uppercase text-muted">
                    {clue.kind === "image"
                      ? t("clueKindImage")
                      : t("clueKindText")}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={secondaryButtonClassName}
                    aria-label={t("clueOpen", { title })}
                    onClick={() =>
                      onOpenClue({
                        source: "inventory",
                        characterId,
                        clueId: clue.id,
                        fallbackTitle: title,
                      })
                    }
                  >
                    {t("openClueButton")}
                  </button>
                  {isPublished ? (
                    <span className="inline-flex items-center text-[0.7rem] text-muted">
                      {t("publishedClue")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className={secondaryButtonClassName}
                      onClick={() => {
                        void onPublishClue(clue.id);
                      }}
                    >
                      {t("publishClue")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
