"use client";

import { useEffect, useMemo, useState } from "react";
import {
  EditorialMasthead,
  HazardBanner,
  PageBackLink,
  PageSection,
  StampBadge,
  pageClassName,
} from "@/app/components/app-ui";
import type { Item } from "@/app/types/entities";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import { ItemDossierView } from "./item-dossier-view";
import { ItemEditorForm } from "./item-editor-form";
import {
  type EditableItemScope,
  type ItemWritePayload,
  createEmptyItemForm,
  getEquipmentTypeLabel,
  itemToFormValues,
  normalizeItemEquipmentData,
} from "./item-form";
import {
  ItemListPanel,
  type ItemScopeFilter,
  type ItemTypeFilter,
} from "./item-list-panel";

type AuthUser = { id: string };

type CampaignOption = {
  id: string;
  ownerUserId: string | null;
  name: string;
};

type WorkspaceMode =
  { kind: "none" } | { kind: "create" } | { kind: "selected"; itemId: string };

export default function ItemsPage() {
  const apiUrl = getBrowserApiUrl();

  const [items, setItems] = useState<Item[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignOption[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isCloning, setIsCloning] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [scopeFilter, setScopeFilter] = useState<ItemScopeFilter>("all");
  const [typeFilter, setTypeFilter] = useState<ItemTypeFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>({
    kind: "none",
  });
  const [isReadingEditable, setIsReadingEditable] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function loadInitial() {
      try {
        const [userRes, campaignsRes, itemsRes] = await Promise.all([
          apiFetch(`${apiUrl}/auth/me`),
          apiFetch(`${apiUrl}/campaigns`),
          apiFetch(`${apiUrl}/items`),
        ]);
        if (isCancelled) return;
        if (!userRes.ok || !campaignsRes.ok || !itemsRes.ok) {
          setErrorMessage(
            "Não foi possível carregar o acervo de equipamentos.",
          );
          return;
        }
        const userData = (await userRes.json()) as AuthUser;
        const campaignsData = (await campaignsRes.json()) as unknown;
        const itemsData = (await itemsRes.json()) as unknown;
        if (isCancelled) return;

        setCurrentUserId(userData?.id ?? null);
        setCampaigns(Array.isArray(campaignsData) ? campaignsData : []);
        setItems(
          Array.isArray(itemsData)
            ? (itemsData as Item[]).filter((entry) => entry.kind === "item")
            : [],
        );
      } catch {
        if (!isCancelled) {
          setErrorMessage(
            "Não foi possível carregar o acervo de equipamentos.",
          );
        }
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }

    void loadInitial();
    return () => {
      isCancelled = true;
    };
  }, [apiUrl]);

  const ownedCampaigns = useMemo(() => {
    if (!currentUserId) return [];
    return campaigns.filter(
      (campaign) => campaign.ownerUserId === currentUserId,
    );
  }, [campaigns, currentUserId]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return [...items]
      .filter((item) => {
        if (scopeFilter !== "all" && item.scope !== scopeFilter) return false;
        const data = normalizeItemEquipmentData(item.data);
        if (typeFilter !== "all" && data.equipmentType !== typeFilter) {
          return false;
        }
        if (!query) return true;
        return (
          item.name.toLowerCase().includes(query) ||
          data.equipmentType.toLowerCase().includes(query) ||
          getEquipmentTypeLabel(data.equipmentType)
            .toLowerCase()
            .includes(query)
        );
      })
      .sort((left, right) => left.name.localeCompare(right.name, "pt-BR"));
  }, [items, scopeFilter, typeFilter, searchQuery]);

  const selectedItem =
    workspaceMode.kind === "selected"
      ? (items.find((entry) => entry.id === workspaceMode.itemId) ?? null)
      : null;

  async function handleCreate(payload: ItemWritePayload) {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const response = await apiFetch(`${apiUrl}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setErrorMessage("Não foi possível criar o equipamento.");
        return;
      }
      const created = (await response.json()) as Item;
      setItems((current) => [...current, created]);
      setWorkspaceMode({ kind: "selected", itemId: created.id });
    } catch {
      setErrorMessage("Não foi possível criar o equipamento.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdate(itemId: string, payload: ItemWritePayload) {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const response = await apiFetch(`${apiUrl}/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setErrorMessage("Não foi possível salvar o equipamento.");
        return;
      }
      const updated = (await response.json()) as Item;
      setItems((current) =>
        current.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
    } catch {
      setErrorMessage("Não foi possível salvar o equipamento.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleClone(
    itemId: string,
    payload: {
      scope: EditableItemScope;
      campaignId: string | null;
      name?: string;
    },
  ) {
    setIsCloning(true);
    setErrorMessage(null);
    try {
      const response = await apiFetch(`${apiUrl}/items/${itemId}/clone`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setErrorMessage("Não foi possível clonar o equipamento.");
        return;
      }
      const cloned = (await response.json()) as Item;
      setItems((current) => [...current, cloned]);
      setWorkspaceMode({ kind: "selected", itemId: cloned.id });
    } catch {
      setErrorMessage("Não foi possível clonar o equipamento.");
    } finally {
      setIsCloning(false);
    }
  }

  async function handleDelete(itemId: string) {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      const response = await apiFetch(`${apiUrl}/items/${itemId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setErrorMessage("Não foi possível excluir o equipamento.");
        return;
      }
      setItems((current) => current.filter((entry) => entry.id !== itemId));
      setWorkspaceMode({ kind: "none" });
    } catch {
      setErrorMessage("Não foi possível excluir o equipamento.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className={pageClassName}>
      <PageBackLink href="/home">Voltar ao quadro</PageBackLink>

      <EditorialMasthead
        edition="Arquivo de Logística · Dossiês de Equipamento"
        title="Equipamentos"
        subtitle="Cadastre armas, proteções, itens gerais e artefatos paranormais em dossiês estruturados por página."
        stamp={
          <StampBadge variant="classified" tilted>
            Setor Logístico
          </StampBadge>
        }
      />

      {errorMessage ? (
        <HazardBanner tone="error" title="Erro no arquivo">
          {errorMessage}
        </HazardBanner>
      ) : null}

      {isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-sm border border-rule bg-ink p-10 font-mono text-xs uppercase tracking-widest text-muted"
        >
          <div className="lf-spinner h-6 w-6" aria-hidden="true" />
          <span>Carregando equipamentos…</span>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(18rem,21rem)_1fr] lg:items-start">
          <ItemListPanel
            totalCount={items.length}
            items={filteredItems}
            selectedId={selectedItem?.id ?? null}
            scopeFilter={scopeFilter}
            typeFilter={typeFilter}
            searchQuery={searchQuery}
            onScopeChange={setScopeFilter}
            onTypeChange={setTypeFilter}
            onSearchChange={setSearchQuery}
            onClearFilters={() => {
              setScopeFilter("all");
              setTypeFilter("all");
              setSearchQuery("");
            }}
            onSelect={(item) => {
              setIsReadingEditable(false);
              setWorkspaceMode({ kind: "selected", itemId: item.id });
            }}
            onCreateNew={() => {
              setIsReadingEditable(false);
              setWorkspaceMode({ kind: "create" });
            }}
          />

          <div className="min-w-0">
            {workspaceMode.kind === "create" ? (
              <ItemEditorForm
                key="create"
                mode="create"
                initialValues={createEmptyItemForm("user")}
                ownedCampaigns={ownedCampaigns}
                isSaving={isSaving}
                isDeleting={false}
                onSubmit={handleCreate}
                onCancel={() => setWorkspaceMode({ kind: "none" })}
              />
            ) : selectedItem ? (
              selectedItem.scope === "system" ||
              selectedItem.locked ||
              isReadingEditable ? (
                <ItemDossierView
                  key={selectedItem.id}
                  item={selectedItem}
                  ownedCampaigns={ownedCampaigns}
                  isCloning={isCloning}
                  onClone={handleClone}
                  onSwitchToEdit={
                    selectedItem.scope !== "system" && !selectedItem.locked
                      ? () => setIsReadingEditable(false)
                      : undefined
                  }
                />
              ) : (
                <ItemEditorForm
                  key={`${selectedItem.id}-${selectedItem.updatedAt}`}
                  mode="edit"
                  initialValues={itemToFormValues(selectedItem)}
                  ownedCampaigns={ownedCampaigns}
                  isSaving={isSaving}
                  isDeleting={isDeleting}
                  onSubmit={(payload) => handleUpdate(selectedItem.id, payload)}
                  onDelete={() => handleDelete(selectedItem.id)}
                  onCancel={() => setWorkspaceMode({ kind: "none" })}
                  onSwitchToRead={() => setIsReadingEditable(true)}
                />
              )
            ) : (
              <PageSection title="Selecione ou crie um dossiê">
                <div className="p-6 text-sm text-muted">
                  Escolha um equipamento no índice à esquerda ou clique em “Novo
                  dossiê” para abrir uma ficha de 3 páginas.
                </div>
              </PageSection>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
