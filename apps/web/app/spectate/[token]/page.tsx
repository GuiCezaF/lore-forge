import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getServerApiUrl } from "@/lib/api-url";
import {
  EditorialMasthead,
  LicenseDisclaimerFooter,
  StampBadge,
} from "@/app/components/app-ui";
import { EvidenceBoardShell } from "@/app/components/evidence-board-shell";

type SpectatorCampaign = {
  name: string;
  description: string | null;
  hasCoverImage: boolean;
};

export const metadata: Metadata = {
  title: "Modo Espectador",
  description:
    "Visualização pública somente leitura das informações publicadas de uma campanha no LoreForge.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseSpectatorCampaign(value: unknown): SpectatorCampaign | null {
  if (!isRecord(value)) return null;

  const { name, description, hasCoverImage } = value;
  if (typeof name !== "string") return null;
  if (
    description !== null &&
    description !== undefined &&
    typeof description !== "string"
  ) {
    return null;
  }
  if (typeof hasCoverImage !== "boolean") return null;

  return {
    name,
    description: description ?? null,
    hasCoverImage,
  };
}

async function getCampaign(token: string): Promise<SpectatorCampaign | null> {
  try {
    const response = await fetch(
      `${getServerApiUrl()}/spectator-access/${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    return parseSpectatorCampaign(payload);
  } catch {
    return null;
  }
}

export default async function SpectatePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const campaign = await getCampaign(token);
  if (!campaign) notFound();

  const tLicense = await getTranslations("license");
  const coverUrl = `/api/backend/spectator-access/${encodeURIComponent(token)}/cover`;

  return (
    <EvidenceBoardShell className="min-h-screen">
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-8 sm:py-12">
        <article className="evidence-dossier-surface relative min-w-0 overflow-hidden">
          {campaign.hasCoverImage ? (
            <div className="border-b border-rule/60 bg-[#0d0b0c]">
              <img
                src={coverUrl}
                alt={`Capa da campanha ${campaign.name}`}
                className="aspect-[16/8] w-full object-cover"
              />
            </div>
          ) : null}
          <div className="space-y-5 p-6 sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.24em] text-blood">
                Acesso de espectador
              </p>
              <StampBadge variant="archive" tilted>
                Arquivo público
              </StampBadge>
            </div>
            <EditorialMasthead headingLevel="h1" title={campaign.name} />
            {campaign.description ? (
              <p className="whitespace-pre-wrap text-base leading-7 text-muted">
                {campaign.description}
              </p>
            ) : null}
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
