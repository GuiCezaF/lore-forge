import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { and, asc, count, desc, eq, isNull } from 'drizzle-orm';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import {
  campaignClues,
  campaignMembers,
  campaigns,
  characters,
  clueBoardConnections,
  clueBoardEntries,
  clueBoardNotes,
  clueGrants,
  users,
  type CampaignClueRow,
  type ClueBoardConnectionRow,
  type ClueBoardEntryRow,
  type ClueBoardNoteRow,
} from '../database/schema';
import { PlaySessionRealtimeService } from '../play-sessions/play-session-realtime.service';
import { CampaignClueImageAssetsService } from './campaign-clue-image-assets.service';
import {
  BoardNodeRefDto,
  ClueBoardConnectionDto,
  ClueBoardEntryDto,
  ClueBoardNoteDto,
  ClueBoardSnapshotDto,
} from './clue-board.dto';
import {
  buildConnectionPairKey,
  CLUE_BOARD_MAX_CONNECTIONS,
  CLUE_BOARD_MAX_NOTES,
  computeNonOverlappingSlot,
  parseClearBoardBody,
  parseCreateConnectionBody,
  parseCreateNoteBody,
  parsePositionBody,
  parsePublishBoardBody,
  parseUpdateConnectionBody,
  parseUpdateNoteBody,
  type BoardPoint,
  type ParsedNodeRef,
} from './clue-board.validation';
import {
  resolvePrivateClueImage,
  type PrivateClueImageResponse,
} from './clue-image-http';

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  if ('code' in error && error.code === '23505') {
    return true;
  }
  if ('cause' in error) {
    return isUniqueViolation(error.cause);
  }
  return false;
}

interface ClueBoardCampaignAccess {
  isGm: boolean;
}

interface ResolvedNode {
  kind: 'clue' | 'note';
  rowId: string;
  publicId: string;
}

@Injectable()
export class ClueBoardService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly imageAssetsService: CampaignClueImageAssetsService,
    @Optional() private readonly realtime?: PlaySessionRealtimeService,
  ) {}

  async getSnapshot(
    userId: string,
    campaignId: string,
  ): Promise<ClueBoardSnapshotDto> {
    await this.requireCampaignAccess(userId, campaignId);
    const [clueRows, noteRows, connectionRows] = await Promise.all([
      this.db
        .select({ entry: clueBoardEntries, clue: campaignClues })
        .from(clueBoardEntries)
        .innerJoin(campaignClues, eq(campaignClues.id, clueBoardEntries.clueId))
        .where(
          and(
            eq(clueBoardEntries.campaignId, campaignId),
            isNull(campaignClues.archivedAt),
          ),
        )
        .orderBy(desc(clueBoardEntries.publishedAt), desc(clueBoardEntries.id)),
      this.db
        .select({ note: clueBoardNotes, authorName: users.name })
        .from(clueBoardNotes)
        .innerJoin(users, eq(users.id, clueBoardNotes.authorUserId))
        .where(eq(clueBoardNotes.campaignId, campaignId))
        .orderBy(asc(clueBoardNotes.createdAt), asc(clueBoardNotes.id)),
      this.db
        .select()
        .from(clueBoardConnections)
        .where(eq(clueBoardConnections.campaignId, campaignId))
        .orderBy(
          asc(clueBoardConnections.createdAt),
          asc(clueBoardConnections.id),
        ),
    ]);

    const clueIdByEntryId = new Map<string, string>();
    const clues: ClueBoardEntryDto[] = [];
    for (const row of clueRows) {
      clueIdByEntryId.set(row.entry.id, row.entry.clueId);
      clues.push(await this.toEntryDto(row.entry, row.clue));
    }

    const notes = noteRows.map((row) =>
      this.toNoteDto(row.note, row.authorName),
    );

    const connections: ClueBoardConnectionDto[] = [];
    for (const row of connectionRows) {
      const dto = this.toConnectionDto(row, clueIdByEntryId);
      if (dto) {
        connections.push(dto);
      }
    }

    return { clues, notes, connections };
  }

  async publish(
    userId: string,
    campaignId: string,
    body: unknown,
  ): Promise<ClueBoardEntryDto> {
    const input = parsePublishBoardBody(body);
    const access = await this.requireCampaignAccess(userId, campaignId);
    const [clue] = await this.db
      .select()
      .from(campaignClues)
      .where(
        and(
          eq(campaignClues.id, input.clueId),
          eq(campaignClues.campaignId, campaignId),
        ),
      )
      .limit(1);
    if (!clue) throw new NotFoundException('Campaign clue not found');
    if (clue.archivedAt) {
      throw new ConflictException(
        'Archived campaign clues cannot be published',
      );
    }

    const [grant] = await this.db
      .select({ characterId: clueGrants.characterId })
      .from(clueGrants)
      .where(eq(clueGrants.clueId, input.clueId))
      .limit(1);
    let publishedByRole: 'gm' | 'player';
    let grantCharacterId: string | null;
    if (access.isGm) {
      publishedByRole = 'gm';
      grantCharacterId = grant?.characterId ?? null;
    } else {
      if (!grant) {
        throw new ForbiddenException(
          'Only an active clue grant holder can publish this clue',
        );
      }
      const [holder] = await this.db
        .select({ characterId: characters.id })
        .from(characters)
        .where(
          and(
            eq(characters.id, grant.characterId),
            eq(characters.ownerUserId, userId),
            eq(characters.kind, 'pc'),
            eq(characters.campaignId, campaignId),
            eq(characters.status, 'active'),
            isNull(characters.deletedAt),
          ),
        )
        .limit(1);
      if (!holder) {
        throw new ForbiddenException(
          'Only an active clue grant holder can publish this clue',
        );
      }
      publishedByRole = 'player';
      grantCharacterId = holder.characterId;
    }

    const position =
      input.positionX !== undefined && input.positionY !== undefined
        ? { x: input.positionX, y: input.positionY }
        : computeNonOverlappingSlot(
            await this.listExistingPoints(campaignId),
            input.positionX !== undefined || input.positionY !== undefined
              ? { x: input.positionX ?? 0, y: input.positionY ?? 0 }
              : { x: 0, y: 0 },
          );

    const now = new Date().toISOString();
    let entry: ClueBoardEntryRow;
    try {
      const [created] = await this.db
        .insert(clueBoardEntries)
        .values({
          campaignId,
          clueId: input.clueId,
          publishedByUserId: userId,
          publishedByRole,
          grantCharacterId,
          positionX: position.x,
          positionY: position.y,
          updatedAt: now,
        })
        .returning();
      if (!created) {
        throw new ConflictException('Could not publish clue board entry');
      }
      entry = created;
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This clue is already on the clue board');
      }
      throw error;
    }
    const dto = await this.toEntryDto(entry, clue);
    this.realtime?.emitClueBoardUpdated(campaignId, {
      campaignId,
      clueId: input.clueId,
      action: 'published',
      actorUserId: userId,
    });
    return dto;
  }

  async updateCluePosition(
    userId: string,
    campaignId: string,
    clueId: string,
    body: unknown,
  ): Promise<ClueBoardEntryDto> {
    const position = parsePositionBody(body);
    await this.requireCampaignAccess(userId, campaignId);
    const [existing] = await this.db
      .select({ entry: clueBoardEntries, clue: campaignClues })
      .from(clueBoardEntries)
      .innerJoin(campaignClues, eq(campaignClues.id, clueBoardEntries.clueId))
      .where(
        and(
          eq(clueBoardEntries.campaignId, campaignId),
          eq(clueBoardEntries.clueId, clueId),
          isNull(campaignClues.archivedAt),
        ),
      )
      .limit(1);
    if (!existing) {
      throw new NotFoundException('Clue board entry not found');
    }
    const [updated] = await this.db
      .update(clueBoardEntries)
      .set({
        positionX: position.positionX,
        positionY: position.positionY,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(clueBoardEntries.id, existing.entry.id))
      .returning();
    if (!updated) {
      throw new NotFoundException('Clue board entry not found');
    }
    const dto = await this.toEntryDto(updated, existing.clue);
    this.realtime?.emitClueBoardUpdated(campaignId, {
      campaignId,
      clueId,
      action: 'moved',
      actorUserId: userId,
    });
    return dto;
  }

  async remove(
    userId: string,
    campaignId: string,
    clueId: string,
  ): Promise<void> {
    const access = await this.requireCampaignAccess(userId, campaignId);
    const [entry] = await this.db
      .select()
      .from(clueBoardEntries)
      .where(
        and(
          eq(clueBoardEntries.campaignId, campaignId),
          eq(clueBoardEntries.clueId, clueId),
        ),
      )
      .limit(1);
    if (!entry) throw new NotFoundException('Clue board entry not found');
    if (!access.isGm && entry.publishedByUserId !== userId) {
      const [holder] = await this.db
        .select({ characterId: characters.id })
        .from(clueGrants)
        .innerJoin(characters, eq(characters.id, clueGrants.characterId))
        .where(
          and(
            eq(clueGrants.clueId, clueId),
            eq(characters.ownerUserId, userId),
            eq(characters.kind, 'pc'),
            eq(characters.campaignId, campaignId),
            eq(characters.status, 'active'),
            isNull(characters.deletedAt),
          ),
        )
        .limit(1);
      if (!holder) {
        throw new ForbiddenException(
          'Only the publisher or current active holder can remove this clue',
        );
      }
    }
    const deleted = await this.db
      .delete(clueBoardEntries)
      .where(
        and(
          eq(clueBoardEntries.campaignId, campaignId),
          eq(clueBoardEntries.clueId, clueId),
        ),
      )
      .returning({ clueId: clueBoardEntries.clueId });
    if (!deleted.length) {
      throw new NotFoundException('Clue board entry not found');
    }
    this.realtime?.emitClueBoardUpdated(campaignId, {
      campaignId,
      clueId,
      action: 'removed',
      actorUserId: userId,
    });
  }

  async createNote(
    userId: string,
    campaignId: string,
    body: unknown,
  ): Promise<ClueBoardNoteDto> {
    const input = parseCreateNoteBody(body);
    const access = await this.requireCampaignAccess(userId, campaignId);
    const [countRow] = await this.db
      .select({ total: count() })
      .from(clueBoardNotes)
      .where(eq(clueBoardNotes.campaignId, campaignId));
    if (Number(countRow?.total ?? 0) >= CLUE_BOARD_MAX_NOTES) {
      throw new ConflictException(
        `Limite máximo de ${CLUE_BOARD_MAX_NOTES} Post-its por campanha atingido`,
      );
    }

    const position =
      input.positionX !== undefined && input.positionY !== undefined
        ? { x: input.positionX, y: input.positionY }
        : computeNonOverlappingSlot(await this.listExistingPoints(campaignId), {
            x: input.positionX ?? 0,
            y: input.positionY ?? 0,
          });

    const now = new Date().toISOString();
    const [created] = await this.db
      .insert(clueBoardNotes)
      .values({
        campaignId,
        authorUserId: userId,
        authorRole: access.isGm ? 'gm' : 'player',
        text: input.text,
        paperColor: input.paperColor,
        textColor: input.textColor,
        positionX: position.x,
        positionY: position.y,
        updatedAt: now,
      })
      .returning();
    if (!created) {
      throw new ConflictException('Could not create clue board note');
    }
    const [author] = await this.db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const dto = this.toNoteDto(created, author?.name ?? 'Investigador');
    this.realtime?.emitClueBoardUpdated(campaignId, {
      campaignId,
      noteId: created.id,
      action: 'note-created',
      actorUserId: userId,
    });
    return dto;
  }

  async updateNote(
    userId: string,
    campaignId: string,
    noteId: string,
    body: unknown,
  ): Promise<ClueBoardNoteDto> {
    const input = parseUpdateNoteBody(body);
    const access = await this.requireCampaignAccess(userId, campaignId);
    const [existing] = await this.db
      .select({ note: clueBoardNotes, authorName: users.name })
      .from(clueBoardNotes)
      .innerJoin(users, eq(users.id, clueBoardNotes.authorUserId))
      .where(
        and(
          eq(clueBoardNotes.id, noteId),
          eq(clueBoardNotes.campaignId, campaignId),
        ),
      )
      .limit(1);
    if (!existing) {
      throw new NotFoundException('Clue board note not found');
    }
    if (
      input.hasContentUpdate &&
      !access.isGm &&
      existing.note.authorUserId !== userId
    ) {
      throw new ForbiddenException(
        'Only the note author or Campaign GM can edit note text or colors',
      );
    }

    const patch: Partial<typeof clueBoardNotes.$inferInsert> = {
      updatedAt: new Date().toISOString(),
    };
    if (input.text !== undefined) patch.text = input.text;
    if (input.paperColor !== undefined) patch.paperColor = input.paperColor;
    if (input.textColor !== undefined) patch.textColor = input.textColor;
    if (input.positionX !== undefined) patch.positionX = input.positionX;
    if (input.positionY !== undefined) patch.positionY = input.positionY;

    const [updated] = await this.db
      .update(clueBoardNotes)
      .set(patch)
      .where(
        and(
          eq(clueBoardNotes.id, noteId),
          eq(clueBoardNotes.campaignId, campaignId),
        ),
      )
      .returning();
    if (!updated) {
      throw new NotFoundException('Clue board note not found');
    }
    const dto = this.toNoteDto(updated, existing.authorName);
    this.realtime?.emitClueBoardUpdated(campaignId, {
      campaignId,
      noteId,
      action: input.hasContentUpdate ? 'note-updated' : 'moved',
      actorUserId: userId,
    });
    return dto;
  }

  async deleteNote(
    userId: string,
    campaignId: string,
    noteId: string,
  ): Promise<void> {
    const access = await this.requireCampaignAccess(userId, campaignId);
    const [existing] = await this.db
      .select()
      .from(clueBoardNotes)
      .where(
        and(
          eq(clueBoardNotes.id, noteId),
          eq(clueBoardNotes.campaignId, campaignId),
        ),
      )
      .limit(1);
    if (!existing) {
      throw new NotFoundException('Clue board note not found');
    }
    if (!access.isGm && existing.authorUserId !== userId) {
      throw new ForbiddenException(
        'Only the note author or Campaign GM can delete this note',
      );
    }
    const deleted = await this.db
      .delete(clueBoardNotes)
      .where(
        and(
          eq(clueBoardNotes.id, noteId),
          eq(clueBoardNotes.campaignId, campaignId),
        ),
      )
      .returning({ id: clueBoardNotes.id });
    if (!deleted.length) {
      throw new NotFoundException('Clue board note not found');
    }
    this.realtime?.emitClueBoardUpdated(campaignId, {
      campaignId,
      noteId,
      action: 'note-deleted',
      actorUserId: userId,
    });
  }

  async createConnection(
    userId: string,
    campaignId: string,
    body: unknown,
  ): Promise<ClueBoardConnectionDto> {
    const input = parseCreateConnectionBody(body);
    await this.requireCampaignAccess(userId, campaignId);

    const [countRow] = await this.db
      .select({ total: count() })
      .from(clueBoardConnections)
      .where(eq(clueBoardConnections.campaignId, campaignId));
    if (Number(countRow?.total ?? 0) >= CLUE_BOARD_MAX_CONNECTIONS) {
      throw new ConflictException(
        `Limite máximo de ${CLUE_BOARD_MAX_CONNECTIONS} conexões por campanha atingido`,
      );
    }

    const [source, target] = await Promise.all([
      this.resolveBoardNode(campaignId, input.source),
      this.resolveBoardNode(campaignId, input.target),
    ]);
    const pairKey = buildConnectionPairKey(
      { kind: source.kind, id: source.rowId },
      { kind: target.kind, id: target.rowId },
    );

    const now = new Date().toISOString();
    let created: ClueBoardConnectionRow;
    try {
      const [row] = await this.db
        .insert(clueBoardConnections)
        .values({
          campaignId,
          sourceKind: source.kind,
          sourceClueEntryId: source.kind === 'clue' ? source.rowId : null,
          sourceNoteId: source.kind === 'note' ? source.rowId : null,
          targetKind: target.kind,
          targetClueEntryId: target.kind === 'clue' ? target.rowId : null,
          targetNoteId: target.kind === 'note' ? target.rowId : null,
          pairKey,
          label: input.label,
          threadColor: input.threadColor,
          labelTextColor: input.labelTextColor,
          createdByUserId: userId,
          updatedAt: now,
        })
        .returning();
      if (!row) {
        throw new ConflictException('Could not create clue board connection');
      }
      created = row;
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'Já existe um fio conectando estes dois itens',
        );
      }
      throw error;
    }

    const clueIdByEntryId = new Map<string, string>();
    if (source.kind === 'clue') {
      clueIdByEntryId.set(source.rowId, source.publicId);
    }
    if (target.kind === 'clue') {
      clueIdByEntryId.set(target.rowId, target.publicId);
    }
    const dto = this.toConnectionDto(created, clueIdByEntryId);
    if (!dto) {
      throw new NotFoundException('Connection endpoint not found');
    }
    this.realtime?.emitClueBoardUpdated(campaignId, {
      campaignId,
      connectionId: created.id,
      action: 'connection-created',
      actorUserId: userId,
    });
    return dto;
  }

  async updateConnection(
    userId: string,
    campaignId: string,
    connectionId: string,
    body: unknown,
  ): Promise<ClueBoardConnectionDto> {
    const input = parseUpdateConnectionBody(body);
    await this.requireCampaignAccess(userId, campaignId);
    const patch: Partial<typeof clueBoardConnections.$inferInsert> = {
      updatedAt: new Date().toISOString(),
    };
    if (input.label !== undefined) patch.label = input.label;
    if (input.threadColor !== undefined) patch.threadColor = input.threadColor;
    if (input.labelTextColor !== undefined) {
      patch.labelTextColor = input.labelTextColor;
    }
    const [updated] = await this.db
      .update(clueBoardConnections)
      .set(patch)
      .where(
        and(
          eq(clueBoardConnections.id, connectionId),
          eq(clueBoardConnections.campaignId, campaignId),
        ),
      )
      .returning();
    if (!updated) {
      throw new NotFoundException('Clue board connection not found');
    }
    const clueEntries = await this.db
      .select({ id: clueBoardEntries.id, clueId: clueBoardEntries.clueId })
      .from(clueBoardEntries)
      .where(eq(clueBoardEntries.campaignId, campaignId));
    const clueIdByEntryId = new Map(
      clueEntries.map((row) => [row.id, row.clueId]),
    );
    const dto = this.toConnectionDto(updated, clueIdByEntryId);
    if (!dto) {
      throw new NotFoundException('Connection endpoint not found');
    }
    this.realtime?.emitClueBoardUpdated(campaignId, {
      campaignId,
      connectionId,
      action: 'connection-updated',
      actorUserId: userId,
    });
    return dto;
  }

  async deleteConnection(
    userId: string,
    campaignId: string,
    connectionId: string,
  ): Promise<void> {
    await this.requireCampaignAccess(userId, campaignId);
    const deleted = await this.db
      .delete(clueBoardConnections)
      .where(
        and(
          eq(clueBoardConnections.id, connectionId),
          eq(clueBoardConnections.campaignId, campaignId),
        ),
      )
      .returning({ id: clueBoardConnections.id });
    if (!deleted.length) {
      throw new NotFoundException('Clue board connection not found');
    }
    this.realtime?.emitClueBoardUpdated(campaignId, {
      campaignId,
      connectionId,
      action: 'connection-deleted',
      actorUserId: userId,
    });
  }

  async clearBoard(
    userId: string,
    campaignId: string,
    body: unknown,
  ): Promise<ClueBoardSnapshotDto> {
    const scope = parseClearBoardBody(body);
    const access = await this.requireCampaignAccess(userId, campaignId);
    if (!access.isGm) {
      throw new ForbiddenException('Only the Campaign GM can clear the board');
    }
    await this.db.transaction(async (tx) => {
      await tx
        .delete(clueBoardConnections)
        .where(eq(clueBoardConnections.campaignId, campaignId));
      if (scope === 'notes-and-connections') {
        await tx
          .delete(clueBoardNotes)
          .where(eq(clueBoardNotes.campaignId, campaignId));
      }
    });
    this.realtime?.emitClueBoardUpdated(campaignId, {
      campaignId,
      action: 'cleared',
      actorUserId: userId,
    });
    return this.getSnapshot(userId, campaignId);
  }

  async getImage(
    userId: string,
    campaignId: string,
    clueId: string,
    ifNoneMatch?: string,
  ): Promise<PrivateClueImageResponse> {
    await this.requireCampaignAccess(userId, campaignId);
    const [row] = await this.db
      .select({ clue: campaignClues })
      .from(clueBoardEntries)
      .innerJoin(campaignClues, eq(campaignClues.id, clueBoardEntries.clueId))
      .where(
        and(
          eq(clueBoardEntries.campaignId, campaignId),
          eq(clueBoardEntries.clueId, clueId),
          eq(campaignClues.campaignId, campaignId),
          isNull(campaignClues.archivedAt),
        ),
      )
      .limit(1);
    if (!row || row.clue.kind !== 'image' || !row.clue.imageAssetId) {
      throw new NotFoundException('Clue board image not found');
    }
    return resolvePrivateClueImage(
      this.imageAssetsService,
      row.clue.imageAssetId,
      ifNoneMatch,
    );
  }

  private async listExistingPoints(campaignId: string): Promise<BoardPoint[]> {
    const [entries, notes] = await Promise.all([
      this.db
        .select({
          x: clueBoardEntries.positionX,
          y: clueBoardEntries.positionY,
        })
        .from(clueBoardEntries)
        .where(eq(clueBoardEntries.campaignId, campaignId)),
      this.db
        .select({
          x: clueBoardNotes.positionX,
          y: clueBoardNotes.positionY,
        })
        .from(clueBoardNotes)
        .where(eq(clueBoardNotes.campaignId, campaignId)),
    ]);
    return [...entries, ...notes];
  }

  private async resolveBoardNode(
    campaignId: string,
    ref: ParsedNodeRef,
  ): Promise<ResolvedNode> {
    if (ref.kind === 'clue') {
      const [row] = await this.db
        .select({ id: clueBoardEntries.id, clueId: clueBoardEntries.clueId })
        .from(clueBoardEntries)
        .innerJoin(campaignClues, eq(campaignClues.id, clueBoardEntries.clueId))
        .where(
          and(
            eq(clueBoardEntries.campaignId, campaignId),
            eq(clueBoardEntries.clueId, ref.id),
            isNull(campaignClues.archivedAt),
          ),
        )
        .limit(1);
      if (!row) {
        throw new NotFoundException('Pinned clue not found on board');
      }
      return { kind: 'clue', rowId: row.id, publicId: row.clueId };
    }
    const [note] = await this.db
      .select({ id: clueBoardNotes.id })
      .from(clueBoardNotes)
      .where(
        and(
          eq(clueBoardNotes.id, ref.id),
          eq(clueBoardNotes.campaignId, campaignId),
        ),
      )
      .limit(1);
    if (!note) {
      throw new NotFoundException('Post-it note not found on board');
    }
    return { kind: 'note', rowId: note.id, publicId: note.id };
  }

  private async toEntryDto(
    entry: ClueBoardEntryRow,
    clue: CampaignClueRow,
  ): Promise<ClueBoardEntryDto> {
    let image: ClueBoardEntryDto['image'] = null;
    if (clue.kind === 'image') {
      if (!clue.imageAssetId) {
        throw new NotFoundException('Clue board image not found');
      }
      const asset = await this.imageAssetsService.get(clue.imageAssetId);
      image = {
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes,
        width: asset.width,
        height: asset.height,
      };
    }
    return {
      clueId: clue.id,
      kind: clue.kind,
      title: clue.title ?? null,
      style: clue.kind === 'text' ? (clue.style ?? null) : null,
      content: clue.kind === 'text' ? (clue.content ?? null) : null,
      altText: clue.kind === 'image' ? (clue.altText ?? null) : null,
      transcription:
        clue.kind === 'image' ? (clue.transcription ?? null) : null,
      image,
      publishedByUserId: entry.publishedByUserId,
      publishedByRole: entry.publishedByRole,
      positionX: entry.positionX,
      positionY: entry.positionY,
      publishedAt: entry.publishedAt,
      updatedAt: entry.updatedAt,
    };
  }

  private toNoteDto(
    note: ClueBoardNoteRow,
    authorName: string,
  ): ClueBoardNoteDto {
    return {
      id: note.id,
      authorUserId: note.authorUserId,
      authorName,
      authorRole: note.authorRole,
      text: note.text,
      paperColor: note.paperColor,
      textColor: note.textColor,
      positionX: note.positionX,
      positionY: note.positionY,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    };
  }

  private toConnectionDto(
    row: ClueBoardConnectionRow,
    clueIdByEntryId: Map<string, string>,
  ): ClueBoardConnectionDto | null {
    const source = this.mapEndpoint(
      row.sourceKind,
      row.sourceClueEntryId,
      row.sourceNoteId,
      clueIdByEntryId,
    );
    const target = this.mapEndpoint(
      row.targetKind,
      row.targetClueEntryId,
      row.targetNoteId,
      clueIdByEntryId,
    );
    if (!source || !target) {
      return null;
    }
    return {
      id: row.id,
      source,
      target,
      label: row.label,
      threadColor: row.threadColor,
      labelTextColor: row.labelTextColor,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private mapEndpoint(
    kind: 'clue' | 'note',
    clueEntryId: string | null,
    noteId: string | null,
    clueIdByEntryId: Map<string, string>,
  ): BoardNodeRefDto | null {
    if (kind === 'clue') {
      if (!clueEntryId) return null;
      const publicClueId = clueIdByEntryId.get(clueEntryId);
      if (!publicClueId) return null;
      return { kind: 'clue', id: publicClueId };
    }
    if (!noteId) return null;
    return { kind: 'note', id: noteId };
  }

  private async requireCampaignAccess(
    userId: string,
    campaignId: string,
  ): Promise<ClueBoardCampaignAccess> {
    const [campaign] = await this.db
      .select({ ownerUserId: campaigns.ownerUserId })
      .from(campaigns)
      .where(and(eq(campaigns.id, campaignId), isNull(campaigns.deletedAt)));
    if (!campaign) throw new NotFoundException('Campaign not found');
    if (campaign.ownerUserId === userId) {
      return { isGm: true };
    }
    const [member] = await this.db
      .select({ userId: campaignMembers.userId })
      .from(campaignMembers)
      .where(
        and(
          eq(campaignMembers.campaignId, campaignId),
          eq(campaignMembers.userId, userId),
        ),
      )
      .limit(1);
    if (!member) throw new NotFoundException('Campaign not found');
    return { isGm: false };
  }
}
