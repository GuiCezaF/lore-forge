"use client";

import { useEffect, useState } from "react";
import { NpcRemoteLoader } from "@/app/components/npc-remote-loader";

export default function NpcTemplatePage({
  params,
}: {
  params: Promise<{ templateId: string }>;
}) {
  const [templateId, setTemplateId] = useState("");

  useEffect(() => {
    let isCancelled = false;
    void params.then(({ templateId: resolvedId }) => {
      if (!isCancelled) {
        setTemplateId(resolvedId);
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [params]);

  return <NpcRemoteLoader characterId={templateId} mode="template" />;
}
