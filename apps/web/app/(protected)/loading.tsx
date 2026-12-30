export default function ProtectedLoading() {
  return (
    <div className="flex w-full flex-1 items-center justify-center px-4 py-12 sm:px-8">
      <section
        aria-live="polite"
        aria-busy="true"
        className="evidence-dossier-surface relative w-full max-w-md px-6 py-8 text-center sm:px-8"
      >
        <span aria-hidden="true" className="evidence-pin-accent" />
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.24em] text-blood">
          Dossiê em Andamento
        </p>
        <p className="mt-3 font-display text-2xl font-semibold text-paper">
          Carregando registros…
        </p>
        <p className="mt-2 text-sm text-muted">
          Aguarde enquanto os dados da mesa são sincronizados.
        </p>
      </section>
    </div>
  );
}
