"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  EditorialMasthead,
  HazardBanner,
  PageBackLink,
  PageSection,
  StampBadge,
  pageClassName,
} from "@/app/components/app-ui";
import type { Monster } from "@/app/types/entities";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import { MonsterDossierView } from "./monster-dossier-view";
import { MonsterEditorForm } from "./monster-editor-form";
import {
  type EditableMonsterScope,
  type MonsterWritePayload,
  createEmptyMonsterForm,
  monsterToFormValues,
  normalizeMonsterThreatData,
} from "./monster-form";
import {
  MonsterListPanel,
  type MonsterScopeFilter,
} from "./monster-list-panel";

type AuthUser = {
  id: string;
};

type CampaignOption = {
  id: string;
  ownerUserId: string | null;
  name: string;
};

type WorkspaceMode =
  | { kind: "none" }
  | { kind: "create" }
  | { kind: "selected"; monsterId: string };

export default function MonstersPage() {
  const t = useTranslations("monsters");
  const apiUrl = getBrowserApiUrl();

  const [monsters, setMonsters] = useState<Monster[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignOption[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isCloning, setIsCloning] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [scopeFilter, setScopeFilter] = useState<MonsterScopeFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>({
    kind: "none",
  });
  const [isReadingEditable, setIsReadingEditable] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function fetchInitialData() {
      try {
        const [userRes, campaignsRes, monstersRes] = await Promise.all([
          apiFetch(`${apiUrl}/auth/me`),
          apiFetch(`${apiUrl}/campaigns`),
          apiFetch(`${apiUrl}/monsters`),
        ]);

        if (isCancelled) return;

        if (!userRes.ok || !campaignsRes.ok || !monstersRes.ok) {
          setErrorMessage(t("loadFailed"));
          return;
        }

        const userData = (await userRes.json()) as AuthUser;
        const campaignsData = (await campaignsRes.json()) as unknown;
        const monstersData = (await monstersRes.json()) as unknown;

        if (isCancelled) return;

        setCurrentUserId(userData?.id ?? null);
        setCampaigns(Array.isArray(campaignsData) ? campaignsData : []);
        setMonsters(Array.isArray(monstersData) ? monstersData : []);
      } catch {
        if (!isCancelled) {
          setErrorMessage(t("loadFailed"));
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void fetchInitialData();
    return () => {
      isCancelled = true;
    };
  }, [apiUrl, t]);

  const ownedCampaigns = useMemo(() => {
    if (!currentUserId) return [];
    return campaigns.filter(
      (campaign) => campaign.ownerUserId === currentUserId,
    );
  }, [campaigns, currentUserId]);

  const filteredMonsters = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return [...monsters]
      .filter((monster) => {
        if (scopeFilter !== "all" && monster.scope !== scopeFilter) {
          return false;
        }
        if (!normalizedQuery) return true;
        const threat = normalizeMonsterThreatData(monster.data);
        return (
          monster.name.toLowerCase().includes(normalizedQuery) ||
          threat.creatureType.toLowerCase().includes(normalizedQuery)
        );
      })
      .sort((left, right) => left.name.localeCompare(right.name, "pt-BR"));
  }, [monsters, scopeFilter, searchQuery]);

  const selectedMonster =
    workspaceMode.kind === "selected"
      ? (monsters.find((monster) => monster.id === workspaceMode.monsterId) ??
        null)
      : null;

  async function handleCreate(payload: MonsterWritePayload) {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const response = await apiFetch(`${apiUrl}/monsters`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setErrorMessage(t("saveFailed"));
        return;
      }

      const created = (await response.json()) as Monster;
      setMonsters((current) => [...current, created]);
      setWorkspaceMode({ kind: "selected", monsterId: created.id });
    } catch {
      setErrorMessage(t("saveFailed"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdate(monsterId: string, payload: MonsterWritePayload) {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const response = await apiFetch(`${apiUrl}/monsters/${monsterId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setErrorMessage(t("saveFailed"));
        return;
      }

      const updated = (await response.json()) as Monster;
      setMonsters((current) =>
        current.map((monster) =>
          monster.id === updated.id ? updated : monster,
        ),
      );
    } catch {
      setErrorMessage(t("saveFailed"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleClone(
    monsterId: string,
    payload: {
      scope: EditableMonsterScope;
      campaignId: string | null;
      name?: string;
    },
  ) {
    setIsCloning(true);
    setErrorMessage(null);
    try {
      const response = await apiFetch(`${apiUrl}/monsters/${monsterId}/clone`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setErrorMessage(t("cloneFailed"));
        return;
      }

      const cloned = (await response.json()) as Monster;
      setMonsters((current) => [...current, cloned]);
      setWorkspaceMode({ kind: "selected", monsterId: cloned.id });
    } catch {
      setErrorMessage(t("cloneFailed"));
    } finally {
      setIsCloning(false);
    }
  }

  async function handleDelete(monsterId: string) {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      const response = await apiFetch(`${apiUrl}/monsters/${monsterId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        setErrorMessage(t("deleteFailed"));
        return;
      }

      setMonsters((current) =>
        current.filter((monster) => monster.id !== monsterId),
      );
      setWorkspaceMode({ kind: "none" });
    } catch {
      setErrorMessage(t("deleteFailed"));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className={pageClassName}>
      <PageBackLink href="/home">{t("back")}</PageBackLink>

      <EditorialMasthead
        edition={t("edition")}
        title={t("title")}
        subtitle={t("subtitle")}
        stamp={
          <StampBadge variant="danger" tilted>
            {t("stamp")}
          </StampBadge>
        }
      />

      {errorMessage ? (
        <HazardBanner tone="error" title={t("errorTitle")}>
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
          <span>{t("loading")}</span>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(18rem,22rem)_1fr] lg:items-start">
          <MonsterListPanel
            totalCount={monsters.length}
            monsters={filteredMonsters}
            selectedId={selectedMonster?.id ?? null}
            scopeFilter={scopeFilter}
            searchQuery={searchQuery}
            onScopeChange={setScopeFilter}
            onSearchChange={setSearchQuery}
            onSelect={(monster) => {
              setIsReadingEditable(false);
              setWorkspaceMode({ kind: "selected", monsterId: monster.id });
            }}
            onCreateNew={() => {
              setIsReadingEditable(false);
              setWorkspaceMode({ kind: "create" });
            }}
          />

          <div className="min-w-0">
            {workspaceMode.kind === "create" ? (
              <MonsterEditorForm
                key="create"
                mode="create"
                initialValues={createEmptyMonsterForm("user")}
                ownedCampaigns={ownedCampaigns}
                isSaving={isSaving}
                isDeleting={false}
                onSubmit={handleCreate}
                onCancel={() => setWorkspaceMode({ kind: "none" })}
              />
            ) : selectedMonster ? (
              selectedMonster.scope === "system" ||
              selectedMonster.locked ||
              isReadingEditable ? (
                <MonsterDossierView
                  key={selectedMonster.id}
                  monster={selectedMonster}
                  ownedCampaigns={ownedCampaigns}
                  isCloning={isCloning}
                  onClone={handleClone}
                  onSwitchToEdit={
                    selectedMonster.scope !== "system" &&
                    !selectedMonster.locked
                      ? () => setIsReadingEditable(false)
                      : undefined
                  }
                />
              ) : (
                <MonsterEditorForm
                  key={`${selectedMonster.id}-${selectedMonster.updatedAt}`}
                  mode="edit"
                  initialValues={monsterToFormValues(selectedMonster)}
                  ownedCampaigns={ownedCampaigns}
                  isSaving={isSaving}
                  isDeleting={isDeleting}
                  onSubmit={(payload) =>
                    handleUpdate(selectedMonster.id, payload)
                  }
                  onDelete={() => handleDelete(selectedMonster.id)}
                  onCancel={() => setWorkspaceMode({ kind: "none" })}
                  onSwitchToRead={() => setIsReadingEditable(true)}
                />
              )
            ) : (
              <PageSection title={t("selectPromptTitle")}>
                <div className="p-6 text-sm text-muted">
                  {t("selectPromptBody")}
                </div>
              </PageSection>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
