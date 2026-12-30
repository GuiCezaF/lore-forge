import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getAuthBypassUrl, getGoogleAuthUrl } from "@/lib/public-env";
import { LicenseDisclaimerFooter } from "./components/app-ui";
import { EvidenceBoardShell } from "./components/evidence-board-shell";
import { LandingHero } from "./components/landing-hero";

export const metadata: Metadata = {
  title: {
    absolute: "LoreForge — Mesa Virtual de Ordem Paranormal RPG",
  },
  description:
    "Acesse sua mesa de Ordem Paranormal RPG no LoreForge: fichas validadas, pistas secretas, bestiário e sessões em tempo real.",
};

type HomeProps = {
  searchParams: Promise<{ auth?: string }>;
};

export default async function Home({ searchParams }: HomeProps) {
  const authUrl = getGoogleAuthUrl();
  const bypassUrl = getAuthBypassUrl();
  const isDev = process.env.NODE_ENV !== "production";
  const { auth } = await searchParams;
  const tLicense = await getTranslations("license");

  return (
    <EvidenceBoardShell className="min-h-screen">
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-6 sm:px-10 sm:py-8">
        <LandingHero
          authUrl={authUrl}
          bypassUrl={bypassUrl}
          isDev={isDev}
          authError={auth}
        />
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
