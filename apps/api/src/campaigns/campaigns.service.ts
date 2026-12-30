import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { and, eq, inArray, isNull, lt, sql } from 'drizzle-orm';
import { deleteClueBoardEntriesForCampaign } from '../campaign-clues/clue-board-cascade';
import { CACHE_KEYS } from '../cache/cache-keys';
import { listCampaignParticipantUserIds } from '../cache/list-campaign-participant-user-ids';
import { RedisCacheService } from '../cache/redis-cache.service';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import {
  campaignMembers,
  campaignSpectatorAccess,
  campaignInvitations,
  campaigns,
  campaignCharacterStates,
  characters,
  mediaAssets,
  users,
  type CampaignMemberRole,
  npcAbilities,
  npcAttacks,
  npcResistances,
  npcStatBlocks,
} from '../database/schema';
import { UsersService } from '../users/users.service';
import { CampaignCharactersService } from './campaign-characters.service';
import {
  fetchCampaignHubSummary,
  toCampaignResponseDto,
} from './campaign-hub.helpers';
import type {
  CampaignHubResponseDto,
  CampaignInvitationItemDto,
  CampaignResponseDto,
  UpdateCampaignDto,
} from './campaigns.dto';
import { PlaySessionRealtimeService } from '../play-sessions/play-session-realtime.service';
import { isUuid } from '../play-sessions/play-sessions.validation';

@Injectable()
export class CampaignsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly usersService: UsersService,
    private readonly campaignCharactersService: CampaignCharactersService,
    @Optional() private readonly realtime?: PlaySessionRealtimeService,
    @Optional() private readonly cache?: RedisCacheService,
  ) {}

  async listMyCampaigns(userId: string): Promise<CampaignResponseDto[]> {
    if (!this.cache) {
      return this.loadMyCampaigns(userId);
    }
    return this.cache.getOrSet(
      CACHE_KEYS.campaignsList(userId),
      this.cache.getListTtlSeconds(),
      () => this.loadMyCampaigns(userId),
    );
  }

  private async loadMyCampaigns(
    userId: string,
  ): Promise<CampaignResponseDto[]> {
    const owned = await this.db
      .select()
      .from(campaigns)
      .where(
        and(eq(campaigns.ownerUserId, userId), isNull(campaigns.deletedAt)),
      );

    const memberRows = await this.db
      .select({ campaignId: campaignMembers.campaignId })
      .from(campaignMembers)
      .innerJoin(campaigns, eq(campaigns.id, campaignMembers.campaignId))
      .where(
        and(eq(campaignMembers.userId, userId), isNull(campaigns.deletedAt)),
      );

    const memberIds = [...new Set(memberRows.map((row) => row.campaignId))];
    const memberCampaigns =
      memberIds.length > 0
        ? await this.db
            .select()
            .from(campaigns)
            .where(
              and(
                isNull(campaigns.deletedAt),
                inArray(campaigns.id, memberIds),
              ),
            )
        : [];

    const all = [...owned, ...memberCampaigns];
    const uniqueById = new Map(all.map((row) => [row.id, row]));
    return [...uniqueById.values()]
      .sort(
        (left, right) =>
          new Date(right.createdAt).getTime() -
          new Date(left.createdAt).getTime(),
      )
      .map((row) => toCampaignResponseDto(row));
  }

  async createCampaign(
    userId: string,
    body: { name: string; description?: string | null },
  ): Promise<CampaignResponseDto> {
    if (!body.name.trim()) {
      throw new BadRequestException('Campaign name is required');
    }

    const [campaign] = await this.db
      .insert(campaigns)
      .values({
        ownerUserId: userId,
        name: body.name.trim(),
        description: body.description?.trim() || null,
      })
      .returning();

    await this.cache?.invalidateCampaignsList([userId]);
    return toCampaignResponseDto(campaign);
  }

  async attachNpc(userId: string, campaignId: string, npcId: string) {
    const access = await this.getCampaignAccess(userId, campaignId);
    if (!access) throw new NotFoundException('Campaign not found');
    if (!access.isManager)
      throw new ForbiddenException('Only the GM can add NPCs');
    const attachedNpc = await this.db.transaction(async (tx) => {
      const [npc] = await tx
        .select()
        .from(characters)
        .where(
          and(
            eq(characters.id, npcId),
            eq(characters.ownerUserId, userId),
            eq(characters.kind, 'npc'),
            eq(characters.status, 'active'),
            isNull(characters.deletedAt),
          ),
        )
        .for('update');
      if (!npc) throw new NotFoundException('Active NPC sheet not found');
      if (npc.campaignId && npc.campaignId !== campaignId)
        throw new ConflictException('An NPC cannot move to another campaign');
      if (npc.campaignId === campaignId) return npc;
      const now = new Date().toISOString();
      const [attached] = await tx
        .update(characters)
        .set({ campaignId, campaignAttachedAt: now, updatedAt: now })
        .where(eq(characters.id, npc.id))
        .returning();
      if (attached.npcMode === 'threat')
        await tx
          .insert(campaignCharacterStates)
          .values({
            characterId: attached.id,
            currentHp: 0,
            currentSan: 0,
            currentEp: 0,
          })
          .onConflictDoNothing();
      return attached;
    });
    await this.cache?.invalidateCharactersList([userId]);
    await this.cache?.invalidateNpcsList([userId]);
    return attachedNpc;
  }

  async createNpcSnapshot(
    userId: string,
    campaignId: string,
    templateId: string,
  ) {
    const access = await this.getCampaignAccess(userId, campaignId);
    if (!access) throw new NotFoundException('Campaign not found');
    if (!access.isManager)
      throw new ForbiddenException('Only the GM can add Campaign NPCs');

    const createdSnapshot = await this.db.transaction(async (tx) => {
      const [template] = await tx
        .select()
        .from(characters)
        .where(
          and(
            eq(characters.id, templateId),
            eq(characters.ownerUserId, userId),
            eq(characters.kind, 'npc'),
            eq(characters.status, 'active'),
            isNull(characters.campaignId),
            isNull(characters.deletedAt),
          ),
        );
      if (!template)
        throw new NotFoundException('Published NPC template not found');
      const now = new Date().toISOString();
      const [snapshot] = await tx
        .insert(characters)
        .values({
          ownerUserId: userId,
          campaignId,
          campaignAttachedAt: now,
          sourceCharacterId: template.id,
          kind: 'npc',
          status: 'active',
          npcMode: template.npcMode,
          rulesetVersion: template.rulesetVersion,
          name: template.name,
          concept: template.concept,
          gender: template.gender,
          age: template.age,
          appearance: template.appearance,
          personality: template.personality,
          history: template.history,
          objective: template.objective,
          playerNotes: template.playerNotes,
          origin: template.origin,
          characterClass: template.characterClass,
          path: template.path,
          nex: template.nex,
          agility: template.agility,
          strength: template.strength,
          intellect: template.intellect,
          presence: template.presence,
          vigor: template.vigor,
          imageAssetId: template.imageAssetId,
          statusChangedAt: now,
          updatedAt: now,
        })
        .returning();
      const [[block], attacks, resistances, abilities] = await Promise.all([
        tx
          .select()
          .from(npcStatBlocks)
          .where(eq(npcStatBlocks.characterId, template.id)),
        tx
          .select()
          .from(npcAttacks)
          .where(eq(npcAttacks.characterId, template.id)),
        tx
          .select()
          .from(npcResistances)
          .where(eq(npcResistances.characterId, template.id)),
        tx
          .select()
          .from(npcAbilities)
          .where(eq(npcAbilities.characterId, template.id)),
      ]);
      if (block)
        await tx.insert(npcStatBlocks).values({
          ...block,
          characterId: snapshot.id,
          updatedAt: now,
        });
      if (attacks.length)
        await tx.insert(npcAttacks).values(
          attacks.map((entry) => ({
            characterId: snapshot.id,
            name: entry.name,
            test: entry.test,
            damage: entry.damage,
            range: entry.range,
            critical: entry.critical,
            effect: entry.effect,
            sortOrder: entry.sortOrder,
          })),
        );
      if (resistances.length)
        await tx.insert(npcResistances).values(
          resistances.map((entry) => ({
            characterId: snapshot.id,
            damageType: entry.damageType,
            value: entry.value,
            kind: entry.kind,
          })),
        );
      if (abilities.length)
        await tx.insert(npcAbilities).values(
          abilities.map((entry) => ({
            characterId: snapshot.id,
            name: entry.name,
            description: entry.description,
            actionCost: entry.actionCost,
            sortOrder: entry.sortOrder,
          })),
        );
      return snapshot;
    });
    await this.cache?.invalidateCharactersList([userId]);
    await this.cache?.invalidateNpcsList([userId]);
    return createdSnapshot;
  }

  async getCampaign(
    userId: string,
    campaignId: string,
  ): Promise<CampaignHubResponseDto> {
    const access = await this.getCampaignAccess(userId, campaignId);
    if (!access) {
      throw new NotFoundException('Campaign not found');
    }

    return fetchCampaignHubSummary(this.db, {
      userId,
      campaignId,
      campaign: access.campaign,
      isManager: access.isManager,
    });
  }

  async updateCampaign(
    userId: string,
    campaignId: string,
    body: UpdateCampaignDto,
  ): Promise<CampaignResponseDto> {
    const access = await this.getCampaignAccess(userId, campaignId);
    if (!access) {
      throw new NotFoundException('Campaign not found');
    }
    if (!access.isManager) {
      throw new ForbiddenException('Only the GM can edit the campaign');
    }

    const payload = this.parseUpdateCampaignBody(body);
    let coverImageAssetId = access.campaign.coverImageAssetId;
    if (payload.coverImageAssetId !== undefined) {
      if (payload.coverImageAssetId === null) {
        coverImageAssetId = null;
      } else {
        const [asset] = await this.db
          .select({
            id: mediaAssets.id,
            ownerUserId: mediaAssets.ownerUserId,
            campaignId: mediaAssets.campaignId,
          })
          .from(mediaAssets)
          .where(
            and(
              eq(mediaAssets.id, payload.coverImageAssetId),
              isNull(mediaAssets.deletedAt),
            ),
          );
        if (!asset) {
          throw new NotFoundException('Cover image asset not found');
        }
        if (asset.ownerUserId !== userId && asset.campaignId !== campaignId) {
          throw new ForbiddenException('Cover image asset is not accessible');
        }
        coverImageAssetId = payload.coverImageAssetId;
      }
    }

    const [updated] = await this.db
      .update(campaigns)
      .set({
        name:
          payload.name === undefined
            ? access.campaign.name
            : payload.name.trim(),
        description:
          payload.description === undefined
            ? access.campaign.description
            : payload.description === null
              ? null
              : payload.description.trim() || null,
        coverImageAssetId,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(campaigns.id, campaignId))
      .returning();

    const participants = this.cache
      ? await listCampaignParticipantUserIds(this.db, campaignId)
      : [];
    await this.cache?.invalidateCampaignsList(participants);
    return toCampaignResponseDto(updated);
  }

  async deleteCampaign(userId: string, campaignId: string): Promise<void> {
    const access = await this.getCampaignAccess(userId, campaignId);
    if (!access) {
      throw new NotFoundException('Campaign not found');
    }
    if (!access.isManager) {
      throw new ForbiddenException('Only the GM can delete the campaign');
    }

    const now = new Date().toISOString();
    const participants = this.cache
      ? await listCampaignParticipantUserIds(this.db, campaignId)
      : [];
    const removedClueIds = await this.db.transaction(async (tx) => {
      const deletedBoardClues = await deleteClueBoardEntriesForCampaign(
        tx,
        campaignId,
      );
      await tx
        .delete(campaignSpectatorAccess)
        .where(eq(campaignSpectatorAccess.campaignId, campaignId));
      await tx
        .update(campaigns)
        .set({ deletedAt: now, updatedAt: now })
        .where(eq(campaigns.id, campaignId));
      await tx
        .update(characters)
        .set({
          status: 'archived',
          archiveReason: 'campaign-deleted',
          frozenAt: now,
          statusChangedAt: now,
          updatedAt: now,
        })
        .where(eq(characters.campaignId, campaignId));
      return deletedBoardClues;
    });
    for (const clueId of [...new Set(removedClueIds)]) {
      this.realtime?.emitClueBoardUpdated(campaignId, {
        campaignId,
        clueId,
        action: 'removed',
      });
    }
    this.realtime?.revokeCampaign(campaignId, 'campaign-deleted');
    await Promise.all([
      this.cache?.invalidateCampaignsList(participants),
      this.cache?.invalidateItemsList(participants),
      this.cache?.invalidateCharactersList(participants),
      this.cache?.invalidateNpcsList(participants),
      this.cache?.invalidateMonstersList([access.campaign.ownerUserId]),
    ]);
    // A campaign-bound sheet is historical once its campaign ends.  It stays
    // visible to its owner as an archived record and can only be copied.
  }

  async removeMember(
    userId: string,
    campaignId: string,
    memberUserId: string,
  ): Promise<void> {
    await this.campaignCharactersService.leaveCampaign(
      userId,
      campaignId,
      memberUserId,
    );
  }

  async invitePlayer(userId: string, campaignId: string, shortCode: string) {
    const player = await this.usersService.findPublicByShortCode(shortCode);
    return this.db.transaction(async (tx) => {
      const [campaign] = await tx
        .select({ ownerUserId: campaigns.ownerUserId })
        .from(campaigns)
        .where(and(eq(campaigns.id, campaignId), isNull(campaigns.deletedAt)))
        .for('update');
      if (!campaign) throw new NotFoundException('Campaign not found');
      if (campaign.ownerUserId !== userId)
        throw new ForbiddenException(
          'Only the campaign owner can invite players',
        );
      const now = new Date().toISOString();
      await tx
        .update(campaignInvitations)
        .set({ status: 'expired', resolvedAt: now })
        .where(
          and(
            eq(campaignInvitations.campaignId, campaignId),
            eq(campaignInvitations.status, 'pending'),
            lt(campaignInvitations.expiresAt, now),
          ),
        );
      if (player.id === userId)
        throw new ConflictException('The campaign owner cannot be invited');
      const [member] = await tx
        .select({ userId: campaignMembers.userId })
        .from(campaignMembers)
        .where(
          and(
            eq(campaignMembers.campaignId, campaignId),
            eq(campaignMembers.userId, player.id),
          ),
        );
      if (member)
        throw new ConflictException('This player is already a campaign member');
      const [pending] = await tx
        .select({ id: campaignInvitations.id })
        .from(campaignInvitations)
        .where(
          and(
            eq(campaignInvitations.campaignId, campaignId),
            eq(campaignInvitations.invitedUserId, player.id),
            eq(campaignInvitations.status, 'pending'),
          ),
        );
      if (pending)
        throw new ConflictException('A pending invitation already exists');
      const [members] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(campaignMembers)
        .where(eq(campaignMembers.campaignId, campaignId));
      const [invitations] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(campaignInvitations)
        .where(
          and(
            eq(campaignInvitations.campaignId, campaignId),
            eq(campaignInvitations.status, 'pending'),
          ),
        );
      if (members.count + invitations.count >= 9)
        throw new ConflictException('Campaign capacity is full');
      const [invitation] = await tx
        .insert(campaignInvitations)
        .values({
          campaignId,
          invitedUserId: player.id,
          invitedByUserId: userId,
          expiresAt: new Date(
            Date.now() + 14 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        })
        .returning();
      return invitation;
    });
  }

  async cancelInvitation(
    userId: string,
    campaignId: string,
    invitationId: string,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [campaign] = await tx
        .select({ ownerUserId: campaigns.ownerUserId })
        .from(campaigns)
        .where(and(eq(campaigns.id, campaignId), isNull(campaigns.deletedAt)))
        .for('update');
      if (!campaign) throw new NotFoundException('Campaign not found');
      if (campaign.ownerUserId !== userId)
        throw new ForbiddenException(
          'Only the campaign owner can cancel invitations',
        );
      const now = new Date().toISOString();
      await tx
        .update(campaignInvitations)
        .set({ status: 'expired', resolvedAt: now })
        .where(
          and(
            eq(campaignInvitations.campaignId, campaignId),
            eq(campaignInvitations.status, 'pending'),
            lt(campaignInvitations.expiresAt, now),
          ),
        );
      const result = await tx
        .update(campaignInvitations)
        .set({ status: 'cancelled', resolvedAt: now })
        .where(
          and(
            eq(campaignInvitations.id, invitationId),
            eq(campaignInvitations.campaignId, campaignId),
            eq(campaignInvitations.status, 'pending'),
          ),
        )
        .returning({ id: campaignInvitations.id });
      if (!result.length)
        throw new NotFoundException('Pending invitation not found');
    });
  }

  async listMyInvitations(userId: string) {
    const now = new Date().toISOString();
    await this.db
      .update(campaignInvitations)
      .set({ status: 'expired', resolvedAt: now })
      .where(
        and(
          eq(campaignInvitations.invitedUserId, userId),
          eq(campaignInvitations.status, 'pending'),
          lt(campaignInvitations.expiresAt, now),
        ),
      );
    return this.db
      .select({
        invitation: campaignInvitations,
        campaignName: campaigns.name,
        invitedByName: users.name,
      })
      .from(campaignInvitations)
      .innerJoin(campaigns, eq(campaigns.id, campaignInvitations.campaignId))
      .innerJoin(users, eq(users.id, campaignInvitations.invitedByUserId))
      .where(
        and(
          eq(campaignInvitations.invitedUserId, userId),
          eq(campaignInvitations.status, 'pending'),
        ),
      );
  }

  async listCampaignInvitations(
    userId: string,
    campaignId: string,
  ): Promise<CampaignInvitationItemDto[]> {
    const access = await this.getCampaignAccess(userId, campaignId);
    if (!access) {
      throw new NotFoundException('Campaign not found');
    }
    if (!access.isManager) {
      throw new ForbiddenException('Only the GM can view invitations');
    }
    const now = new Date().toISOString();
    await this.db
      .update(campaignInvitations)
      .set({ status: 'expired', resolvedAt: now })
      .where(
        and(
          eq(campaignInvitations.campaignId, campaignId),
          eq(campaignInvitations.status, 'pending'),
          lt(campaignInvitations.expiresAt, now),
        ),
      );
    return this.db
      .select({
        id: campaignInvitations.id,
        invitedUserId: campaignInvitations.invitedUserId,
        invitedUserName: users.name,
        invitedUserShortCode: users.shortCode,
        expiresAt: campaignInvitations.expiresAt,
        status: campaignInvitations.status,
      })
      .from(campaignInvitations)
      .innerJoin(users, eq(users.id, campaignInvitations.invitedUserId))
      .where(
        and(
          eq(campaignInvitations.campaignId, campaignId),
          eq(campaignInvitations.status, 'pending'),
        ),
      );
  }

  async respondToInvitation(
    userId: string,
    invitationId: string,
    accepted: boolean,
  ) {
    await this.db.transaction(async (tx) => {
      const [initialInvitation] = await tx
        .select()
        .from(campaignInvitations)
        .where(eq(campaignInvitations.id, invitationId));
      if (!initialInvitation || initialInvitation.invitedUserId !== userId)
        throw new NotFoundException('Invitation not found');
      await tx.execute(
        sql`SELECT id FROM campaigns WHERE id = ${initialInvitation.campaignId} FOR UPDATE`,
      );
      const [invitation] = await tx
        .select()
        .from(campaignInvitations)
        .where(eq(campaignInvitations.id, invitationId));
      if (
        !invitation ||
        invitation.invitedUserId !== userId ||
        invitation.status !== 'pending'
      )
        throw new NotFoundException('Invitation not found');
      const now = new Date().toISOString();
      await tx
        .update(campaignInvitations)
        .set({ status: 'expired', resolvedAt: now })
        .where(
          and(
            eq(campaignInvitations.campaignId, invitation.campaignId),
            eq(campaignInvitations.status, 'pending'),
            lt(campaignInvitations.expiresAt, now),
          ),
        );
      const [currentInvitation] = await tx
        .select()
        .from(campaignInvitations)
        .where(eq(campaignInvitations.id, invitationId));
      if (!currentInvitation || currentInvitation.status !== 'pending')
        throw new BadRequestException('Invitation expired');
      if (!accepted) {
        await tx
          .update(campaignInvitations)
          .set({ status: 'declined', resolvedAt: now })
          .where(eq(campaignInvitations.id, invitationId));
        return;
      }
      const [members] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(campaignMembers)
        .where(eq(campaignMembers.campaignId, invitation.campaignId));
      const [pending] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(campaignInvitations)
        .where(
          and(
            eq(campaignInvitations.campaignId, invitation.campaignId),
            eq(campaignInvitations.status, 'pending'),
          ),
        );
      if (members.count + pending.count > 9)
        throw new BadRequestException('Campaign capacity is full');
      await tx
        .insert(campaignMembers)
        .values({ campaignId: invitation.campaignId, userId })
        .onConflictDoNothing();
      await tx
        .update(campaignInvitations)
        .set({ status: 'accepted', resolvedAt: now })
        .where(
          and(
            eq(campaignInvitations.id, invitationId),
            eq(campaignInvitations.status, 'pending'),
          ),
        );
    });
    if (accepted) {
      await Promise.all([
        this.cache?.invalidateCampaignsList([userId]),
        this.cache?.invalidateItemsList([userId]),
        this.cache?.invalidateCharactersList([userId]),
      ]);
    }
  }

  async leaveCampaign(userId: string, campaignId: string): Promise<void> {
    await this.campaignCharactersService.leaveCampaign(
      userId,
      campaignId,
      userId,
    );
  }

  private parseUpdateCampaignBody(body: UpdateCampaignDto): UpdateCampaignDto {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw new BadRequestException('Corpo da campanha inválido');
    }
    const { name, description, coverImageAssetId } = body;
    if (name !== undefined) {
      if (
        typeof name !== 'string' ||
        name.trim().length < 1 ||
        name.trim().length > 200
      ) {
        throw new BadRequestException(
          'Campaign name must be between 1 and 200 characters',
        );
      }
    }
    if (
      description !== undefined &&
      description !== null &&
      typeof description !== 'string'
    ) {
      throw new BadRequestException('Invalid campaign description');
    }
    if (
      coverImageAssetId !== undefined &&
      coverImageAssetId !== null &&
      !isUuid(coverImageAssetId)
    ) {
      throw new BadRequestException('coverImageAssetId must be a UUID');
    }
    return { name, description, coverImageAssetId };
  }

  private async getCampaignAccess(
    userId: string,
    campaignId: string,
  ): Promise<
    | {
        campaign: typeof campaigns.$inferSelect;
        role: CampaignMemberRole | null;
        isManager: boolean;
      }
    | undefined
  > {
    const [row] = await this.db
      .select({
        campaign: campaigns,
        role: sql<CampaignMemberRole | null>`CASE WHEN ${campaignMembers.userId} IS NULL THEN NULL ELSE 'player' END`,
      })
      .from(campaigns)
      .leftJoin(
        campaignMembers,
        and(
          eq(campaignMembers.campaignId, campaigns.id),
          eq(campaignMembers.userId, userId),
        ),
      )
      .where(and(eq(campaigns.id, campaignId), isNull(campaigns.deletedAt)));

    if (!row || (!row.role && row.campaign.ownerUserId !== userId)) {
      return undefined;
    }

    return {
      campaign: row.campaign,
      role: row.role ?? null,
      isManager: row.campaign.ownerUserId === userId,
    };
  }
}
