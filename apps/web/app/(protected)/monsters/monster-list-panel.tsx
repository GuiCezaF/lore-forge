"use client";

import { Lock, Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  PageSection,
  StampBadge,
  TabButton,
  cx,
  inputClassName,
  primaryButtonClassName,
} from "@/app/components/app-ui";
import { ListPagination } from "@/app/components/list-pagination";
import type { EntityScope, Monster } from "@/app/types/entities";
import { normalizeMonsterThreatData } from "./monster-form";

export type MonsterScopeFilter = "all" | EntityScope;

type MonsterListPanelProps = {
  totalCount: number;
  monsters: readonly Monster[];
  selectedId: string | null;
  scopeFilter: MonsterScopeFilter;
  searchQuery: string;
  onScopeChange: (scope: MonsterScopeFilter) => void;
  onSearchChange: (value: string) => void;
  onSelect: (monster: Monster) => void;
  onCreateNew: () => void;
};

const SCOPE_OPTIONS: readonly MonsterScopeFilter[] = [
  "all",
  "system",
  "user",
  "campaign",
];
const MONSTER_PAGE_SIZE = 10;

function getScopeStampVariant(scope: EntityScope) {
  if (scope === "system") return "archive" as const;
  if (scope === "campaign") return "hazard" as const;
  return "classified" as const;
}

export function MonsterListPanel({
  totalCount,
  monsters,
  selectedId,
  scopeFilter,
  searchQuery,
  onScopeChange,
  onSearchChange,
  onSelect,
  onCreateNew,
}: MonsterListPanelProps) {
  const t = useTranslations("monsters");
  const [page, setPage] = useState(1);
  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(monsters.length / MONSTER_PAGE_SIZE)),
  );
  const pageStart = (safePage - 1) * MONSTER_PAGE_SIZE;
  const visibleMonsters = monsters.slice(
    pageStart,
    pageStart + MONSTER_PAGE_SIZE,
  );

  function handleScopeChange(scope: MonsterScopeFilter) {
    setPage(1);
    onScopeChange(scope);
  }

  function handleSearchChange(value: string) {
    setPage(1);
    onSearchChange(value);
  }

  return (
    <PageSection
      title={t("listTitle")}
      description={t("listDescription", { count: monsters.length })}
      actions={
        <button
          type="button"
          onClick={onCreateNew}
          className={primaryButtonClassName}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("newMonster")}
        </button>
      }
    >
      <div className="space-y-4 p-4 sm:p-5">
        <div role="search" className="space-y-3">
          <div className="relative">
            <label htmlFor="monsters-search" className="visually-hidden">
              {t("searchLabel")}
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <input
              id="monsters-search"
              type="search"
              value={searchQuery}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder={t("searchPlaceholder")}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className={cx(inputClassName, "pl-9")}
            />
          </div>

          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t("scopes.all")}
          >
            {SCOPE_OPTIONS.map((scope) => (
              <TabButton
                key={scope}
                active={scopeFilter === scope}
                onClick={() => handleScopeChange(scope)}
              >
                {t(`scopes.${scope}`)}
              </TabButton>
            ))}
          </div>
        </div>

        {totalCount === 0 ? (
          <div className="rounded-sm border border-dashed border-rule bg-dossier px-4 py-8 text-center text-sm text-muted">
            {t("empty")}
          </div>
        ) : monsters.length === 0 ? (
          <div className="rounded-sm border border-dashed border-rule bg-dossier px-4 py-8 text-center text-sm text-muted">
            {t("emptyFiltered")}
          </div>
        ) : (
          <>
            <ul className="space-y-2">
              {visibleMonsters.map((monster) => {
                const threat = normalizeMonsterThreatData(monster.data);
                const isSelected = monster.id === selectedId;
                const isLocked = monster.scope === "system" || monster.locked;

                return (
                  <li key={monster.id}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelect(monster)}
                      className={cx(
                        "w-full rounded-sm border p-3 text-left transition",
                        isSelected
                          ? "border-hazard bg-dossier text-paper"
                          : "border-rule bg-ink text-paper hover:border-paper hover:bg-dossier",
                      )}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <span className="font-display text-lg font-semibold leading-tight text-paper">
                          {monster.name}
                        </span>
                        <StampBadge variant="danger">
                          {t("vdLabel", { value: threat.vd })}
                        </StampBadge>
                      </div>

                      <p className="mt-1 text-xs text-muted">
                        {threat.creatureType} ·{" "}
                        {t(`elements.${threat.element}`)}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <StampBadge
                          variant={getScopeStampVariant(monster.scope)}
                        >
                          {t(`scopes.${monster.scope}`)}
                        </StampBadge>
                        {isLocked ? (
                          <StampBadge
                            variant="archive"
                            icon={
                              <Lock className="h-3 w-3" aria-hidden="true" />
                            }
                          >
                            {t("lockedBadge")}
                          </StampBadge>
                        ) : null}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
            <ListPagination
              currentPage={safePage}
              totalItems={monsters.length}
              pageSize={MONSTER_PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="monstros"
              variant="board"
            />
          </>
        )}
      </div>
    </PageSection>
  );
}
