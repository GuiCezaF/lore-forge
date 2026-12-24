"use client";

import { useTranslations } from "next-intl";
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
  const isGm = campaign.viewerRole === "gm";

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <article className={`${surfaceClassName} space-y-2 p-5`}>
        <StampBadge variant="archive">{tHub("playSessionIdle")}</StampBadge>
        <h2 className="font-display text-xl font-semibold text-paper">
          {tHub("playSessionTitle")}
        </h2>
        <p className="text-xs text-muted">{tHub("playSessionHint")}</p>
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

      <article className={`${surfaceClassName} space-y-2 p-5`}>
        <StampBadge variant="archive">{tHub("clueBoardIdle")}</StampBadge>
        <h2 className="font-display text-xl font-semibold text-paper">
          {tHub("clueBoardTitle")}
        </h2>
        <p className="text-xs text-muted">{tHub("clueBoardHint")}</p>
      </article>
    </div>
  );
}
