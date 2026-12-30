import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Editar Ficha",
  description:
    "Edite dados permanentes do personagem em rascunho validado antes de publicar na ficha ativa.",
};

export default function CharacterEditLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
