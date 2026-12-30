"use client";

import Link from "next/link";
import {
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/app/components/app-ui";
import { EvidenceBoardShell } from "@/app/components/evidence-board-shell";

type RouteErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function RouteError({ reset }: RouteErrorProps) {
  return (
    <EvidenceBoardShell className="min-h-screen">
      <main className="flex w-full flex-1 items-center justify-center px-4 py-12 sm:px-8">
        <section
          role="alert"
          className="evidence-dossier-surface relative w-full max-w-xl px-6 py-10 text-center sm:px-10"
        >
          <span aria-hidden="true" className="evidence-pin-accent" />
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.24em] text-blood">
            Falha na Investigação
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold text-paper">
            Erro inesperado ao carregar
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
            Não foi possível concluir o carregamento desta página. Você pode
            tentar novamente ou retornar ao início.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className={primaryButtonClassName}
            >
              Tentar novamente
            </button>
            <Link href="/" className={secondaryButtonClassName}>
              Voltar ao início
            </Link>
          </div>
        </section>
      </main>
    </EvidenceBoardShell>
  );
}
