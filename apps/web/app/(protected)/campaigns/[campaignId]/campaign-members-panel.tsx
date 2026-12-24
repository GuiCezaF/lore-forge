"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  HazardBanner,
  StampBadge,
  dangerButtonClassName,
  secondaryButtonClassName,
  surfaceClassName,
} from "@/app/components/app-ui";
import { apiFetch } from "@/lib/api-client";
import type {
  CampaignHubDetail,
  CampaignHubMember,
  HubNotice,
} from "./campaign-hub-types";

export function CampaignMembersPanel({
  campaign,
  apiUrl,
  onReload,
  onNotice,
}: {
  campaign: CampaignHubDetail;
  apiUrl: string;
  onReload: () => Promise<void>;
  onNotice: (notice: HubNotice | null) => void;
}) {
  const t = useTranslations("campaigns");
  const tHub = useTranslations("campaigns.hub");
  const isGm = campaign.viewerRole === "gm";
  const [removeMemberTarget, setRemoveMemberTarget] =
    useState<CampaignHubMember | null>(null);

  async function confirmRemoveMember() {
    if (!removeMemberTarget) return;
    onNotice(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaign.id}/members/${removeMemberTarget.userId}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        onNotice({ tone: "error", text: tHub("removeMemberFailed") });
        return;
      }
      setRemoveMemberTarget(null);
      await onReload();
    } catch {
      onNotice({ tone: "error", text: tHub("removeMemberFailed") });
    }
  }

  return (
    <section className={`${surfaceClassName} space-y-4 p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold text-paper">
          {tHub("membersTitle")}
        </h2>
        <StampBadge variant="classified">
          {tHub("memberCapacity", { count: campaign.members.length })}
        </StampBadge>
      </div>

      {removeMemberTarget ? (
        <HazardBanner tone="warning" role="status">
          <p>
            {tHub("removeMemberConfirm", { name: removeMemberTarget.name })}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void confirmRemoveMember()}
              className={dangerButtonClassName}
            >
              {tHub("confirmRemoveMember")}
            </button>
            <button
              type="button"
              onClick={() => setRemoveMemberTarget(null)}
              className={secondaryButtonClassName}
            >
              {t("cancel")}
            </button>
          </div>
        </HazardBanner>
      ) : null}

      <div className="space-y-2">
        {campaign.members.map((member) => {
          const ownedCharacters = campaign.characters.filter(
            (character) => character.ownerUserId === member.userId,
          );
          const memberSheet =
            ownedCharacters.find(
              (character) => character.status === "active",
            ) ??
            ownedCharacters.find(
              (character) => character.status === "inactive",
            ) ??
            ownedCharacters[0];
          return (
            <div
              key={member.userId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-rule/60 bg-dossier/50 px-4 py-3"
            >
              <div>
                <p className="font-semibold text-paper">{member.name}</p>
                <p className="font-mono text-xs text-muted">
                  {member.shortCode} · {t("player")} ·{" "}
                  {memberSheet?.status ?? tHub("memberNoSheet")}
                </p>
              </div>
              {isGm && member.userId !== campaign.ownerUserId ? (
                <button
                  type="button"
                  onClick={() => setRemoveMemberTarget(member)}
                  className={dangerButtonClassName}
                >
                  {tHub("removeMember")}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
