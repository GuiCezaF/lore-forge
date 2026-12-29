"use client";

import { useTranslations } from "next-intl";
import { PlayCampaignButton } from "@/app/components/play-campaign-button";
import {
  StampBadge,
  primaryButtonClassName,
  surfaceClassName,
} from "@/app/components/app-ui";
import { Link } from "@/i18n/navigation";
import type {
  CampaignHubCharacter,
  CampaignHubDetail,
} from "./campaign-hub-types";

export function CampaignLaunchpad({
  campaign,
  activePlayerSheet,
}: {
  campaign: CampaignHubDetail;
  activePlayerSheet: CampaignHubCharacter | undefined;
}) {
  const tHub = useTranslations("campaigns.hub");
  const t = useTranslations("launchpad");
  const isGm = campaign.viewerRole === "gm";
  const isSessionActive = campaign.playSession.status === "active";

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <article
        className={`${surfaceClassName} flex flex-col justify-between gap-4 p-5`}
      >
        <div className="space-y-2">
          <StampBadge variant={isSessionActive ? "hazard" : "archive"}>
            {isSessionActive ? t("statusActive") : t("statusIdle")}
          </StampBadge>
          <h2 className="font-display text-xl font-semibold text-paper">
            {tHub("playSessionTitle")}
          </h2>
          <p className="text-xs text-muted">
            {isSessionActive ? t("sessionHintActive") : t("sessionHintIdle")}
          </p>
        </div>
        <PlayCampaignButton
          campaignId={campaign.id}
          isGm={isGm}
          isSessionActive={isSessionActive}
          label={isGm ? t("startSession") : t("openTable")}
          activeLabel={t("enterSession")}
        />
      </article>

      <article
        className={`${surfaceClassName} flex flex-col justify-between gap-3 p-5`}
      >
        <div className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-paper">
            {tHub("cluesTitle")}
          </h2>
          <p className="text-xs text-muted">
            {isGm
              ? tHub("cluesHint")
              : activePlayerSheet
                ? activePlayerSheet.name
                : tHub("noActiveSheet")}
          </p>
        </div>
        {isGm ? (
          <Link
            href={`/campaigns/${campaign.id}/clues`}
            className={primaryButtonClassName}
          >
            {tHub("cluesManage")}
          </Link>
        ) : activePlayerSheet ? (
          <Link
            href={`/characters/${activePlayerSheet.id}`}
            className={primaryButtonClassName}
          >
            {tHub("openActiveSheet")}
          </Link>
        ) : (
          <Link href="/characters/new" className={primaryButtonClassName}>
            {tHub("createCharacterLink")}
          </Link>
        )}
      </article>

      <article
        className={`${surfaceClassName} flex flex-col justify-between gap-4 p-5`}
      >
        <div className="space-y-2">
          <StampBadge variant={isSessionActive ? "hazard" : "archive"}>
            {isSessionActive ? t("clueBoardActive") : t("clueBoardIdle")}
          </StampBadge>
          <h2 className="font-display text-xl font-semibold text-paper">
            {tHub("clueBoardTitle")}
          </h2>
          <p className="text-xs text-muted">
            {isSessionActive ? t("clueBoardHint") : tHub("clueBoardHint")}
          </p>
        </div>
        <Link
          href={`/campaigns/${campaign.id}/play?tab=clue-board`}
          className={primaryButtonClassName}
        >
          {t("openClueBoard")}
        </Link>
      </article>
    </div>
  );
}
