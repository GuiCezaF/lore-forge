import Link from "next/link";
import { LicenseDisclaimerFooter } from "@/app/components/app-ui";
import { EvidenceBoardShell } from "@/app/components/evidence-board-shell";
import ptBRMessages from "../messages/pt-BR.json";

export default function NotFound() {
  const license = ptBRMessages.license;

  return (
    <EvidenceBoardShell className="min-h-screen">
      <main className="flex w-full flex-1 items-center justify-center px-4 py-12 sm:px-8">
        <section className="evidence-dossier-surface relative w-full max-w-2xl px-6 py-10 text-center sm:px-10">
          <span aria-hidden="true" className="evidence-pin-accent" />
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.24em] text-blood">
            Erro 404
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold text-paper sm:text-4xl">
            Página não encontrada
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
            O conteúdo solicitado não está disponível.
          </p>
          <Link
            href="/"
            className="mt-7 inline-flex min-h-10 items-center justify-center rounded-sm border border-rule bg-blood-deep px-4 py-2 text-sm font-semibold text-paper shadow-[2px_2px_0_var(--void)] transition hover:bg-blood-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
          >
            Voltar ao início
          </Link>
        </section>
      </main>
      <LicenseDisclaimerFooter
        className="relative z-10 border-t-[#5b1b25] bg-[#0e0b0d]"
        unofficialNotice={license.unofficial}
        licenseNotice={license.community}
        licenseLinkLabel={license.linkLabel}
        licenseUrl={license.url}
        rightsNotice={license.rights}
      />
    </EvidenceBoardShell>
  );
}
