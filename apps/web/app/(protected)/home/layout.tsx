import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Quadro de Investigação",
  description:
    "Painel inicial com acesso rápido às suas campanhas, fichas de agentes, ameaças e equipamentos.",
};

export default function HomeLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
