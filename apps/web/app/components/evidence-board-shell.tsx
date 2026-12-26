import type { ReactNode } from "react";

type EvidenceBoardShellProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Shared AD-007 investigation board frame for public pages and protected
 * routes that are not the full-bleed EvidenceDesk home or Play workspace.
 */
export function EvidenceBoardShell({
  children,
  className,
}: EvidenceBoardShellProps) {
  const shellClassName = [
    "evidence-board-shell relative flex w-full min-w-0 flex-col overflow-x-hidden bg-[#040405] p-2 sm:p-4",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={shellClassName}>
      <div className="evidence-board-shell__frame evidence-board-surface relative flex w-full min-w-0 flex-1 flex-col overflow-hidden border-[10px] border-[#1d1718] bg-[#080709]">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1.5 top-1.5 z-20 h-4 w-4 border-l-2 border-t-2 border-[#4d4244]/70"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-1.5 top-1.5 z-20 h-4 w-4 border-r-2 border-t-2 border-[#4d4244]/70"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 left-1.5 z-20 h-4 w-4 border-b-2 border-l-2 border-[#4d4244]/70"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 right-1.5 z-20 h-4 w-4 border-b-2 border-r-2 border-[#4d4244]/70"
        />

        <div
          aria-hidden="true"
          className="evidence-board-lamp pointer-events-none absolute -inset-12 z-0"
        />
        <div
          aria-hidden="true"
          className="evidence-shell-glow pointer-events-none absolute inset-0 z-0"
        />

        <div className="relative z-10 flex min-w-0 flex-1 flex-col">
          {children}
        </div>
      </div>
    </div>
  );
}
