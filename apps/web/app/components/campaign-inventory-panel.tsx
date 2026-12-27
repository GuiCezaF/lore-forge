"use client";

import { type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";

type InventoryItem = {
  id: string;
  name: string;
  quantity: number;
  spacePerUnit: number;
  totalSpace: number;
  isEquipped: boolean;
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
  items: InventoryItem[];
  clues: {
    id: string;
    title: string;
    style: string;
    totalSpace: 0;
    updatedAt: string;
  }[];
};
type CatalogItem = {
  id: string;
  name: string;
  kind: "item" | "document";
  space: number;
};

export function CampaignInventoryPanel({
  characterId,
  inventory,
  canManage,
  canEditGmNotes = false,
  isHistorical,
  onChanged,
}: {
  characterId: string;
  inventory: CampaignInventory;
  canManage: boolean;
  canEditGmNotes?: boolean;
  isHistorical: boolean;
  onChanged: () => Promise<void>;
}) {
  const apiUrl = getBrowserApiUrl();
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
  return (
    <section className="evidence-dossier-surface space-y-4 rounded-sm p-5">
      <header className="evidence-dossier-header border-b border-rule px-4 py-3">
        <h2 className="font-display text-xl font-semibold text-paper">Itens</h2>
        <p className="mt-1 text-sm text-muted">
          Carga: {inventory.load.used} / {inventory.load.capacity}
        </p>
        {inventory.load.isOverloaded && (
          <p className="mt-2 rounded-sm border border-hazard bg-hazard-deep p-2 text-sm text-hazard">
            Sobrecarga: excesso de {inventory.load.excess}
          </p>
        )}
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        {inventory.items.map((entry) => (
          <article
            key={entry.id}
            className="rounded-sm border border-rule bg-ink/50 p-3 text-sm text-paper"
          >
            <div className="flex justify-between gap-2">
              <strong className="text-paper">{entry.name}</strong>
              {canManage && !isHistorical && (
                <button
                  type="button"
                  onClick={() => void remove(entry.id)}
                  className="text-xs font-semibold text-blood transition hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                >
                  Remover
                </button>
              )}
            </div>
            <p>
              Quantidade: {entry.quantity} · Espaço: {entry.spacePerUnit} cada (
              {entry.totalSpace} total)
            </p>
            <p>{entry.isEquipped ? "Equipado" : "Não equipado"}</p>
            {entry.visibleNotes && (
              <p className="mt-2 whitespace-pre-wrap">{entry.visibleNotes}</p>
            )}
            {entry.gmNotes !== undefined && (
              <p className="mt-2 border-t border-rule pt-2 text-hazard">
                Somente Mestre: {entry.gmNotes || "—"}
              </p>
            )}
          </article>
        ))}
      </div>
      {inventory.items.length === 0 && (
        <p className="text-sm text-muted">Nenhum item no inventário.</p>
      )}
      <div className="border-t border-rule pt-4">
        <h3 className="font-display text-lg font-semibold text-paper">
          Pistas
        </h3>
        <p className="mt-1 text-sm text-muted">Não ocupam espaço de carga.</p>
        {inventory.clues.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nenhuma pista disponível.</p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {inventory.clues.map((clue) => (
              <li key={clue.id}>
                <Link
                  href={`/characters/${characterId}/clues/${clue.id}`}
                  className="block rounded-sm border border-rule bg-ink/50 p-3 text-sm text-paper transition hover:border-blood focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
                >
                  <strong>{clue.title}</strong>
                  <span className="mt-1 block text-xs text-muted">
                    {clue.style}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {isHistorical && canManage && (
        <p className="text-sm text-muted">Inventário somente leitura.</p>
      )}
      {canManage && !isHistorical && (
        <form
          onSubmit={(event) => void submit(event)}
          className="grid gap-2 rounded-sm border border-rule bg-ink/50 p-3"
        >
          <div className="flex gap-3 text-sm text-paper">
            <label>
              <input
                type="radio"
                checked={mode === "catalog"}
                onChange={() => setMode("catalog")}
              />{" "}
              Item cadastrado
            </label>
            <label>
              <input
                type="radio"
                checked={mode === "custom"}
                onChange={() => setMode("custom")}
              />{" "}
              Entrada avulsa
            </label>
          </div>
          {mode === "catalog" ? (
            <select
              required
              value={form.sourceItemId}
              onChange={(event) =>
                setForm({ ...form, sourceItemId: event.target.value })
              }
              className="w-full min-w-0 rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
            >
              <option value="">Selecione um item</option>
              {catalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.space})
                </option>
              ))}
            </select>
          ) : (
            <>
              <input
                required
                maxLength={200}
                placeholder="Nome"
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                className="w-full min-w-0 rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
              />
              <input
                required
                type="number"
                min="0"
                max="9999"
                step="1"
                value={form.spacePerUnit}
                onChange={(event) =>
                  setForm({ ...form, spacePerUnit: Number(event.target.value) })
                }
                className="w-full min-w-0 rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
              />
            </>
          )}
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
            className="w-full min-w-0 rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
          />
          <label className="text-sm text-paper">
            <input
              type="checkbox"
              checked={form.isEquipped}
              onChange={(event) =>
                setForm({ ...form, isEquipped: event.target.checked })
              }
            />{" "}
            Equipado
          </label>
          <input
            maxLength={2000}
            placeholder="Observação visível"
            value={form.visibleNotes}
            onChange={(event) =>
              setForm({ ...form, visibleNotes: event.target.value })
            }
            className="w-full min-w-0 rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
          />
          {canEditGmNotes ? (
            <textarea
              maxLength={10000}
              placeholder="Notas privadas (Somente Mestre)"
              value={form.gmNotes}
              onChange={(event) =>
                setForm({ ...form, gmNotes: event.target.value })
              }
              className="min-h-24 w-full min-w-0 rounded-sm border border-rule bg-dossier px-3 py-2 text-sm text-paper outline-none transition placeholder:text-muted focus:border-hazard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
            />
          ) : null}
          {error && <p className="text-sm text-blood">{error}</p>}
          <button className="inline-flex min-h-10 items-center justify-center rounded-sm border border-[#5b1b25] bg-blood-deep px-3 py-2 text-sm font-semibold text-paper shadow-[2px_2px_0_var(--void)] transition hover:bg-blood-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]">
            Adicionar item
          </button>
        </form>
      )}
    </section>
  );
}
