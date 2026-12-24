import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { CampaignsService } from '../campaigns/campaigns.service';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import {
  campaignClues,
  campaignMembers,
  characters,
  clueGrants,
} from '../database/schema';
import { PlaySessionRealtimeService } from '../play-sessions/play-session-realtime.service';
import type { CampaignClueImageUpload } from './campaign-clue-image-upload';
import { CampaignClueImageAssetsService } from './campaign-clue-image-assets.service';
import { validateCampaignClueContent } from './campaign-clue-content';
import { deleteClueBoardEntryForClue } from './clue-board-cascade';
import {
  resolvePrivateClueImage,
  type PrivateClueImageResponse,
} from './clue-image-http';
import type {
  CampaignClueDetailDto,
  CampaignClueStyle,
  CampaignClueSummaryDto,
  ImageCampaignClueDetailDto,
  ImageCampaignClueSummaryDto,
  ClueCustodyDto,
  TextCampaignClueDetailDto,
  TextCampaignClueSummaryDto,
} from './campaign-clues.dto';
import { CAMPAIGN_CLUE_STYLES } from './campaign-clues.dto';

type TextClueInput = {
  content: Record<string, unknown>;
  gmLabel: string;
  kind: 'text';
  privateNotes: string | null;
  style: CampaignClueStyle;
  title: string | null;
};

type ImageClueInput = {
  altText: string;
  gmLabel: string;
  kind: 'image';
  privateNotes: string | null;
  title: string | null;
  transcription: string | null;
};

type ClueInput = TextClueInput | ImageClueInput;

@Injectable()
export class CampaignCluesService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly campaignsService: CampaignsService,
    private readonly imageAssetsService: CampaignClueImageAssetsService,
    @Optional() private readonly realtime?: PlaySessionRealtimeService,
  ) {}

  async list(
    userId: string,
    campaignId: string,
  ): Promise<CampaignClueSummaryDto[]> {
    await this.ensureManager(userId, campaignId);
    const rows = await this.db
      .select()
      .from(campaignClues)
      .where(eq(campaignClues.campaignId, campaignId))
      .orderBy(desc(campaignClues.updatedAt));
    const summaries = await Promise.all(rows.map((row) => this.toSummary(row)));
    const clueIds = rows.map((row) => row.id);
    if (!clueIds.length) return summaries;
    const grants = await this.db
      .select({
        clueId: clueGrants.clueId,
        updatedAt: clueGrants.updatedAt,
        character: characters,
        memberUserId: campaignMembers.userId,
      })
      .from(clueGrants)
      .innerJoin(characters, eq(characters.id, clueGrants.characterId))
      .leftJoin(
        campaignMembers,
        and(
          eq(campaignMembers.campaignId, campaignId),
          eq(campaignMembers.userId, characters.ownerUserId),
        ),
      )
      .where(inArray(clueGrants.clueId, clueIds));
    const custodyByClue = new Map<string, ClueCustodyDto>(
      grants.map((grant) => [
        grant.clueId,
        {
          characterId: grant.character.id,
          characterName: grant.character.name,
          isDormant:
            grant.character.status !== 'active' ||
            grant.character.deletedAt !== null ||
            !grant.memberUserId,
          updatedAt: grant.updatedAt,
        },
      ]),
    );
    return summaries.map((summary) => ({
      ...summary,
      custody: custodyByClue.get(summary.id) ?? {
        characterId: null,
        characterName: null,
        isDormant: false,
        updatedAt: null,
      },
    }));
  }

  async create(
    userId: string,
    campaignId: string,
    body: unknown,
    file?: CampaignClueImageUpload,
  ): Promise<CampaignClueDetailDto> {
    await this.ensureManager(userId, campaignId);
    const input = this.validateSaveInput(body, file);
    if (input.kind === 'image' && !file) {
      throw new BadRequestException('file is required for a new Image Clue');
    }

    const newAsset =
      input.kind === 'image'
        ? await this.imageAssetsService.create({
            userId,
            campaignId,
            file: file!,
          })
        : null;
    let row: typeof campaignClues.$inferSelect;
    try {
      row = await this.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(campaignClues)
          .values(this.toInsertValues(campaignId, input, newAsset?.id ?? null))
          .returning();
        if (!created) {
          throw new NotFoundException('Campaign not found');
        }
        return created;
      });
    } catch (error) {
      await this.imageAssetsService.release(newAsset?.id);
      throw error;
    }
    return this.toDetail(row);
  }

  async get(
    userId: string,
    campaignId: string,
    clueId: string,
  ): Promise<CampaignClueDetailDto> {
    await this.ensureManager(userId, campaignId);
    const row = await this.findClue(campaignId, clueId);
    return this.toDetail(row);
  }

  async update(
    userId: string,
    campaignId: string,
    clueId: string,
    body: unknown,
    file?: CampaignClueImageUpload,
  ): Promise<CampaignClueDetailDto> {
    await this.ensureManager(userId, campaignId);
    const current = await this.findClue(campaignId, clueId);
    const input = this.validateSaveInput(body, file);
    if (input.kind === 'image' && !file && current.kind !== 'image') {
      throw new BadRequestException(
        'file is required when changing a Text Clue to an Image Clue',
      );
    }

    const newAsset =
      input.kind === 'image' && file
        ? await this.imageAssetsService.create({ userId, campaignId, file })
        : null;
    const nextAssetId =
      input.kind === 'image' ? (newAsset?.id ?? current.imageAssetId) : null;

    let row: typeof campaignClues.$inferSelect;
    try {
      row = await this.db.transaction(async (tx) => {
        const [updated] = await tx
          .update(campaignClues)
          .set({
            ...this.toUpdateValues(input, nextAssetId),
            updatedAt: new Date().toISOString(),
          })
          .where(
            and(
              eq(campaignClues.id, clueId),
              eq(campaignClues.campaignId, campaignId),
            ),
          )
          .returning();
        if (!updated) {
          throw new NotFoundException('Campaign clue not found');
        }
        return updated;
      });
    } catch (error) {
      await this.imageAssetsService.release(newAsset?.id);
      throw error;
    }
    if (current.imageAssetId !== nextAssetId) {
      await this.imageAssetsService.release(current.imageAssetId);
    }
    return this.toDetail(row);
  }

  async getImage(
    userId: string,
    campaignId: string,
    clueId: string,
    ifNoneMatch?: string,
  ): Promise<PrivateClueImageResponse> {
    await this.ensureManager(userId, campaignId);
    const clue = await this.findClue(campaignId, clueId);
    if (clue.kind !== 'image' || !clue.imageAssetId) {
      throw new NotFoundException('Campaign clue image not found');
    }
    return resolvePrivateClueImage(
      this.imageAssetsService,
      clue.imageAssetId,
      ifNoneMatch,
    );
  }

  async archive(
    userId: string,
    campaignId: string,
    clueId: string,
  ): Promise<CampaignClueDetailDto> {
    await this.ensureManager(userId, campaignId);
    const result = await this.db.transaction(async (tx) => {
      const [clue] = await tx
        .select()
        .from(campaignClues)
        .where(
          and(
            eq(campaignClues.id, clueId),
            eq(campaignClues.campaignId, campaignId),
          ),
        )
        .for('update');
      if (!clue) throw new NotFoundException('Campaign clue not found');
      const [grant] = await tx
        .select({ clueId: clueGrants.clueId })
        .from(clueGrants)
        .where(eq(clueGrants.clueId, clueId))
        .for('update');
      if (grant) {
        throw new ConflictException(
          'Campaign clue with an active clue grant cannot be archived',
        );
      }
      if (clue.archivedAt) {
        return { row: clue, removed: false };
      }
      const removed = await deleteClueBoardEntryForClue(tx, clueId);
      const now = new Date().toISOString();
      const [updated] = await tx
        .update(campaignClues)
        .set({ archivedAt: now, updatedAt: now })
        .where(eq(campaignClues.id, clueId))
        .returning();
      if (!updated) throw new NotFoundException('Campaign clue not found');
      return { row: updated, removed };
    });
    if (result.removed) {
      this.realtime?.emitClueBoardUpdated(campaignId, {
        campaignId,
        clueId,
        action: 'removed',
      });
    }
    return this.toDetail(result.row);
  }

  async restore(
    userId: string,
    campaignId: string,
    clueId: string,
  ): Promise<CampaignClueDetailDto> {
    await this.ensureManager(userId, campaignId);
    const updated = await this.db.transaction(async (tx) => {
      const [clue] = await tx
        .select()
        .from(campaignClues)
        .where(
          and(
            eq(campaignClues.id, clueId),
            eq(campaignClues.campaignId, campaignId),
          ),
        )
        .for('update');
      if (!clue) throw new NotFoundException('Campaign clue not found');
      if (!clue.archivedAt) {
        throw new ConflictException('Campaign clue is not archived');
      }
      const [row] = await tx
        .update(campaignClues)
        .set({ archivedAt: null, updatedAt: new Date().toISOString() })
        .where(eq(campaignClues.id, clueId))
        .returning();
      if (!row) throw new NotFoundException('Campaign clue not found');
      return row;
    });
    return this.toDetail(updated);
  }

  private async ensureManager(
    userId: string,
    campaignId: string,
  ): Promise<void> {
    const campaign = await this.campaignsService.getCampaign(
      userId,
      campaignId,
    );
    if (campaign.ownerUserId !== userId) {
      throw new ForbiddenException('Only the GM can manage campaign clues');
    }
  }

  private async findClue(
    campaignId: string,
    clueId: string,
  ): Promise<typeof campaignClues.$inferSelect> {
    const [row] = await this.db
      .select()
      .from(campaignClues)
      .where(
        and(
          eq(campaignClues.id, clueId),
          eq(campaignClues.campaignId, campaignId),
        ),
      )
      .limit(1);
    if (!row) throw new NotFoundException('Campaign clue not found');
    return row;
  }

  private validateSaveInput(
    value: unknown,
    file?: CampaignClueImageUpload,
  ): ClueInput {
    if (!isRecord(value) || (value.kind !== 'text' && value.kind !== 'image')) {
      throw new BadRequestException('Campaign clue kind must be text or image');
    }
    if (file && value.kind !== 'image') {
      throw new BadRequestException('Only Image Clues can include a file');
    }
    const requiredKeys =
      value.kind === 'text'
        ? ['kind', 'gmLabel', 'title', 'privateNotes', 'style', 'content']
        : ['kind', 'gmLabel', 'title', 'privateNotes', 'altText'];
    const allowedKeys =
      value.kind === 'image'
        ? [...requiredKeys, 'transcription']
        : requiredKeys;
    if (
      Object.keys(value).some((key) => !allowedKeys.includes(key)) ||
      !requiredKeys.every((key) => key in value)
    ) {
      throw new BadRequestException(
        'A complete campaign clue payload is required',
      );
    }
    const common = {
      gmLabel: normalizeRequiredText(value.gmLabel, 120, 'gmLabel'),
      title: normalizeNullableText(value.title, 200, 'title'),
      privateNotes: normalizeNullableText(
        value.privateNotes,
        10_000,
        'privateNotes',
      ),
    };
    if (value.kind === 'image') {
      return {
        kind: 'image',
        ...common,
        altText: normalizeRequiredText(value.altText, 2_000, 'altText'),
        transcription: normalizeNullableText(
          value.transcription ?? null,
          50_000,
          'transcription',
        ),
      };
    }
    if (
      typeof value.style !== 'string' ||
      !CAMPAIGN_CLUE_STYLES.includes(value.style as CampaignClueStyle)
    ) {
      throw new BadRequestException('style is invalid');
    }
    return {
      kind: 'text',
      ...common,
      style: value.style as CampaignClueStyle,
      content: validateCampaignClueContent(value.content),
    };
  }

  private toInsertValues(
    campaignId: string,
    input: ClueInput,
    imageAssetId: string | null,
  ): typeof campaignClues.$inferInsert {
    return {
      campaignId,
      ...this.toUpdateValues(input, imageAssetId),
    };
  }

  private toUpdateValues(
    input: ClueInput,
    imageAssetId: string | null,
  ): Omit<typeof campaignClues.$inferInsert, 'campaignId'> {
    if (input.kind === 'text') {
      return {
        kind: 'text',
        gmLabel: input.gmLabel,
        title: input.title,
        privateNotes: input.privateNotes,
        style: input.style,
        content: input.content,
        imageAssetId: null,
        altText: null,
        transcription: null,
      };
    }
    return {
      kind: 'image',
      gmLabel: input.gmLabel,
      title: input.title,
      privateNotes: input.privateNotes,
      style: null,
      content: null,
      imageAssetId,
      altText: input.altText,
      transcription: input.transcription,
    };
  }

  private async toSummary(
    row: typeof campaignClues.$inferSelect,
  ): Promise<CampaignClueSummaryDto> {
    const common = {
      id: row.id,
      campaignId: row.campaignId,
      gmLabel: row.gmLabel,
      title: row.title,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      archivedAt: row.archivedAt ?? null,
    };
    if (row.kind === 'text' && row.style) {
      const result: TextCampaignClueSummaryDto = {
        ...common,
        kind: 'text',
        style: row.style,
      };
      return result;
    }
    if (row.kind === 'image' && row.imageAssetId) {
      const asset = await this.imageAssetsService.get(row.imageAssetId);
      const result: ImageCampaignClueSummaryDto = {
        ...common,
        kind: 'image',
        image: {
          height: asset.height,
          mimeType: asset.mimeType,
          sizeBytes: asset.sizeBytes,
          width: asset.width,
        },
      };
      return result;
    }
    throw new NotFoundException('Campaign clue is unavailable');
  }

  private async toDetail(
    row: typeof campaignClues.$inferSelect,
  ): Promise<CampaignClueDetailDto> {
    const summary = await this.toSummary(row);
    if (summary.kind === 'text' && row.content) {
      const result: TextCampaignClueDetailDto = {
        ...summary,
        privateNotes: row.privateNotes,
        content: row.content,
      };
      return result;
    }
    if (summary.kind === 'image' && row.altText) {
      const result: ImageCampaignClueDetailDto = {
        ...summary,
        privateNotes: row.privateNotes,
        altText: row.altText,
        transcription: row.transcription,
      };
      return result;
    }
    throw new NotFoundException('Campaign clue is unavailable');
  }
}

function normalizeRequiredText(
  value: unknown,
  maxLength: number,
  name: string,
): string {
  if (typeof value !== 'string') {
    throw new BadRequestException(`${name} must be a string`);
  }
  const normalized = value.trim();
  if (normalized.length < 1 || normalized.length > maxLength) {
    throw new BadRequestException(
      `${name} must be between 1 and ${maxLength} characters`,
    );
  }
  return normalized;
}

function normalizeNullableText(
  value: unknown,
  maxLength: number,
  name: string,
): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new BadRequestException(`${name} must be a string or null`);
  }
  return value.trim() || null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
