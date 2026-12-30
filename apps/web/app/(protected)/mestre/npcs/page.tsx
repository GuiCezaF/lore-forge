"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  EditorialMasthead,
  HazardBanner,
  PageBackLink,
  StampBadge,
  TabButton,
  dangerButtonClassName,
  pageClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
  surfaceClassName,
} from "@/app/components/app-ui";
import { ListPagination } from "@/app/components/list-pagination";
import { NPC_DRAFT_STORAGE_KEY } from "@/app/components/npc-editor-types";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";

type NpcSummary = {
  id: string;
  name: string;
  concept: string | null;
  status: string;
  npcMode: string | null;
  campaignId: string | null;
  campaignAttachedAt: string | null;
  campaignName: string | null;
};

type NpcFilter = "all" | "draft" | "active" | "attached" | "archived";

const NPC_FILTERS: readonly NpcFilter[] = [
  "all",
  "draft",
  "active",
  "attached",
  "archived",
];
const NPC_PAGE_SIZE = 12;

function getNpcBadgeKey(
  npc: NpcSummary,
): "draft" | "active" | "attached" | "archived" {
  if (npc.status === "archived") return "archived";
  if (npc.status === "draft") return "draft";
  if (npc.campaignId || npc.campaignAttachedAt) return "attached";
  return "active";
}

function matchesFilter(npc: NpcSummary, filter: NpcFilter): boolean {
  if (filter === "all") return true;
  return getNpcBadgeKey(npc) === filter;
}

export default function MestreNpcsPage() {
  const t = useTranslations("npc");
  const apiUrl = getBrowserApiUrl();
  const [items, setItems] = useState<NpcSummary[]>([]);
  const [filter, setFilter] = useState<NpcFilter>("all");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadError, setHasLoadError] = useState(false);
  const [actionError, setActionError] = useState("");
  const [copyingId, setCopyingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteNpc, setConfirmDeleteNpc] = useState<NpcSummary | null>(
    null,
  );

  async function load() {
    try {
      const response = await apiFetch(`${apiUrl}/characters/npcs`);
      if (!response.ok) {
        setHasLoadError(true);
        return;
      }
      setItems((await response.json()) as NpcSummary[]);
      setHasLoadError(false);
    } catch {
      setHasLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isCancelled = false;

    async function fetchNpcs() {
      try {
        const response = await apiFetch(`${apiUrl}/characters/npcs`);
        if (isCancelled) return;
        if (!response.ok) {
          setHasLoadError(true);
          return;
        }
        setItems((await response.json()) as NpcSummary[]);
        setHasLoadError(false);
      } catch {
        if (!isCancelled) {
          setHasLoadError(true);
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void fetchNpcs();
    return () => {
      isCancelled = true;
    };
  }, [apiUrl]);

  function clearDraftIfMatching(characterId: string) {
    const raw = sessionStorage.getItem(NPC_DRAFT_STORAGE_KEY);
    if (!raw) return;
    try {
      if ((JSON.parse(raw) as { id?: string }).id === characterId) {
        sessionStorage.removeItem(NPC_DRAFT_STORAGE_KEY);
      }
    } catch {
      sessionStorage.removeItem(NPC_DRAFT_STORAGE_KEY);
    }
  }

  async function copyNpc(npc: NpcSummary) {
    setActionError("");
    setCopyingId(npc.id);
    try {
      const response = await apiFetch(`${apiUrl}/characters/${npc.id}/copy`, {
        method: "POST",
      });
      if (!response.ok) {
        setActionError(t("copyFailed"));
        return;
      }
      const created = (await response.json()) as NpcSummary;
      setItems((current) => [created, ...current]);
    } catch {
      setActionError(t("copyFailed"));
    } finally {
      setCopyingId(null);
    }
  }

  async function confirmDelete(npc: NpcSummary) {
    setActionError("");
    setDeletingId(npc.id);
    try {
      const response = await apiFetch(`${apiUrl}/characters/${npc.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        clearDraftIfMatching(npc.id);
        setItems((current) => current.filter((item) => item.id !== npc.id));
        setConfirmDeleteNpc(null);
      } else {
        setActionError(
          response.status === 409 ? t("deleteAttached") : t("deleteFailed"),
        );
        await load();
      }
    } catch {
      setActionError(t("deleteFailed"));
    } finally {
      setDeletingId(null);
    }
  }

  const filteredItems = useMemo(
    () => items.filter((item) => matchesFilter(item, filter)),
    [items, filter],
  );
  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(filteredItems.length / NPC_PAGE_SIZE)),
  );
  const pageStart = (safePage - 1) * NPC_PAGE_SIZE;
  const visibleItems = filteredItems.slice(
    pageStart,
    pageStart + NPC_PAGE_SIZE,
  );

  function handleFilterChange(nextFilter: NpcFilter) {
    setPage(1);
    setFilter(nextFilter);
  }

  return (
    <main className={`${pageClassName} mx-auto w-full max-w-6xl`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageBackLink href="/home">{t("libraryBadge")}</PageBackLink>
        <Link href="/characters/npc/new" className={primaryButtonClassName}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("create")}
        </Link>
      </div>

      <EditorialMasthead
        edition={t("libraryEdition")}
        title={t("libraryTitle")}
        subtitle={t("libraryDescription")}
        stamp={
          <StampBadge variant="classified">{t("libraryStamp")}</StampBadge>
        }
      />

      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label={t("libraryTitle")}
      >
        {NPC_FILTERS.map((key) => (
          <TabButton
            key={key}
            active={filter === key}
            onClick={() => handleFilterChange(key)}
          >
            {t(`filters.${key}`)}
          </TabButton>
        ))}
      </div>

      {actionError ? (
        <HazardBanner tone="error" role="alert">
          {actionError}
        </HazardBanner>
      ) : null}

      {confirmDeleteNpc ? (
        <HazardBanner
          tone="warning"
          role="status"
          title={t("deleteConfirmTitle")}
        >
          <p>{t("deleteConfirm", { name: confirmDeleteNpc.name })}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={deletingId === confirmDeleteNpc.id}
              onClick={() => void confirmDelete(confirmDeleteNpc)}
              className={dangerButtonClassName}
            >
              {deletingId === confirmDeleteNpc.id
                ? t("deleting")
                : t("confirmDelete")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteNpc(null)}
              className={secondaryButtonClassName}
            >
              {t("cancel")}
            </button>
          </div>
        </HazardBanner>
      ) : null}

      {isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex min-h-40 flex-col items-center justify-center gap-3 font-mono text-xs uppercase tracking-widest text-muted"
        >
          <div className="lf-spinner h-6 w-6" aria-hidden="true" />
          <span>{t("loading")}</span>
        </div>
      ) : hasLoadError ? (
        <HazardBanner tone="error" role="alert">
          {t("loadFailed")}
        </HazardBanner>
      ) : filteredItems.length === 0 ? (
        <div className={`${surfaceClassName} p-6 text-sm text-muted`}>
          {items.length === 0 ? t("empty") : t("emptyFiltered")}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems.map((item) => {
              const badgeKey = getNpcBadgeKey(item);
              const canDelete = !item.campaignId && !item.campaignAttachedAt;
              return (
                <article
                  key={item.id}
                  className={`${surfaceClassName} dossier-card-folder flex flex-col justify-between gap-4 p-5`}
                >
                  <Link
                    href={`/mestre/npcs/${item.id}`}
                    className="block space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StampBadge
                        variant={
                          badgeKey === "archived" ? "archive" : "classified"
                        }
                      >
                        {t(`statuses.${badgeKey}`)}
                      </StampBadge>
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
                        {item.campaignName ?? t("noCampaign")}
                      </span>
                    </div>
                    <h2 className="font-display text-xl font-semibold text-paper">
                      {item.name}
                    </h2>
                    <p className="text-sm text-muted">
                      {item.concept || t("noDescription")}
                    </p>
                  </Link>
                  <div className="flex flex-wrap gap-2 border-t border-rule/60 pt-3">
                    <button
                      type="button"
                      disabled={copyingId === item.id}
                      onClick={() => void copyNpc(item)}
                      className={secondaryButtonClassName}
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {copyingId === item.id ? t("copying") : t("copy")}
                    </button>
                    {canDelete ? (
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => setConfirmDeleteNpc(item)}
                        className={dangerButtonClassName}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {deletingId === item.id ? t("deleting") : t("delete")}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
          <ListPagination
            currentPage={safePage}
            totalItems={filteredItems.length}
            pageSize={NPC_PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="NPCs"
            variant="board"
          />
        </>
      )}
    </main>
  );
}
