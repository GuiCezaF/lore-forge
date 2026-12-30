"use client";

import { Plus, Search } from "lucide-react";
import { useState } from "react";
import {
  StampBadge,
  cx,
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  selectClassName,
  surfaceClassName,
} from "@/app/components/app-ui";
import { ListPagination } from "@/app/components/list-pagination";
import type { Item, ItemEquipmentType } from "@/app/types/entities";
import {
  ITEM_EQUIPMENT_TYPE_OPTIONS,
  getCategoryLabel,
  getEquipmentTypeLabel,
  normalizeItemEquipmentData,
} from "./item-form";

export type ItemScopeFilter = "all" | "system" | "user" | "campaign";
export type ItemTypeFilter = "all" | ItemEquipmentType;

type ItemListPanelProps = {
  totalCount: number;
  items: readonly Item[];
  selectedId: string | null;
  scopeFilter: ItemScopeFilter;
  typeFilter: ItemTypeFilter;
  searchQuery: string;
  onScopeChange: (value: ItemScopeFilter) => void;
  onTypeChange: (value: ItemTypeFilter) => void;
  onSearchChange: (value: string) => void;
  onClearFilters: () => void;
  onSelect: (item: Item) => void;
  onCreateNew: () => void;
};

const SCOPE_LABELS: Record<ItemScopeFilter, string> = {
  all: "Todos",
  system: "Sistema",
  user: "Pessoal",
  campaign: "Campanha",
};
const ITEM_PAGE_SIZE = 10;

export function ItemListPanel({
  totalCount,
  items,
  selectedId,
  scopeFilter,
  typeFilter,
  searchQuery,
  onScopeChange,
  onTypeChange,
  onSearchChange,
  onClearFilters,
  onSelect,
  onCreateNew,
}: ItemListPanelProps) {
  const [page, setPage] = useState(1);
  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(items.length / ITEM_PAGE_SIZE)),
  );
  const pageStart = (safePage - 1) * ITEM_PAGE_SIZE;
  const visibleItems = items.slice(pageStart, pageStart + ITEM_PAGE_SIZE);

  function handleScopeChange(value: ItemScopeFilter) {
    setPage(1);
    onScopeChange(value);
  }

  function handleTypeChange(value: ItemTypeFilter) {
    setPage(1);
    onTypeChange(value);
  }

  function handleSearchChange(value: string) {
    setPage(1);
    onSearchChange(value);
  }

  function handleClearFilters() {
    setPage(1);
    onClearFilters();
  }

  return (
    <aside className={`${surfaceClassName} flex flex-col gap-4 p-4`}>
      <div className="flex items-start justify-between gap-2 border-b border-rule pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
            Acervo ({totalCount})
          </p>
          <h2 className="font-display text-xl font-bold text-paper">
            Equipamentos
          </h2>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="evidence-stamp-button min-h-10 shrink-0 px-3 py-1.5 text-xs uppercase tracking-[0.1em]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Novo dossiê</span>
        </button>
      </div>

      <div role="search" className="space-y-3">
        <label htmlFor="item-search" className={fieldLabelClassName}>
          <span className={fieldCaptionClassName}>Buscar</span>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <input
              id="item-search"
              type="search"
              value={searchQuery}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder="Nome ou tipo…"
              className={`${inputClassName} pl-9`}
            />
          </div>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label htmlFor="item-scope-filter" className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>Escopo</span>
            <select
              id="item-scope-filter"
              value={scopeFilter}
              onChange={(event) =>
                handleScopeChange(event.target.value as ItemScopeFilter)
              }
              className={selectClassName}
            >
              {(Object.keys(SCOPE_LABELS) as ItemScopeFilter[]).map((scope) => (
                <option key={scope} value={scope}>
                  {SCOPE_LABELS[scope]}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="item-type-filter" className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>Tipo</span>
            <select
              id="item-type-filter"
              value={typeFilter}
              onChange={(event) =>
                handleTypeChange(event.target.value as ItemTypeFilter)
              }
              className={selectClassName}
            >
              <option value="all">Todos</option>
              {ITEM_EQUIPMENT_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="space-y-3 rounded-sm border border-dashed border-rule p-4 text-xs text-muted">
          <p>Nenhum item corresponde aos filtros.</p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="dossier-paper__nav-btn min-h-11 px-3 text-xs uppercase tracking-[0.08em]"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {visibleItems.map((item) => {
              const data = normalizeItemEquipmentData(item.data);
              const isSelected = selectedId === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => onSelect(item)}
                    className={cx(
                      "w-full rounded-sm border p-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]",
                      isSelected
                        ? "border-[#9d1d2b] bg-[#f2e9e8] text-[#1f1719]"
                        : "border-rule bg-dossier/70 text-paper hover:border-paper",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold leading-snug">
                        {item.name}
                      </span>
                      <span
                        className={cx(
                          "shrink-0 rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase",
                          isSelected
                            ? "border-[#7a1622] text-[#7a1622]"
                            : "border-rule text-muted",
                        )}
                      >
                        {getCategoryLabel(data.category)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.1em]">
                      <span>{getEquipmentTypeLabel(data.equipmentType)}</span>
                      <span>·</span>
                      <span>{SCOPE_LABELS[item.scope]}</span>
                      <span>·</span>
                      <span>{item.space} esp.</span>
                    </div>
                    {item.scope === "system" || item.locked ? (
                      <div className="mt-2">
                        <StampBadge variant="archive">
                          Somente leitura
                        </StampBadge>
                      </div>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
          <ListPagination
            currentPage={safePage}
            totalItems={items.length}
            pageSize={ITEM_PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="itens"
            variant="board"
          />
        </>
      )}
    </aside>
  );
}
