import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Perfil do Agente",
  description:
    "Visualize sua conta, código de convite do LoreForge e preferências da sessão.",
};

export default function ProfileLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
