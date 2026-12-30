"use client";

import Link from "next/link";

type GlobalErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function GlobalError({ reset }: GlobalErrorProps) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="flex min-h-full flex-col items-center justify-center bg-[#080709] px-4 py-12 text-[#f0e7d5]">
        <section
          role="alert"
          className="w-full max-w-xl rounded-sm border border-[#766758] bg-[#14100e] px-6 py-10 text-center shadow-2xl sm:px-10"
        >
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.24em] text-[#e55c4f]">
            Erro Crítico
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-[#f0e7d5]">
            Falha ao carregar o LoreForge
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#b5a894]">
            Ocorreu um erro inesperado na aplicação. Tente recarregar a página
            ou voltar ao início.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-10 items-center justify-center rounded-sm border border-[#766758] bg-[#8f1d18] px-4 py-2 text-sm font-semibold text-[#f0e7d5] transition hover:bg-[#b91c1c]"
            >
              Tentar novamente
            </button>
            <Link
              href="/"
              className="inline-flex min-h-10 items-center justify-center rounded-sm border border-[#766758] bg-[#1f1915] px-4 py-2 text-sm font-semibold text-[#f0e7d5] transition hover:border-[#eab308]"
            >
              Voltar ao início
            </Link>
          </div>
        </section>
      </body>
    </html>
  );
}
