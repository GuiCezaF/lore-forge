import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Editar NPC",
  description:
    "Atualize atributos, ataques, perícias e anotações do NPC.",
};

export default function NpcEditLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
