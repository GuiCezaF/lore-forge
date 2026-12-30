import { EvidenceBoardShell } from "@/app/components/evidence-board-shell";

export default function Loading() {
  return (
    <EvidenceBoardShell className="min-h-screen">
      <main className="flex w-full flex-1 items-center justify-center px-4 py-12 sm:px-8">
        <section
          aria-live="polite"
          aria-busy="true"
          className="evidence-dossier-surface relative w-full max-w-md px-6 py-8 text-center sm:px-8"
        >
          <span aria-hidden="true" className="evidence-pin-accent" />
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.24em] text-blood">
            Arquivo Reservado
          </p>
          <h1 className="mt-3 font-display text-2xl font-semibold text-paper">
            Carregando dossiê…
          </h1>
          <p className="mt-2 text-sm text-muted">
            Conectando à Membrana e reunindo os registros solicitados.
          </p>
        </section>
      </main>
    </EvidenceBoardShell>
  );
}
