"use client";

import { type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { StampBadge } from "@/app/components/app-ui";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import {
  computePatentPreview,
  formatCategoryBadge,
  getPatentCategoryOptions,
  summarizePatentInventoryLimits,
  type Patent,
  type PatentLimitsSummary,
} from "@/lib/ordem-patents";

type InventoryItem = {
  id: string;
  name: string;
  quantity: number;
  spacePerUnit: number;
  totalSpace: number;
  isEquipped: boolean;
  category?: number;
  visibleNotes: string | null;
  gmNotes?: string | null;
};

export type CampaignInventory = {
  load: {
    capacity: number;
    used: number;
    excess: number;
    isOverloaded: boolean;
  };
  patent?: PatentLimitsSummary;
  items: InventoryItem[];
  clues: {
    id: string;
    title: string;
    style: string;
    totalSpace: 0;
    updatedAt: string;
  }[];
};

function getItemCategory(item: InventoryItem): number {
  const category = item.category ?? 0;
  return Number.isInteger(category) && category >= 0 && category <= 4
    ? category
    : 0;
}

const CATEGORY_SELECT_CLASS =
  "min-h-11 rounded-sm border border-[#8a786d] bg-white px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#1f1719] outline-none transition focus:border-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]";

type CatalogItem = {
  id: string;
  name: string;
  kind: "item" | "document";
  space: number;
};

export function CampaignInventoryPanel({
  characterId,
  inventory,
  patent,
  canManage,
  canEditGmNotes = false,
  isHistorical,
  onChanged,
}: {
  characterId: string;
  inventory: CampaignInventory;
  patent?: Patent | null;
  canManage: boolean;
  canEditGmNotes?: boolean;
  isHistorical: boolean;
  onChanged: () => Promise<void>;
}) {
  const apiUrl = getBrowserApiUrl();
  const patentLimits = patent ?? computePatentPreview(0, null);
  const derivedLimits = summarizePatentInventoryLimits(
    patentLimits,
    inventory.items.map((item) => ({
      category: getItemCategory(item),
      quantity: item.quantity,
    })),
  );
  const patentUsage = inventory.patent ?? derivedLimits;
  const isOverPatentLimit =
    inventory.patent?.isOverPatentLimit ?? derivedLimits.isOverPatentLimit;
  const [mode, setMode] = useState<"catalog" | "custom">("catalog");
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [form, setForm] = useState({
    sourceItemId: "",
    name: "",
    spacePerUnit: 0,
    quantity: 1,
    isEquipped: false,
    visibleNotes: "",
    gmNotes: "",
  });
  const [error, setError] = useState("");
  const hasEntries = inventory.items.length > 0 || inventory.clues.length > 0;

  useEffect(() => {
    if (!canManage) return;
    void apiFetch(`${apiUrl}/items`).then(async (response) =>
      setCatalog(
        response.ok
          ? ((await response.json()) as CatalogItem[]).filter(
              (item) => item.kind === "item",
            )
          : [],
      ),
    );
  }, [apiUrl, canManage]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const shared = {
      quantity: form.quantity,
      isEquipped: form.isEquipped,
      visibleNotes: form.visibleNotes || null,
      ...(canEditGmNotes ? { gmNotes: form.gmNotes || null } : {}),
    };
    const payload =
      mode === "catalog"
        ? { sourceItemId: form.sourceItemId, ...shared }
        : { name: form.name, spacePerUnit: form.spacePerUnit, ...shared };
    const response = await apiFetch(
      `${apiUrl}/characters/${characterId}/inventory`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    if (!response.ok) {
      setError("Não foi possível salvar o item.");
      return;
    }
    setForm({
      sourceItemId: "",
      name: "",
      spacePerUnit: 0,
      quantity: 1,
      isEquipped: false,
      visibleNotes: "",
      gmNotes: "",
    });
    await onChanged();
  }

  async function remove(id: string) {
    if (!window.confirm("Remover este item?")) return;
    const response = await apiFetch(
      `${apiUrl}/characters/${characterId}/inventory/${id}`,
      { method: "DELETE" },
    );
    if (!response.ok) {
      setError("Não foi possível remover o item.");
      return;
    }
    await onChanged();
  }

  async function updateCategory(id: string, category: number) {
    setError("");
    const response = await apiFetch(
      `${apiUrl}/characters/${characterId}/inventory/${id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category }),
      },
    );
    if (!response.ok) {
      setError("Não foi possível atualizar a categoria do item.");
      return;
    }
    await onChanged();
  }

  return (
    <section className="space-y-5 text-[#1f1719]">
      <header className="space-y-2 border-b-2 border-[#766758] pb-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-[#1f1719]">
            Inventário
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#4f4144]">
              Carga:{" "}
              <span className="text-[#1f1719]">
                {inventory.load.used} / {inventory.load.capacity}
              </span>
            </p>
            {isOverPatentLimit ? (
              <StampBadge variant="hazard">Limite excedido</StampBadge>
            ) : null}
          </div>
        </div>
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#4f4144]">
          Patente
          {patent?.name ? ` ${patent.name}` : ""}:{" "}
          {getPatentCategoryOptions().map((category, index) => (
            <span key={category}>
              {index > 0 ? " · " : null}
              <span className="text-[#1f1719]">
                {formatCategoryBadge(category)}{" "}
                {patentUsage.usedByCategory[category]}/
                {patentLimits.limitsByCategory[category]}
              </span>
            </span>
          ))}
        </p>
      </header>

      {inventory.load.isOverloaded ? (
        <p
          role="alert"
          className="rounded-sm border border-[#9d1d2b] bg-[#f8ecee] px-3 py-2 text-xs font-semibold text-[#7a1622]"
        >
          Sobrecarga: excesso de {inventory.load.excess}
        </p>
      ) : null}

      {hasEntries ? (
        <ul className="divide-y divide-[#b8a9a0] border-b border-[#b8a9a0]">
          {inventory.items.map((entry) => (
            <li key={entry.id} className="py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="font-semibold text-[#1f1719]">
                    {entry.name}
                  </strong>
                  <span className="font-mono text-xs text-[#4f4144]">
                    ×{entry.quantity}
                  </span>
                  <StampBadge variant="classified">
                    {formatCategoryBadge(getItemCategory(entry))}
                  </StampBadge>
                  {entry.isEquipped ? (
                    <span className="rounded-sm border border-[#4f4144] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#1f1719]">
                      Equipado
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-xs text-[#4f4144]">
                    {entry.spacePerUnit} / un. ({entry.totalSpace} total)
                  </span>
                  {canManage && !isHistorical ? (
                    <>
                      <label className="inline-flex items-center gap-1.5">
                        <span className="sr-only">
                          Categoria de {entry.name}
                        </span>
                        <select
                          aria-label={`Categoria de ${entry.name}`}
                          value={getItemCategory(entry)}
                          onChange={(event) =>
                            void updateCategory(
                              entry.id,
                              Number(event.target.value),
                            )
                          }
                          className={CATEGORY_SELECT_CLASS}
                        >
                          <option value={0}>Cat. 0</option>
                          {getPatentCategoryOptions().map((category) => (
                            <option key={category} value={category}>
                              {formatCategoryBadge(category)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        onClick={() => void remove(entry.id)}
                        className="inline-flex min-h-11 items-center font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#7a1622] underline-offset-2 transition hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
                      >
                        Remover
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
              {entry.visibleNotes ? (
                <p className="mt-1 whitespace-pre-wrap text-xs text-[#4f4144]">
                  {entry.visibleNotes}
                </p>
              ) : null}
              {entry.gmNotes !== undefined ? (
                <p className="mt-1.5 border-l-2 border-[#7a1622] pl-2 text-xs text-[#6b4300]">
                  Somente Mestre: {entry.gmNotes || "—"}
                </p>
              ) : null}
            </li>
          ))}

          {inventory.clues.map((clue) => (
            <li key={`clue-${clue.id}`} className="py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="font-semibold text-[#1f1719]">
                    {clue.title}
                  </strong>
                  <span className="rounded-sm border border-[#7a1622] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#7a1622]">
                    Pista
                  </span>
                  {clue.style ? (
                    <span className="font-mono text-[11px] text-[#5c4f4c]">
                      {clue.style}
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-[#4f4144]">
                    0 espaço
                  </span>
                  <Link
                    href={`/characters/${characterId}/clues/${clue.id}`}
                    className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#1f1719] underline underline-offset-2 transition hover:text-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
                  >
                    Abrir
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-b border-[#b8a9a0] pb-4 text-sm italic text-[#5c4f4c]">
          Nenhum item no inventário.
        </p>
      )}

      {isHistorical && canManage ? (
        <p className="text-xs text-[#5c4f4c]">Inventário somente leitura.</p>
      ) : null}

      {canManage && !isHistorical ? (
        <form
          onSubmit={(event) => void submit(event)}
          className="space-y-3 border-t border-dashed border-[#8a786d] pt-4"
        >
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#4f4144]">
            Registrar item na folha
          </p>

          <div className="flex flex-wrap gap-5 text-xs font-semibold text-[#1f1719]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                checked={mode === "catalog"}
                onChange={() => setMode("catalog")}
              />
              Item cadastrado
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                checked={mode === "custom"}
                onChange={() => setMode("custom")}
              />
              Entrada avulsa
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {mode === "catalog" ? (
              <label className="grid gap-1 sm:col-span-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#4f4144]">
                  Item
                </span>
                <select
                  required
                  value={form.sourceItemId}
                  onChange={(event) =>
                    setForm({ ...form, sourceItemId: event.target.value })
                  }
                  className="min-h-10 w-full min-w-0 rounded-sm border border-[#8a786d] bg-white px-3 py-2 text-sm text-[#1f1719] outline-none transition focus:border-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
                >
                  <option value="">Selecione um item</option>
                  {catalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.space})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <label className="grid gap-1">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#4f4144]">
                    Nome
                  </span>
                  <input
                    required
                    maxLength={200}
                    placeholder="Ex.: Lanterna tática"
                    value={form.name}
                    onChange={(event) =>
                      setForm({ ...form, name: event.target.value })
                    }
                    className="min-h-10 w-full min-w-0 rounded-sm border border-[#8a786d] bg-white px-3 py-2 text-sm text-[#1f1719] outline-none transition placeholder:text-[#7c6d65] focus:border-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#4f4144]">
                    Espaço por unidade
                  </span>
                  <input
                    required
                    type="number"
                    min="0"
                    max="9999"
                    step="1"
                    value={form.spacePerUnit}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        spacePerUnit: Number(event.target.value),
                      })
                    }
                    className="min-h-10 w-full min-w-0 rounded-sm border border-[#8a786d] bg-white px-3 py-2 text-sm text-[#1f1719] outline-none transition focus:border-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
                  />
                </label>
              </>
            )}

            <label className="grid gap-1">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#4f4144]">
                Quantidade
              </span>
              <input
                required
                type="number"
                min="1"
                max="9999"
                step="1"
                value={form.quantity}
                onChange={(event) =>
                  setForm({ ...form, quantity: Number(event.target.value) })
                }
                className="min-h-10 w-full min-w-0 rounded-sm border border-[#8a786d] bg-white px-3 py-2 text-sm text-[#1f1719] outline-none transition focus:border-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
              />
            </label>

            <label className="flex min-h-10 cursor-pointer items-center gap-2 self-end pb-1 text-sm text-[#1f1719]">
              <input
                type="checkbox"
                checked={form.isEquipped}
                onChange={(event) =>
                  setForm({ ...form, isEquipped: event.target.checked })
                }
              />
              Equipado
            </label>

            <label className="grid gap-1 sm:col-span-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#4f4144]">
                Observação visível
              </span>
              <input
                maxLength={2000}
                placeholder="Detalhes, estado ou origem"
                value={form.visibleNotes}
                onChange={(event) =>
                  setForm({ ...form, visibleNotes: event.target.value })
                }
                className="min-h-10 w-full min-w-0 rounded-sm border border-[#8a786d] bg-white px-3 py-2 text-sm text-[#1f1719] outline-none transition placeholder:text-[#7c6d65] focus:border-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
              />
            </label>

            {canEditGmNotes ? (
              <label className="grid gap-1 sm:col-span-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#6b4300]">
                  Notas privadas (Somente Mestre)
                </span>
                <textarea
                  maxLength={10000}
                  placeholder="Notas privadas (Somente Mestre)"
                  value={form.gmNotes}
                  onChange={(event) =>
                    setForm({ ...form, gmNotes: event.target.value })
                  }
                  className="min-h-20 w-full min-w-0 rounded-sm border border-[#8a786d] bg-white px-3 py-2 text-sm text-[#1f1719] outline-none transition placeholder:text-[#7c6d65] focus:border-[#7a1622] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f1719]"
                />
              </label>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="text-xs font-semibold text-[#7a1622]">
              {error}
            </p>
          ) : null}

          <div className="pt-1">
            <button type="submit" className="dossier-stamp-action">
              Adicionar item
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
