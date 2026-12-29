import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { DATABASE } from '../database/database.constants';
import type { Database, DatabaseTransaction } from '../database/database.types';
import {
  campaigns,
  campaignMembers,
  campaignClues,
  characters,
  clueCustodyEvents,
  clueGrants,
  playSessions,
  sessionFeedEntries,
  users,
  type CampaignClueKind,
} from '../database/schema';
import { PlaySessionRealtimeService } from '../play-sessions/play-session-realtime.service';
import type { SessionFeedEntryDto } from '../play-sessions/play-sessions.dto';
import { isRecord, isUuid } from '../play-sessions/play-sessions.validation';
import type { ClueCustodyDto, ClueCustodyEventDto } from './campaign-clues.dto';
import { deleteClueBoardEntryForClue } from './clue-board-cascade';

type ParsedCustodyCommand =
  | { action: 'deliver'; toCharacterId: string }
  | { action: 'transfer'; fromCharacterId: string; toCharacterId: string }
  | { action: 'reclaim'; fromCharacterId: string };

interface CustodyChangeResult {
  custody: ClueCustodyDto;
  clueKind: CampaignClueKind;
  clueTitle: string | null;
  removedBoard: boolean;
  previousCharacterId: string | null;
  nextCharacterId: string | null;
  previousOwnerUserId: string | null;
  nextOwnerUserId: string | null;
  occurredAt: string;
  feedEntry: SessionFeedEntryDto | null;
}

@Injectable()
export class ClueCustodyService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Optional() private readonly realtime?: PlaySessionRealtimeService,
  ) {}

  async change(
    userId: string,
    campaignId: string,
    clueId: string,
    command: unknown,
  ): Promise<ClueCustodyDto> {
    await this.ensureManager(userId, campaignId);
    const parsed = this.parseCommand(command);
    const result = await this.db.transaction(async (tx) => {
      const [clue] = await tx
        .select({
          id: campaignClues.id,
          kind: campaignClues.kind,
          title: campaignClues.title,
          archivedAt: campaignClues.archivedAt,
        })
        .from(campaignClues)
        .where(
          and(
            eq(campaignClues.id, clueId),
            eq(campaignClues.campaignId, campaignId),
          ),
        )
        .for('update');
      if (!clue) throw new NotFoundException('Campaign clue not found');
      if (parsed.action !== 'reclaim' && clue.archivedAt) {
        throw new ConflictException(
          'Archived campaign clues cannot be delivered or transferred',
        );
      }

      const [grant] = await tx
        .select()
        .from(clueGrants)
        .where(eq(clueGrants.clueId, clueId))
        .for('update');
      const currentCharacterId = grant?.characterId ?? null;
      const expectedFrom =
        parsed.action === 'deliver' ? null : parsed.fromCharacterId;
      if (currentCharacterId !== expectedFrom) {
        throw new ConflictException('Clue custody has changed');
      }

      const nextCharacterId =
        parsed.action === 'reclaim' ? null : parsed.toCharacterId;
      const nextOwnerUserId = nextCharacterId
        ? await this.ensureActiveCampaignCharacter(
            tx,
            nextCharacterId,
            campaignId,
          )
        : null;
      const previousOwnerUserId = currentCharacterId
        ? await this.findCharacterOwnerUserId(tx, currentCharacterId)
        : null;

      if (parsed.action === 'reclaim' || !nextCharacterId) {
        await tx.delete(clueGrants).where(eq(clueGrants.clueId, clueId));
      } else if (grant) {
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

      const [event] = await tx
        .insert(clueCustodyEvents)
        .values({
          clueId,
          action: parsed.action,
          actorUserId: userId,
          fromCharacterId: currentCharacterId,
          toCharacterId: nextCharacterId,
        })
        .returning();
      if (!event) throw new ConflictException('Could not record clue custody');

      const removedBoard =
        parsed.action === 'reclaim' || parsed.action === 'transfer'
          ? await deleteClueBoardEntryForClue(tx, clueId)
          : false;
      const custody = await this.getCustody(
        tx,
        clueId,
        nextCharacterId,
        campaignId,
      );

      let feedEntry: SessionFeedEntryDto | null = null;
      if (parsed.action !== 'reclaim' && nextCharacterId) {
        const [activeSession] = await tx
          .select({ id: playSessions.id })
          .from(playSessions)
          .where(
            and(
              eq(playSessions.campaignId, campaignId),
              eq(playSessions.status, 'active'),
            ),
          )
          .for('share');
        if (activeSession) {
          const [author] = await tx
            .select({ name: users.name })
            .from(users)
            .where(eq(users.id, userId));
          const safeTitle = clue.title?.trim() || 'sem título';
          const safeCharacterName = custody.characterName ?? 'investigador';
          const clueEventMessage =
            parsed.action === 'deliver'
              ? `Pista "${safeTitle}" entregue a ${safeCharacterName}.`
              : `Pista "${safeTitle}" transferida para ${safeCharacterName}.`;
          const [createdFeedEntry] = await tx
            .insert(sessionFeedEntries)
            .values({
              sessionId: activeSession.id,
              campaignId,
              authorUserId: userId,
              characterId: nextCharacterId,
              kind: 'clue-event',
              visibility: 'table',
              message: clueEventMessage,
              payload: {
                action: parsed.action,
                clueId,
                clueKind: clue.kind,
                title: clue.title,
                toCharacterId: nextCharacterId,
              },
            })
            .returning();
          if (createdFeedEntry) {
            feedEntry = {
              id: createdFeedEntry.id,
              sessionId: createdFeedEntry.sessionId,
              campaignId: createdFeedEntry.campaignId,
              sequence: createdFeedEntry.sequence,
              kind: createdFeedEntry.kind,
              visibility: createdFeedEntry.visibility,
              authorUserId: createdFeedEntry.authorUserId,
              authorName: author?.name ?? '',
              characterId: createdFeedEntry.characterId ?? null,
              characterName: custody.characterName,
              message: createdFeedEntry.message ?? null,
              roll: null,
              createdAt: createdFeedEntry.createdAt,
            };
          }
        }
      }

      return {
        custody,
        clueKind: clue.kind,
        clueTitle: clue.title,
        removedBoard,
        previousCharacterId: currentCharacterId,
        nextCharacterId,
        previousOwnerUserId,
        nextOwnerUserId,
        occurredAt: event.createdAt,
        feedEntry,
      } satisfies CustodyChangeResult;
    });

    if (result.feedEntry) {
      this.realtime?.emitFeedEntry(result.feedEntry);
    }
    if (result.removedBoard) {
      this.realtime?.emitClueBoardUpdated(campaignId, {
        campaignId,
        clueId,
        action: 'removed',
      });
    }
    const alertBase = {
      campaignId,
      clueId,
      kind: result.clueKind,
      title: result.clueTitle,
      occurredAt: result.occurredAt,
    };
    if (
      parsed.action !== 'deliver' &&
      result.previousCharacterId &&
      result.previousOwnerUserId
    ) {
      this.realtime?.emitClueReclaimed(campaignId, result.previousOwnerUserId, {
        ...alertBase,
        characterId: result.previousCharacterId,
      });
    }
    if (
      parsed.action !== 'reclaim' &&
      result.nextCharacterId &&
      result.nextOwnerUserId
    ) {
      this.realtime?.emitClueGranted(campaignId, result.nextOwnerUserId, {
        ...alertBase,
        characterId: result.nextCharacterId,
      });
    }
    return result.custody;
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
    tx: DatabaseTransaction,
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

  private async ensureActiveCampaignCharacter(
    tx: DatabaseTransaction,
    characterId: string,
    campaignId: string,
  ): Promise<string | null> {
    const [character] = await tx
      .select({ ownerUserId: characters.ownerUserId })
      .from(characters)
      .where(
        and(
          eq(characters.id, characterId),
          eq(characters.campaignId, campaignId),
          eq(characters.kind, 'pc'),
          eq(characters.status, 'active'),
          isNull(characters.deletedAt),
        ),
      );
    if (!character) throw new BadRequestException('Invalid campaign character');
    return character.ownerUserId;
  }

  private async findCharacterOwnerUserId(
    tx: DatabaseTransaction,
    characterId: string,
  ): Promise<string | null> {
    const [character] = await tx
      .select({ ownerUserId: characters.ownerUserId })
      .from(characters)
      .where(eq(characters.id, characterId))
      .limit(1);
    if (!character) throw new NotFoundException('Character not found');
    return character.ownerUserId;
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

  private parseCommand(command: unknown): ParsedCustodyCommand {
    if (!isRecord(command)) {
      throw new BadRequestException('Comando de custódia inválido');
    }
    for (const key of Object.keys(command)) {
      if (
        key !== 'action' &&
        key !== 'fromCharacterId' &&
        key !== 'toCharacterId'
      ) {
        throw new BadRequestException('Campo não permitido');
      }
    }
    if (command.action === 'deliver') {
      if (!isUuid(command.toCharacterId)) {
        throw new BadRequestException('toCharacterId must be a UUID');
      }
      if (
        command.fromCharacterId !== undefined &&
        command.fromCharacterId !== null
      ) {
        throw new BadRequestException('fromCharacterId não é permitido');
      }
      return { action: 'deliver', toCharacterId: command.toCharacterId };
    }
    if (command.action === 'transfer') {
      if (!isUuid(command.fromCharacterId) || !isUuid(command.toCharacterId)) {
        throw new BadRequestException(
          'fromCharacterId e toCharacterId devem ser UUIDs',
        );
      }
      return {
        action: 'transfer',
        fromCharacterId: command.fromCharacterId,
        toCharacterId: command.toCharacterId,
      };
    }
    if (command.action === 'reclaim') {
      if (!isUuid(command.fromCharacterId)) {
        throw new BadRequestException('fromCharacterId must be a UUID');
      }
      if (
        command.toCharacterId !== undefined &&
        command.toCharacterId !== null
      ) {
        throw new BadRequestException('toCharacterId não é permitido');
      }
      return { action: 'reclaim', fromCharacterId: command.fromCharacterId };
    }
    throw new BadRequestException('Comando de custódia inválido');
  }
}
