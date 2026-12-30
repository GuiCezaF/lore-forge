import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sessão ao Vivo",
  description:
    "Mesa virtual em tempo real com rolagens de dados, estado de campanha, encontros, pistas e quadro compartilhado.",
};

export default function PlaySessionLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
