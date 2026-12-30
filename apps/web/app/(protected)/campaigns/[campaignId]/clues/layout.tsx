import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pistas da Campanha",
  description:
    "Prepare pistas de texto ou imagem, gerencie custódia e publique evidências no quadro da campanha.",
};

export default function CampaignCluesLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
