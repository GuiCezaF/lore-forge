"use client";

import { AlertOctagon, ChevronLeft, ChevronRight } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { cx } from "./app-ui";

export type DossierPageDefinition = {
  id: string;
  number: string;
  label: string;
  errorCount?: number;
};

type TurnDirection = "forward" | "backward";

type TurnAnimationState = {
  key: number;
  direction: TurnDirection;
  folio: string;
};

type DossierBookShellProps = {
  code?: string;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  stampLabel?: string;
  pages: readonly DossierPageDefinition[];
  activePageIndex: number;
  onPageChange: (index: number) => void;
  useTabListRole?: boolean;
  headerActions?: ReactNode;
  summaryPanel?: ReactNode;
  navigationLabels: {
    previous: string;
    next: string;
    pageListLabel?: string;
    errorLabel?: (count: number) => string;
    pageCounter?: (current: string, total: string) => string;
  };
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
  children: ReactNode;
};

const TURN_FALLBACK_TIMEOUT_MS = 620;

function formatPageNumber(value: number): string {
  return String(value).padStart(2, "0");
}

export function DossierBookShell({
  code,
  title,
  subtitle,
  badge,
  stampLabel,
  pages,
  activePageIndex,
  onPageChange,
  useTabListRole = false,
  headerActions,
  summaryPanel,
  navigationLabels,
  primaryAction,
  secondaryActions,
  children,
}: DossierBookShellProps) {
  const safeIndex = Math.max(0, Math.min(activePageIndex, pages.length - 1));
  const totalFormatted = formatPageNumber(pages.length);
  const currentFormatted = formatPageNumber(safeIndex + 1);
  const isFirstPage = safeIndex === 0;
  const isLastPage = safeIndex === pages.length - 1;
  const pagesAhead = Math.min(2, Math.max(0, pages.length - 1 - safeIndex));
  const counterText = navigationLabels.pageCounter
    ? navigationLabels.pageCounter(currentFormatted, totalFormatted)
    : `Pág. ${currentFormatted} / ${totalFormatted}`;

  const [trackedIndex, setTrackedIndex] = useState(safeIndex);
  const [turnSeq, setTurnSeq] = useState(0);
  const [turnState, setTurnState] = useState<TurnAnimationState | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const clearTimerRef = useRef<number | null>(null);

  if (trackedIndex !== safeIndex) {
    const direction: TurnDirection =
      safeIndex > trackedIndex ? "forward" : "backward";
    const fromPage = pages[trackedIndex];
    const nextSeq = turnSeq + 1;
    setTrackedIndex(safeIndex);
    setTurnSeq(nextSeq);
    setTurnState({
      key: nextSeq,
      direction,
      folio: `Folha ${fromPage?.number ?? formatPageNumber(trackedIndex + 1)}`,
    });
  }

  useEffect(() => {
    if (!turnState) return;
    if (clearTimerRef.current) {
      window.clearTimeout(clearTimerRef.current);
    }
    const activeTurnKey = turnState.key;
    clearTimerRef.current = window.setTimeout(() => {
      setTurnState((current) =>
        current?.key === activeTurnKey ? null : current,
      );
      clearTimerRef.current = null;
    }, TURN_FALLBACK_TIMEOUT_MS);
    return () => {
      if (clearTimerRef.current) {
        window.clearTimeout(clearTimerRef.current);
        clearTimerRef.current = null;
      }
    };
  }, [turnState]);

  function clearTurnLeaf(key: number) {
    setTurnState((current) => (current?.key === key ? null : current));
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (!useTabListRole) return;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % pages.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + pages.length) % pages.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = pages.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    onPageChange(nextIndex);
    tabRefs.current[nextIndex]?.focus();
  }

  const sheetEnterClass = turnState
    ? turnState.direction === "forward"
      ? "dossier-sheet--entering-forward"
      : "dossier-sheet--entering-backward"
    : "";

  return (
    <div className="dossier-folder-wrap w-full min-w-0">
      <nav
        aria-label={navigationLabels.pageListLabel ?? "Páginas do dossiê"}
        className="w-full min-w-0"
      >
        <div
          role={useTabListRole ? "tablist" : undefined}
          aria-label={
            useTabListRole
              ? (navigationLabels.pageListLabel ?? "Páginas do dossiê")
              : undefined
          }
          className="dossier-dividers"
        >
          {pages.map((page, index) => {
            const isActive = index === safeIndex;
            const errorCount = page.errorCount ?? 0;
            const errorText =
              errorCount > 0
                ? navigationLabels.errorLabel
                  ? navigationLabels.errorLabel(errorCount)
                  : `${errorCount} erro${errorCount === 1 ? "" : "s"}`
                : null;
            return (
              <button
                key={page.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role={useTabListRole ? "tab" : undefined}
                aria-selected={useTabListRole ? isActive : undefined}
                aria-current={!useTabListRole && isActive ? "step" : undefined}
                tabIndex={useTabListRole ? (isActive ? 0 : -1) : undefined}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                onClick={() => onPageChange(index)}
                className={cx(
                  "dossier-divider",
                  isActive && "dossier-divider--active",
                  errorCount > 0 && "dossier-divider--error",
                )}
              >
                <span className="dossier-divider__index">
                  <span>Pág. {page.number}</span>
                  {errorCount > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-sm bg-[#9d1d2b] px-1.5 py-0.5 text-[10px] font-bold text-white">
                      <AlertOctagon className="h-3 w-3" aria-hidden="true" />
                      <span className="sr-only">{errorText}</span>
                      <span aria-hidden="true">{errorCount}</span>
                    </span>
                  ) : null}
                </span>
                <span className="dossier-divider__label">{page.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="dossier-folder w-full min-w-0">
        <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
          <div
            className={cx(
              "dossier-stage min-w-0",
              summaryPanel ? "lg:col-span-9" : "lg:col-span-12",
            )}
          >
            <div className="dossier-stack" data-pages-ahead={pagesAhead}>
              {turnState ? (
                <>
                  <div
                    key={`leaf-${turnState.key}`}
                    aria-hidden="true"
                    data-turn-direction={turnState.direction}
                    data-turn-folio={turnState.folio}
                    onAnimationEnd={() => clearTurnLeaf(turnState.key)}
                    className={cx(
                      "dossier-turn-leaf",
                      turnState.direction === "forward"
                        ? "dossier-turn-leaf--forward"
                        : "dossier-turn-leaf--backward",
                    )}
                  />
                  <div
                    key={`shadow-${turnState.key}`}
                    aria-hidden="true"
                    className={cx(
                      "dossier-turn-shadow",
                      turnState.direction === "forward"
                        ? "dossier-turn-shadow--forward"
                        : "dossier-turn-shadow--backward",
                    )}
                  />
                </>
              ) : null}

              <section className="dossier-paper min-w-0">
                <div className="dossier-spine" aria-hidden="true">
                  <span className="dossier-ring" />
                  <span className="dossier-ring" />
                  <span className="dossier-ring" />
                </div>

                <div
                  key={`sheet-${pages[safeIndex]?.id ?? safeIndex}`}
                  className={cx("dossier-paper__content", sheetEnterClass)}
                >
                  <span aria-hidden="true" className="evidence-pin-accent" />
                  <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#766758] pb-4 pl-5 sm:pl-6">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#7a1622]">
                        {code ? <span>{code}</span> : null}
                        <span aria-live="polite">{counterText}</span>
                      </div>
                      <h2 className="font-display text-2xl font-bold leading-tight text-[#1f1719] sm:text-3xl">
                        {title}
                      </h2>
                      {subtitle ? (
                        <p className="text-sm text-[#4f4144]">{subtitle}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {stampLabel ? (
                        <span className="dossier-stamp">{stampLabel}</span>
                      ) : null}
                      {badge}
                      {headerActions}
                    </div>
                  </header>

                  <div className="mt-5 min-w-0 space-y-5">{children}</div>

                  <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#9e8f86] pb-3 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isFirstPage}
                        onClick={() => onPageChange(safeIndex - 1)}
                        className="dossier-paper__nav-btn px-4 py-2 text-sm"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        {navigationLabels.previous}
                      </button>
                      {secondaryActions}
                    </div>

                    <span
                      aria-hidden="true"
                      className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#5c4d4f]"
                    >
                      Folha {currentFormatted}/{totalFormatted}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isLastPage ? (
                        <button
                          type="button"
                          onClick={() => onPageChange(safeIndex + 1)}
                          className="evidence-stamp-button min-h-11 px-5 py-2 text-sm"
                        >
                          {navigationLabels.next}
                          <ChevronRight
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        </button>
                      ) : (
                        primaryAction
                      )}
                    </div>
                  </footer>

                  {!isFirstPage ? (
                    <button
                      type="button"
                      onClick={() => onPageChange(safeIndex - 1)}
                      aria-label={`Virar canto para ${navigationLabels.previous.toLowerCase()}`}
                      title={navigationLabels.previous}
                      className="dossier-dogear dossier-dogear--prev"
                    >
                      <span
                        aria-hidden="true"
                        className="dossier-dogear__curl"
                      />
                    </button>
                  ) : null}

                  {!isLastPage ? (
                    <button
                      type="button"
                      onClick={() => onPageChange(safeIndex + 1)}
                      aria-label={`Virar canto para ${navigationLabels.next.toLowerCase()}`}
                      title={navigationLabels.next}
                      className="dossier-dogear dossier-dogear--next"
                    >
                      <span
                        aria-hidden="true"
                        className="dossier-dogear__curl"
                      />
                    </button>
                  ) : null}
                </div>
              </section>
            </div>
          </div>

          {summaryPanel ? (
            <aside className="dossier-summary-card min-w-0 space-y-4 p-4 lg:col-span-3">
              {summaryPanel}
            </aside>
          ) : null}
        </div>
      </div>
    </div>
  );
}
