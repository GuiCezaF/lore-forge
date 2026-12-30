import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Biblioteca de NPCs",
  description:
    "Gerencie suas fichas de NPC narrativas e de ameaça para anexar às campanhas.",
};

export default function NpcsLibraryLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
