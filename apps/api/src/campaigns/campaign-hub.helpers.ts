import { and, eq, isNull, or } from 'drizzle-orm';
import type { Database } from '../database/database.types';
import {
  campaignMembers,
  campaignSpectatorAccess,
  campaigns,
  characters,
  playSessions,
  users,
} from '../database/schema';
import type {
  CampaignHubResponseDto,
  CampaignNpcSummaryDto,
  CampaignResponseDto,
} from './campaigns.dto';

export function toCampaignResponseDto(
  row: typeof campaigns.$inferSelect,
): CampaignResponseDto {
  return {
    id: row.id,
    ownerUserId: row.ownerUserId ?? null,
    name: row.name,
    description: row.description ?? null,
    coverImageAssetId: row.coverImageAssetId ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt ?? null,
  };
}

export async function fetchCampaignHubSummary(
  db: Database,
  params: {
    userId: string;
    campaignId: string;
    campaign: typeof campaigns.$inferSelect;
    isManager: boolean;
  },
): Promise<CampaignHubResponseDto> {
  const { userId, campaignId, campaign, isManager } = params;

  const [members, campaignCharacters, activeSessions] = await Promise.all([
    db
      .select({
        userId: users.id,
        shortCode: users.shortCode,
        name: users.name,
        picture: users.picture,
      })
      .from(campaignMembers)
      .innerJoin(users, eq(users.id, campaignMembers.userId))
      .where(eq(campaignMembers.campaignId, campaignId)),
    db
      .select({
        id: characters.id,
        ownerUserId: characters.ownerUserId,
        name: characters.name,
        status: characters.status,
        archiveReason: characters.archiveReason,
        campaignAttachedAt: characters.campaignAttachedAt,
        statusChangedAt: characters.statusChangedAt,
      })
      .from(characters)
      .where(
        and(
          eq(characters.campaignId, campaignId),
          eq(characters.kind, 'pc'),
          isNull(characters.deletedAt),
          isManager
            ? undefined
            : or(
                eq(characters.status, 'active'),
                eq(characters.ownerUserId, userId),
              ),
        ),
      ),
    db
      .select({ id: playSessions.id })
      .from(playSessions)
      .where(
        and(
          eq(playSessions.campaignId, campaignId),
          eq(playSessions.status, 'active'),
        ),
      )
      .limit(1),
  ]);
  const activeSession = activeSessions[0];

  const base: CampaignHubResponseDto = {
    ...toCampaignResponseDto(campaign),
    members: members.map((member) => ({
      userId: member.userId,
      shortCode: member.shortCode,
      name: member.name,
      picture: member.picture ?? undefined,
      role: 'player',
    })),
    characters: campaignCharacters.map((character) => ({
      ...character,
      ownerUserId: character.ownerUserId ?? null,
      archiveReason: character.archiveReason ?? null,
      campaignAttachedAt: character.campaignAttachedAt ?? null,
    })),
    viewerRole: isManager ? 'gm' : 'player',
    playSession: activeSession
      ? { status: 'active', activeSessionId: activeSession.id }
      : { status: 'idle', activeSessionId: null },
  };

  if (!isManager) {
    return base;
  }

  const [attachedNpcs, spectatorRows] = await Promise.all([
    db
      .select({
        id: characters.id,
        name: characters.name,
        npcMode: characters.npcMode,
        status: characters.status,
        concept: characters.concept,
        archiveReason: characters.archiveReason,
        campaignAttachedAt: characters.campaignAttachedAt,
        statusChangedAt: characters.statusChangedAt,
      })
      .from(characters)
      .where(
        and(
          eq(characters.campaignId, campaignId),
          eq(characters.kind, 'npc'),
          isNull(characters.deletedAt),
        ),
      ),
    db
      .select({ campaignId: campaignSpectatorAccess.campaignId })
      .from(campaignSpectatorAccess)
      .where(eq(campaignSpectatorAccess.campaignId, campaignId)),
  ]);

  const npcs: CampaignNpcSummaryDto[] = attachedNpcs.map((npc) => ({
    id: npc.id,
    name: npc.name,
    npcMode: npc.npcMode ?? null,
    status: npc.status,
    concept: npc.concept ?? null,
    archiveReason: npc.archiveReason ?? null,
    campaignAttachedAt: npc.campaignAttachedAt ?? null,
    statusChangedAt: npc.statusChangedAt,
  }));

  return {
    ...base,
    npcs,
    spectatorAccess: {
      isActive: spectatorRows.length > 0,
    },
  };
}
