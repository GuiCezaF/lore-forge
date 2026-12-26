"use client";

import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CrudPanel } from "@/app/components/crud-panel";
import type { Item } from "@/app/types/entities";
import { getBrowserApiUrl } from "@/lib/api-url";

type CampaignOption = {
  id: string;
  name: string;
};

export default function ItemsPage() {
  const apiUrl = getBrowserApiUrl();
  const [campaignOptions, setCampaignOptions] = useState<CampaignOption[]>([]);

  useEffect(() => {
    void (async () => {
      const response = await fetch(`${apiUrl}/campaigns`, {
        credentials: "include",
      });
      const data = await response.json();
      setCampaignOptions(Array.isArray(data) ? data : []);
    })();
  }, [apiUrl]);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6 py-4">
      <Link
        href="/home"
        className="inline-flex min-h-8 items-center gap-1 font-mono text-xs uppercase tracking-[0.16em] text-muted transition hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
      >
        <ArrowLeft className="h-3 w-3" />
        Voltar
      </Link>

      <CrudPanel<Item>
        title="Itens"
        description="Itens comuns e cópias privadas. Pistas são gerenciadas dentro de cada campanha."
        endpoint="/items"
        filterItems={(item) => item.kind === "item"}
        emptyValues={{
          scope: "user",
          kind: "item",
          campaignId: "",
          name: "",
          space: "0",
          description: "",
          data: "{}",
          imageAssetId: "",
        }}
        fields={[
          {
            name: "scope",
            label: "Escopo",
            type: "select",
            options: [
              { label: "Usuário", value: "user" },
              { label: "Campanha", value: "campaign" },
            ],
          },
          {
            name: "campaignId",
            label: "Campanha",
            type: "select",
            visible: (values) => values.scope === "campaign",
            options: campaignOptions.map((campaign) => ({
              label: campaign.name,
              value: campaign.id,
            })),
          },
          { name: "name", label: "Nome" },
          {
            name: "space",
            label: "Espaço",
            type: "number",
            min: 0,
            max: 9999,
            step: 1,
          },
          { name: "description", label: "Descrição", type: "textarea" },
          {
            name: "data",
            label: "Dados do item (JSON)",
            type: "json",
            placeholder: '{"raridade":"comum"}',
          },
          { name: "imageAssetId", label: "ID do recurso de imagem" },
        ]}
        itemLabel={(item) => item.name}
        itemMeta={(item) => `${item.kind} · ${item.scope}`}
        itemSubline={(item) => item.description || "Sem descrição"}
        cloneEndpoint={() => null}
        buildPayload={(values) => ({
          scope: values.scope || "user",
          kind: "item",
          campaignId:
            values.scope === "campaign" ? values.campaignId || null : null,
          name: values.name,
          space: Number(values.space),
          description: values.description,
          data: values.data ? JSON.parse(values.data) : {},
          imageAssetId: values.imageAssetId || null,
        })}
        mapItemToForm={(item) => ({
          scope: item.scope ?? "user",
          kind: "item",
          campaignId: item.campaignId ?? "",
          name: item.name ?? "",
          space: String(item.space ?? 0),
          description: item.description ?? "",
          data: JSON.stringify(item.data ?? {}, null, 2),
          imageAssetId: item.imageAssetId ?? "",
        })}
      />
    </div>
  );
}
