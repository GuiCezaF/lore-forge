"use client";

import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  EditorialMasthead,
  HazardBanner,
  PageBackLink,
  StampBadge,
  dangerButtonClassName,
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  pageClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
  surfaceClassName,
  textareaClassName,
} from "@/app/components/app-ui";
import { useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import { getBrowserApiUrl } from "@/lib/api-url";
import { CampaignGmAccessPanel } from "./campaign-gm-access-panel";
import type {
  CampaignHubDetail,
  EligibleSheet,
  HubNotice,
  ManagedInvitation,
  NpcTemplateOption,
} from "./campaign-hub-types";
import { CampaignLaunchpad } from "./campaign-launchpad";
import { CampaignRosterPanel } from "./campaign-roster-panel";

type AuthUser = { id: string };

export default function CampaignHubPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const t = useTranslations("campaigns");
  const tHub = useTranslations("campaigns.hub");
  const router = useRouter();
  const apiUrl = getBrowserApiUrl();

  const [campaign, setCampaign] = useState<CampaignHubDetail | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [invitations, setInvitations] = useState<ManagedInvitation[]>([]);
  const [eligibleSheets, setEligibleSheets] = useState<EligibleSheet[]>([]);
  const [npcTemplates, setNpcTemplates] = useState<NpcTemplateOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<HubNotice | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: "", description: "" });
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isConfirmingLeave, setIsConfirmingLeave] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const loadedCampaignIdRef = useRef<string | null>(null);

  const loadGmExtras = useCallback(
    async (id: string, shouldCommit: () => boolean = () => true) => {
      const [invRes, npcRes] = await Promise.all([
        apiFetch(`${apiUrl}/campaigns/${id}/invitations`),
        apiFetch(`${apiUrl}/characters/npcs`),
      ]);
      if (!shouldCommit()) return;
      if (invRes.ok) {
        const invData = (await invRes.json()) as unknown;
        if (shouldCommit())
          setInvitations(Array.isArray(invData) ? invData : []);
      }
      if (npcRes.ok) {
        const npcs = (await npcRes.json()) as NpcTemplateOption[];
        if (shouldCommit())
          setNpcTemplates(
            npcs.filter((n) => n.status === "active" && !n.campaignId),
          );
      }
    },
    [apiUrl],
  );

  const reloadHub = useCallback(async () => {
    setReloadKey((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!campaignId) return;
    let isCancelled = false;
    const isActive = () => !isCancelled;

    async function fetchHub() {
      const isSwitchingCampaign = loadedCampaignIdRef.current !== campaignId;
      if (isSwitchingCampaign) {
        loadedCampaignIdRef.current = campaignId;
        setIsLoading(true);
        setCampaign(null);
        setLoadError(null);
        setInvitations([]);
        setNpcTemplates([]);
        setEligibleSheets([]);
      }
      try {
        const [userRes, campaignRes] = await Promise.all([
          apiFetch(`${apiUrl}/auth/me`),
          apiFetch(`${apiUrl}/campaigns/${campaignId}`),
        ]);
        if (isCancelled) return;
        if (userRes.ok) {
          const user = (await userRes.json()) as AuthUser;
          if (isCancelled) return;
          setCurrentUserId(user.id);
        }
        if (!campaignRes.ok) {
          setLoadError(
            campaignRes.status === 404
              ? tHub("notFound")
              : campaignRes.status === 401
                ? tHub("unauthorized")
                : tHub("loadFailed"),
          );
          return;
        }
        const data = (await campaignRes.json()) as CampaignHubDetail;
        if (isCancelled) return;
        setCampaign(data);
        setLoadError(null);
        setEditForm({
          name: data.name,
          description: data.description ?? "",
        });
        if (data.viewerRole === "gm") {
          await loadGmExtras(data.id, isActive);
        } else {
          setInvitations([]);
          setNpcTemplates([]);
          const sheetsRes = await apiFetch(`${apiUrl}/characters`);
          if (isCancelled || !sheetsRes.ok) return;
          const all = (await sheetsRes.json()) as EligibleSheet[];
          if (isCancelled) return;
          setEligibleSheets(
            all.filter(
              (sheet) =>
                sheet.kind === "pc" &&
                ((sheet.status === "active" && sheet.campaignId === null) ||
                  (sheet.status === "inactive" &&
                    sheet.campaignId === data.id)),
            ),
          );
        }
      } catch {
        if (!isCancelled) setLoadError(tHub("loadFailed"));
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }

    void fetchHub();
    return () => {
      isCancelled = true;
    };
  }, [apiUrl, campaignId, loadGmExtras, reloadKey, tHub]);

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!campaign || !editForm.name.trim()) return;
    setNotice(null);
    try {
      const response = await apiFetch(`${apiUrl}/campaigns/${campaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name.trim(),
          description: editForm.description.trim() || null,
        }),
      });
      if (!response.ok) {
        setNotice({ tone: "error", text: tHub("updateFailed") });
        return;
      }
      setIsEditing(false);
      await reloadHub();
    } catch {
      setNotice({ tone: "error", text: tHub("updateFailed") });
    }
  }

  async function handleConfirmDelete() {
    if (!campaign) return;
    setNotice(null);
    try {
      const response = await apiFetch(`${apiUrl}/campaigns/${campaign.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setNotice({ tone: "error", text: tHub("deleteFailed") });
        return;
      }
      router.push("/campaigns");
    } catch {
      setNotice({ tone: "error", text: tHub("deleteFailed") });
    }
  }

  async function handleConfirmLeave() {
    if (!campaign) return;
    setNotice(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaign.id}/membership`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        setNotice({ tone: "error", text: tHub("leaveFailed") });
        return;
      }
      router.push("/campaigns");
    } catch {
      setNotice({ tone: "error", text: tHub("leaveFailed") });
    }
  }

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-64 flex-col items-center justify-center gap-3 font-mono text-xs uppercase tracking-widest text-muted"
      >
        <div className="lf-spinner h-6 w-6" aria-hidden="true" />
        <span>{tHub("loading")}</span>
      </div>
    );
  }

  if (loadError || !campaign) {
    return (
      <main className={`${pageClassName} mx-auto w-full max-w-4xl`}>
        <PageBackLink href="/campaigns">{tHub("backToDirectory")}</PageBackLink>
        <HazardBanner tone="error" role="alert">
          {loadError ?? tHub("loadFailed")}
        </HazardBanner>
      </main>
    );
  }

  const isGm = campaign.viewerRole === "gm";
  const activePlayerSheet = campaign.characters.find(
    (character) =>
      character.ownerUserId === currentUserId && character.status === "active",
  );

  return (
    <main className={`${pageClassName} mx-auto w-full max-w-6xl`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageBackLink href="/campaigns">{tHub("backToDirectory")}</PageBackLink>
        <div className="flex flex-wrap gap-2">
          {isGm ? (
            <>
              <button
                type="button"
                onClick={() => setIsEditing((open) => !open)}
                className={secondaryButtonClassName}
              >
                {tHub("editCampaign")}
              </button>
              <button
                type="button"
                onClick={() => setIsConfirmingDelete(true)}
                className={dangerButtonClassName}
              >
                {tHub("deleteCampaign")}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsConfirmingLeave(true)}
              className={dangerButtonClassName}
            >
              {tHub("leaveCampaign")}
            </button>
          )}
        </div>
      </div>

      <EditorialMasthead
        edition={tHub("edition")}
        title={campaign.name}
        subtitle={campaign.description || t("noDescription")}
        stamp={
          <StampBadge variant={isGm ? "hazard" : "classified"}>
            {isGm ? tHub("roleGm") : tHub("rolePlayer")}
          </StampBadge>
        }
      />

      {notice ? (
        <HazardBanner
          tone={notice.tone}
          role={notice.tone === "error" ? "alert" : "status"}
        >
          {notice.text}
        </HazardBanner>
      ) : null}

      {isGm && isConfirmingDelete ? (
        <HazardBanner
          tone="warning"
          role="status"
          title={tHub("deleteConfirmTitle")}
        >
          <p>{tHub("deleteConfirmBody")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleConfirmDelete()}
              className={dangerButtonClassName}
            >
              {tHub("confirmDelete")}
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmingDelete(false)}
              className={secondaryButtonClassName}
            >
              {t("cancel")}
            </button>
          </div>
        </HazardBanner>
      ) : null}

      {!isGm && isConfirmingLeave ? (
        <HazardBanner
          tone="warning"
          role="status"
          title={tHub("leaveConfirmTitle")}
        >
          <p>{tHub("leaveConfirmBody")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleConfirmLeave()}
              className={dangerButtonClassName}
            >
              {tHub("confirmLeave")}
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmingLeave(false)}
              className={secondaryButtonClassName}
            >
              {t("cancel")}
            </button>
          </div>
        </HazardBanner>
      ) : null}

      {isGm && isEditing ? (
        <form
          onSubmit={(event) => void handleSaveEdit(event)}
          className={`${surfaceClassName} space-y-4 p-6`}
        >
          <label className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>{t("name")}</span>
            <input
              type="text"
              required
              value={editForm.name}
              onChange={(event) =>
                setEditForm((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
              className={inputClassName}
            />
          </label>
          <label className={fieldLabelClassName}>
            <span className={fieldCaptionClassName}>
              {t("descriptionLabel")}
            </span>
            <textarea
              value={editForm.description}
              onChange={(event) =>
                setEditForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              className={textareaClassName}
            />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className={secondaryButtonClassName}
            >
              {t("cancel")}
            </button>
            <button type="submit" className={primaryButtonClassName}>
              {t("save")}
            </button>
          </div>
        </form>
      ) : null}

      <CampaignLaunchpad
        campaign={campaign}
        activePlayerSheet={activePlayerSheet}
      />

      <CampaignRosterPanel
        campaign={campaign}
        apiUrl={apiUrl}
        currentUserId={currentUserId}
        eligibleSheets={eligibleSheets}
        npcTemplates={npcTemplates}
        onReload={reloadHub}
        onNotice={setNotice}
      />

      {isGm ? (
        <CampaignGmAccessPanel
          campaignId={campaign.id}
          apiUrl={apiUrl}
          invitations={invitations}
          spectatorActive={Boolean(campaign.spectatorAccess?.isActive)}
          onInvitationsChanged={() => loadGmExtras(campaign.id)}
          onSpectatorChanged={(isActive) =>
            setCampaign((current) =>
              current ? { ...current, spectatorAccess: { isActive } } : current,
            )
          }
          onNotice={setNotice}
        />
      ) : null}
    </main>
  );
}
