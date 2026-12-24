"use client";

import { type FormEvent, useState } from "react";
import { useTranslations } from "next-intl";
import {
  HazardBanner,
  dangerButtonClassName,
  fieldCaptionClassName,
  inputClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
  surfaceClassName,
} from "@/app/components/app-ui";
import { apiFetch } from "@/lib/api-client";
import type { HubNotice, ManagedInvitation } from "./campaign-hub-types";

export function CampaignGmAccessPanel({
  campaignId,
  apiUrl,
  invitations,
  spectatorActive,
  onInvitationsChanged,
  onSpectatorChanged,
  onNotice,
}: {
  campaignId: string;
  apiUrl: string;
  invitations: ManagedInvitation[];
  spectatorActive: boolean;
  onInvitationsChanged: () => Promise<void>;
  onSpectatorChanged: (active: boolean) => void;
  onNotice: (notice: HubNotice | null) => void;
}) {
  const t = useTranslations("campaigns");
  const tHub = useTranslations("campaigns.hub");

  const [inviteCode, setInviteCode] = useState("");
  const [spectatorLink, setSpectatorLink] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<
    "rotate" | "revoke" | null
  >(null);

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!inviteCode.trim()) return;
    onNotice(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaignId}/invitations`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ shortCode: inviteCode.trim() }),
        },
      );
      if (!response.ok) {
        onNotice({ tone: "error", text: t("inviteFailed") });
        return;
      }
      setInviteCode("");
      onNotice({ tone: "info", text: t("inviteSent") });
      await onInvitationsChanged();
    } catch {
      onNotice({ tone: "error", text: t("inviteFailed") });
    }
  }

  async function handleCancelInvitation(invitationId: string) {
    onNotice(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaignId}/invitations/${invitationId}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        onNotice({ tone: "error", text: t("cancelFailed") });
        return;
      }
      await onInvitationsChanged();
    } catch {
      onNotice({ tone: "error", text: t("cancelFailed") });
    }
  }

  async function generateSpectatorLink(path = "") {
    onNotice(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaignId}/spectator-access${path}`,
        { method: "POST" },
      );
      if (!response.ok) {
        onNotice({ tone: "error", text: tHub("spectatorError") });
        return;
      }
      const { token } = (await response.json()) as { token: string };
      onSpectatorChanged(true);
      setSpectatorLink(`${window.location.origin}/spectate/${token}`);
    } catch {
      onNotice({ tone: "error", text: tHub("spectatorError") });
    } finally {
      setPendingAction(null);
    }
  }

  async function handleRevokeSpectator() {
    onNotice(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaignId}/spectator-access`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        onNotice({ tone: "error", text: tHub("spectatorError") });
        return;
      }
      setSpectatorLink(null);
      onSpectatorChanged(false);
    } catch {
      onNotice({ tone: "error", text: tHub("spectatorError") });
    } finally {
      setPendingAction(null);
    }
  }

  async function handleCopyLink() {
    if (!spectatorLink) return;
    if (!navigator.clipboard?.writeText) {
      onNotice({ tone: "error", text: tHub("spectatorError") });
      return;
    }
    try {
      await navigator.clipboard.writeText(spectatorLink);
      onNotice({ tone: "info", text: tHub("copiedLink") });
    } catch {
      onNotice({ tone: "error", text: tHub("spectatorError") });
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className={`${surfaceClassName} space-y-5 p-6`}>
        <form
          onSubmit={(event) => void handleInvite(event)}
          className="space-y-3"
        >
          <div>
            <h2 className="font-display text-xl font-semibold text-paper">
              {tHub("inviteTitle")}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {tHub("inviteDescription")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              aria-label={tHub("inviteTitle")}
              placeholder={tHub("invitePlaceholder")}
              value={inviteCode}
              onChange={(event) => setInviteCode(event.target.value)}
              className={`${inputClassName} min-w-0 flex-1`}
            />
            <button type="submit" className={primaryButtonClassName}>
              {tHub("inviteSubmit")}
            </button>
          </div>
        </form>

        <div className="border-t border-rule/60 pt-4">
          <h3 className={fieldCaptionClassName}>
            {tHub("pendingInvitationsTitle")}
          </h3>
          {invitations.length === 0 ? (
            <p className="mt-2 text-xs text-muted">
              {tHub("pendingInvitationsEmpty")}
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {invitations.map((invitation) => (
                <li
                  key={invitation.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-rule/60 bg-dossier/50 px-3 py-2 text-sm text-paper"
                >
                  <span>
                    {invitation.invitedUserName}{" "}
                    <span className="font-mono text-xs text-muted">
                      ({invitation.invitedUserShortCode})
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCancelInvitation(invitation.id)}
                    className={secondaryButtonClassName}
                  >
                    {tHub("cancelInvitation")}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className={`${surfaceClassName} space-y-4 p-6`}>
        <div>
          <h2 className="font-display text-xl font-semibold text-paper">
            {tHub("spectatorTitle")}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {spectatorActive
              ? tHub("spectatorActiveHint")
              : tHub("spectatorDescription")}
          </p>
        </div>

        {!spectatorActive ? (
          <button
            type="button"
            onClick={() => void generateSpectatorLink()}
            className={primaryButtonClassName}
          >
            {tHub("generateLink")}
          </button>
        ) : (
          <div className="space-y-3">
            {spectatorLink ? (
              <div className="flex flex-wrap gap-2">
                <input
                  readOnly
                  aria-label={tHub("spectatorLinkLabel")}
                  value={spectatorLink}
                  className={`${inputClassName} min-w-0 flex-1 font-mono text-xs`}
                />
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className={secondaryButtonClassName}
                >
                  {tHub("copyLink")}
                </button>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPendingAction("rotate")}
                className={secondaryButtonClassName}
              >
                {tHub("rotateLink")}
              </button>
              <button
                type="button"
                onClick={() => setPendingAction("revoke")}
                className={dangerButtonClassName}
              >
                {tHub("revokeLink")}
              </button>
            </div>

            {pendingAction === "rotate" ? (
              <HazardBanner
                tone="warning"
                role="status"
                title={tHub("rotateConfirmTitle")}
              >
                <p>{tHub("rotateConfirmBody")}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void generateSpectatorLink("/rotate")}
                    className={dangerButtonClassName}
                  >
                    {tHub("confirmRotate")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction(null)}
                    className={secondaryButtonClassName}
                  >
                    {t("cancel")}
                  </button>
                </div>
              </HazardBanner>
            ) : null}

            {pendingAction === "revoke" ? (
              <HazardBanner
                tone="warning"
                role="status"
                title={tHub("revokeConfirmTitle")}
              >
                <p>{tHub("revokeConfirmBody")}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRevokeSpectator()}
                    className={dangerButtonClassName}
                  >
                    {tHub("confirmRevoke")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction(null)}
                    className={secondaryButtonClassName}
                  >
                    {t("cancel")}
                  </button>
                </div>
              </HazardBanner>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
