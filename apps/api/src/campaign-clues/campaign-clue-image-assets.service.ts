import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import { and, eq, inArray, isNull, lt, notExists, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { getEnvironment } from '../config/environment';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { campaignClues, mediaAssets } from '../database/schema';
import { R2_OBJECT_STORAGE } from '../r2/r2.constants';
import type { R2ObjectStorage } from '../r2/r2-object-storage';
import type { CampaignClueImageAsset } from './campaign-clue-image-asset';
import { CampaignClueImageProcessor } from './campaign-clue-image-processor';
import type { CampaignClueImageUpload } from './campaign-clue-image-upload';

const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const ORPHAN_GRACE_PERIOD_MS = 15 * 60 * 1000;
const MAX_STORAGE_ERROR_LENGTH = 1_000;

@Injectable()
export class CampaignClueImageAssetsService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly bucket = getEnvironment().R2_BUCKET;
  private readonly logger = new Logger(CampaignClueImageAssetsService.name);
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(R2_OBJECT_STORAGE)
    private readonly r2ObjectStorage: R2ObjectStorage,
    private readonly imageProcessor: CampaignClueImageProcessor,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.cleanupOrphans();
    this.cleanupTimer = setInterval(() => {
      void this.cleanupOrphans();
    }, CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }

  async create(options: {
    campaignId: string;
    file: CampaignClueImageUpload;
    userId: string;
  }): Promise<CampaignClueImageAsset> {
    const image = await this.imageProcessor.process({
      body: options.file.buffer,
      mimeType: options.file.mimetype,
    });
    const storageKey = this.createStorageKey(
      options.campaignId,
      image.mimeType,
    );
    const [asset] = await this.db
      .insert(mediaAssets)
      .values({
        ownerUserId: options.userId,
        campaignId: options.campaignId,
        bucket: this.bucket,
        storageKey,
        fileName: this.normalizeFileName(options.file.originalname),
        mimeType: image.mimeType,
        sizeBytes: image.sizeBytes,
        contentHash: image.contentHash,
        width: image.width,
        height: image.height,
        kind: 'campaign-clue-image',
        storageState: 'pending-upload',
      })
      .returning();

    try {
      await this.r2ObjectStorage.uploadObject({
        key: storageKey,
        body: image.body,
        contentType: image.mimeType,
      });
      await this.db
        .update(mediaAssets)
        .set({ storageState: 'uploaded', storageError: null })
        .where(eq(mediaAssets.id, asset.id));
    } catch (error) {
      await this.cleanupFailedUpload(asset.id, storageKey, error);
      throw new ServiceUnavailableException(
        'Campaign clue image could not be stored',
      );
    }

    return {
      id: asset.id,
      contentHash: image.contentHash,
      height: image.height,
      mimeType: image.mimeType,
      sizeBytes: image.sizeBytes,
      width: image.width,
    };
  }

  async get(assetId: string): Promise<CampaignClueImageAsset> {
    const [asset] = await this.db
      .select()
      .from(mediaAssets)
      .where(
        and(
          eq(mediaAssets.id, assetId),
          eq(mediaAssets.kind, 'campaign-clue-image'),
          eq(mediaAssets.storageState, 'uploaded'),
          isNull(mediaAssets.deletedAt),
        ),
      )
      .limit(1);
    if (
      !asset ||
      !asset.contentHash ||
      asset.width === null ||
      asset.height === null
    ) {
      throw new NotFoundException('Campaign clue image not found');
    }
    return {
      id: asset.id,
      contentHash: asset.contentHash,
      height: asset.height,
      mimeType: asset.mimeType,
      sizeBytes: asset.sizeBytes,
      width: asset.width,
    };
  }

  async download(assetId: string): Promise<Buffer> {
    const [asset] = await this.db
      .select({ storageKey: mediaAssets.storageKey })
      .from(mediaAssets)
      .where(
        and(
          eq(mediaAssets.id, assetId),
          eq(mediaAssets.kind, 'campaign-clue-image'),
          eq(mediaAssets.storageState, 'uploaded'),
          isNull(mediaAssets.deletedAt),
        ),
      )
      .limit(1);
    if (!asset) throw new NotFoundException('Campaign clue image not found');
    try {
      return await this.r2ObjectStorage.downloadObject(asset.storageKey);
    } catch {
      throw new ServiceUnavailableException(
        'Campaign clue image is temporarily unavailable',
      );
    }
  }

  async release(assetId: string | null | undefined): Promise<void> {
    if (!assetId) return;
    try {
      const [asset] = await this.db
        .update(mediaAssets)
        .set({ storageState: 'cleanup-pending', storageError: null })
        .where(
          and(
            eq(mediaAssets.id, assetId),
            eq(mediaAssets.kind, 'campaign-clue-image'),
            isNull(mediaAssets.deletedAt),
          ),
        )
        .returning({ id: mediaAssets.id, storageKey: mediaAssets.storageKey });
      if (!asset) return;
      await this.deleteStoredAsset(asset.id, asset.storageKey);
    } catch (error) {
      this.logger.error(
        `Could not schedule Campaign Clue image cleanup for asset ${assetId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  async cleanupOrphans(): Promise<void> {
    try {
      const orphanCutoff = new Date(
        Date.now() - ORPHAN_GRACE_PERIOD_MS,
      ).toISOString();
      const rows = await this.db
        .select({ id: mediaAssets.id, storageKey: mediaAssets.storageKey })
        .from(mediaAssets)
        .where(
          and(
            eq(mediaAssets.kind, 'campaign-clue-image'),
            isNull(mediaAssets.deletedAt),
            inArray(mediaAssets.storageState, [
              'pending-upload',
              'uploaded',
              'cleanup-pending',
            ]),
            or(
              eq(mediaAssets.storageState, 'cleanup-pending'),
              and(
                lt(mediaAssets.createdAt, orphanCutoff),
                notExists(
                  this.db
                    .select({ id: campaignClues.id })
                    .from(campaignClues)
                    .where(eq(campaignClues.imageAssetId, mediaAssets.id)),
                ),
              ),
            ),
          ),
        );
      for (const asset of rows) {
        await this.db
          .update(mediaAssets)
          .set({ storageState: 'cleanup-pending' })
          .where(eq(mediaAssets.id, asset.id));
        await this.deleteStoredAsset(asset.id, asset.storageKey);
      }
    } catch (error) {
      this.logger.error(
        'Campaign Clue image cleanup sweep failed',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private async cleanupFailedUpload(
    assetId: string,
    storageKey: string,
    error: unknown,
  ): Promise<void> {
    try {
      await this.db
        .update(mediaAssets)
        .set({
          storageState: 'cleanup-pending',
          storageError: this.formatStorageError(error),
        })
        .where(eq(mediaAssets.id, assetId));
    } catch {
      // The pending-upload row remains discoverable by the orphan sweep.
    }
    await this.deleteStoredAsset(assetId, storageKey);
  }

  private async deleteStoredAsset(
    assetId: string,
    storageKey: string,
  ): Promise<void> {
    try {
      await this.r2ObjectStorage.deleteObject(storageKey);
      await this.db
        .update(mediaAssets)
        .set({
          storageState: 'deleted',
          storageError: null,
          deletedAt: new Date().toISOString(),
        })
        .where(eq(mediaAssets.id, assetId));
    } catch (error) {
      try {
        await this.db
          .update(mediaAssets)
          .set({
            storageState: 'cleanup-pending',
            storageError: this.formatStorageError(error),
            cleanupAttempts: sql`${mediaAssets.cleanupAttempts} + 1`,
          })
          .where(eq(mediaAssets.id, assetId));
      } catch {
        // A later sweep retries rows which could not be updated now.
      }
    }
  }

  private createStorageKey(campaignId: string, mimeType: string): string {
    const extensions: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };
    return `campaign-clues/${campaignId}/${randomUUID()}.${extensions[mimeType]}`;
  }

  private normalizeFileName(fileName: string): string {
    const normalized = [...path.basename(fileName)]
      .filter((character) => {
        const codePoint = character.codePointAt(0) ?? 0;
        return codePoint >= 32 && codePoint !== 127;
      })
      .join('');
    return normalized || 'clue-image';
  }

  private formatStorageError(error: unknown): string {
    const message = error instanceof Error ? error.message : 'Unknown R2 error';
    return message.slice(0, MAX_STORAGE_ERROR_LENGTH);
  }
}
