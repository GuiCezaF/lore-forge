"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  EditorialMasthead,
  HazardBanner,
  PageBackLink,
  StampBadge,
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  pageClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
  surfaceClassName,
  textareaClassName,
} from "@/app/components/app-ui";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";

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

export default function CampaignsPage() {
  const t = useTranslations("campaigns");
  const router = useRouter();
  const apiUrl = getBrowserApiUrl();

  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [invitations, setInvitations] = useState<InvitationSummary[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isCreating, setIsCreating] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "info" | "error";
    text: string;
  } | null>(null);

  async function loadDirectory() {
    setIsLoading(true);
    try {
      const [campaignsRes, invitationsRes, userRes] = await Promise.all([
        apiFetch(`${apiUrl}/campaigns`),
        apiFetch(`${apiUrl}/campaigns/invitations/mine`),
        apiFetch(`${apiUrl}/auth/me`),
      ]);
      if (userRes.ok) {
        const user = (await userRes.json()) as AuthUser;
        setCurrentUserId(user.id);
      }
      if (invitationsRes.ok) {
        const invData = (await invitationsRes.json()) as unknown;
        setInvitations(Array.isArray(invData) ? invData : []);
      }
      if (!campaignsRes.ok) {
        setNotice({ tone: "error", text: t("loadFailed") });
        return;
      }
      const list = (await campaignsRes.json()) as unknown;
      const items = Array.isArray(list) ? (list as CampaignSummary[]) : [];
      setCampaigns(items);
      if (items.length === 0) {
        setComposerOpen(true);
      }
    } catch {
      setNotice({ tone: "error", text: t("loadFailed") });
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadDirectory(), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      await loadDirectory();
    } catch {
      setNotice({ tone: "error", text: t("respondFailed") });
    }
  }

  async function handleCreateCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) return;
    setNotice(null);
    setIsCreating(true);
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
      router.push(`/campaigns/${created.id}`);
    } catch {
      setNotice({ tone: "error", text: t("createFailed") });
    } finally {
      setIsCreating(false);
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
        <form
          onSubmit={(event) => void handleCreateCampaign(event)}
          className={`${surfaceClassName} space-y-4 p-6`}
        >
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
              {t("creating")}
            </p>
            <h2 className="font-display text-2xl font-semibold text-paper">
              {t("newCampaign")}
            </h2>
          </div>
          <label className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>{t("name")}</span>
            <input
              type="text"
              required
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              className={inputClassName}
            />
          </label>
          <label className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>
              {t("descriptionLabel")}
            </span>
            <textarea
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              className={textareaClassName}
            />
          </label>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setForm(EMPTY_FORM);
                setComposerOpen(campaigns.length === 0);
              }}
              className={secondaryButtonClassName}
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className={primaryButtonClassName}
            >
              {t("save")}
            </button>
          </div>
        </form>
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {campaigns.map((campaign) => {
              const isGm = Boolean(
                currentUserId && campaign.ownerUserId === currentUserId,
              );
              return (
                <Link
                  key={campaign.id}
                  href={`/campaigns/${campaign.id}`}
                  className={`${surfaceClassName} flex flex-col justify-between gap-4 p-5 transition hover:border-hazard`}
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
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
