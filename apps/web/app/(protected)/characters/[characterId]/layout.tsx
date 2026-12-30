import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dossiê do Personagem",
  description:
    "Ficha completa do agente com atributos, perícias, poderes, rituais e inventário de campanha.",
};

export default function CharacterDetailLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
