import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { z } from 'zod';
import { CACHE_KEYS } from '../cache/cache-keys';
import { RedisCacheService } from '../cache/redis-cache.service';
import { CampaignsService } from '../campaigns/campaigns.service';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { monsters, type EntityScope } from '../database/schema';
import {
  createDefaultMonsterThreatData,
  MONSTER_LIMITS,
  normalizeMonsterThreatData,
  validateMonsterThreatData,
  type MonsterThreatData,
} from './monster-threat-data';

export interface MonsterDto {
  id: string;
  ownerUserId: string | null;
  campaignId: string | null;
  sourceMonsterId: string | null;
  scope: EntityScope;
  name: string;
  description: string | null;
  data: MonsterThreatData;
  imageAssetId: string | null;
  locked: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const uuidSchema = z.uuid();
const monsterNameSchema = z
  .string()
  .trim()
  .min(1, 'Monster name is required')
  .max(MONSTER_LIMITS.entryNameMax);
const monsterDescriptionSchema = z
  .string()
  .trim()
  .max(MONSTER_LIMITS.descriptionMax)
  .transform((value) => (value.length === 0 ? null : value));

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseOptionalUuid(value: unknown, fieldName: string): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new BadRequestException(`${fieldName} must be a valid UUID`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (!uuidSchema.safeParse(trimmed).success) {
    throw new BadRequestException(`${fieldName} must be a valid UUID`);
  }
  return trimmed;
}

function parseScope(value: unknown): 'user' | 'campaign' {
  if (value === undefined) {
    return 'user';
  }
  if (value === 'system') {
    throw new ForbiddenException('System monsters are immutable');
  }
  if (value === 'user' || value === 'campaign') {
    return value;
  }
  throw new BadRequestException('Invalid monster scope');
}

function parseScopedCampaignId(
  scope: 'user' | 'campaign',
  rawCampaignId: unknown,
  contextLabel: string,
): string | null {
  if (scope === 'campaign') {
    if (typeof rawCampaignId !== 'string') {
      throw new BadRequestException(
        `campaignId is required for ${contextLabel}`,
      );
    }
    const trimmed = rawCampaignId.trim();
    if (!uuidSchema.safeParse(trimmed).success) {
      throw new BadRequestException(
        `campaignId must be a valid UUID for ${contextLabel}`,
      );
    }
    return trimmed;
  }

  if (rawCampaignId === undefined || rawCampaignId === null) {
    return null;
  }
  if (typeof rawCampaignId === 'string' && rawCampaignId.trim().length === 0) {
    return null;
  }
  throw new BadRequestException('campaignId is not allowed for user monsters');
}

function parseRequiredName(value: unknown): string {
  const result = monsterNameSchema.safeParse(value);
  if (!result.success) {
    throw new BadRequestException(
      result.error.issues[0]?.message ?? 'Monster name is required',
    );
  }
  return result.data;
}

function parseOptionalDescription(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  const result = monsterDescriptionSchema.safeParse(value);
  if (!result.success) {
    throw new BadRequestException(
      result.error.issues[0]?.message ?? 'Invalid monster description',
    );
  }
  return result.data;
}

@Injectable()
export class MonstersService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly campaignsService: CampaignsService,
    @Optional() private readonly cache?: RedisCacheService,
  ) {}

  async listMyMonsters(userId: string): Promise<MonsterDto[]> {
    if (!this.cache) {
      return this.loadMyMonsters(userId);
    }
    const catalogVersion = await this.cache.getCatalogVersion();
    return this.cache.getOrSet(
      CACHE_KEYS.monstersList(userId, catalogVersion),
      this.cache.getListTtlSeconds(),
      () => this.loadMyMonsters(userId),
    );
  }

  private async loadMyMonsters(userId: string): Promise<MonsterDto[]> {
    const ownedCampaignIds = (
      await this.campaignsService.listMyCampaigns(userId)
    )
      .filter((campaign) => campaign.ownerUserId === userId)
      .map((campaign) => campaign.id);

    const visibility = [
      eq(monsters.scope, 'system'),
      eq(monsters.ownerUserId, userId),
    ];
    if (ownedCampaignIds.length > 0) {
      const campaignScope = and(
        eq(monsters.scope, 'campaign'),
        inArray(monsters.campaignId, ownedCampaignIds),
      );
      if (campaignScope) {
        visibility.push(campaignScope);
      }
    }

    const rows = await this.db
      .select()
      .from(monsters)
      .where(and(isNull(monsters.deletedAt), or(...visibility)));

    return rows.map((row) => this.toDto(row));
  }

  async createMonster(userId: string, rawBody: unknown): Promise<MonsterDto> {
    if (!isPlainObject(rawBody)) {
      throw new BadRequestException('Invalid monster payload');
    }

    const name = parseRequiredName(rawBody.name);
    const scope = parseScope(rawBody.scope);
    const campaignId = parseScopedCampaignId(
      scope,
      rawBody.campaignId,
      'campaign monsters',
    );
    const description = parseOptionalDescription(rawBody.description);
    const imageAssetId = parseOptionalUuid(
      rawBody.imageAssetId,
      'imageAssetId',
    );
    const sourceMonsterId = parseOptionalUuid(
      rawBody.sourceMonsterId,
      'sourceMonsterId',
    );
    const data =
      rawBody.data === undefined
        ? createDefaultMonsterThreatData()
        : validateMonsterThreatData(rawBody.data);

    if (scope === 'campaign' && campaignId) {
      await this.ensureCampaignManager(
        userId,
        campaignId,
        'Only the GM can create campaign monsters',
      );
    }

    const [row] = await this.db
      .insert(monsters)
      .values({
        ownerUserId: userId,
        campaignId,
        sourceMonsterId,
        scope,
        name,
        description,
        data,
        imageAssetId,
        locked: false,
      })
      .returning();

    await this.cache?.invalidateMonstersList([userId]);
    return this.toDto(row);
  }

  async getMonster(userId: string, monsterId: string): Promise<MonsterDto> {
    const row = await this.getAccessibleMonster(userId, monsterId);
    if (!row) {
      throw new NotFoundException('Monster not found');
    }
    return this.toDto(row);
  }

  async updateMonster(
    userId: string,
    monsterId: string,
    rawBody: unknown,
  ): Promise<MonsterDto> {
    if (!isPlainObject(rawBody)) {
      throw new BadRequestException('Invalid monster payload');
    }

    const current = await this.getAccessibleMonster(userId, monsterId);
    if (!current) {
      throw new NotFoundException('Monster not found');
    }
    if (current.scope === 'system' || current.locked) {
      throw new ForbiddenException('System monsters are immutable');
    }

    await this.ensureEditableByUser(userId, current);

    const nextName =
      rawBody.name === undefined
        ? current.name
        : parseRequiredName(rawBody.name);
    const nextDescription =
      rawBody.description === undefined
        ? current.description
        : parseOptionalDescription(rawBody.description);
    const nextImageAssetId =
      rawBody.imageAssetId === undefined
        ? current.imageAssetId
        : parseOptionalUuid(rawBody.imageAssetId, 'imageAssetId');
    const nextData =
      rawBody.data === undefined
        ? normalizeMonsterThreatData(current.data)
        : validateMonsterThreatData(rawBody.data);

    const [updated] = await this.db
      .update(monsters)
      .set({
        name: nextName,
        description: nextDescription,
        data: nextData,
        imageAssetId: nextImageAssetId,
        updatedAt: new Date().toISOString(),
      })
      .where(and(eq(monsters.id, monsterId), isNull(monsters.deletedAt)))
      .returning();

    if (!updated) {
      throw new NotFoundException('Monster not found');
    }

    await this.cache?.invalidateMonstersList([userId, current.ownerUserId]);
    return this.toDto(updated);
  }

  async deleteMonster(userId: string, monsterId: string): Promise<void> {
    const current = await this.getAccessibleMonster(userId, monsterId);
    if (!current) {
      throw new NotFoundException('Monster not found');
    }
    if (current.scope === 'system' || current.locked) {
      throw new ForbiddenException('System monsters are immutable');
    }

    await this.ensureEditableByUser(userId, current);

    const [deleted] = await this.db
      .update(monsters)
      .set({
        deletedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(and(eq(monsters.id, monsterId), isNull(monsters.deletedAt)))
      .returning({ id: monsters.id });

    if (!deleted) {
      throw new NotFoundException('Monster not found');
    }

    await this.cache?.invalidateMonstersList([userId, current.ownerUserId]);
  }

  async cloneMonster(
    userId: string,
    monsterId: string,
    rawBody: unknown,
  ): Promise<MonsterDto> {
    if (rawBody !== undefined && !isPlainObject(rawBody)) {
      throw new BadRequestException('Invalid clone payload');
    }
    const body = rawBody ?? {};

    const source = await this.getMonster(userId, monsterId);
    const targetScope = parseScope(body.scope);
    const targetCampaignId = parseScopedCampaignId(
      targetScope,
      body.campaignId,
      'campaign copies',
    );
    const targetName =
      body.name === undefined || body.name === null
        ? `${source.name} (cópia)`
        : parseRequiredName(body.name);

    if (targetScope === 'campaign' && targetCampaignId) {
      await this.ensureCampaignManager(
        userId,
        targetCampaignId,
        'Only the GM can copy monsters to campaign',
      );
    }

    const [row] = await this.db
      .insert(monsters)
      .values({
        ownerUserId: userId,
        campaignId: targetCampaignId,
        sourceMonsterId: source.id,
        scope: targetScope,
        name: targetName,
        description: source.description,
        data: source.data,
        imageAssetId: source.imageAssetId,
        locked: false,
      })
      .returning();

    await this.cache?.invalidateMonstersList([userId]);
    return this.toDto(row);
  }

  private async ensureCampaignManager(
    userId: string,
    campaignId: string,
    forbiddenMessage: string,
  ): Promise<void> {
    const campaign = await this.campaignsService.getCampaign(
      userId,
      campaignId,
    );
    if (campaign.ownerUserId !== userId) {
      throw new ForbiddenException(forbiddenMessage);
    }
  }

  private async getAccessibleMonster(userId: string, monsterId: string) {
    const [row] = await this.db
      .select()
      .from(monsters)
      .where(and(eq(monsters.id, monsterId), isNull(monsters.deletedAt)));

    if (!row) {
      return null;
    }

    if (row.scope === 'system') {
      return row;
    }

    if (row.ownerUserId === userId) {
      return row;
    }

    if (row.scope === 'campaign' && row.campaignId) {
      try {
        const campaign = await this.campaignsService.getCampaign(
          userId,
          row.campaignId,
        );
        if (campaign.ownerUserId === userId) {
          return row;
        }
      } catch (error) {
        if (error instanceof NotFoundException) {
          return null;
        }
        throw error;
      }
    }

    return null;
  }

  private async ensureEditableByUser(
    userId: string,
    row: typeof monsters.$inferSelect,
  ): Promise<void> {
    if (row.ownerUserId === userId) {
      return;
    }

    if (!row.campaignId) {
      throw new ForbiddenException('You cannot edit this monster');
    }

    await this.ensureCampaignManager(
      userId,
      row.campaignId,
      'You cannot edit this monster',
    );
  }

  private toDto(row: typeof monsters.$inferSelect): MonsterDto {
    return {
      id: row.id,
      ownerUserId: row.ownerUserId ?? null,
      campaignId: row.campaignId ?? null,
      sourceMonsterId: row.sourceMonsterId ?? null,
      scope: row.scope,
      name: row.name,
      description: row.description ?? null,
      data: normalizeMonsterThreatData(row.data),
      imageAssetId: row.imageAssetId ?? null,
      locked: row.locked,
      deletedAt: row.deletedAt ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
