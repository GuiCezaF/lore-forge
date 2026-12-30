import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ameaças e Bestiário",
  description:
    "Editor estruturado de criaturas e ameaças paranormais com ataques roláveis, habilidades e enigmas de medo.",
};

export default function MonstersLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
