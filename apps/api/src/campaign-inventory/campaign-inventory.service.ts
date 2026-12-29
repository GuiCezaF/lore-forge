import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import {
  campaignMembers,
  campaigns,
  characterInventory,
  characters,
  campaignClues,
  clueGrants,
  items,
} from '../database/schema';
import { CampaignClueImageAssetsService } from '../campaign-clues/campaign-clue-image-assets.service';
import {
  resolvePrivateClueImage,
  type PrivateClueImageResponse,
} from '../campaign-clues/clue-image-http';
import {
  computePatent,
  summarizePatentInventoryLimits,
} from '../characters/ordem-patents';
import {
  parseCreateInventoryInput,
  parseUpdateInventoryInput,
} from './campaign-inventory.parsers';
import type {
  CampaignInventoryDto,
  CampaignInventoryEntryDto,
  CampaignInventoryClueDetailDto,
  CampaignInventoryClueDto,
} from './campaign-inventory.dto';

@Injectable()
export class CampaignInventoryService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly imageAssetsService: CampaignClueImageAssetsService,
  ) {}

  async list(
    userId: string,
    characterId: string,
  ): Promise<CampaignInventoryDto> {
    const access = await this.resolveAccess(userId, characterId);
    const rows = await this.db
      .select()
      .from(characterInventory)
      .where(eq(characterInventory.characterId, characterId))
      .orderBy(asc(characterInventory.createdAt), asc(characterInventory.id));
    const mapped = rows.map((row) => this.toDto(row, access.isManager));
    const used = mapped.reduce((total, item) => total + item.totalSpace, 0);
    const capacity = access.character.carryCapacity ?? 0;
    const clues = await this.listClues(characterId);
    const patent = computePatent(
      access.character.prestigePoints ?? 0,
      access.character.origin,
    );
    const patentSummary = summarizePatentInventoryLimits(
      patent,
      mapped.map((item) => ({
        category: item.category,
        quantity: item.quantity,
      })),
    );
    return {
      load: {
        capacity,
        used,
        excess: Math.max(used - capacity, 0),
        isOverloaded: used > capacity,
      },
      patent: patentSummary,
      items: mapped,
      clues,
    };
  }

  async getClue(
    userId: string,
    characterId: string,
    clueId: string,
  ): Promise<CampaignInventoryClueDetailDto> {
    await this.resolveAccess(userId, characterId);
    const [row] = await this.db
      .select({ clue: campaignClues })
      .from(clueGrants)
      .innerJoin(campaignClues, eq(campaignClues.id, clueGrants.clueId))
      .where(
        and(
          eq(clueGrants.characterId, characterId),
          eq(clueGrants.clueId, clueId),
          isNull(campaignClues.archivedAt),
        ),
      );
    if (!row) throw new NotFoundException('Clue not found');
    const clue = row.clue;
    if (clue.kind === 'text') {
      if (!clue.style || !clue.content) {
        throw new NotFoundException('Clue not found');
      }
      return {
        ...this.toClueDto(clue),
        content: clue.content,
        altText: null,
        transcription: null,
      };
    }
    if (!clue.imageAssetId || !clue.altText) {
      throw new NotFoundException('Clue not found');
    }
    return {
      ...this.toClueDto(clue),
      content: null,
      altText: clue.altText,
      transcription: clue.transcription ?? null,
    };
  }

  async getClueImage(
    userId: string,
    characterId: string,
    clueId: string,
    ifNoneMatch?: string,
  ): Promise<PrivateClueImageResponse> {
    await this.resolveAccess(userId, characterId);
    const [row] = await this.db
      .select({ clue: campaignClues })
      .from(clueGrants)
      .innerJoin(campaignClues, eq(campaignClues.id, clueGrants.clueId))
      .where(
        and(
          eq(clueGrants.characterId, characterId),
          eq(clueGrants.clueId, clueId),
          eq(campaignClues.kind, 'image'),
          isNull(campaignClues.archivedAt),
        ),
      )
      .limit(1);
    if (!row || !row.clue.imageAssetId) {
      throw new NotFoundException('Clue image not found');
    }
    return resolvePrivateClueImage(
      this.imageAssetsService,
      row.clue.imageAssetId,
      ifNoneMatch,
    );
  }

  async create(
    userId: string,
    characterId: string,
    body: unknown,
  ): Promise<CampaignInventoryEntryDto> {
    const access = await this.resolveInventoryMutation(userId, characterId);
    const input = parseCreateInventoryInput(body);
    let name: string;
    let spacePerUnit: number;
    let itemId: string | null = null;
    let category = input.category ?? 0;
    if ('sourceItemId' in input) {
      const [item] = await this.db
        .select()
        .from(items)
        .where(and(eq(items.id, input.sourceItemId), isNull(items.deletedAt)));
      if (
        !item ||
        item.kind !== 'item' ||
        !this.isEligibleCatalogItem(
          item,
          userId,
          access.character.campaignId,
          access.isManager,
        )
      )
        throw new BadRequestException('Invalid inventory catalog item');
      name = item.name;
      spacePerUnit = item.space;
      itemId = item.id;
      category = input.category ?? resolveCatalogItemCategory(item.data);
    } else {
      name = input.name;
      spacePerUnit = input.spacePerUnit;
    }
    const [row] = await this.db
      .insert(characterInventory)
      .values({
        characterId,
        itemId,
        name,
        spacePerUnit,
        category,
        quantity: input.quantity,
        isEquipped: input.isEquipped,
        visibleNotes: input.visibleNotes,
        gmNotes: access.isManager ? input.gmNotes : null,
        addedByUserId: userId,
      })
      .returning();
    return this.toDto(row, access.isManager);
  }

  async update(
    userId: string,
    characterId: string,
    inventoryId: string,
    body: unknown,
  ): Promise<CampaignInventoryEntryDto> {
    const access = await this.resolveInventoryMutation(userId, characterId);
    const input = parseUpdateInventoryInput(body);
    const updatePayload = access.isManager
      ? { ...input, updatedAt: new Date().toISOString() }
      : {
          ...Object.fromEntries(
            Object.entries(input).filter(([key]) => key !== 'gmNotes'),
          ),
          updatedAt: new Date().toISOString(),
        };
    const [row] = await this.db
      .update(characterInventory)
      .set(updatePayload)
      .where(
        and(
          eq(characterInventory.id, inventoryId),
          eq(characterInventory.characterId, characterId),
        ),
      )
      .returning();
    if (!row) throw new NotFoundException('Inventory entry not found');
    return this.toDto(row, access.isManager);
  }

  async remove(
    userId: string,
    characterId: string,
    inventoryId: string,
  ): Promise<void> {
    await this.resolveInventoryMutation(userId, characterId);
    const deleted = await this.db
      .delete(characterInventory)
      .where(
        and(
          eq(characterInventory.id, inventoryId),
          eq(characterInventory.characterId, characterId),
        ),
      )
      .returning({ id: characterInventory.id });
    if (!deleted.length)
      throw new NotFoundException('Inventory entry not found');
  }

  private async resolveAccess(userId: string, characterId: string) {
    const [character] = await this.db
      .select()
      .from(characters)
      .where(and(eq(characters.id, characterId), isNull(characters.deletedAt)));
    if (!character) throw new NotFoundException('Character not found');
    if (character.kind !== 'pc')
      throw new BadRequestException('Only Player Characters have inventory');
    if (character.campaignId) {
      const isManager = await this.isManager(userId, character.campaignId);
      if (isManager) return { character, isManager: true };
      if (character.ownerUserId === userId) {
        if (
          character.status === 'active' &&
          !(await this.hasMembership(userId, character.campaignId))
        ) {
          throw new ForbiddenException('Cannot access this campaign inventory');
        }
        return { character, isManager: false };
      }
      throw new NotFoundException('Character not found');
    }
    if (character.ownerUserId === userId) {
      return { character, isManager: false };
    }
    throw new NotFoundException('Character not found');
  }

  private async listClues(
    characterId: string,
  ): Promise<CampaignInventoryClueDto[]> {
    const rows = await this.db
      .select({ clue: campaignClues })
      .from(clueGrants)
      .innerJoin(campaignClues, eq(campaignClues.id, clueGrants.clueId))
      .where(
        and(
          eq(clueGrants.characterId, characterId),
          isNull(campaignClues.archivedAt),
        ),
      )
      .orderBy(asc(campaignClues.updatedAt), asc(campaignClues.id));
    return rows
      .filter(({ clue }) => clue.kind !== 'text' || Boolean(clue.style))
      .map(({ clue }) => this.toClueDto(clue));
  }

  private toClueDto(
    row: typeof campaignClues.$inferSelect,
  ): CampaignInventoryClueDto {
    if (row.kind === 'text' && !row.style) {
      throw new NotFoundException('Clue not found');
    }
    if (row.kind === 'image' && !row.imageAssetId) {
      throw new NotFoundException('Clue not found');
    }
    return {
      id: row.id,
      kind: row.kind,
      title: row.title || 'Pista sem título',
      style: row.kind === 'text' ? row.style : null,
      totalSpace: 0,
      updatedAt: row.updatedAt,
    };
  }

  private async resolveInventoryMutation(userId: string, characterId: string) {
    const access = await this.resolveAccess(userId, characterId);
    if (!access.isManager && access.character.ownerUserId !== userId) {
      throw new ForbiddenException(
        'Only the character owner or campaign GM can manage inventory',
      );
    }
    if (
      access.character.status === 'archived' ||
      access.character.status === 'inactive'
    ) {
      throw new ConflictException(
        'Only active characters can change inventory',
      );
    }
    return access;
  }

  private async isManager(
    userId: string,
    campaignId: string,
  ): Promise<boolean> {
    const [campaign] = await this.db
      .select({ ownerUserId: campaigns.ownerUserId })
      .from(campaigns)
      .where(and(eq(campaigns.id, campaignId), isNull(campaigns.deletedAt)));
    return campaign?.ownerUserId === userId;
  }

  private async hasMembership(
    userId: string,
    campaignId: string,
  ): Promise<boolean> {
    const [membership] = await this.db
      .select({ userId: campaignMembers.userId })
      .from(campaignMembers)
      .where(
        and(
          eq(campaignMembers.campaignId, campaignId),
          eq(campaignMembers.userId, userId),
        ),
      );
    return Boolean(membership);
  }

  private isEligibleCatalogItem(
    item: typeof items.$inferSelect,
    userId: string,
    campaignId: string | null,
    isManager: boolean,
  ): boolean {
    return (
      item.scope === 'system' ||
      item.ownerUserId === userId ||
      (isManager && Boolean(campaignId) && item.campaignId === campaignId)
    );
  }

  private toDto(
    row: typeof characterInventory.$inferSelect,
    includeGmNotes: boolean,
  ): CampaignInventoryEntryDto {
    const entry: CampaignInventoryEntryDto = {
      id: row.id,
      name: row.name,
      category: row.category ?? 0,
      quantity: row.quantity,
      spacePerUnit: row.spacePerUnit,
      totalSpace: row.quantity * row.spacePerUnit,
      isEquipped: row.isEquipped,
      visibleNotes: row.visibleNotes ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
    if (includeGmNotes) entry.gmNotes = row.gmNotes ?? null;
    return entry;
  }
}

function resolveCatalogItemCategory(data: unknown): number {
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    return 0;
  const category = (data as Record<string, unknown>).category;
  if (
    typeof category === 'number' &&
    Number.isInteger(category) &&
    category >= 0 &&
    category <= 4
  ) {
    return category;
  }
  return 0;
}
