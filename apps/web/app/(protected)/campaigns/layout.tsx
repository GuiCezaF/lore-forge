import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Campanhas",
  description:
    "Gerencie suas campanhas, crie novas investigações e acesse o hub de cada mesa.",
};

export default function CampaignsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
