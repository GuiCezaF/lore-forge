import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import {
  campaignClues,
  campaignMembers,
  campaigns,
  characters,
  clueBoardEntries,
  clueGrants,
  type CampaignClueRow,
  type ClueBoardEntryRow,
} from '../database/schema';
import { PlaySessionRealtimeService } from '../play-sessions/play-session-realtime.service';
import { isRecord, isUuid } from '../play-sessions/play-sessions.validation';
import { CampaignClueImageAssetsService } from './campaign-clue-image-assets.service';
import { ClueBoardEntryDto } from './clue-board.dto';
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

@Injectable()
export class ClueBoardService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly imageAssetsService: CampaignClueImageAssetsService,
    @Optional() private readonly realtime?: PlaySessionRealtimeService,
  ) {}

  async list(userId: string, campaignId: string): Promise<ClueBoardEntryDto[]> {
    await this.requireCampaignAccess(userId, campaignId);
    const rows = await this.db
      .select({ entry: clueBoardEntries, clue: campaignClues })
      .from(clueBoardEntries)
      .innerJoin(campaignClues, eq(campaignClues.id, clueBoardEntries.clueId))
      .where(
        and(
          eq(clueBoardEntries.campaignId, campaignId),
          isNull(campaignClues.archivedAt),
        ),
      )
      .orderBy(desc(clueBoardEntries.publishedAt), desc(clueBoardEntries.id));
    const entries: ClueBoardEntryDto[] = [];
    for (const row of rows) {
      entries.push(await this.toDto(row.entry, row.clue));
    }
    return entries;
  }

  async publish(
    userId: string,
    campaignId: string,
    body: unknown,
  ): Promise<ClueBoardEntryDto> {
    const clueId = this.parsePublishBody(body);
    const access = await this.requireCampaignAccess(userId, campaignId);
    const [clue] = await this.db
      .select()
      .from(campaignClues)
      .where(
        and(
          eq(campaignClues.id, clueId),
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
      .where(eq(clueGrants.clueId, clueId))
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

    let entry: ClueBoardEntryRow;
    try {
      const [created] = await this.db
        .insert(clueBoardEntries)
        .values({
          campaignId,
          clueId,
          publishedByUserId: userId,
          publishedByRole,
          grantCharacterId,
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
    const dto = await this.toDto(entry, clue);
    this.realtime?.emitClueBoardUpdated(campaignId, {
      campaignId,
      clueId,
      action: 'published',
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
    });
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

  private async toDto(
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
      publishedByRole: entry.publishedByRole,
      publishedAt: entry.publishedAt,
    };
  }

  private parsePublishBody(body: unknown): string {
    if (!isRecord(body)) {
      throw new BadRequestException('Corpo da publicação inválido');
    }
    for (const key of Object.keys(body)) {
      if (key !== 'clueId') {
        throw new BadRequestException('Campo não permitido');
      }
    }
    if (!isUuid(body.clueId)) {
      throw new BadRequestException('clueId must be a UUID');
    }
    return body.clueId;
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
