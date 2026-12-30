"use client";

import { useMemo, useState } from "react";
import { StampBadge, primaryButtonClassName } from "@/app/components/app-ui";
import { ListPagination } from "@/app/components/list-pagination";
import {
  RITUAL_BASE_COST_PE,
  RITUAL_CIRCLE_LABELS,
  RULE_OPTION_ELEMENTS,
  getRuleOptionElementLabel,
  inferRitualCircleFromNex,
  type RitualOptionData,
  type RuleOptionElement,
} from "@/lib/rule-option-data";

type RitualDossierEntry = {
  slug: string;
  name: string;
  minNex: number;
  maxRank: number;
  requiredClassSlug: string | null;
  data?: RitualOptionData | null;
};

type ResolvedRitual = {
  circle: 1 | 2 | 3 | 4;
  baseCostPe: 1 | 3 | 6 | 10;
  elements: RuleOptionElement[];
  execution: string;
  range: string;
  target: string;
  duration: string;
  resistance: string;
  description: string;
  discente: string;
  verdadeiro: string;
};

function resolveRitual(ritual: RitualDossierEntry): ResolvedRitual {
  const data = ritual.data;
  const circle = data?.circle ?? inferRitualCircleFromNex(ritual.minNex);
  return {
    circle,
    baseCostPe: data?.baseCostPe ?? RITUAL_BASE_COST_PE[circle],
    elements: data?.elements ?? [],
    execution: data?.execution?.trim() || "—",
    range: data?.range?.trim() || "—",
    target: data?.target?.trim() || "—",
    duration: data?.duration?.trim() || "—",
    resistance: data?.resistance?.trim() || "—",
    description: data?.description?.trim() || "Sem descrição disponível.",
    discente: data?.discente?.trim() || "",
    verdadeiro: data?.verdadeiro?.trim() || "",
  };
}

const RITUAL_PAGE_SIZE = 10;

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function matchesText(
  ritual: RitualDossierEntry,
  resolved: ResolvedRitual,
  query: string,
): boolean {
  if (!query) return true;
  const haystack = normalizeSearch(
    [
      ritual.name,
      resolved.description,
      resolved.execution,
      resolved.range,
      resolved.target,
      resolved.duration,
      resolved.resistance,
      resolved.discente,
      resolved.verdadeiro,
      ...resolved.elements.map((element) => getRuleOptionElementLabel(element)),
    ].join(" "),
  );
  return haystack.includes(query);
}

export function RitualDossierList({
  rituals,
  knownSlugs = [],
  canAdd = false,
  onAdd,
  emptyMessage = "Nenhum ritual encontrado",
}: {
  rituals: RitualDossierEntry[];
  knownSlugs?: readonly string[];
  canAdd?: boolean;
  onAdd?: (slug: string) => void | Promise<void>;
  emptyMessage?: string;
}) {
  const [elementFilter, setElementFilter] = useState<"all" | RuleOptionElement>(
    "all",
  );
  const [circleFilter, setCircleFilter] = useState<"all" | 1 | 2 | 3 | 4>(
    "all",
  );
  const [search, setSearch] = useState("");
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const resolvedEntries = useMemo(
    () =>
      rituals.map((ritual) => ({
        ritual,
        resolved: resolveRitual(ritual),
      })),
    [rituals],
  );

  const normalizedSearch = normalizeSearch(search);
  const hasActiveFilters =
    elementFilter !== "all" ||
    circleFilter !== "all" ||
    normalizedSearch.length > 0;

  const filteredEntries = resolvedEntries.filter(({ ritual, resolved }) => {
    if (elementFilter !== "all" && !resolved.elements.includes(elementFilter)) {
      return false;
    }
    if (circleFilter !== "all" && resolved.circle !== circleFilter) {
      return false;
    }
    return matchesText(ritual, resolved, normalizedSearch);
  });

  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(filteredEntries.length / RITUAL_PAGE_SIZE)),
  );
  const pageStart = (safePage - 1) * RITUAL_PAGE_SIZE;
  const visibleEntries = filteredEntries.slice(
    pageStart,
    pageStart + RITUAL_PAGE_SIZE,
  );

  function clearFilters() {
    setPage(1);
    setElementFilter("all");
    setCircleFilter("all");
    setSearch("");
  }

  async function handleAdd(slug: string) {
    if (!onAdd || pendingSlug) return;
    setPendingSlug(slug);
    try {
      await onAdd(slug);
    } finally {
      setPendingSlug(null);
    }
  }

  return (
    <div className="space-y-3">
      <div
        role="search"
        aria-label="Filtros de rituais"
        className="space-y-2 rounded-sm border border-rule/70 bg-ink/40 p-3"
      >
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="space-y-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              Elemento
            </span>
            <select
              aria-label="Elemento"
              value={elementFilter}
              onChange={(event) => {
                setPage(1);
                setElementFilter(
                  event.target.value as "all" | RuleOptionElement,
                );
              }}
              className="min-h-11 w-full rounded-sm border border-rule bg-dossier px-2 py-1.5 text-xs text-paper outline-none transition focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
            >
              <option value="all">Todos os elementos</option>
              {RULE_OPTION_ELEMENTS.map((element) => (
                <option key={element} value={element}>
                  {getRuleOptionElementLabel(element)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              Círculo
            </span>
            <select
              aria-label="Círculo"
              value={circleFilter}
              onChange={(event) => {
                setPage(1);
                setCircleFilter(
                  event.target.value === "all"
                    ? "all"
                    : (Number(event.target.value) as 1 | 2 | 3 | 4),
                );
              }}
              className="min-h-11 w-full rounded-sm border border-rule bg-dossier px-2 py-1.5 text-xs text-paper outline-none transition focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
            >
              <option value="all">Todos os círculos</option>
              {([1, 2, 3, 4] as const).map((circle) => (
                <option key={circle} value={circle}>
                  {RITUAL_CIRCLE_LABELS[circle]}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              Buscar
            </span>
            <input
              type="search"
              aria-label="Buscar ritual"
              placeholder="Nome ou descrição…"
              value={search}
              onChange={(event) => {
                setPage(1);
                setSearch(event.target.value);
              }}
              className="min-h-11 w-full rounded-sm border border-rule bg-dossier px-3 py-1.5 text-xs text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            role="status"
            aria-live="polite"
            className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted"
          >
            {filteredEntries.length} de {rituals.length} rituais
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex min-h-11 items-center font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-hazard underline-offset-2 transition hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
            >
              Limpar filtros
            </button>
          ) : null}
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <p className="rounded-sm border border-dashed border-rule px-3 py-4 text-center text-sm text-muted">
          {emptyMessage}
        </p>
      ) : (
        <>
          <ul className="space-y-2">
            {visibleEntries.map(({ ritual, resolved }) => {
              const isKnown = knownSlugs.includes(ritual.slug);
              const canAddThis =
                canAdd && !isKnown && typeof onAdd === "function";
              return (
                <li key={ritual.slug}>
                  <details
                    data-ritual-slug={ritual.slug}
                    className="group rounded-sm border border-rule/70 bg-dossier/50 open:bg-dossier/80"
                  >
                    <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-2 px-3 py-2.5 text-sm text-paper motion-safe:transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308] [&::-webkit-details-marker]:hidden">
                      <span className="flex-1 font-semibold text-paper">
                        {ritual.name}
                      </span>
                      {resolved.elements.length > 0 ? (
                        <span className="flex flex-wrap items-center gap-1">
                          {resolved.elements.map((element) => (
                            <span
                              key={element}
                              className="rounded-sm border border-rule bg-ink/70 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-paper"
                            >
                              {getRuleOptionElementLabel(element)}
                            </span>
                          ))}
                        </span>
                      ) : null}
                      <span className="rounded-sm border border-rule px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                        {RITUAL_CIRCLE_LABELS[resolved.circle]}
                      </span>
                      <span className="rounded-sm border border-hazard bg-hazard-deep/40 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-hazard">
                        {resolved.baseCostPe} PE
                      </span>
                      <span
                        aria-hidden="true"
                        className="font-mono text-xs text-muted motion-safe:transition-transform motion-safe:duration-200 group-open:rotate-180"
                      >
                        ▾
                      </span>
                    </summary>
                    <div className="space-y-3 border-t border-rule/60 px-3 py-3 text-xs text-paper">
                      <p className="font-mono text-[11px] leading-relaxed text-muted">
                        Execução: {resolved.execution} · Alcance:{" "}
                        {resolved.range} · Alvo: {resolved.target} · Duração:{" "}
                        {resolved.duration} · Resistência: {resolved.resistance}
                      </p>
                      <p className="flex flex-wrap gap-2 text-[11px] text-muted">
                        {ritual.requiredClassSlug ? (
                          <span className="rounded-sm border border-rule px-1.5 py-0.5">
                            Requer classe: {ritual.requiredClassSlug}
                          </span>
                        ) : null}
                        {ritual.minNex > 0 ? (
                          <span className="rounded-sm border border-rule px-1.5 py-0.5">
                            NEX mínimo: {ritual.minNex}%
                          </span>
                        ) : null}
                      </p>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-paper">
                        {resolved.description}
                      </p>
                      {resolved.discente ? (
                        <div className="border-l-2 border-hazard bg-hazard-deep/20 px-3 py-2">
                          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-hazard">
                            Discente
                          </p>
                          <p className="mt-1 whitespace-pre-wrap leading-relaxed text-paper">
                            {resolved.discente}
                          </p>
                        </div>
                      ) : null}
                      {resolved.verdadeiro ? (
                        <div className="border-l-2 border-blood bg-blood/10 px-3 py-2">
                          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
                            Verdadeiro
                          </p>
                          <p className="mt-1 whitespace-pre-wrap leading-relaxed text-paper">
                            {resolved.verdadeiro}
                          </p>
                        </div>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-2">
                        {isKnown ? (
                          <StampBadge variant="classified">
                            Conhecido
                          </StampBadge>
                        ) : null}
                        {canAddThis ? (
                          <button
                            type="button"
                            disabled={pendingSlug !== null}
                            aria-label={`Adicionar ritual: ${ritual.name}`}
                            onClick={() => void handleAdd(ritual.slug)}
                            className={primaryButtonClassName}
                          >
                            Adicionar ritual
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
          <ListPagination
            currentPage={safePage}
            totalItems={filteredEntries.length}
            pageSize={RITUAL_PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="rituais"
            variant="board"
          />
        </>
      )}
    </div>
  );
}
