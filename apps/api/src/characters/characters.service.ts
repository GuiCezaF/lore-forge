import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  UnprocessableEntityException,
} from '@nestjs/common';
import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import { listCampaignParticipantUserIds } from '../cache/list-campaign-participant-user-ids';
import { CACHE_KEYS } from '../cache/cache-keys';
import { RedisCacheService } from '../cache/redis-cache.service';
import { CampaignsService } from '../campaigns/campaigns.service';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import {
  campaignCharacterStates,
  campaignCharacterRituals,
  campaignMembers,
  campaigns,
  characterEditDraftPowers,
  characterEditDraftSkills,
  characterEditDrafts,
  characterSelections,
  characterSkills,
  characters,
  mediaAssets,
  npcAbilities,
  npcAttacks,
  npcResistances,
  npcStatBlocks,
  type CharacterKind,
  type CharacterArchiveReason,
  type CharacterStatus,
  type NpcMode,
} from '../database/schema';
import {
  calculateDerived,
  calculateDerivedPreview,
  analyzeBuild,
  resolveRitualBuildLimits,
  resolveRitualCircle,
  type CharacterSelectionInput,
  type CharacterSkillInput,
  validateBuild,
} from './ordem-ruleset';
import { computePatent, type Patent } from './ordem-patents';
import { RulesService, type RulesetCatalog } from '../rules/rules.service';
import { MediaService } from '../media/media.service';
import { NpcStatBlocksService } from './npc-stat-blocks.service';
import { normalizeCampaignStatePatch } from './normalize-campaign-state-patch';
import { parseCampaignStatePatch } from './parse-campaign-state-patch';
import { PlaySessionRealtimeService } from '../play-sessions/play-session-realtime.service';

type CampaignResourceKey = 'currentHp' | 'currentSan' | 'currentEp';
type CampaignResourceMaximums = Record<CampaignResourceKey, number>;

export interface CharacterDto {
  id: string;
  campaignId: string | null;
  campaignName: string | null;
  campaignAttachedAt: string | null;
  statusChangedAt: string;
  archiveReason: CharacterArchiveReason | null;
  ownerUserId: string | null;
  sourceCharacterId: string | null;
  kind: CharacterKind;
  status: CharacterStatus;
  npcMode: NpcMode | null;
  rulesetVersion: string;
  name: string;
  concept: string | null;
  gender: string | null;
  age: number | null;
  appearance: string | null;
  personality: string | null;
  history: string | null;
  objective: string | null;
  playerNotes: string | null;
  origin: string | null;
  characterClass: string | null;
  path: string | null;
  nex: number;
  prestigePoints: number;
  patent: Patent;
  attributes: {
    agility: number;
    strength: number;
    intellect: number;
    presence: number;
    vigor: number;
  };
  skills: Array<{ name: string; degree: string }>;
  powers: Array<{ name: string; rank: number }>;
  derived: {
    maxHp: number | null;
    maxSan: number | null;
    maxEp: number | null;
    epLimit: number | null;
    defense: number | null;
    dodge: number | null;
    block: number | null;
    movement: number | null;
    carryCapacity: number | null;
  };
  imageAssetId: string | null;
  createdAt: string;
  updatedAt: string;
  permissions: {
    canCopy: boolean;
    canViewCampaignState: boolean;
    canEditPermanentData: boolean;
    canEditPlayState: boolean;
    canManageRituals: boolean;
    canManageInventory: boolean;
    isCampaignGm: boolean;
  };
  hasEditDraft: boolean;
}

export interface CharacterEditDraftDto {
  id: string;
  characterId: string;
  rulesetVersion: string;
  name: string;
  concept: string | null;
  gender: string | null;
  age: number | null;
  appearance: string | null;
  personality: string | null;
  history: string | null;
  objective: string | null;
  playerNotes: string | null;
  origin: string | null;
  characterClass: string | null;
  path: string | null;
  nex: number;
  prestigePoints: number;
  patent: Patent;
  attributes: {
    agility: number;
    strength: number;
    intellect: number;
    presence: number;
    vigor: number;
  };
  imageAssetId: string | null;
  skills: CharacterSkillInput[];
  powers: Array<{ name: string; rank: number }>;
  derived: CharacterDto['derived'];
  conflicts: Array<{
    code: string;
    field: string;
    optionId?: string;
    message: string;
  }>;
  updatedAt: string;
}

export interface CampaignPlayStateDto {
  currentHp: number | null;
  maxHp: number | null;
  currentSan: number | null;
  maxSan: number | null;
  currentEp: number | null;
  maxEp: number | null;
  conditions: string;
  temporaryEffects: string;
  gmNotes: string | null;
  prestigePoints: number;
  patent: Patent;
  updatedAt: string;
  rituals: Array<{
    slug: string;
    name: string;
    rank: number;
    maxRank: number;
  }>;
}

export type CharacterInput = {
  name: string;
  concept?: string | null;
  gender?: string | null;
  age?: number | null;
  appearance?: string | null;
  personality?: string | null;
  history?: string | null;
  objective?: string | null;
  playerNotes?: string | null;
  origin?: string | null;
  characterClass?: string | null;
  path?: string | null;
  nex?: number;
  prestigePoints?: number;
  agility?: number;
  strength?: number;
  intellect?: number;
  presence?: number;
  vigor?: number;
  imageAssetId?: string | null;
  status?: CharacterStatus;
  npcMode?: NpcMode;
  skills?: CharacterSkillInput[];
  selections?: CharacterSelectionInput[];
  npcStatBlock?: NpcStatBlockInput;
};

export interface NpcStatBlockInput {
  threatLevel?: number;
  hp?: number;
  defense?: number;
  fortitude?: number;
  reflex?: number;
  will?: number;
  perception?: number;
  movement?: number;
  size?: string;
  senses?: string | null;
  notes?: string | null;
  attacks?: Array<{
    name: string;
    test?: string | null;
    damage?: string | null;
    range?: string | null;
    critical?: string | null;
    effect?: string | null;
  }>;
  resistances?: Array<{
    damageType?: string;
    type?: string;
    value?: number | string;
    kind?: 'resistance' | 'vulnerability' | 'immunity';
  }>;
  abilities?: Array<{
    name: string;
    description: string;
    actionCost?: string | null;
  }>;
}

const DEFAULT_RULESET_VERSION = 'op-rpg-1.3';
const IMAGE_ASSET_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class CharactersService {
  private readonly logger = new Logger(CharactersService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly campaignsService: CampaignsService,
    private readonly rulesService: RulesService,
    private readonly mediaService: MediaService,
    private readonly npcStatBlocksService?: NpcStatBlocksService,
    @Optional() private readonly realtime?: PlaySessionRealtimeService,
    @Optional() private readonly cache?: RedisCacheService,
  ) {}

  async listMyCharacters(userId: string): Promise<CharacterDto[]> {
    if (!this.cache) {
      return this.loadMyCharacters(userId);
    }
    return this.cache.getOrSet(
      CACHE_KEYS.charactersList(userId),
      this.cache.getListTtlSeconds(),
      () => this.loadMyCharacters(userId),
    );
  }

  private async loadMyCharacters(userId: string): Promise<CharacterDto[]> {
    const rows = await this.db
      .select()
      .from(characters)
      .where(
        and(
          isNull(characters.deletedAt),
          or(eq(characters.ownerUserId, userId), eq(characters.kind, 'npc')),
        ),
      );
    const accessible: typeof rows = [];
    for (const row of rows) {
      if (await this.canReadCharacter(userId, row)) accessible.push(row);
    }
    return accessible
      .filter((row) => !(row.kind === 'npc' && !row.campaignId))
      .map((row) => this.toDto(row, row.ownerUserId === userId));
  }

  async listNpcsForGm(userId: string): Promise<CharacterDto[]> {
    if (!this.cache) {
      return this.loadNpcsForGm(userId);
    }
    return this.cache.getOrSet(
      CACHE_KEYS.npcsList(userId),
      this.cache.getListTtlSeconds(),
      () => this.loadNpcsForGm(userId),
    );
  }

  private async loadNpcsForGm(userId: string): Promise<CharacterDto[]> {
    const rows = await this.db
      .select()
      .from(characters)
      .where(and(eq(characters.kind, 'npc'), isNull(characters.deletedAt)));
    const manageable: typeof rows = [];
    for (const row of rows) {
      if (row.ownerUserId === userId && !row.campaignId) {
        manageable.push(row);
        continue;
      }
      if (!row.campaignId) continue;
      try {
        await this.ensureManager(userId, row.campaignId);
        manageable.push(row);
      } catch (error) {
        if (
          !(error instanceof ForbiddenException) &&
          !(error instanceof NotFoundException)
        )
          throw error;
      }
    }
    return manageable.map((row) => this.toDto(row, row.ownerUserId === userId));
  }

  async createPlayerCharacter(
    userId: string,
    body: CharacterInput,
  ): Promise<CharacterDto> {
    this.ensureName(body.name);
    const age = this.normalizeOptionalAge(body.age);
    await this.ensureOwnedImageAsset(userId, body.imageAssetId);
    const attributes = this.getAttributes(body);
    const nex = body.nex ?? 5;
    const prestigePoints =
      body.prestigePoints === undefined
        ? 0
        : this.normalizePrestigePoints(body.prestigePoints);
    await this.validatePlayerBuild({ ...body, nex, attributes });
    // Drafts deliberately retain incomplete or temporarily invalid values.
    // A derived value is only useful once the inputs can be calculated; it
    // must never prevent the persisted draft from being recovered later.
    const derived = await this.getDerivedForDraft(
      body.characterClass,
      nex,
      attributes,
      body.status !== 'active',
      body.origin,
    );
    const [row] = await this.db
      .insert(characters)
      .values({
        ownerUserId: userId,
        kind: 'pc',
        status: body.status ?? 'draft',
        rulesetVersion: DEFAULT_RULESET_VERSION,
        name: body.name.trim(),
        concept: body.concept?.trim() || null,
        gender: body.gender?.trim() || null,
        age,
        appearance: body.appearance?.trim() || null,
        personality: body.personality?.trim() || null,
        history: body.history?.trim() || null,
        objective: body.objective?.trim() || null,
        playerNotes: body.playerNotes?.trim() || null,
        origin: body.origin?.trim() || null,
        characterClass: body.characterClass?.trim() || null,
        path: body.path?.trim() || null,
        nex,
        prestigePoints,
        ...attributes,
        ...derived,
        imageAssetId: this.normalizeImageAssetId(body.imageAssetId),
      })
      .returning();
    await this.replaceBuildSelections(row.id, body);
    await this.invalidateCharacterCaches(
      userId,
      row.ownerUserId,
      row.campaignId,
      row.kind,
    );
    return this.toDto(row);
  }

  /**
   * Drafts use the same typed sheet as a final character.  This deliberately
   * avoids a JSON "draft payload" that would bypass the normal model; the
   * placeholder name lets a player persist an entirely blank first step.
   */
  async createDraft(
    userId: string,
    body: Partial<CharacterInput> = {},
  ): Promise<CharacterDto> {
    return this.createPlayerCharacter(userId, {
      ...body,
      name: body.name?.trim() || 'Untitled agent',
      status: 'draft',
    });
  }

  async createNpcSheet(
    userId: string,
    body: CharacterInput & { npcMode?: NpcMode },
  ): Promise<CharacterDto> {
    this.ensureName(body.name);
    const age = this.normalizeOptionalAge(body.age);
    await this.ensureOwnedImageAsset(userId, body.imageAssetId);
    const attributes = this.getAttributes(body);
    const [row] = await this.db
      .insert(characters)
      .values({
        ownerUserId: userId,
        campaignId: null,
        kind: 'npc',
        status: body.status ?? 'active',
        npcMode: body.npcMode ?? 'narrative',
        rulesetVersion: DEFAULT_RULESET_VERSION,
        name: body.name.trim(),
        concept: body.concept?.trim() || null,
        nex: body.nex ?? 5,
        prestigePoints:
          body.prestigePoints === undefined
            ? 0
            : this.normalizePrestigePoints(body.prestigePoints),
        ...attributes,
        imageAssetId: this.normalizeImageAssetId(body.imageAssetId),
      })
      .returning();
    if (row.npcMode === 'threat')
      await this.npcStatBlocksService?.replace(
        row.id,
        body.npcStatBlock ?? {},
        false,
      );
    await this.invalidateCharacterCaches(
      userId,
      row.ownerUserId,
      row.campaignId,
      row.kind,
    );
    return this.toDto(row);
  }

  /** @deprecated Campaign NPCs are now created independently and attached once. */
  async createNpc(
    userId: string,
    campaignId: string,
    body: CharacterInput & { npcMode?: NpcMode },
  ): Promise<CharacterDto> {
    await this.ensureManager(userId, campaignId);
    return this.createNpcSheet(userId, body);
  }

  async createNpcDraft(userId: string, body: Partial<CharacterInput> = {}) {
    return this.createNpcSheet(userId, {
      ...body,
      name: body.name?.trim() || 'Untitled NPC',
      status: 'draft',
      npcMode: body.npcMode ?? 'narrative',
    });
  }

  async saveDraft(
    userId: string,
    characterId: string,
    body: Partial<CharacterInput>,
  ): Promise<CharacterDto> {
    const current = await this.getAccessibleCharacter(userId, characterId);
    if (current.status !== 'draft') {
      throw new BadRequestException('Only draft sheets can be auto-saved');
    }
    if (current.kind === 'pc' && current.ownerUserId !== userId)
      throw new ForbiddenException('Only the sheet owner can save this draft');
    if (current.kind === 'npc' && current.ownerUserId !== userId)
      throw new ForbiddenException(
        'Only the sheet owner can save this NPC draft',
      );
    return this.updateCharacter(userId, characterId, {
      ...body,
      name: body.name ?? current.name,
      status: 'draft',
    });
  }

  async getCharacter(
    userId: string,
    characterId: string,
  ): Promise<CharacterDto> {
    const row = await this.getAccessibleCharacter(userId, characterId);
    return this.getCharacterDto(row, row.ownerUserId === userId, userId);
  }

  async beginEditDraft(
    userId: string,
    characterId: string,
  ): Promise<CharacterEditDraftDto> {
    const character = await this.getAccessibleCharacter(userId, characterId);
    await this.ensureCanEditActivePlayerCharacter(userId, character);
    const [existing] = await this.db
      .select()
      .from(characterEditDrafts)
      .where(eq(characterEditDrafts.characterId, characterId));
    if (existing)
      return this.getEditDraftDto(existing, character.ownerUserId === userId);

    const [skills, powers] = await Promise.all([
      this.db
        .select({ name: characterSkills.name, degree: characterSkills.degree })
        .from(characterSkills)
        .where(eq(characterSkills.characterId, characterId)),
      this.db
        .select({
          name: characterSelections.name,
          rank: characterSelections.rank,
        })
        .from(characterSelections)
        .where(
          and(
            eq(characterSelections.characterId, characterId),
            eq(characterSelections.category, 'power'),
          ),
        ),
    ]);
    const [draft] = await this.db
      .insert(characterEditDrafts)
      .values({
        characterId: character.id,
        rulesetVersion: character.rulesetVersion,
        name: character.name,
        concept: character.concept,
        gender: character.gender,
        age: character.age,
        appearance: character.appearance,
        personality: character.personality,
        history: character.history,
        objective: character.objective,
        playerNotes: character.playerNotes,
        origin: character.origin,
        characterClass: character.characterClass,
        path: character.path,
        nex: character.nex,
        prestigePoints: character.prestigePoints ?? 0,
        agility: character.agility,
        strength: character.strength,
        intellect: character.intellect,
        presence: character.presence,
        vigor: character.vigor,
        imageAssetId: character.imageAssetId,
      })
      .returning();
    if (skills.length)
      await this.db
        .insert(characterEditDraftSkills)
        .values(skills.map((skill) => ({ draftId: draft.id, ...skill })));
    if (powers.length)
      await this.db
        .insert(characterEditDraftPowers)
        .values(powers.map((power) => ({ draftId: draft.id, ...power })));
    await this.invalidateCharacterCaches(
      userId,
      character.ownerUserId,
      character.campaignId,
      character.kind,
    );
    return this.getEditDraftDto(draft, character.ownerUserId === userId);
  }

  async saveEditDraft(
    userId: string,
    characterId: string,
    body: CharacterInput,
  ): Promise<CharacterEditDraftDto> {
    const character = await this.getAccessibleCharacter(userId, characterId);
    await this.ensureCanEditActivePlayerCharacter(userId, character);
    const [current] = await this.db
      .select()
      .from(characterEditDrafts)
      .where(eq(characterEditDrafts.characterId, characterId));
    if (!current) throw new NotFoundException('Edit draft not found');
    this.ensureName(body.name);
    const nextImageAssetId = this.normalizeImageAssetId(body.imageAssetId);
    const isUnchangedPortrait =
      nextImageAssetId === current.imageAssetId ||
      nextImageAssetId === character.imageAssetId;
    if (!isUnchangedPortrait) {
      await this.ensureOwnedImageAsset(userId, nextImageAssetId);
    }
    const nextPrestigePoints =
      body.prestigePoints === undefined
        ? (current.prestigePoints ?? character.prestigePoints ?? 0)
        : this.normalizePrestigePoints(body.prestigePoints);
    const now = new Date().toISOString();
    const [draft] = await this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(characterEditDrafts)
        .set({
          name: body.name.trim(),
          concept: body.concept?.trim() || null,
          gender: body.gender?.trim() || null,
          age: this.normalizeOptionalAge(body.age),
          appearance: body.appearance?.trim() || null,
          personality: body.personality?.trim() || null,
          history: body.history?.trim() || null,
          objective: body.objective?.trim() || null,
          playerNotes:
            character.ownerUserId === userId
              ? body.playerNotes?.trim() || null
              : current.playerNotes,
          origin: body.origin?.trim() || null,
          characterClass: body.characterClass?.trim() || null,
          path: body.path?.trim() || null,
          nex: body.nex ?? current.nex,
          prestigePoints: nextPrestigePoints,
          ...this.getAttributes(body),
          imageAssetId: nextImageAssetId,
          updatedAt: now,
        })
        .where(eq(characterEditDrafts.id, current.id))
        .returning();
      await tx
        .delete(characterEditDraftSkills)
        .where(eq(characterEditDraftSkills.draftId, current.id));
      await tx
        .delete(characterEditDraftPowers)
        .where(eq(characterEditDraftPowers.draftId, current.id));
      if (body.skills?.length)
        await tx.insert(characterEditDraftSkills).values(
          body.skills.map((skill) => ({
            draftId: current.id,
            name: skill.name,
            degree: skill.degree ?? 'trained',
          })),
        );
      const powers = (body.selections ?? []).filter(
        (selection) => selection.category === 'power',
      );
      if (powers.length)
        await tx.insert(characterEditDraftPowers).values(
          powers.map((power) => ({
            draftId: current.id,
            name: power.name,
            rank: power.rank ?? 1,
          })),
        );
      return [updated];
    });
    if (current.imageAssetId !== draft.imageAssetId) {
      await this.mediaService.releaseImageIfUnreferenced(
        userId,
        current.imageAssetId,
      );
      if (character.ownerUserId && character.ownerUserId !== userId) {
        await this.mediaService.releaseImageIfUnreferenced(
          character.ownerUserId,
          current.imageAssetId,
        );
      }
    }
    await this.invalidateCharacterCaches(
      userId,
      character.ownerUserId,
      character.campaignId,
      character.kind,
    );
    return this.getEditDraftDto(draft, character.ownerUserId === userId);
  }

  async publishEditDraft(
    userId: string,
    characterId: string,
  ): Promise<CharacterDto> {
    const character = await this.getAccessibleCharacter(userId, characterId);
    await this.ensureCanEditActivePlayerCharacter(userId, character);
    const [draft] = await this.db
      .select()
      .from(characterEditDrafts)
      .where(eq(characterEditDrafts.characterId, characterId));
    if (!draft) throw new NotFoundException('Edit draft not found');
    const review = await this.getEditDraftDto(
      draft,
      character.ownerUserId === userId,
    );
    const catalog = await this.rulesService.getCatalog(draft.rulesetVersion);
    const ritualConflicts = await this.getCampaignRitualConflicts(
      characterId,
      catalog,
      {
        characterClass: draft.characterClass,
        nex: draft.nex,
        intellect: draft.intellect,
        powers: review.powers,
      },
    );
    const conflicts = [...review.conflicts, ...ritualConflicts];
    if (conflicts.length) throw new UnprocessableEntityException({ conflicts });
    const derived = calculateDerived(
      catalog,
      draft.characterClass!,
      draft.nex,
      {
        agility: draft.agility,
        strength: draft.strength,
        intellect: draft.intellect,
        presence: draft.presence,
        vigor: draft.vigor,
      },
      draft.origin,
    );
    const [published] = await this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(characters)
        .set({
          name: draft.name,
          concept: draft.concept,
          gender: draft.gender,
          age: draft.age,
          appearance: draft.appearance,
          personality: draft.personality,
          history: draft.history,
          objective: draft.objective,
          playerNotes: draft.playerNotes,
          origin: draft.origin,
          characterClass: draft.characterClass,
          path: draft.path,
          nex: draft.nex,
          prestigePoints: draft.prestigePoints ?? 0,
          agility: draft.agility,
          strength: draft.strength,
          intellect: draft.intellect,
          presence: draft.presence,
          vigor: draft.vigor,
          imageAssetId: draft.imageAssetId,
          ...derived,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(characters.id, characterId))
        .returning();
      if (updated.campaignId) {
        const now = new Date().toISOString();
        await tx
          .insert(campaignCharacterStates)
          .values({
            characterId,
            currentHp: derived.maxHp,
            currentSan: derived.maxSan,
            currentEp: derived.maxEp,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: campaignCharacterStates.characterId,
            set: {
              currentHp: sql`least(${campaignCharacterStates.currentHp}, ${derived.maxHp})`,
              currentSan: sql`least(${campaignCharacterStates.currentSan}, ${derived.maxSan})`,
              currentEp: sql`least(${campaignCharacterStates.currentEp}, ${derived.maxEp})`,
              updatedAt: now,
            },
          });
      }
      await tx
        .delete(characterSkills)
        .where(eq(characterSkills.characterId, characterId));
      await tx
        .delete(characterSelections)
        .where(
          and(
            eq(characterSelections.characterId, characterId),
            eq(characterSelections.category, 'power'),
          ),
        );
      if (review.skills.length)
        await tx.insert(characterSkills).values(
          review.skills.map((skill) => ({
            characterId,
            name: skill.name,
            degree: skill.degree ?? 'trained',
          })),
        );
      if (review.powers.length)
        await tx.insert(characterSelections).values(
          review.powers.map((power) => ({
            characterId,
            category: 'power',
            name: power.name,
            rank: power.rank,
          })),
        );
      await tx
        .delete(characterEditDrafts)
        .where(eq(characterEditDrafts.id, draft.id));
      return [updated];
    });
    if (published.campaignId && this.realtime) {
      const fullState = await this.loadCampaignPlayState(published, true);
      this.emitCampaignStateUpdated(published, fullState);
    }
    if (character.imageAssetId !== published.imageAssetId) {
      await this.mediaService.releaseImageIfUnreferenced(
        character.ownerUserId ?? userId,
        character.imageAssetId,
      );
    }
    await this.invalidateCharacterCaches(
      userId,
      published.ownerUserId,
      published.campaignId,
      published.kind,
    );
    return this.getCharacterDto(
      published,
      published.ownerUserId === userId,
      userId,
    );
  }

  async discardEditDraft(userId: string, characterId: string): Promise<void> {
    const character = await this.getAccessibleCharacter(userId, characterId);
    await this.ensureCanEditActivePlayerCharacter(userId, character);
    const [draft] = await this.db
      .delete(characterEditDrafts)
      .where(eq(characterEditDrafts.characterId, characterId))
      .returning();
    if (draft) {
      await this.mediaService.releaseImageIfUnreferenced(
        userId,
        draft.imageAssetId,
      );
      if (character.ownerUserId && character.ownerUserId !== userId) {
        await this.mediaService.releaseImageIfUnreferenced(
          character.ownerUserId,
          draft.imageAssetId,
        );
      }
      await this.invalidateCharacterCaches(
        userId,
        character.ownerUserId,
        character.campaignId,
        character.kind,
      );
    }
  }

  async updateCharacter(
    userId: string,
    characterId: string,
    body: CharacterInput,
  ): Promise<CharacterDto> {
    const current = await this.getAccessibleCharacter(userId, characterId);
    if (current.kind === 'pc' && current.ownerUserId !== userId)
      throw new ForbiddenException(
        'Only the sheet owner can edit a Player Character',
      );
    if (current.kind === 'pc' && current.status === 'archived') {
      throw new ConflictException(
        'Archived sheets are read-only; copy the sheet to use it again',
      );
    }
    if (
      current.kind === 'pc' &&
      current.campaignId &&
      current.status === 'inactive'
    ) {
      throw new ConflictException(
        'Inactive Campaign Characters are read-only; reactivate or copy the sheet',
      );
    }
    if (current.kind === 'pc' && current.status === 'active')
      throw new ConflictException(
        'Active Player Characters must be edited through a revision',
      );
    if (current.kind === 'npc' && current.ownerUserId !== userId)
      throw new ForbiddenException('Only the sheet owner can edit this NPC');
    if (current.kind === 'npc' && current.status === 'archived')
      throw new ConflictException('Archived Campaign NPCs are read-only');
    const nextImageAssetId =
      body.imageAssetId === undefined
        ? current.imageAssetId
        : this.normalizeImageAssetId(body.imageAssetId);
    await this.ensureOwnedImageAsset(userId, nextImageAssetId);
    const attributes = this.getAttributes({
      ...body,
      agility: body.agility ?? current.agility,
      strength: body.strength ?? current.strength,
      intellect: body.intellect ?? current.intellect,
      presence: body.presence ?? current.presence,
      vigor: body.vigor ?? current.vigor,
    });
    const nex = body.nex ?? current.nex;
    const characterClass = body.characterClass ?? current.characterClass;
    const prestigePoints =
      body.prestigePoints === undefined
        ? (current.prestigePoints ?? 0)
        : this.normalizePrestigePoints(body.prestigePoints);
    const origin =
      body.origin === undefined ? current.origin : body.origin?.trim() || null;
    if (current.kind === 'pc')
      await this.validatePlayerBuild({
        ...body,
        origin,
        characterClass,
        path: body.path ?? current.path,
        nex,
        attributes,
        status: body.status ?? current.status,
      });
    const derived =
      current.kind === 'pc'
        ? await this.getDerivedForDraft(
            characterClass,
            nex,
            attributes,
            (body.status ?? current.status) !== 'active',
            origin,
          )
        : {};
    const [updated] = await this.db
      .update(characters)
      .set({
        name: body.name?.trim() || current.name,
        concept:
          body.concept === undefined
            ? current.concept
            : body.concept?.trim() || null,
        gender:
          body.gender === undefined
            ? current.gender
            : body.gender?.trim() || null,
        age:
          body.age === undefined
            ? current.age
            : this.normalizeOptionalAge(body.age),
        appearance:
          body.appearance === undefined
            ? current.appearance
            : body.appearance?.trim() || null,
        personality:
          body.personality === undefined
            ? current.personality
            : body.personality?.trim() || null,
        history:
          body.history === undefined
            ? current.history
            : body.history?.trim() || null,
        objective:
          body.objective === undefined
            ? current.objective
            : body.objective?.trim() || null,
        playerNotes:
          body.playerNotes === undefined
            ? current.playerNotes
            : body.playerNotes?.trim() || null,
        origin,
        characterClass:
          body.characterClass === undefined
            ? current.characterClass
            : body.characterClass?.trim() || null,
        path:
          body.path === undefined ? current.path : body.path?.trim() || null,
        nex,
        prestigePoints,
        ...attributes,
        ...derived,
        imageAssetId: nextImageAssetId,
        status: body.status ?? current.status,
        npcMode:
          current.kind === 'npc'
            ? (body.npcMode ?? current.npcMode)
            : current.npcMode,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(characters.id, characterId))
      .returning();
    if (
      current.kind === 'pc' &&
      (body.skills !== undefined || body.selections !== undefined)
    )
      await this.replaceBuildSelections(characterId, body);
    const nextNpcMode = body.npcMode ?? current.npcMode;
    if (
      current.kind === 'npc' &&
      nextNpcMode === 'threat' &&
      (body.npcStatBlock !== undefined || current.npcMode !== 'threat')
    )
      await this.npcStatBlocksService?.replace(
        characterId,
        body.npcStatBlock ?? {},
        true,
      );
    if (current.kind === 'npc' && nextNpcMode === 'narrative') {
      await this.npcStatBlocksService?.clear(characterId);
      await this.db
        .delete(campaignCharacterStates)
        .where(eq(campaignCharacterStates.characterId, characterId));
    }
    if (
      body.imageAssetId !== undefined &&
      nextImageAssetId !== current.imageAssetId
    ) {
      await this.mediaService.releaseImageIfUnreferenced(
        userId,
        current.imageAssetId,
      );
    }
    await this.invalidateCharacterCaches(
      userId,
      updated.ownerUserId,
      updated.campaignId,
      updated.kind,
    );
    return this.toDto(updated);
  }

  async getNpcStatBlock(userId: string, characterId: string) {
    const character = await this.getAccessibleCharacter(userId, characterId);
    if (character.kind !== 'npc')
      throw new BadRequestException('Character is not an NPC');
    await this.ensureManager(userId, character.campaignId);
    if (this.npcStatBlocksService)
      return this.npcStatBlocksService.get(characterId);
    const [[statBlock], attacks, resistances, abilities] = await Promise.all([
      this.db
        .select()
        .from(npcStatBlocks)
        .where(eq(npcStatBlocks.characterId, characterId)),
      this.db
        .select()
        .from(npcAttacks)
        .where(eq(npcAttacks.characterId, characterId)),
      this.db
        .select()
        .from(npcResistances)
        .where(eq(npcResistances.characterId, characterId)),
      this.db
        .select()
        .from(npcAbilities)
        .where(eq(npcAbilities.characterId, characterId)),
    ]);
    return { statBlock: statBlock ?? null, attacks, resistances, abilities };
  }

  getRuleset() {
    return this.rulesService.getCatalog(DEFAULT_RULESET_VERSION);
  }

  async validatePlayerCharacter(
    body: CharacterInput,
  ): Promise<{ valid: true }> {
    await this.validatePlayerBuild({
      ...body,
      nex: body.nex ?? 5,
      attributes: this.getAttributes(body),
      status: 'active',
    });
    return { valid: true };
  }

  async copyCharacter(
    userId: string,
    characterId: string,
  ): Promise<CharacterDto> {
    const source = await this.getAccessibleCharacter(userId, characterId);
    if (source.ownerUserId !== userId) {
      throw new ForbiddenException('Only the sheet owner can copy a character');
    }
    const now = new Date().toISOString();
    const copy = await this.db.transaction(async (tx) => {
      const existingRows = await tx
        .select({ name: characters.name })
        .from(characters)
        .where(
          and(eq(characters.ownerUserId, userId), isNull(characters.deletedAt)),
        );
      const copyName = this.buildCopyName(
        source.name,
        existingRows.map((entry) => entry.name),
      );
      const [created] = await tx
        .insert(characters)
        .values({
          ownerUserId: userId,
          sourceCharacterId: source.id,
          kind: source.kind,
          // A copy is deliberately unassigned. Campaign state and inventory never
          // cross this boundary.
          campaignId: null,
          campaignAttachedAt: null,
          status: source.status === 'active' ? 'active' : 'draft',
          npcMode: source.npcMode,
          rulesetVersion: source.rulesetVersion,
          name: copyName,
          concept: source.concept,
          gender: source.gender,
          age: source.age,
          appearance: source.appearance,
          personality: source.personality,
          history: source.history,
          objective: source.objective,
          playerNotes: source.playerNotes,
          origin: source.origin,
          characterClass: source.characterClass,
          path: source.path,
          nex: source.nex,
          prestigePoints: source.prestigePoints ?? 0,
          agility: source.agility,
          strength: source.strength,
          intellect: source.intellect,
          presence: source.presence,
          vigor: source.vigor,
          maxHp: source.maxHp,
          maxSan: source.maxSan,
          maxEp: source.maxEp,
          epLimit: source.epLimit,
          defense: source.defense,
          dodge: source.dodge,
          block: source.block,
          movement: source.movement,
          carryCapacity: source.carryCapacity,
          imageAssetId: source.imageAssetId,
          updatedAt: now,
        })
        .returning();
      const skills = await tx
        .select()
        .from(characterSkills)
        .where(eq(characterSkills.characterId, source.id));
      const powers = await tx
        .select()
        .from(characterSelections)
        .where(
          and(
            eq(characterSelections.characterId, source.id),
            eq(characterSelections.category, 'power'),
          ),
        );
      if (skills.length)
        await tx.insert(characterSkills).values(
          skills.map(({ id: _id, characterId: _characterId, ...skill }) => ({
            ...skill,
            characterId: created.id,
          })),
        );
      if (powers.length)
        await tx.insert(characterSelections).values(
          powers.map(
            ({ id: _id, characterId: _characterId, ...selection }) => ({
              ...selection,
              characterId: created.id,
            }),
          ),
        );
      if (source.kind === 'npc') {
        const [block] = await tx
          .select()
          .from(npcStatBlocks)
          .where(eq(npcStatBlocks.characterId, source.id));
        const attacks = await tx
          .select()
          .from(npcAttacks)
          .where(eq(npcAttacks.characterId, source.id));
        const resistances = await tx
          .select()
          .from(npcResistances)
          .where(eq(npcResistances.characterId, source.id));
        const abilities = await tx
          .select()
          .from(npcAbilities)
          .where(eq(npcAbilities.characterId, source.id));
        if (block) {
          const { characterId: _characterId, ...statBlock } = block;
          await tx
            .insert(npcStatBlocks)
            .values({ ...statBlock, characterId: created.id, updatedAt: now });
        }
        if (attacks.length)
          await tx.insert(npcAttacks).values(
            attacks.map(({ id: _id, characterId: _characterId, ...entry }) => ({
              ...entry,
              characterId: created.id,
            })),
          );
        if (resistances.length)
          await tx.insert(npcResistances).values(
            resistances.map(
              ({ id: _id, characterId: _characterId, ...entry }) => ({
                ...entry,
                characterId: created.id,
              }),
            ),
          );
        if (abilities.length)
          await tx.insert(npcAbilities).values(
            abilities.map(
              ({ id: _id, characterId: _characterId, ...entry }) => ({
                ...entry,
                characterId: created.id,
              }),
            ),
          );
      }
      return created;
    });
    await this.invalidateCharacterCaches(
      userId,
      copy.ownerUserId,
      copy.campaignId,
      copy.kind,
    );
    return this.toDto(copy);
  }

  async archiveCharacter(userId: string, characterId: string): Promise<void> {
    const current = await this.getAccessibleCharacter(userId, characterId);
    if (current.kind === 'npc') {
      if (!current.campaignId || !current.campaignAttachedAt)
        throw new ConflictException(
          'NPCs without a campaign must be kept or deleted',
        );
      await this.ensureManager(userId, current.campaignId);
      if (current.status === 'archived') return;
      const now = new Date().toISOString();
      await this.db
        .update(characters)
        .set({
          status: 'archived',
          frozenAt: now,
          statusChangedAt: now,
          updatedAt: now,
        })
        .where(eq(characters.id, characterId));
      await this.invalidateCharacterCaches(
        userId,
        current.ownerUserId,
        current.campaignId,
        current.kind,
      );
      return;
    }
    if (current.kind !== 'pc' || current.ownerUserId !== userId) {
      throw new ForbiddenException(
        'Only the sheet owner can archive a Player Character',
      );
    }
    if (current.campaignId || current.campaignAttachedAt)
      throw new ConflictException(
        'Campaign Characters can only be archived by the GM',
      );
    throw new ConflictException(
      'Player Characters without a campaign must be kept or deleted',
    );
  }

  async deleteCharacter(userId: string, characterId: string): Promise<void> {
    const { imageAssetIds, kind } = await this.db.transaction(async (tx) => {
      const [character] = await tx
        .select()
        .from(characters)
        .where(
          and(eq(characters.id, characterId), isNull(characters.deletedAt)),
        )
        .for('update');
      if (!character || character.ownerUserId !== userId)
        throw new NotFoundException('Character not found');
      if (character.campaignId || character.campaignAttachedAt)
        throw new ConflictException('Campaign Characters cannot be deleted');

      const [editDraft] = await tx
        .select({ imageAssetId: characterEditDrafts.imageAssetId })
        .from(characterEditDrafts)
        .where(eq(characterEditDrafts.characterId, character.id));
      const deleted = await tx
        .delete(characters)
        .where(
          and(
            eq(characters.id, character.id),
            eq(characters.ownerUserId, userId),
            isNull(characters.campaignId),
            isNull(characters.campaignAttachedAt),
            isNull(characters.deletedAt),
          ),
        )
        .returning({ id: characters.id });
      if (!deleted.length)
        throw new ConflictException('Campaign Characters cannot be deleted');

      return {
        imageAssetIds: [
          ...new Set(
            [character.imageAssetId, editDraft?.imageAssetId].filter(
              (assetId): assetId is string => Boolean(assetId),
            ),
          ),
        ],
        kind: character.kind,
      };
    });

    for (const imageAssetId of imageAssetIds) {
      try {
        await this.mediaService.releaseImageIfUnreferenced(
          userId,
          imageAssetId,
        );
      } catch {
        this.logger.error('Failed to release a character image after deletion');
      }
    }
    await this.invalidateCharacterCaches(userId, userId, null, kind);
  }

  async updateCampaignState(
    userId: string,
    characterId: string,
    body: unknown,
  ): Promise<CampaignPlayStateDto> {
    const character = await this.getAccessibleCharacter(userId, characterId);
    await this.ensureCanEditCampaignState(userId, character);
    const isGm = await this.isCampaignManager(userId, character.campaignId!);
    const maximums = await this.getCampaignResourceMaximums(character);
    const applicableResources = this.getApplicableCampaignResources(character);
    const patch = normalizeCampaignStatePatch(
      parseCampaignStatePatch(
        body,
        applicableResources,
        character.kind === 'pc',
        isGm,
        isGm,
      ),
      maximums,
    );
    const now = new Date().toISOString();
    const insertState = {
      characterId,
      currentHp: patch.currentHp ?? maximums.currentHp,
      currentSan: patch.currentSan ?? maximums.currentSan,
      currentEp: patch.currentEp ?? maximums.currentEp,
      conditions: patch.conditions ?? '',
      temporaryEffects: patch.temporaryEffects ?? '',
      gmNotes: patch.gmNotes ?? null,
      updatedAt: now,
    };
    const updateState = {
      updatedAt: now,
      ...(patch.currentHp !== undefined ? { currentHp: patch.currentHp } : {}),
      ...(patch.currentSan !== undefined
        ? { currentSan: patch.currentSan }
        : {}),
      ...(patch.currentEp !== undefined ? { currentEp: patch.currentEp } : {}),
      ...(patch.conditions !== undefined
        ? { conditions: patch.conditions }
        : {}),
      ...(patch.temporaryEffects !== undefined
        ? { temporaryEffects: patch.temporaryEffects }
        : {}),
      ...(patch.gmNotes !== undefined ? { gmNotes: patch.gmNotes } : {}),
    };
    const updatedCharacter = await this.db.transaction(async (tx) => {
      await tx
        .insert(campaignCharacterStates)
        .values(insertState)
        .onConflictDoUpdate({
          target: campaignCharacterStates.characterId,
          set: updateState,
        });
      if (patch.prestigePoints !== undefined) {
        await tx
          .update(characters)
          .set({ prestigePoints: patch.prestigePoints })
          .where(eq(characters.id, characterId));
      }
      return patch.prestigePoints === undefined
        ? character
        : { ...character, prestigePoints: patch.prestigePoints };
    });
    const fullState = await this.loadCampaignPlayState(updatedCharacter, true);
    this.emitCampaignStateUpdated(updatedCharacter, fullState);
    if (patch.prestigePoints !== undefined) {
      await this.invalidateCharacterCaches(
        userId,
        updatedCharacter.ownerUserId,
        updatedCharacter.campaignId,
        updatedCharacter.kind,
      );
    }
    return isGm ? fullState : { ...fullState, gmNotes: null };
  }

  async getCampaignPlayState(
    userId: string,
    characterId: string,
  ): Promise<CampaignPlayStateDto> {
    const character = await this.getAccessibleCharacter(userId, characterId);
    if (character.kind === 'npc' && character.npcMode !== 'threat')
      throw new BadRequestException('Narrative NPCs do not have play state');
    if (!character.campaignId)
      throw new BadRequestException('Character is not in a campaign');
    await this.ensureCanAccessCampaignState(userId, character);
    const isGm = await this.isCampaignManager(userId, character.campaignId);
    return this.loadCampaignPlayState(character, isGm);
  }

  private async loadCampaignPlayState(
    character: typeof characters.$inferSelect,
    includeGmNotes: boolean,
  ): Promise<CampaignPlayStateDto> {
    const characterId = character.id;
    const maximums = await this.getCampaignResourceMaximums(character);
    const [[state], ritualRows, catalog] = await Promise.all([
      this.db
        .select()
        .from(campaignCharacterStates)
        .where(eq(campaignCharacterStates.characterId, characterId)),
      character.kind === 'pc'
        ? this.db
            .select()
            .from(campaignCharacterRituals)
            .where(eq(campaignCharacterRituals.characterId, characterId))
        : Promise.resolve([]),
      character.kind === 'pc'
        ? this.rulesService.getCatalog(character.rulesetVersion)
        : Promise.resolve(null),
    ]);
    return {
      currentHp: state?.currentHp ?? maximums.currentHp,
      maxHp: maximums.currentHp,
      currentSan:
        character.kind === 'npc'
          ? null
          : (state?.currentSan ?? maximums.currentSan),
      maxSan: character.kind === 'npc' ? null : maximums.currentSan,
      currentEp:
        character.kind === 'npc'
          ? null
          : (state?.currentEp ?? maximums.currentEp),
      maxEp: character.kind === 'npc' ? null : maximums.currentEp,
      conditions: state?.conditions ?? '',
      temporaryEffects: state?.temporaryEffects ?? '',
      gmNotes: includeGmNotes ? (state?.gmNotes ?? null) : null,
      prestigePoints: character.prestigePoints ?? 0,
      patent: computePatent(character.prestigePoints ?? 0, character.origin),
      updatedAt: state?.updatedAt ?? character.updatedAt,
      rituals: ritualRows.map((ritual) => {
        const option = catalog?.rituals.find(
          (candidate) => candidate.slug === ritual.ritualSlug,
        );
        return {
          slug: ritual.ritualSlug,
          name: option?.name ?? ritual.ritualSlug,
          rank: ritual.rank,
          maxRank: option?.maxRank ?? ritual.rank,
        };
      }),
    };
  }

  async putCampaignRitual(
    userId: string,
    characterId: string,
    ritualSlug: string,
    body: { rank?: unknown },
  ): Promise<{ slug: string; name: string; rank: number; maxRank: number }> {
    const character = await this.getAccessibleCharacter(userId, characterId);
    await this.ensureCanManageCampaignRituals(userId, character);
    if (!ritualSlug.trim()) throw new BadRequestException('Ritual is required');
    if (!body || Object.keys(body).length !== 1 || !('rank' in body))
      throw new BadRequestException('A ritual update requires only rank');
    const rank = body.rank;
    if (typeof rank !== 'number' || !Number.isInteger(rank))
      throw new BadRequestException('rank must be an integer');

    const catalog = await this.rulesService.getCatalog(
      character.rulesetVersion,
    );
    const isGm = await this.isCampaignManager(userId, character.campaignId!);
    const [powerSelections, existingRituals] = await Promise.all([
      this.db
        .select({
          name: characterSelections.name,
          rank: characterSelections.rank,
        })
        .from(characterSelections)
        .where(
          and(
            eq(characterSelections.characterId, characterId),
            eq(characterSelections.category, 'power'),
          ),
        ),
      this.db
        .select({ ritualSlug: campaignCharacterRituals.ritualSlug })
        .from(campaignCharacterRituals)
        .where(eq(campaignCharacterRituals.characterId, characterId)),
    ]);
    const option = this.getValidCampaignRitual(
      catalog,
      {
        characterClass: character.characterClass,
        nex: character.nex,
        intellect: character.intellect,
        selections: powerSelections.map((selection) => ({
          category: 'power' as const,
          name: selection.name,
          rank: selection.rank,
        })),
      },
      ritualSlug,
      rank,
      {
        isGm,
        existingRitualSlugs: existingRituals.map((row) => row.ritualSlug),
      },
    );
    await this.db
      .insert(campaignCharacterRituals)
      .values({ characterId, ritualSlug: option.slug, rank })
      .onConflictDoUpdate({
        target: [
          campaignCharacterRituals.characterId,
          campaignCharacterRituals.ritualSlug,
        ],
        set: { rank },
      });
    const fullState = await this.loadCampaignPlayState(character, true);
    this.emitCampaignStateUpdated(character, fullState);
    return {
      slug: option.slug,
      name: option.name,
      rank,
      maxRank: option.maxRank,
    };
  }

  async deleteCampaignRitual(
    userId: string,
    characterId: string,
    ritualSlug: string,
  ): Promise<void> {
    const character = await this.getAccessibleCharacter(userId, characterId);
    await this.ensureCanManageCampaignRituals(userId, character);
    await this.db
      .delete(campaignCharacterRituals)
      .where(
        and(
          eq(campaignCharacterRituals.characterId, characterId),
          eq(campaignCharacterRituals.ritualSlug, ritualSlug),
        ),
      );
    const fullState = await this.loadCampaignPlayState(character, true);
    this.emitCampaignStateUpdated(character, fullState);
  }

  private emitCampaignStateUpdated(
    character: typeof characters.$inferSelect,
    state: CampaignPlayStateDto,
  ): void {
    if (!this.realtime || !character.campaignId) {
      return;
    }
    if (character.kind === 'npc' && character.npcMode !== 'threat') {
      return;
    }
    this.realtime.emitCampaignStateUpdated({
      campaignId: character.campaignId,
      characterId: character.id,
      characterKind: character.kind,
      state,
    });
  }

  private async invalidateCharacterCaches(
    actorUserId: string,
    ownerUserId: string | null,
    campaignId: string | null,
    kind: CharacterKind,
  ): Promise<void> {
    if (!this.cache) {
      return;
    }
    const targetIds = new Set<string>([actorUserId]);
    if (ownerUserId) {
      targetIds.add(ownerUserId);
    }
    if (campaignId) {
      const participants = await listCampaignParticipantUserIds(
        this.db,
        campaignId,
      );
      for (const participantId of participants) {
        targetIds.add(participantId);
      }
    }
    const ids = [...targetIds];
    await this.cache.invalidateCharactersList(ids);
    if (kind === 'npc') {
      await this.cache.invalidateNpcsList(ids);
    }
  }

  private async getAccessibleCharacter(userId: string, characterId: string) {
    const [row] = await this.db
      .select()
      .from(characters)
      .where(and(eq(characters.id, characterId), isNull(characters.deletedAt)));
    if (!row) throw new NotFoundException('Character not found');
    if (await this.canReadCharacter(userId, row)) return row;
    throw new NotFoundException('Character not found');
  }

  /**
   * A campaign membership is deliberately not a blanket sheet grant. Players
   * can see only active PCs in their campaign; inactive history and NPC sheets
   * remain private to their owner or the campaign GM.
   */
  private async canReadCharacter(
    userId: string,
    character: typeof characters.$inferSelect,
  ): Promise<boolean> {
    if (character.ownerUserId === userId) return true;
    if (!character.campaignId) return false;
    if (await this.isCampaignManager(userId, character.campaignId)) return true;
    return (
      character.kind === 'pc' &&
      character.status === 'active' &&
      (await this.hasCampaignMembership(userId, character.campaignId))
    );
  }

  private async ensureCanEditActivePlayerCharacter(
    userId: string,
    character: typeof characters.$inferSelect,
  ): Promise<void> {
    const isOwner = character.ownerUserId === userId;
    const isCampaignGm = Boolean(
      character.campaignId &&
      (await this.isCampaignManager(userId, character.campaignId)),
    );
    if (character.kind !== 'pc' || (!isOwner && !isCampaignGm))
      throw new ForbiddenException(
        'Only the sheet owner or campaign GM can edit a Player Character',
      );
    if (character.status === 'archived')
      throw new ConflictException('Archived sheets are read-only');
    if (character.status !== 'active')
      throw new ConflictException(
        'Only active Player Characters use revisions',
      );
  }

  private buildCopyName(sourceName: string, existingNames: string[]): string {
    const baseName =
      sourceName.trim().replace(/\s*\(Cópia(?:\s+\d+)?\)$/i, '') ||
      sourceName.trim();
    const taken = new Set(existingNames.map((name) => name.trim()));
    const firstCandidate = `${baseName} (Cópia)`;
    if (!taken.has(firstCandidate)) return firstCandidate;
    let index = 2;
    while (taken.has(`${baseName} (Cópia ${index})`)) {
      index += 1;
    }
    return `${baseName} (Cópia ${index})`;
  }

  private async canAccessCampaign(
    userId: string,
    campaignId: string,
  ): Promise<boolean> {
    try {
      await this.campaignsService.getCampaign(userId, campaignId);
      return true;
    } catch {
      return false;
    }
  }

  private async ensureManager(
    userId: string,
    campaignId: string | null,
  ): Promise<void> {
    if (!campaignId) throw new BadRequestException('A campaign is required');
    const campaign = await this.campaignsService.getCampaign(
      userId,
      campaignId,
    );
    if (campaign.ownerUserId !== userId)
      throw new ForbiddenException(
        'Only the campaign owner can manage this campaign character',
      );
  }

  private async isCampaignManager(
    userId: string,
    campaignId: string,
  ): Promise<boolean> {
    try {
      await this.ensureManager(userId, campaignId);
      return true;
    } catch {
      return false;
    }
  }

  private async ensureCanAccessCampaignState(
    userId: string,
    character: typeof characters.$inferSelect,
  ): Promise<void> {
    if (!(await this.canViewCampaignState(userId, character)))
      throw new ForbiddenException('Cannot access this campaign play state');
  }

  private async ensureCanEditCampaignState(
    userId: string,
    character: typeof characters.$inferSelect,
  ): Promise<void> {
    if (!character.campaignId)
      throw new BadRequestException('Character is not in a campaign');
    if (character.kind === 'pc') {
      const isOwner = character.ownerUserId === userId;
      const isCampaignGm = await this.isCampaignManager(
        userId,
        character.campaignId,
      );
      if (!isOwner && !isCampaignGm)
        throw new ForbiddenException(
          'Only the sheet owner or campaign GM can edit campaign state',
        );
      if (character.status !== 'active')
        throw new ConflictException(
          'Only active Campaign Characters can change campaign state',
        );
      if (
        !isCampaignGm &&
        !(await this.hasCampaignMembership(userId, character.campaignId))
      )
        throw new ForbiddenException(
          'Join the campaign to edit campaign state',
        );
      return;
    }
    if (character.npcMode !== 'threat')
      throw new BadRequestException('Narrative NPCs do not have play state');
    await this.ensureManager(userId, character.campaignId);
    if (character.status !== 'active')
      throw new ConflictException(
        'Only active Campaign NPCs can change campaign state',
      );
  }

  private async ensureCanManageCampaignRituals(
    userId: string,
    character: typeof characters.$inferSelect,
  ): Promise<void> {
    if (character.kind !== 'pc' || !character.campaignId)
      throw new BadRequestException(
        'Only Campaign Characters can manage campaign rituals',
      );
    const isOwner = character.ownerUserId === userId;
    const isCampaignGm = await this.isCampaignManager(
      userId,
      character.campaignId,
    );
    if (!isOwner && !isCampaignGm)
      throw new ForbiddenException(
        'Only the sheet owner or campaign GM can manage campaign rituals',
      );
    if (character.status !== 'active')
      throw new ConflictException(
        'Only active Campaign Characters can manage campaign rituals',
      );
    if (
      !isCampaignGm &&
      !(await this.hasCampaignMembership(userId, character.campaignId))
    )
      throw new ForbiddenException('Join the campaign to manage rituals');
  }

  private getApplicableCampaignResources(
    character: typeof characters.$inferSelect,
  ): CampaignResourceKey[] {
    return character.kind === 'pc'
      ? ['currentHp', 'currentSan', 'currentEp']
      : ['currentHp'];
  }

  private async getCampaignResourceMaximums(
    character: typeof characters.$inferSelect,
  ): Promise<CampaignResourceMaximums> {
    if (character.kind === 'pc')
      return {
        currentHp: character.maxHp ?? 0,
        currentSan: character.maxSan ?? 0,
        currentEp: character.maxEp ?? 0,
      };
    const [statBlock] = await this.db
      .select({ hp: npcStatBlocks.hp })
      .from(npcStatBlocks)
      .where(eq(npcStatBlocks.characterId, character.id));
    if (!statBlock)
      throw new ConflictException('Threat NPC does not have a stat block');
    return { currentHp: statBlock.hp, currentSan: 0, currentEp: 0 };
  }

  private async hasCampaignMembership(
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

  private async canViewCampaignState(
    userId: string,
    character: typeof characters.$inferSelect,
  ): Promise<boolean> {
    if (!character.campaignId) return false;
    if (character.kind === 'npc')
      return (
        character.npcMode === 'threat' &&
        (await this.isCampaignManager(userId, character.campaignId))
      );
    if (await this.isCampaignManager(userId, character.campaignId)) return true;
    if (character.status !== 'active' || character.ownerUserId !== userId)
      return false;
    return this.hasCampaignMembership(userId, character.campaignId);
  }

  private getCampaignRitualConflict(
    catalog: RulesetCatalog,
    build: {
      characterClass: string | null;
      nex: number;
      intellect: number;
      selections: CharacterSelectionInput[];
    },
    ritualSlug: string,
    rank: number,
  ): { message: string } | null {
    const ritual = catalog.rituals.find((option) => option.slug === ritualSlug);
    if (!ritual) return { message: `Ritual inválido: ${ritualSlug}` };
    if (ritual.minNex > build.nex)
      return { message: `O ritual ${ritual.name} exige NEX ${ritual.minNex}%` };
    if (
      ritual.requiredClassSlug &&
      ritual.requiredClassSlug !== build.characterClass
    )
      return {
        message: `O ritual ${ritual.name} exige a classe ${ritual.requiredClassSlug}`,
      };
    if (!Number.isInteger(rank) || rank < 1 || rank > ritual.maxRank)
      return {
        message: `O grau de ${ritual.name} deve ser de 1 a ${ritual.maxRank}`,
      };
    const limits = resolveRitualBuildLimits(build);
    if (limits.maxCircle <= 0)
      return {
        message:
          'Somente Ocultistas ou personagens com o poder Aprender Ritual podem aprender rituais',
      };
    const ritualCircle = resolveRitualCircle(ritual);
    if (ritualCircle > limits.maxCircle || rank > limits.maxCircle)
      return {
        message: `O ritual ${ritual.name} excede o círculo máximo disponível (${limits.maxCircle})`,
      };
    return null;
  }

  private getValidCampaignRitual(
    catalog: RulesetCatalog,
    build: {
      characterClass: string | null;
      nex: number;
      intellect: number;
      selections: CharacterSelectionInput[];
    },
    ritualSlug: string,
    rank: number,
    options: { isGm?: boolean; existingRitualSlugs?: string[] } = {},
  ) {
    const ritual = catalog.rituals.find((option) => option.slug === ritualSlug);
    if (options.isGm) {
      if (!ritual)
        throw new BadRequestException(`Ritual inválido: ${ritualSlug}`);
      if (!Number.isInteger(rank) || rank < 1 || rank > ritual.maxRank)
        throw new BadRequestException(
          `O grau de ${ritual.name} deve ser de 1 a ${ritual.maxRank}`,
        );
      return ritual;
    }
    const conflict = this.getCampaignRitualConflict(
      catalog,
      build,
      ritualSlug,
      rank,
    );
    if (conflict) throw new BadRequestException(conflict.message);
    if (!ritual) throw new BadRequestException('Ritual inválido');
    const limits = resolveRitualBuildLimits(build);
    if (limits.maxRituals !== null) {
      const otherRitualCount = new Set(
        (options.existingRitualSlugs ?? []).filter(
          (slug) => slug !== ritualSlug,
        ),
      ).size;
      if (otherRitualCount >= limits.maxRituals) {
        throw new BadRequestException(
          `Esta ficha pode aprender no máximo ${limits.maxRituals} ritual${limits.maxRituals === 1 ? '' : 's'}`,
        );
      }
    }
    return ritual;
  }

  private async getCampaignRitualConflicts(
    characterId: string,
    catalog: RulesetCatalog,
    build: {
      characterClass: string | null;
      nex: number;
      intellect: number;
      powers: Array<{ name: string; rank: number }>;
    },
  ): Promise<CharacterEditDraftDto['conflicts']> {
    const rituals = await this.db
      .select()
      .from(campaignCharacterRituals)
      .where(eq(campaignCharacterRituals.characterId, characterId));
    const context = {
      characterClass: build.characterClass,
      nex: build.nex,
      intellect: build.intellect,
      selections: build.powers.map((power) => ({
        category: 'power' as const,
        name: power.name,
        rank: power.rank,
      })),
    };
    const conflicts: CharacterEditDraftDto['conflicts'] = rituals.flatMap(
      (ritual) => {
        const conflict = this.getCampaignRitualConflict(
          catalog,
          context,
          ritual.ritualSlug,
          ritual.rank,
        );
        return conflict
          ? [
              {
                code: 'INVALID_CAMPAIGN_RITUAL',
                field: 'rituals',
                optionId: ritual.ritualSlug,
                message: conflict.message,
              },
            ]
          : [];
      },
    );
    const limits = resolveRitualBuildLimits(context);
    if (limits.maxRituals !== null && rituals.length > limits.maxRituals) {
      conflicts.push({
        code: 'RITUAL_LIMIT_EXCEEDED',
        field: 'rituals',
        message: `Esta ficha pode aprender no máximo ${limits.maxRituals} ritual${limits.maxRituals === 1 ? '' : 's'}`,
      });
    }
    return conflicts;
  }

  private ensureName(name: string | undefined): asserts name is string {
    if (!name?.trim())
      throw new BadRequestException('Character name is required');
  }

  private async ensureOwnedImageAsset(
    userId: string,
    assetId: unknown,
  ): Promise<void> {
    const trimmedAssetId = this.normalizeImageAssetId(assetId);
    if (!trimmedAssetId) return;
    if (!IMAGE_ASSET_ID_PATTERN.test(trimmedAssetId)) {
      throw new BadRequestException('Choose an image uploaded by this user');
    }
    const [asset] = await this.db
      .select({
        ownerUserId: mediaAssets.ownerUserId,
        deletedAt: mediaAssets.deletedAt,
        kind: mediaAssets.kind,
      })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, trimmedAssetId));
    if (
      !asset ||
      asset.deletedAt ||
      asset.kind !== 'image' ||
      asset.ownerUserId !== userId
    ) {
      throw new BadRequestException('Choose an image uploaded by this user');
    }
  }

  private normalizeOptionalAge(age: unknown): number | null {
    if (age === null || age === undefined) return null;
    if (
      typeof age !== 'number' ||
      !Number.isInteger(age) ||
      age < 0 ||
      age > 999
    ) {
      throw new BadRequestException('Age must be a non-negative integer');
    }
    return age;
  }

  private normalizeImageAssetId(imageAssetId: unknown): string | null {
    if (imageAssetId === null || imageAssetId === undefined) return null;
    if (typeof imageAssetId !== 'string') {
      throw new BadRequestException('imageAssetId must be a string or null');
    }
    return imageAssetId.trim() || null;
  }

  private normalizePrestigePoints(prestigePoints: unknown): number {
    if (
      typeof prestigePoints !== 'number' ||
      !Number.isInteger(prestigePoints) ||
      prestigePoints < 0 ||
      prestigePoints > 9999
    ) {
      throw new BadRequestException(
        'prestigePoints must be an integer between 0 and 9999',
      );
    }
    return prestigePoints;
  }

  private getAttributes(
    input: Partial<CharacterInput> & {
      agility?: number;
      strength?: number;
      intellect?: number;
      presence?: number;
      vigor?: number;
    },
  ) {
    return {
      agility: input.agility ?? 1,
      strength: input.strength ?? 1,
      intellect: input.intellect ?? 1,
      presence: input.presence ?? 1,
      vigor: input.vigor ?? 1,
    };
  }

  private async validatePlayerBuild(
    input: CharacterInput & {
      nex: number;
      attributes: {
        agility: number;
        strength: number;
        intellect: number;
        presence: number;
        vigor: number;
      };
    },
  ): Promise<void> {
    const catalog = await this.rulesService.getCatalog(DEFAULT_RULESET_VERSION);
    validateBuild(catalog, {
      origin: input.origin,
      characterClass: input.characterClass,
      path: input.path,
      nex: input.nex,
      attributes: input.attributes,
      skills: input.skills,
      selections: input.selections,
      isFinal: input.status === 'active',
    });
  }

  private async getDerivedForDraft(
    characterClass: string | null | undefined,
    nex: number,
    attributes: {
      agility: number;
      strength: number;
      intellect: number;
      presence: number;
      vigor: number;
    },
    tolerateInvalid = false,
    origin?: string | null,
  ) {
    if (!characterClass)
      return {
        maxHp: null,
        maxSan: null,
        maxEp: null,
        epLimit: null,
        defense: null,
        dodge: null,
        block: null,
        movement: null,
        carryCapacity: null,
      };
    try {
      const catalog = await this.rulesService.getCatalog(
        DEFAULT_RULESET_VERSION,
      );
      return tolerateInvalid
        ? calculateDerivedPreview(
            catalog,
            characterClass,
            nex,
            attributes,
            origin,
          )
        : calculateDerived(catalog, characterClass, nex, attributes, origin);
    } catch (error) {
      if (!tolerateInvalid) throw error;
      return {
        maxHp: null,
        maxSan: null,
        maxEp: null,
        epLimit: null,
        defense: null,
        dodge: null,
        block: null,
        movement: null,
        carryCapacity: null,
      };
    }
  }

  private async replaceBuildSelections(
    characterId: string,
    body: CharacterInput,
  ): Promise<void> {
    if (body.skills !== undefined) {
      await this.db
        .delete(characterSkills)
        .where(eq(characterSkills.characterId, characterId));
      if (body.skills.length)
        await this.db.insert(characterSkills).values(
          body.skills.map((skill) => ({
            characterId,
            name: skill.name,
            degree: skill.degree ?? 'trained',
          })),
        );
    }
    if (body.selections !== undefined) {
      await this.db
        .delete(characterSelections)
        .where(eq(characterSelections.characterId, characterId));
      if (body.selections.length)
        await this.db.insert(characterSelections).values(
          body.selections.map((selection) => ({
            characterId,
            category: selection.category,
            name: selection.name,
            rank: selection.rank ?? 1,
          })),
        );
    }
  }

  private async replaceNpcStatBlock(
    characterId: string,
    input: NpcStatBlockInput,
  ): Promise<void> {
    const numbers = {
      threatLevel: input.threatLevel ?? 0,
      hp: input.hp ?? 1,
      defense: input.defense ?? 10,
      fortitude: input.fortitude ?? 0,
      reflex: input.reflex ?? 0,
      will: input.will ?? 0,
      perception: input.perception ?? 0,
      movement: input.movement ?? 9,
    };
    for (const [key, value] of Object.entries(numbers)) {
      if (!Number.isInteger(value) || value < 0)
        throw new BadRequestException(`${key} must be a non-negative integer`);
    }
    const size = input.size?.trim() || 'medium';
    await this.db
      .insert(npcStatBlocks)
      .values({
        characterId,
        ...numbers,
        size,
        senses: input.senses?.trim() || null,
        notes: input.notes?.trim() || null,
        updatedAt: new Date().toISOString(),
      })
      .onConflictDoUpdate({
        target: npcStatBlocks.characterId,
        set: {
          ...numbers,
          size,
          senses: input.senses?.trim() || null,
          notes: input.notes?.trim() || null,
          updatedAt: new Date().toISOString(),
        },
      });
    await Promise.all([
      this.db.delete(npcAttacks).where(eq(npcAttacks.characterId, characterId)),
      this.db
        .delete(npcResistances)
        .where(eq(npcResistances.characterId, characterId)),
      this.db
        .delete(npcAbilities)
        .where(eq(npcAbilities.characterId, characterId)),
    ]);
    const attacks = input.attacks ?? [];
    const resistances = input.resistances ?? [];
    const abilities = input.abilities ?? [];
    if (attacks.some((attack) => !attack.name.trim()))
      throw new BadRequestException('NPC attacks require a name');
    const normalizedResistances = resistances.map((entry) => ({
      damageType: (entry.damageType ?? entry.type ?? '').trim(),
      value:
        typeof entry.value === 'string'
          ? Number(entry.value)
          : (entry.value ?? 0),
      kind: entry.kind ?? 'resistance',
    }));
    if (
      normalizedResistances.some(
        (entry) => !entry.damageType || !Number.isInteger(entry.value),
      )
    )
      throw new BadRequestException(
        'NPC resistances require a type and integer value',
      );
    if (
      abilities.some(
        (ability) => !ability.name.trim() || !ability.description.trim(),
      )
    )
      throw new BadRequestException(
        'NPC abilities require a name and description',
      );
    if (attacks.length)
      await this.db.insert(npcAttacks).values(
        attacks.map((attack, sortOrder) => ({
          characterId,
          name: attack.name.trim(),
          test: attack.test?.trim() || null,
          damage: attack.damage?.trim() || null,
          range: attack.range?.trim() || null,
          critical: attack.critical?.trim() || null,
          effect: attack.effect?.trim() || null,
          sortOrder,
        })),
      );
    if (normalizedResistances.length)
      await this.db
        .insert(npcResistances)
        .values(
          normalizedResistances.map((entry) => ({ characterId, ...entry })),
        );
    if (abilities.length)
      await this.db.insert(npcAbilities).values(
        abilities.map((ability, sortOrder) => ({
          characterId,
          name: ability.name.trim(),
          description: ability.description.trim(),
          actionCost: ability.actionCost?.trim() || null,
          sortOrder,
        })),
      );
  }

  private toDto(
    row: typeof characters.$inferSelect,
    includeOwnerMetadata = true,
  ): CharacterDto {
    return {
      id: row.id,
      campaignId: row.campaignId ?? null,
      campaignName: null,
      campaignAttachedAt: row.campaignAttachedAt ?? null,
      statusChangedAt: row.statusChangedAt,
      archiveReason: row.archiveReason ?? null,
      ownerUserId: row.ownerUserId ?? null,
      sourceCharacterId: includeOwnerMetadata
        ? (row.sourceCharacterId ?? null)
        : null,
      kind: row.kind,
      status: row.status,
      npcMode: row.npcMode ?? null,
      rulesetVersion: row.rulesetVersion,
      name: row.name,
      concept: row.concept ?? null,
      gender: row.gender ?? null,
      age: row.age ?? null,
      appearance: row.appearance ?? null,
      personality: row.personality ?? null,
      history: row.history ?? null,
      objective: row.objective ?? null,
      playerNotes: includeOwnerMetadata ? (row.playerNotes ?? null) : null,
      origin: row.origin ?? null,
      characterClass: row.characterClass ?? null,
      path: row.path ?? null,
      nex: row.nex,
      prestigePoints: row.prestigePoints ?? 0,
      patent: computePatent(row.prestigePoints ?? 0, row.origin),
      attributes: {
        agility: row.agility,
        strength: row.strength,
        intellect: row.intellect,
        presence: row.presence,
        vigor: row.vigor,
      },
      skills: [],
      powers: [],
      derived: {
        maxHp: row.maxHp ?? null,
        maxSan: row.maxSan ?? null,
        maxEp: row.maxEp ?? null,
        epLimit: row.epLimit ?? null,
        defense: row.defense ?? null,
        dodge: row.dodge ?? null,
        block: row.block ?? null,
        movement: row.movement ?? null,
        carryCapacity: row.carryCapacity ?? null,
      },
      imageAssetId: row.imageAssetId ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      permissions: {
        canCopy: false,
        canViewCampaignState: false,
        canEditPermanentData: false,
        canEditPlayState: false,
        canManageRituals: false,
        canManageInventory: false,
        isCampaignGm: false,
      },
      hasEditDraft: false,
    };
  }

  private async getCharacterDto(
    row: typeof characters.$inferSelect,
    includeOwnerMetadata: boolean,
    userId?: string,
  ): Promise<CharacterDto> {
    const [skills, selections] = await Promise.all([
      this.db
        .select({ name: characterSkills.name, degree: characterSkills.degree })
        .from(characterSkills)
        .where(eq(characterSkills.characterId, row.id))
        .orderBy(asc(characterSkills.name)),
      this.db
        .select({
          category: characterSelections.category,
          name: characterSelections.name,
          rank: characterSelections.rank,
        })
        .from(characterSelections)
        .where(eq(characterSelections.characterId, row.id))
        .orderBy(asc(characterSelections.name)),
    ]);
    const [draft] = await this.db
      .select({ id: characterEditDrafts.id })
      .from(characterEditDrafts)
      .where(eq(characterEditDrafts.characterId, row.id));
    const isOwner = row.ownerUserId === userId;
    const [campaign] = row.campaignId
      ? await this.db
          .select({ name: campaigns.name })
          .from(campaigns)
          .where(eq(campaigns.id, row.campaignId))
      : [];
    let isCampaignManager = false;
    if (row.campaignId && userId) {
      try {
        await this.ensureManager(userId, row.campaignId);
        isCampaignManager = true;
      } catch {
        /* not campaign manager */
      }
    }
    const canManageInventory =
      row.kind === 'pc' &&
      (isOwner || isCampaignManager) &&
      row.status !== 'archived' &&
      row.status !== 'inactive';
    const dto = this.toDto(row, includeOwnerMetadata);
    const canViewCampaignState =
      Boolean(row.campaignId) && userId
        ? await this.canViewCampaignState(userId, row)
        : false;
    return {
      ...dto,
      campaignName: campaign?.name ?? null,
      skills,
      powers: selections
        .filter((selection) => selection.category === 'power')
        .map(({ name, rank }) => ({ name, rank })),
      permissions: {
        canCopy: isOwner && row.kind === 'pc',
        canViewCampaignState,
        canEditPermanentData:
          ((isOwner || isCampaignManager) &&
            row.kind === 'pc' &&
            row.status === 'active') ||
          (isCampaignManager && row.kind === 'npc' && row.status === 'active'),
        canEditPlayState:
          row.status === 'active' &&
          (((isOwner || isCampaignManager) &&
            row.kind === 'pc' &&
            canViewCampaignState) ||
            (isCampaignManager &&
              row.kind === 'npc' &&
              row.npcMode === 'threat')),
        canManageRituals:
          (isOwner || isCampaignManager) &&
          row.kind === 'pc' &&
          canViewCampaignState &&
          row.status === 'active',
        canManageInventory,
        isCampaignGm: isCampaignManager,
      },
      hasEditDraft: Boolean(draft),
    };
  }

  private async getEditDraftDto(
    draft: typeof characterEditDrafts.$inferSelect,
    includeOwnerMetadata = true,
  ): Promise<CharacterEditDraftDto> {
    const [skills, powers, catalog] = await Promise.all([
      this.db
        .select({
          name: characterEditDraftSkills.name,
          degree: characterEditDraftSkills.degree,
        })
        .from(characterEditDraftSkills)
        .where(eq(characterEditDraftSkills.draftId, draft.id)),
      this.db
        .select({
          name: characterEditDraftPowers.name,
          rank: characterEditDraftPowers.rank,
        })
        .from(characterEditDraftPowers)
        .where(eq(characterEditDraftPowers.draftId, draft.id)),
      this.rulesService.getCatalog(draft.rulesetVersion),
    ]);
    const attributes = {
      agility: draft.agility,
      strength: draft.strength,
      intellect: draft.intellect,
      presence: draft.presence,
      vigor: draft.vigor,
    };
    const selections = powers.map((power) => ({
      category: 'power' as const,
      name: power.name,
      rank: power.rank,
    }));
    const conflicts = analyzeBuild(catalog, {
      origin: draft.origin,
      characterClass: draft.characterClass,
      path: draft.path,
      nex: draft.nex,
      attributes,
      skills,
      selections,
      isFinal: true,
    });
    let derived: CharacterDto['derived'] = {
      maxHp: null,
      maxSan: null,
      maxEp: null,
      epLimit: null,
      defense: null,
      dodge: null,
      block: null,
      movement: null,
      carryCapacity: null,
    };
    try {
      derived = calculateDerivedPreview(
        catalog,
        draft.characterClass ?? '',
        draft.nex,
        attributes,
        draft.origin,
      );
    } catch {
      /* conflicts provide the actionable reason */
    }
    return {
      id: draft.id,
      characterId: draft.characterId,
      rulesetVersion: draft.rulesetVersion,
      name: draft.name,
      concept: draft.concept ?? null,
      gender: draft.gender ?? null,
      age: draft.age ?? null,
      appearance: draft.appearance ?? null,
      personality: draft.personality ?? null,
      history: draft.history ?? null,
      objective: draft.objective ?? null,
      playerNotes: includeOwnerMetadata ? (draft.playerNotes ?? null) : null,
      origin: draft.origin ?? null,
      characterClass: draft.characterClass ?? null,
      path: draft.path ?? null,
      nex: draft.nex,
      prestigePoints: draft.prestigePoints ?? 0,
      patent: computePatent(draft.prestigePoints ?? 0, draft.origin),
      attributes,
      imageAssetId: draft.imageAssetId ?? null,
      skills,
      powers,
      derived,
      conflicts,
      updatedAt: draft.updatedAt,
    };
  }
}
