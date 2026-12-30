import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Equipamentos",
  description:
    "Catálogo estruturado de armas, proteções, itens gerais, artefatos paranormais e munições.",
};

export default function ItemsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
