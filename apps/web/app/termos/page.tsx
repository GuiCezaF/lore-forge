import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  EditorialMasthead,
  LicenseDisclaimerFooter,
  StampBadge,
  primaryButtonClassName,
} from "@/app/components/app-ui";
import { EvidenceBoardShell } from "@/app/components/evidence-board-shell";

export const metadata: Metadata = {
  title: "Termos de Uso e Cookies",
  description:
    "Termos de Uso, Licença da Comunidade de Ordem Paranormal v1.0 e informações sobre o cookie essencial de sessão do LoreForge.",
};

export default async function TermsPage() {
  const tLicense = await getTranslations("license");

  return (
    <EvidenceBoardShell className="min-h-screen">
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-8 sm:py-12">
        <article className="evidence-dossier-surface relative rounded-sm border border-rule bg-ink p-6 text-paper shadow-2xl shadow-black/60 sm:p-10">
          <span aria-hidden="true" className="evidence-pin-accent" />
          <EditorialMasthead
            headingLevel="h1"
            edition="Arquivo Público · Normas e Privacidade"
            stamp={<StampBadge variant="archive">Documento</StampBadge>}
            title="Termos de Uso e Cookies"
            subtitle="Regras de utilização do LoreForge, licença comunitária de Ordem Paranormal e transparência sobre cookies de sessão."
          />

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted">
            <section className="space-y-2 border-t border-rule/40 pt-5">
              <h2 className="font-display text-lg font-semibold text-paper">
                1. Finalidade e uso privado
              </h2>
              <p>
                O <strong className="text-paper">LoreForge</strong> é uma mesa
                virtual (VTT) não oficial voltada para partidas privadas entre
                amigos de{" "}
                <strong className="text-paper">Ordem Paranormal RPG</strong>. O
                acesso às áreas autenticadas é feito exclusivamente via Google
                OAuth e pode ser restringido pela lista de e-mails autorizados
                configurada pelo administrador da instância.
              </p>
            </section>

            <section className="space-y-2 border-t border-rule/40 pt-5">
              <h2 className="font-display text-lg font-semibold text-paper">
                2. Conteúdo, conduta e disponibilidade
              </h2>
              <p>
                Cada usuário é responsável pelos textos, fichas, nomes e imagens
                enviados às suas campanhas e pistas. O serviço é oferecido no
                estado em que se encontra (&ldquo;como está&rdquo;), sem
                garantia de disponibilidade contínua, reservando-se ao
                administrador o direito de remover conteúdos abusivos ou
                restringir acessos quando necessário.
              </p>
            </section>

            <section className="space-y-2 border-t border-rule/40 pt-5">
              <h2 className="font-display text-lg font-semibold text-paper">
                3. Cookies e autenticação
              </h2>
              <p>
                O LoreForge utiliza{" "}
                <strong className="text-paper">
                  apenas cookies estritamente necessários
                </strong>{" "}
                (<code className="text-paper">HttpOnly</code>) para manter sua
                sessão autenticada e proteger o fluxo de login com o Google
                OAuth. Não utilizamos cookies de publicidade, rastreamento ou
                analytics de terceiros, motivo pelo qual não exibimos banner de
                consentimento para cookies opcionais.
              </p>
            </section>

            <section className="space-y-2 border-t border-rule/40 pt-5">
              <h2 className="font-display text-lg font-semibold text-paper">
                4. Licença da Comunidade de Ordem Paranormal v1.0
              </h2>
              <p>
                {tLicense("unofficial")} {tLicense("community")}{" "}
                {tLicense("rights")}
              </p>
            </section>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-rule/40 pt-6">
            <Link href="/" className={primaryButtonClassName}>
              Voltar ao início
            </Link>
          </div>
        </article>
      </main>
      <LicenseDisclaimerFooter
        unofficialNotice={tLicense("unofficial")}
        licenseNotice={tLicense("community")}
        licenseLinkLabel={tLicense("linkLabel")}
        licenseUrl={tLicense("url")}
        rightsNotice={tLicense("rights")}
      />
    </EvidenceBoardShell>
  );
}
