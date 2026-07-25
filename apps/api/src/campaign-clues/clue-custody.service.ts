import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import {
  campaigns,
  campaignMembers,
  campaignClues,
  characters,
  clueCustodyEvents,
  clueGrants,
  users,
} from '../database/schema';
import type {
  ClueCustodyCommandDto,
  ClueCustodyDto,
  ClueCustodyEventDto,
} from './campaign-clues.dto';

@Injectable()
export class ClueCustodyService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async change(
    userId: string,
    campaignId: string,
    clueId: string,
    command: ClueCustodyCommandDto,
  ): Promise<ClueCustodyDto> {
    await this.ensureManager(userId, campaignId);
    this.validateCommand(command);
    return this.db.transaction(async (tx) => {
      const [clue] = await tx
        .select({ id: campaignClues.id, kind: campaignClues.kind })
        .from(campaignClues)
        .where(
          and(
            eq(campaignClues.id, clueId),
            eq(campaignClues.campaignId, campaignId),
          ),
        )
        .for('update');
      if (!clue) throw new NotFoundException('Campaign clue not found');
      if (clue.kind !== 'text') {
        throw new BadRequestException('Only Text Clues support custody');
      }

      const [grant] = await tx
        .select()
        .from(clueGrants)
        .where(eq(clueGrants.clueId, clueId))
        .for('update');
      const currentCharacterId = grant?.characterId ?? null;
      const expectedFrom =
        command.action === 'deliver' ? null : command.fromCharacterId;
      if (currentCharacterId !== expectedFrom) {
        throw new ConflictException('Clue custody has changed');
      }

      const nextCharacterId =
        command.action === 'reclaim' ? null : command.toCharacterId;
      if (nextCharacterId)
        await this.ensureCampaignCharacter(tx, nextCharacterId, campaignId);
      if (nextCharacterId) {
        if (grant) {
          await tx
            .update(clueGrants)
            .set({
              characterId: nextCharacterId,
              updatedAt: new Date().toISOString(),
            })
            .where(eq(clueGrants.clueId, clueId));
        } else {
          await tx
            .insert(clueGrants)
            .values({ clueId, characterId: nextCharacterId });
        }
      } else {
        await tx.delete(clueGrants).where(eq(clueGrants.clueId, clueId));
      }
      const [event] = await tx
        .insert(clueCustodyEvents)
        .values({
          clueId,
          action: command.action,
          actorUserId: userId,
          fromCharacterId: currentCharacterId,
          toCharacterId: nextCharacterId,
        })
        .returning();
      if (!event) throw new ConflictException('Could not record clue custody');
      return this.getCustody(tx, clueId, nextCharacterId, campaignId);
    });
  }

  async listEvents(
    userId: string,
    campaignId: string,
    clueId: string,
  ): Promise<ClueCustodyEventDto[]> {
    await this.ensureManager(userId, campaignId);
    const [clue] = await this.db
      .select({ id: campaignClues.id })
      .from(campaignClues)
      .where(
        and(
          eq(campaignClues.id, clueId),
          eq(campaignClues.campaignId, campaignId),
        ),
      );
    if (!clue) throw new NotFoundException('Campaign clue not found');
    const rows = await this.db
      .select({ event: clueCustodyEvents, actorName: users.name })
      .from(clueCustodyEvents)
      .innerJoin(users, eq(users.id, clueCustodyEvents.actorUserId))
      .where(eq(clueCustodyEvents.clueId, clueId))
      .orderBy(asc(clueCustodyEvents.createdAt), asc(clueCustodyEvents.id));
    return rows.map(({ event, actorName }) => ({ ...event, actorName }));
  }

  private async getCustody(
    tx: Parameters<Database['transaction']>[0] extends (tx: infer T) => unknown
      ? T
      : never,
    clueId: string,
    characterId: string | null,
    campaignId: string,
  ): Promise<ClueCustodyDto> {
    if (!characterId)
      return {
        characterId: null,
        characterName: null,
        isDormant: false,
        updatedAt: null,
      };
    const [row] = await tx
      .select({ character: characters, memberUserId: campaignMembers.userId })
      .from(characters)
      .leftJoin(
        campaignMembers,
        and(
          eq(campaignMembers.campaignId, campaignId),
          eq(campaignMembers.userId, characters.ownerUserId),
        ),
      )
      .where(eq(characters.id, characterId));
    const character = row?.character;
    if (!character) throw new NotFoundException('Character not found');
    const [grant] = await tx
      .select()
      .from(clueGrants)
      .where(eq(clueGrants.clueId, clueId));
    return {
      characterId,
      characterName: character.name,
      isDormant:
        character.status !== 'active' ||
        character.deletedAt !== null ||
        !row.memberUserId,
      updatedAt: grant?.updatedAt ?? null,
    };
  }

  private async ensureCampaignCharacter(
    tx: Parameters<Database['transaction']>[0] extends (tx: infer T) => unknown
      ? T
      : never,
    characterId: string,
    campaignId: string,
  ): Promise<void> {
    const [character] = await tx
      .select({ id: characters.id })
      .from(characters)
      .where(
        and(
          eq(characters.id, characterId),
          eq(characters.campaignId, campaignId),
          eq(characters.kind, 'pc'),
          isNull(characters.deletedAt),
        ),
      );
    if (!character) throw new BadRequestException('Invalid campaign character');
  }

  private async ensureManager(
    userId: string,
    campaignId: string,
  ): Promise<void> {
    const [campaign] = await this.db
      .select({ ownerUserId: campaigns.ownerUserId })
      .from(campaigns)
      .where(and(eq(campaigns.id, campaignId), isNull(campaigns.deletedAt)));
    if (!campaign) throw new NotFoundException('Campaign not found');
    if (campaign.ownerUserId !== userId)
      throw new ForbiddenException('Only the GM can manage clue custody');
  }

  private validateCommand(command: ClueCustodyCommandDto): void {
    if (!command || typeof command !== 'object')
      throw new BadRequestException('Invalid custody command');
    if (
      command.action === 'deliver' &&
      typeof command.toCharacterId === 'string'
    )
      return;
    if (
      command.action === 'transfer' &&
      typeof command.fromCharacterId === 'string' &&
      typeof command.toCharacterId === 'string'
    )
      return;
    if (
      command.action === 'reclaim' &&
      typeof command.fromCharacterId === 'string'
    )
      return;
    throw new BadRequestException('Invalid custody command');
  }
}
