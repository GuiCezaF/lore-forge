import type { Metadata } from "next";
import { NpcSheetEditor } from "@/app/components/npc-template-editor";

export const metadata: Metadata = {
  title: "Novo NPC",
  description:
    "Crie uma ficha de NPC narrativa ou de ameaça para anexar às suas campanhas.",
};

export default function NewNpcPage() {
  return <NpcSheetEditor />;
}
