import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Nova Ficha de Agente",
  description:
    "Criador guiado de personagem jogador validado pelas regras de Ordem Paranormal RPG 1.3.",
};

export default function NewCharacterLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
