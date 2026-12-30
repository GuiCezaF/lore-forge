"use client";

import { Copy, Edit3, Lock } from "lucide-react";
import { useState } from "react";
import { StampBadge } from "@/app/components/app-ui";
import { DossierBookShell } from "@/app/components/dossier-book-shell";
import type { Item } from "@/app/types/entities";
import {
  type EditableItemScope,
  formatCategoryDelta,
  getCategoryLabel,
  getElementLabel,
  getEquipmentTypeLabel,
  normalizeItemEquipmentData,
} from "./item-form";

type CampaignOption = {
  id: string;
  ownerUserId: string | null;
  name: string;
};

type ItemDossierViewProps = {
  item: Item;
  ownedCampaigns: readonly CampaignOption[];
  isCloning: boolean;
  onClone: (
    itemId: string,
    payload: {
      scope: EditableItemScope;
      campaignId: string | null;
      name?: string;
    },
  ) => Promise<void>;
  onSwitchToEdit?: () => void;
};

export function ItemDossierView({
  item,
  ownedCampaigns,
  isCloning,
  onClone,
  onSwitchToEdit,
}: ItemDossierViewProps) {
  const data = normalizeItemEquipmentData(item.data);
  const isReadOnly = item.scope === "system" || item.locked;
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [cloneScope, setCloneScope] = useState<EditableItemScope>("user");
  const [cloneCampaignId, setCloneCampaignId] = useState("");

  async function handleClone() {
    await onClone(item.id, {
      scope: cloneScope,
      campaignId: cloneScope === "campaign" ? cloneCampaignId || null : null,
    });
  }

  const pages = [
    {
      id: "item-view-identity",
      number: "01",
      label: "Identificação & Classificação",
    },
    {
      id: "item-view-specs",
      number: "02",
      label: "Especificações Técnicas",
    },
    {
      id: "item-view-effects",
      number: "03",
      label: "Efeitos, Notas & Clonar",
    },
  ] as const;

  const summaryPanel = (
    <div className="space-y-3">
      <div className="border-b border-[#5f5349] pb-2">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#7a1622]">
          Resumo do Dossiê
        </p>
        <p className="font-display text-lg font-bold text-[#1f1719]">
          {item.name}
        </p>
      </div>
      <dl className="space-y-2 text-xs text-[#1f1719]">
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Tipo</dt>
          <dd className="font-bold">
            {getEquipmentTypeLabel(data.equipmentType)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Categoria</dt>
          <dd className="font-bold">{getCategoryLabel(data.category)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Espaço</dt>
          <dd className="font-bold">{item.space}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="font-mono uppercase text-[#4f4144]">Efeitos</dt>
          <dd className="font-bold">{data.effects.length}</dd>
        </div>
      </dl>
      {activePageIndex !== 2 ? (
        <button
          type="button"
          onClick={() => setActivePageIndex(2)}
          className="dossier-paper__nav-btn w-full px-3 py-2 text-xs uppercase tracking-[0.08em]"
        >
          Ir para clonar
        </button>
      ) : null}
    </div>
  );

  return (
    <DossierBookShell
      code="Dossiê · Leitura"
      title={item.name}
      subtitle={`${getEquipmentTypeLabel(data.equipmentType)} · ${getCategoryLabel(data.category)} · ${item.space} espaço(s)`}
      stampLabel={isReadOnly ? "Protegido" : "Editável"}
      badge={
        isReadOnly ? (
          <StampBadge variant="classified" icon={<Lock className="h-3 w-3" />}>
            Arquivo Protegido
          </StampBadge>
        ) : null
      }
      headerActions={
        onSwitchToEdit ? (
          <button
            type="button"
            onClick={onSwitchToEdit}
            className="dossier-paper__nav-btn px-3 py-1.5 text-xs uppercase tracking-[0.08em]"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Editar dossiê</span>
          </button>
        ) : null
      }
      pages={pages}
      activePageIndex={activePageIndex}
      onPageChange={setActivePageIndex}
      useTabListRole
      summaryPanel={summaryPanel}
      navigationLabels={{
        previous: "Página anterior",
        next: "Próxima página",
        pageListLabel: "Páginas do dossiê de equipamento",
      }}
    >
      {activePageIndex === 0 ? (
        <div className="space-y-4">
          <dl className="grid min-w-0 break-words gap-3 rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4 text-sm sm:grid-cols-3">
            <div className="min-w-0 break-words">
              <dt className="font-mono text-[10px] font-bold uppercase text-[#4f4144]">
                Tipo
              </dt>
              <dd className="mt-1 font-bold text-[#1f1719]">
                {getEquipmentTypeLabel(data.equipmentType)}
              </dd>
            </div>
            <div className="min-w-0 break-words">
              <dt className="font-mono text-[10px] font-bold uppercase text-[#4f4144]">
                Categoria
              </dt>
              <dd className="mt-1 font-bold text-[#1f1719]">
                {getCategoryLabel(data.category)}
              </dd>
            </div>
            <div className="min-w-0 break-words">
              <dt className="font-mono text-[10px] font-bold uppercase text-[#4f4144]">
                Espaço ocupado
              </dt>
              <dd className="mt-1 font-bold text-[#1f1719]">
                {item.space} espaço(s)
              </dd>
            </div>
          </dl>

          <section className="space-y-1">
            <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#1f1719]">
              Descrição visual e contexto
            </h3>
            <p className="text-sm leading-relaxed text-[#4f4144]">
              {item.description || "Sem descrição registrada."}
            </p>
          </section>
        </div>
      ) : null}

      {activePageIndex === 1 ? (
        <div className="space-y-4">
          {data.weapon ? (
            <section className="space-y-2 rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4">
              <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#1f1719]">
                Especificações de Arma
              </h3>
              <dl className="grid min-w-0 break-words gap-3 text-sm sm:grid-cols-3">
                <div className="min-w-0 break-words">
                  <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                    Dano
                  </dt>
                  <dd className="font-bold">
                    {data.weapon.damageFormula} ({data.weapon.damageType})
                  </dd>
                </div>
                <div className="min-w-0 break-words">
                  <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                    Crítico
                  </dt>
                  <dd className="font-bold">
                    {data.weapon.criticalThreshold} / x
                    {data.weapon.criticalMultiplier}
                  </dd>
                </div>
                <div className="min-w-0 break-words">
                  <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                    Alcance & Empunhadura
                  </dt>
                  <dd className="font-bold">
                    {data.weapon.range} · {data.weapon.grip}
                  </dd>
                </div>
                <div className="min-w-0 break-words">
                  <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                    Proficiência
                  </dt>
                  <dd className="font-bold">{data.weapon.proficiency}</dd>
                </div>
                {data.weapon.secondaryDamageFormula ? (
                  <div className="min-w-0 break-words">
                    <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                      Dano versátil
                    </dt>
                    <dd className="font-bold">
                      {data.weapon.secondaryDamageFormula}
                    </dd>
                  </div>
                ) : null}
                {data.weapon.properties && data.weapon.properties.length > 0 ? (
                  <div className="min-w-0 break-words sm:col-span-3">
                    <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                      Propriedades
                    </dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {data.weapon.properties.map((property, index) => (
                        <span
                          key={`${property}-${index}`}
                          className="rounded-sm border border-[#9e8f86] bg-white/70 px-2 py-0.5 font-mono text-xs text-[#1f1719]"
                        >
                          {property}
                        </span>
                      ))}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </section>
          ) : null}

          {data.protection ? (
            <section className="space-y-2 rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4">
              <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#1f1719]">
                Especificações de Proteção
              </h3>
              <dl className="grid min-w-0 break-words gap-3 text-sm sm:grid-cols-2">
                <div className="min-w-0 break-words">
                  <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                    Defesa
                  </dt>
                  <dd className="font-bold">+{data.protection.defenseBonus}</dd>
                </div>
                <div className="min-w-0 break-words">
                  <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                    Penalidade
                  </dt>
                  <dd className="font-bold">{data.protection.penalty}</dd>
                </div>
              </dl>
              {data.protection.notes ? (
                <p className="text-sm text-[#4f4144]">
                  {data.protection.notes}
                </p>
              ) : null}
            </section>
          ) : null}

          {data.paranormal ? (
            <section className="space-y-2 rounded-sm border border-[#7a1622] bg-[#e6dcd8] p-4">
              <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#7a1622]">
                Propriedades Paranormais
              </h3>
              <dl className="grid min-w-0 break-words gap-3 text-sm sm:grid-cols-3">
                <div className="min-w-0 break-words">
                  <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                    Elemento
                  </dt>
                  <dd className="font-bold">
                    {getElementLabel(data.paranormal.element)}
                  </dd>
                </div>
                <div className="min-w-0 break-words">
                  <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                    Custo
                  </dt>
                  <dd className="font-bold">{data.paranormal.costPe} PE</dd>
                </div>
                <div className="min-w-0 break-words">
                  <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                    Ativação
                  </dt>
                  <dd className="font-bold">
                    {data.paranormal.activation || "—"}
                  </dd>
                </div>
              </dl>
              {data.paranormal.sideEffect ? (
                <p className="text-sm text-[#4f4144]">
                  <strong>Efeito colateral:</strong>{" "}
                  {data.paranormal.sideEffect}
                </p>
              ) : null}
            </section>
          ) : null}

          {data.modification ? (
            <section className="space-y-3 rounded-sm border border-[#7a1622] bg-[#e6dcd8] p-4">
              <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#7a1622]">
                {data.equipmentType === "curse"
                  ? "Ficha de Maldição"
                  : "Ficha de Modificação"}
              </h3>
              <dl className="grid min-w-0 break-words gap-3 text-sm sm:grid-cols-3">
                <div className="min-w-0 break-words">
                  <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                    Delta de categoria
                  </dt>
                  <dd className="font-bold">
                    {formatCategoryDelta(data.modification.categoryDelta)}
                  </dd>
                </div>
                {data.modification.element ? (
                  <div className="min-w-0 break-words">
                    <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                      Elemento
                    </dt>
                    <dd className="font-bold">
                      {getElementLabel(data.modification.element)}
                    </dd>
                  </div>
                ) : null}
                <div className="min-w-0 break-words sm:col-span-3">
                  <dt className="font-mono text-[10px] uppercase text-[#4f4144]">
                    Tipos-alvo
                  </dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {data.modification.targetTypes.length > 0 ? (
                      data.modification.targetTypes.map((target, index) => (
                        <span
                          key={`${target}-${index}`}
                          className="rounded-sm border border-[#9e8f86] bg-white/70 px-2 py-0.5 font-mono text-xs text-[#1f1719]"
                        >
                          {target}
                        </span>
                      ))
                    ) : (
                      <span className="text-[#4f4144]">Nenhum tipo-alvo.</span>
                    )}
                  </dd>
                </div>
              </dl>
              {data.modification.prerequisites.length > 0 ? (
                <div>
                  <h4 className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#4f4144]">
                    Pré-requisitos
                  </h4>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-[#1f1719]">
                    {data.modification.prerequisites.map(
                      (prerequisite, index) => (
                        <li key={`${prerequisite}-${index}`}>{prerequisite}</li>
                      ),
                    )}
                  </ul>
                </div>
              ) : null}
            </section>
          ) : null}

          {!data.weapon &&
          !data.protection &&
          !data.paranormal &&
          !data.modification ? (
            <div className="rounded-sm border border-[#9e8f86] bg-[#e6dcd8] p-4 text-sm text-[#4f4144]">
              Este equipamento não possui ficha técnica de arma, proteção ou
              artefato paranormal. Consulte a página 03 para efeitos especiais e
              notas operacionais.
            </div>
          ) : null}
        </div>
      ) : null}

      {activePageIndex === 2 ? (
        <div className="space-y-5">
          {data.effects.length > 0 ? (
            <section className="space-y-2">
              <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#1f1719]">
                Efeitos & Propriedades
              </h3>
              <ul className="space-y-2">
                {data.effects.map((effect, index) => (
                  <li
                    key={`${effect.name}-${index}`}
                    className="rounded-sm border border-[#9e8f86] bg-white/70 p-3 text-sm"
                  >
                    <p className="font-bold text-[#1f1719]">{effect.name}</p>
                    <p className="text-[#4f4144]">{effect.summary}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="text-sm text-[#4f4144]">
              Nenhum efeito especial registrado.
            </p>
          )}

          {data.notes ? (
            <section className="space-y-1 border-t border-[#9e8f86] pt-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#1f1719]">
                Notas Operacionais
              </h3>
              <p className="whitespace-pre-wrap text-sm text-[#4f4144]">
                {data.notes}
              </p>
            </section>
          ) : null}

          <section className="flex flex-wrap items-end gap-3 border-t-2 border-[#9e8f86] pt-4">
            <label className="grid gap-1 text-xs font-bold uppercase tracking-[0.12em]">
              <span>Destino da cópia</span>
              <select
                value={cloneScope}
                onChange={(event) =>
                  setCloneScope(event.target.value as EditableItemScope)
                }
                className="min-h-10 rounded-sm border border-[#6b5d57] bg-white px-3 text-sm font-normal normal-case text-[#1f1719]"
              >
                <option value="user">Meu acervo pessoal</option>
                {ownedCampaigns.length > 0 ? (
                  <option value="campaign">Campanha própria</option>
                ) : null}
              </select>
            </label>

            {cloneScope === "campaign" ? (
              <label className="grid gap-1 text-xs font-bold uppercase tracking-[0.12em]">
                <span>Campanha</span>
                <select
                  value={cloneCampaignId}
                  onChange={(event) => setCloneCampaignId(event.target.value)}
                  className="min-h-10 rounded-sm border border-[#6b5d57] bg-white px-3 text-sm font-normal normal-case text-[#1f1719]"
                >
                  <option value="">Selecione…</option>
                  {ownedCampaigns.map((campaign) => (
                    <option key={campaign.id} value={campaign.id}>
                      {campaign.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <button
              type="button"
              disabled={
                isCloning || (cloneScope === "campaign" && !cloneCampaignId)
              }
              onClick={() => void handleClone()}
              className="evidence-stamp-button min-h-10 px-4 py-2 text-xs uppercase tracking-[0.1em]"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>{isCloning ? "Clonando…" : "Clonar dossiê"}</span>
            </button>
          </section>
        </div>
      ) : null}
    </DossierBookShell>
  );
}
