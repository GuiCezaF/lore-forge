import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Hub da Campanha",
  description:
    "Centro de comando da campanha com convites, personagens, NPCs, pistas, modo espectador e sessão ao vivo.",
};

export default function CampaignHubLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
