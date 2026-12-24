"use client";

import { useParams } from "next/navigation";
import { NpcRemoteLoader } from "@/app/components/npc-remote-loader";

export default function CampaignNpcEditPage() {
  const { characterId } = useParams<{ characterId: string }>();

  return <NpcRemoteLoader characterId={characterId} mode="campaign" />;
}
