"use client";

import { FolderOpen, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  EditorialMasthead,
  HazardBanner,
  PageBackLink,
  StampBadge,
  pageClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
  surfaceClassName,
} from "@/app/components/app-ui";
import { ListPagination } from "@/app/components/list-pagination";
import { PlayCampaignButton } from "@/app/components/play-campaign-button";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import { CampaignCreationBoard } from "./campaign-creation-board";

type CampaignSummary = {
  id: string;
  ownerUserId: string | null;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

type InvitationSummary = {
  invitation: { id: string; expiresAt: string };
  campaignName: string;
  invitedByName: string;
};

type AuthUser = { id: string };

const EMPTY_FORM = { name: "", description: "" };
const CAMPAIGN_PAGE_SIZE = 12;

export default function CampaignsPage() {
  const t = useTranslations("campaigns");
  const router = useRouter();
  const apiUrl = getBrowserApiUrl();

  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [invitations, setInvitations] = useState<InvitationSummary[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [linkedCounts, setLinkedCounts] = useState({
    characters: 0,
    monsters: 0,
    items: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isCreating, setIsCreating] = useState(false);
  const [isStartingPlay, setIsStartingPlay] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState<{
    tone: "info" | "error";
    text: string;
  } | null>(null);

  const triggerReload = useCallback(() => {
    setReloadKey((current) => current + 1);
  }, []);

  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(campaigns.length / CAMPAIGN_PAGE_SIZE)),
  );
  const pageStart = (safePage - 1) * CAMPAIGN_PAGE_SIZE;
  const visibleCampaigns = campaigns.slice(
    pageStart,
    pageStart + CAMPAIGN_PAGE_SIZE,
  );

  useEffect(() => {
    let isCancelled = false;

    async function loadDirectory() {
      setIsLoading(true);
      try {
        const [
          campaignsRes,
          invitationsRes,
          userRes,
          charactersRes,
          monstersRes,
          itemsRes,
        ] = await Promise.all([
          apiFetch(`${apiUrl}/campaigns`),
          apiFetch(`${apiUrl}/campaigns/invitations/mine`),
          apiFetch(`${apiUrl}/auth/me`),
          apiFetch(`${apiUrl}/characters`),
          apiFetch(`${apiUrl}/monsters`),
          apiFetch(`${apiUrl}/items`),
        ]);
        if (isCancelled) return;
        if (userRes.ok) {
          const user = (await userRes.json()) as AuthUser;
          if (!isCancelled) setCurrentUserId(user.id);
        }
        if (invitationsRes.ok) {
          const invData = (await invitationsRes.json()) as unknown;
          if (!isCancelled) {
            setInvitations(Array.isArray(invData) ? invData : []);
          }
        }
        const [charsData, monstersData, itemsData] = await Promise.all([
          charactersRes.ok ? charactersRes.json() : Promise.resolve([]),
          monstersRes.ok ? monstersRes.json() : Promise.resolve([]),
          itemsRes.ok ? itemsRes.json() : Promise.resolve([]),
        ]);
        if (!isCancelled) {
          setLinkedCounts({
            characters: Array.isArray(charsData) ? charsData.length : 0,
            monsters: Array.isArray(monstersData) ? monstersData.length : 0,
            items: Array.isArray(itemsData) ? itemsData.length : 0,
          });
        }
        if (!campaignsRes.ok) {
          setNotice({ tone: "error", text: t("loadFailed") });
          return;
        }
        const list = (await campaignsRes.json()) as unknown;
        const items = Array.isArray(list) ? (list as CampaignSummary[]) : [];
        if (!isCancelled) {
          setCampaigns(items);
          if (items.length === 0) {
            setComposerOpen(true);
          }
        }
      } catch {
        if (!isCancelled) setNotice({ tone: "error", text: t("loadFailed") });
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }

    void loadDirectory();
    return () => {
      isCancelled = true;
    };
  }, [apiUrl, reloadKey, t]);

  async function respondToInvitation(invitationId: string, accepted: boolean) {
    setNotice(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/invitations/${invitationId}/respond`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accepted }),
        },
      );
      if (!response.ok) {
        setNotice({ tone: "error", text: t("respondFailed") });
        return;
      }
      setNotice({ tone: "info", text: accepted ? t("joined") : t("declined") });
      triggerReload();
    } catch {
      setNotice({ tone: "error", text: t("respondFailed") });
    }
  }

  async function handleCreateCampaign(shouldStartPlay: boolean) {
    if (!form.name.trim()) return;
    setNotice(null);
    if (shouldStartPlay) {
      setIsStartingPlay(true);
    } else {
      setIsCreating(true);
    }
    try {
      const response = await apiFetch(`${apiUrl}/campaigns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          description: form.description.trim() || null,
        }),
      });
      if (!response.ok) {
        setNotice({ tone: "error", text: t("createFailed") });
        return;
      }
      const created = (await response.json()) as { id: string };
      setForm(EMPTY_FORM);
      setComposerOpen(false);
      if (shouldStartPlay) {
        const sessionRes = await apiFetch(
          `${apiUrl}/campaigns/${created.id}/play-sessions`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          },
        );
        if (sessionRes.ok || sessionRes.status === 409) {
          router.push(`/campaigns/${created.id}/play`);
          return;
        }
      }
      router.push(`/campaigns/${created.id}`);
    } catch {
      setNotice({ tone: "error", text: t("createFailed") });
    } finally {
      setIsCreating(false);
      setIsStartingPlay(false);
    }
  }

  return (
    <main className={`${pageClassName} mx-auto w-full max-w-6xl`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageBackLink href="/home">{t("back")}</PageBackLink>
        <button
          type="button"
          onClick={() => setComposerOpen((open) => !open)}
          className={primaryButtonClassName}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("new")}
        </button>
      </div>

      <EditorialMasthead
        edition={t("edition")}
        title={t("title")}
        subtitle={t("description")}
        stamp={<StampBadge variant="classified">{t("stamp")}</StampBadge>}
      />

      {notice ? (
        <HazardBanner
          tone={notice.tone}
          role={notice.tone === "error" ? "alert" : "status"}
        >
          {notice.text}
        </HazardBanner>
      ) : null}

      {invitations.length > 0 ? (
        <section className={`${surfaceClassName} space-y-4 p-6`}>
          <h2 className="font-display text-2xl font-semibold text-paper">
            {t("pending")}
          </h2>
          <div className="grid gap-3">
            {invitations.map(({ invitation, campaignName, invitedByName }) => (
              <article
                key={invitation.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-rule bg-dossier/60 p-4"
              >
                <div className="space-y-1">
                  <p className="font-semibold text-paper">{campaignName}</p>
                  <p className="text-xs text-muted">
                    {t("invitedBy", {
                      name: invitedByName,
                      date: new Date(invitation.expiresAt).toLocaleDateString(
                        "pt-BR",
                      ),
                    })}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void respondToInvitation(invitation.id, true)
                    }
                    className={primaryButtonClassName}
                  >
                    {t("accept")}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void respondToInvitation(invitation.id, false)
                    }
                    className={secondaryButtonClassName}
                  >
                    {t("decline")}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {composerOpen ? (
        <CampaignCreationBoard
          name={form.name}
          description={form.description}
          isCreating={isCreating}
          isStartingPlay={isStartingPlay}
          linkedCounts={linkedCounts}
          labels={{
            creating: t("creating"),
            newCampaign: t("newCampaign"),
            name: t("name"),
            descriptionLabel: t("descriptionLabel"),
            cancel: t("cancel"),
            createOnly: "Criar Campanha",
            createAndPlay: "Criar e Jogar Agora",
          }}
          onNameChange={(value) =>
            setForm((current) => ({ ...current, name: value }))
          }
          onDescriptionChange={(value) =>
            setForm((current) => ({ ...current, description: value }))
          }
          onCancel={() => {
            setForm(EMPTY_FORM);
            setComposerOpen(campaigns.length === 0);
          }}
          onSubmit={handleCreateCampaign}
        />
      ) : null}

      <section className="space-y-4">
        <div className="border-b border-rule pb-2">
          <h2 className="font-display text-2xl font-semibold text-paper">
            {t("saved")}
          </h2>
          <p className="text-sm text-muted">{t("savedDescription")}</p>
        </div>

        {isLoading ? (
          <div
            role="status"
            aria-live="polite"
            className="flex min-h-40 flex-col items-center justify-center gap-3 font-mono text-xs uppercase tracking-widest text-muted"
          >
            <div className="lf-spinner h-6 w-6" aria-hidden="true" />
            <span>{t("loading")}</span>
          </div>
        ) : campaigns.length === 0 ? (
          <div className={`${surfaceClassName} p-6 text-sm text-muted`}>
            {t("emptyDirectory")}
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleCampaigns.map((campaign) => {
                const isGm = Boolean(
                  currentUserId && campaign.ownerUserId === currentUserId,
                );
                return (
                  <article
                    key={campaign.id}
                    className={`${surfaceClassName} flex flex-col justify-between gap-4 p-5`}
                  >
                    <div className="space-y-2">
                      <StampBadge variant={isGm ? "hazard" : "classified"}>
                        {isGm ? t("roles.gm") : t("roles.player")}
                      </StampBadge>
                      <h3 className="font-display text-xl font-semibold text-paper">
                        {campaign.name}
                      </h3>
                      <p className="text-sm text-muted">
                        {campaign.description || t("noDescription")}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t border-rule/60 pt-3">
                      <PlayCampaignButton
                        campaignId={campaign.id}
                        isGm={isGm}
                        isSessionActive={false}
                        variant="compact"
                      />
                      <Link
                        href={`/campaigns/${campaign.id}`}
                        className={secondaryButtonClassName}
                      >
                        <FolderOpen
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>Abrir dossiê</span>
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
            <ListPagination
              currentPage={safePage}
              totalItems={campaigns.length}
              pageSize={CAMPAIGN_PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="campanhas"
              variant="board"
            />
          </>
        )}
      </section>
    </main>
  );
}
