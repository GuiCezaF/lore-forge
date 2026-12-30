import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Fichas de Agentes",
  description:
    "Consulte, crie e organize suas fichas permanentes de personagens e NPCs no LoreForge.",
};

export default function CharactersLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
