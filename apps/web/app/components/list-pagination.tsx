"use client";

import { cx } from "@/app/components/app-ui";

type ListPaginationVariant = "board" | "paper";
type PageEntry = number | "ellipsis";

type ListPaginationProps = {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  itemLabel: string;
  variant?: ListPaginationVariant;
};

const MAX_FULL_PAGES = 7;
const ELLIPSIS = "…";
const BUTTON_CLASS_NAME =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border px-3 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308] disabled:cursor-not-allowed disabled:opacity-40";

const VARIANT_CLASSES: Record<
  ListPaginationVariant,
  { container: string; button: string; activeButton: string; ellipsis: string }
> = {
  board: {
    container: "border-[#3a2f30] bg-[#080709] text-[#f2e9e8]",
    button:
      "border-[#5f5349] bg-[#080709] text-[#f2e9e8] hover:border-[#f2e9e8] disabled:hover:border-[#5f5349]",
    activeButton: "border-[#9d1d2b] bg-[#9d1d2b] text-[#f2e9e8]",
    ellipsis: "text-[#f2e9e8]",
  },
  paper: {
    container: "border-[#9e8f86] bg-[#c7bcb5] text-[#1f1719]",
    button:
      "border-[#6b5d57] bg-[#c7bcb5] text-[#1f1719] hover:border-[#9d1d2b] disabled:hover:border-[#6b5d57]",
    activeButton: "border-[#9d1d2b] bg-[#9d1d2b] text-[#f2e9e8]",
    ellipsis: "text-[#1f1719]",
  },
};

function getPageEntries(currentPage: number, totalPages: number): PageEntry[] {
  if (totalPages <= MAX_FULL_PAGES) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const visiblePages = new Set<number>([1, totalPages]);
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);
  for (let page = windowStart; page <= windowEnd; page += 1) {
    visiblePages.add(page);
  }
  if (currentPage <= 3) {
    visiblePages.add(2);
    visiblePages.add(3);
  }
  if (currentPage >= totalPages - 2) {
    visiblePages.add(totalPages - 2);
    visiblePages.add(totalPages - 1);
  }

  const sortedPages = [...visiblePages].sort((left, right) => left - right);
  const entries: PageEntry[] = [];
  sortedPages.forEach((page, index) => {
    const previousPage = sortedPages[index - 1];
    if (previousPage !== undefined && page - previousPage > 1) {
      entries.push("ellipsis");
    }
    entries.push(page);
  });
  return entries;
}

export function ListPagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel,
  variant = "board",
}: ListPaginationProps) {
  if (totalItems <= pageSize) return null;

  const safePageSize = Math.max(1, Math.trunc(pageSize));
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const parsedPage = Math.trunc(currentPage);
  const safePage = Number.isFinite(parsedPage)
    ? Math.min(totalPages, Math.max(1, parsedPage))
    : 1;
  const firstItem = (safePage - 1) * safePageSize + 1;
  const lastItem = Math.min(totalItems, safePage * safePageSize);
  const styles = VARIANT_CLASSES[variant];

  return (
    <nav
      aria-label="Paginação"
      className={cx(
        "flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-sm border p-3 font-mono text-[11px]",
        styles.container,
      )}
    >
      <p className="min-w-0 break-words tracking-[0.04em]" aria-live="polite">
        {`Mostrando ${firstItem}–${lastItem} de ${totalItems} ${itemLabel}`}
      </p>
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className={cx(BUTTON_CLASS_NAME, styles.button)}
        >
          Anterior
        </button>
        {getPageEntries(safePage, totalPages).map((entry, index) =>
          entry === "ellipsis" ? (
            <span
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className={cx("px-1", styles.ellipsis)}
            >
              {ELLIPSIS}
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              aria-current={entry === safePage ? "page" : undefined}
              onClick={() => onPageChange(entry)}
              className={cx(
                BUTTON_CLASS_NAME,
                entry === safePage ? styles.activeButton : styles.button,
              )}
            >
              {entry}
            </button>
          ),
        )}
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className={cx(BUTTON_CLASS_NAME, styles.button)}
        >
          Próxima
        </button>
      </div>
    </nav>
  );
}
