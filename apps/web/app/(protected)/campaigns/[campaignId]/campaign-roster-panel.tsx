"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  HazardBanner,
  dangerButtonClassName,
  fieldCaptionClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
  selectClassName,
  surfaceClassName,
} from "@/app/components/app-ui";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api-client";
import type {
  CampaignHubCharacter,
  CampaignHubDetail,
  EligibleSheet,
  HubNotice,
  NpcTemplateOption,
} from "./campaign-hub-types";
import { CampaignMembersPanel } from "./campaign-members-panel";

export function CampaignRosterPanel({
  campaign,
  apiUrl,
  currentUserId,
  eligibleSheets,
  npcTemplates,
  onReload,
  onNotice,
}: {
  campaign: CampaignHubDetail;
  apiUrl: string;
  currentUserId: string | null;
  eligibleSheets: EligibleSheet[];
  npcTemplates: NpcTemplateOption[];
  onReload: () => Promise<void>;
  onNotice: (notice: HubNotice | null) => void;
}) {
  const t = useTranslations("campaigns");
  const tHub = useTranslations("campaigns.hub");
  const router = useRouter();
  const isGm = campaign.viewerRole === "gm";

  const [selectedNpcId, setSelectedNpcId] = useState("");
  const [archiveTarget, setArchiveTarget] = useState<{
    character: CampaignHubCharacter;
    reason: "retired" | "deceased";
  } | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<EligibleSheet | null>(
    null,
  );

  const hasInactiveOwnCharacter = campaign.characters.some(
    (character) =>
      character.ownerUserId === currentUserId &&
      character.status === "inactive",
  );
  const activeNpcs = (campaign.npcs ?? []).filter(
    (npc) => npc.status !== "archived",
  );
  const archivedNpcs = (campaign.npcs ?? []).filter(
    (npc) => npc.status === "archived",
  );

  async function confirmArchivePc() {
    if (!archiveTarget) return;
    onNotice(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaign.id}/characters/${archiveTarget.character.id}/archive`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: archiveTarget.reason }),
        },
      );
      if (!response.ok) {
        onNotice({ tone: "error", text: tHub("archiveFailed") });
        return;
      }
      setArchiveTarget(null);
      await onReload();
    } catch {
      onNotice({ tone: "error", text: tHub("archiveFailed") });
    }
  }

  async function activateSheet(characterId: string) {
    onNotice(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaign.id}/characters/active`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ characterId }),
        },
      );
      if (!response.ok) {
        onNotice({ tone: "error", text: tHub("activateFailed") });
        return;
      }
      setReplaceTarget(null);
      onNotice({ tone: "info", text: tHub("activateSuccess") });
      await onReload();
    } catch {
      onNotice({ tone: "error", text: tHub("activateFailed") });
    }
  }

  async function handleAttachNpc() {
    if (!selectedNpcId) return;
    onNotice(null);
    try {
      const response = await apiFetch(
        `${apiUrl}/campaigns/${campaign.id}/npcs/${selectedNpcId}`,
        { method: "PUT" },
      );
      if (!response.ok) {
        onNotice({ tone: "error", text: tHub("attachNpcFailed") });
        return;
      }
      const npc = (await response.json()) as { id: string };
      router.push(`/characters/${npc.id}/edit`);
    } catch {
      onNotice({ tone: "error", text: tHub("attachNpcFailed") });
    }
  }

  return (
    <div className="space-y-6">
      <section className={`${surfaceClassName} space-y-4 p-6`}>
        <div>
          <h2 className="font-display text-2xl font-semibold text-paper">
            {tHub("pcsTitle")}
          </h2>
          <p className="mt-1 text-xs text-muted">{tHub("pcsHint")}</p>
        </div>

        {archiveTarget ? (
          <HazardBanner
            tone="warning"
            role="status"
            title={tHub("archiveConfirmTitle")}
          >
            <p>
              {tHub("archiveConfirmBody", {
                name: archiveTarget.character.name,
              })}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void confirmArchivePc()}
                className={dangerButtonClassName}
              >
                {tHub("confirmArchive")}
              </button>
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className={secondaryButtonClassName}
              >
                {t("cancel")}
              </button>
            </div>
          </HazardBanner>
        ) : null}

        {campaign.characters.length === 0 ? (
          <p className="text-sm text-muted">{tHub("pcsEmpty")}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {campaign.characters.map((character) => (
              <div
                key={character.id}
                className="flex flex-col justify-between gap-3 rounded-sm border border-rule/60 bg-dossier/50 p-4"
              >
                <Link
                  href={`/characters/${character.id}`}
                  className="space-y-1"
                >
                  <p className="font-semibold text-paper">{character.name}</p>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    {character.status}
                    {character.archiveReason
                      ? ` (${character.archiveReason})`
                      : ""}
                  </p>
                </Link>
                {isGm && character.status !== "archived" ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setArchiveTarget({ character, reason: "retired" })
                      }
                      className={secondaryButtonClassName}
                    >
                      {tHub("archiveRetired")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setArchiveTarget({ character, reason: "deceased" })
                      }
                      className={dangerButtonClassName}
                    >
                      {tHub("archiveDeceased")}
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {!isGm ? (
        <section className={`${surfaceClassName} space-y-4 p-6`}>
          <div>
            <h2 className="font-display text-xl font-semibold text-paper">
              {tHub("activeSheetTitle")}
            </h2>
            <p className="mt-1 text-xs text-muted">{tHub("activeSheetHint")}</p>
          </div>
          {replaceTarget ? (
            <HazardBanner
              tone="warning"
              role="status"
              title={tHub("replaceInactiveTitle")}
            >
              <p>{tHub("replaceInactiveBody")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void activateSheet(replaceTarget.id)}
                  className={dangerButtonClassName}
                >
                  {tHub("confirmReplace")}
                </button>
                <button
                  type="button"
                  onClick={() => setReplaceTarget(null)}
                  className={secondaryButtonClassName}
                >
                  {t("cancel")}
                </button>
              </div>
            </HazardBanner>
          ) : null}
          {eligibleSheets.length === 0 ? (
            <p className="text-xs text-muted">{tHub("noEligibleSheets")}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {eligibleSheets.map((sheet) => (
                <button
                  key={sheet.id}
                  type="button"
                  onClick={() => {
                    const needsConfirm =
                      sheet.status !== "inactive" && hasInactiveOwnCharacter;
                    if (needsConfirm) {
                      setReplaceTarget(sheet);
                    } else {
                      void activateSheet(sheet.id);
                    }
                  }}
                  className={secondaryButtonClassName}
                >
                  {tHub("useSheet", { name: sheet.name })}
                </button>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {isGm ? (
        <section className={`${surfaceClassName} space-y-4 p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold text-paper">
              {tHub("npcsTitle")}
            </h2>
            <Link
              href="/characters/npc/new"
              className={secondaryButtonClassName}
            >
              {tHub("createNpcLink")}
            </Link>
          </div>

          <div className="flex flex-wrap items-end gap-3 rounded-sm border border-rule/60 bg-dossier/40 p-4">
            <label className="w-full min-w-0 flex-1 space-y-2 sm:w-auto sm:min-w-[14rem]">
              <span className={fieldCaptionClassName}>
                {tHub("attachNpcLabel")}
              </span>
              <select
                value={selectedNpcId}
                onChange={(event) => setSelectedNpcId(event.target.value)}
                className={selectClassName}
              >
                <option value="">{tHub("attachNpcPlaceholder")}</option>
                {npcTemplates.map((npc) => (
                  <option key={npc.id} value={npc.id}>
                    {npc.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={!selectedNpcId}
              onClick={() => void handleAttachNpc()}
              className={primaryButtonClassName}
            >
              {tHub("attachNpc")}
            </button>
          </div>

          {activeNpcs.length === 0 && archivedNpcs.length === 0 ? (
            <p className="text-sm text-muted">{tHub("npcsEmpty")}</p>
          ) : (
            <div className="space-y-4">
              {activeNpcs.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {activeNpcs.map((npc) => (
                    <Link
                      key={npc.id}
                      href={`/characters/${npc.id}`}
                      className="rounded-sm border border-rule/60 bg-dossier/50 p-4 transition hover:border-hazard"
                    >
                      <p className="font-semibold text-paper">{npc.name}</p>
                      <p className="text-xs text-muted">
                        {npc.concept || npc.status}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : null}
              {archivedNpcs.length > 0 ? (
                <div className="space-y-2">
                  <p className={fieldCaptionClassName}>
                    {tHub("npcsArchived")}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {archivedNpcs.map((npc) => (
                      <Link
                        key={npc.id}
                        href={`/characters/${npc.id}`}
                        className="rounded-sm border border-rule/40 bg-ink p-4 opacity-80"
                      >
                        <p className="font-semibold text-paper">{npc.name}</p>
                        <p className="text-xs text-muted">
                          {npc.concept || npc.status}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </section>
      ) : null}

      <CampaignMembersPanel
        campaign={campaign}
        apiUrl={apiUrl}
        onReload={onReload}
        onNotice={onNotice}
      />
    </div>
  );
}
