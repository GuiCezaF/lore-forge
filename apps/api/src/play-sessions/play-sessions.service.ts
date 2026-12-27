import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, isNull, lt, or } from 'drizzle-orm';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import {
  campaignMembers,
  campaigns,
  characterSkills,
  characters,
  playSessions,
  sessionFeedEntries,
  users,
  type PlaySessionRow,
  type PlaySessionStatus,
  type SessionFeedEntryKind,
  type SessionFeedEntryRow,
  type SessionFeedEntryVisibility,
} from '../database/schema';
import {
  DEFAULT_CRITICAL_RANGE,
  DEFAULT_CRITICAL_MULTIPLIER,
  DICE_FORMULA_LIMITS,
  evaluateDiceFormula,
  getSkillAttribute,
  isOrdemAttribute,
  isOrdemSkillSlug,
  isTrainingDegree,
  rollOrdemCheck,
  type OrdemAttribute,
  type TrainingDegree,
} from './ordem-dice-engine';
import { PlaySessionRealtimeService } from './play-session-realtime.service';
import {
  type DiceRollPayload,
  type DiceRollResultDto,
  type PlaySessionDto,
  type PlaySessionListDto,
  type SessionFeedEntryDto,
  type SessionFeedPageDto,
} from './play-sessions.dto';
import { isRecord, isUuid } from './play-sessions.validation';

const DEFAULT_SESSION_LIST_LIMIT = 20;
const MAX_SESSION_LIST_LIMIT = 50;
const DEFAULT_FEED_LIMIT = 50;
const MAX_FEED_LIMIT = 100;
const MAX_CHAT_MESSAGE_LENGTH = 2000;
const MAX_SESSION_TITLE_LENGTH = 120;
const MAX_ROLL_LABEL_LENGTH = 120;
const CHAT_BODY_KEYS = new Set(['message', 'characterId', 'visibility']);
const ROLL_BODY_KEYS = new Set([
  'mode',
  'formula',
  'characterId',
  'attribute',
  'skillSlug',
  'attributeOverride',
  'visibility',
  'bonusDice',
  'penaltyDice',
  'flatModifier',
  'criticalRange',
  'criticalMultiplier',
  'label',
]);

export interface CampaignAccess {
  isGm: boolean;
}

interface FeedEntryQueryRow {
  entry: SessionFeedEntryRow;
  authorName: string;
  characterName: string | null;
}

export interface AppendFeedEntryInput {
  campaignId: string;
  sessionId: string;
  authorUserId: string;
  characterId: string | null;
  kind: SessionFeedEntryKind;
  visibility: SessionFeedEntryVisibility;
  message: string | null;
  payload: Record<string, unknown>;
}

function toPlaySessionDto(row: PlaySessionRow): PlaySessionDto {
  return {
    id: row.id,
    campaignId: row.campaignId,
    title: row.title ?? null,
    status: row.status,
    startedByUserId: row.startedByUserId,
    endedByUserId: row.endedByUserId ?? null,
    startedAt: row.startedAt,
    endedAt: row.endedAt ?? null,
  };
}

function toRollDto(payload: Record<string, unknown>): DiceRollResultDto {
  const roll: DiceRollPayload = payload as DiceRollPayload;
  return { ...roll };
}

function toFeedEntryDto(row: FeedEntryQueryRow): SessionFeedEntryDto {
  const { entry } = row;
  return {
    id: entry.id,
    sessionId: entry.sessionId,
    campaignId: entry.campaignId,
    sequence: entry.sequence,
    kind: entry.kind,
    visibility: entry.visibility,
    authorUserId: entry.authorUserId,
    authorName: row.authorName,
    characterId: entry.characterId ?? null,
    characterName: row.characterName ?? null,
    message: entry.message ?? null,
    roll: entry.kind === 'dice-roll' ? toRollDto(entry.payload) : null,
    createdAt: entry.createdAt,
  };
}

function parseVisibility(value: unknown): SessionFeedEntryVisibility {
  if (value === undefined) {
    return 'table';
  }
  if (value === 'table' || value === 'gm-only') {
    return value;
  }
  throw new BadRequestException('Visibilidade inválida');
}

function parseOptionalTitle(body: unknown): string | null {
  if (body === undefined || body === null) {
    return null;
  }
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo da sessão inválido');
  }
  for (const key of Object.keys(body)) {
    if (key !== 'title') {
      throw new BadRequestException('Campo não permitido');
    }
  }
  if (body.title === undefined || body.title === null) {
    return null;
  }
  if (typeof body.title !== 'string') {
    throw new BadRequestException('title deve ser um texto');
  }
  const title = body.title.trim();
  if (!title) {
    throw new BadRequestException('O título da sessão é obrigatório');
  }
  if (title.length > MAX_SESSION_TITLE_LENGTH) {
    throw new BadRequestException(
      `O título da sessão deve ter no máximo ${MAX_SESSION_TITLE_LENGTH} caracteres`,
    );
  }
  return title;
}

function parseChatBody(body: unknown): {
  message: string;
  characterId: string | null;
  visibility: SessionFeedEntryVisibility;
} {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo da mensagem inválido');
  }
  for (const key of Object.keys(body)) {
    if (!CHAT_BODY_KEYS.has(key)) {
      throw new BadRequestException('Campo não permitido');
    }
  }
  if (typeof body.message !== 'string') {
    throw new BadRequestException('A mensagem é obrigatória');
  }
  const message = body.message.trim();
  if (!message) {
    throw new BadRequestException('A mensagem é obrigatória');
  }
  if (message.length > MAX_CHAT_MESSAGE_LENGTH) {
    throw new BadRequestException(
      `A mensagem deve ter no máximo ${MAX_CHAT_MESSAGE_LENGTH} caracteres`,
    );
  }
  let characterId: string | null = null;
  if (body.characterId !== undefined && body.characterId !== null) {
    if (!isUuid(body.characterId)) {
      throw new BadRequestException('characterId must be a UUID');
    }
    characterId = body.characterId;
  }
  return {
    message,
    characterId,
    visibility: parseVisibility(body.visibility),
  };
}

function parseIntegerField(
  value: unknown,
  min: number,
  max: number,
  defaultValue: number,
  message: string,
): number {
  if (value === undefined) {
    return defaultValue;
  }
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    throw new BadRequestException(message);
  }
  return value;
}

function parseOptionalLabel(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new BadRequestException('label deve ser um texto');
  }
  const label = value.trim();
  if (!label) {
    return null;
  }
  if (label.length > MAX_ROLL_LABEL_LENGTH) {
    throw new BadRequestException(
      `O rótulo da rolagem deve ter no máximo ${MAX_ROLL_LABEL_LENGTH} caracteres`,
    );
  }
  return label;
}

function parseLimit(
  value: unknown,
  defaultValue: number,
  maxValue: number,
): number {
  if (value === undefined) {
    return defaultValue;
  }
  if (typeof value !== 'string' || !/^\d+$/.test(value.trim())) {
    throw new BadRequestException('limit inválido');
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new BadRequestException('limit inválido');
  }
  return Math.min(parsed, maxValue);
}

function parseOptionalCursor(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isUuid(value)) {
    throw new BadRequestException('cursor inválido');
  }
  return value;
}

function parseOptionalSequence(value: unknown): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string' || !/^\d+$/.test(value.trim())) {
    throw new BadRequestException('beforeSequence inválido');
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new BadRequestException('beforeSequence inválido');
  }
  return parsed;
}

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

@Injectable()
export class PlaySessionsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly realtime: PlaySessionRealtimeService,
  ) {}

  async startSession(
    userId: string,
    campaignId: string,
    body: unknown,
  ): Promise<PlaySessionDto> {
    const access = await this.requireCampaignAccess(userId, campaignId);
    if (!access.isGm) {
      throw new ForbiddenException('Only the GM can start a play session');
    }
    const title = parseOptionalTitle(body);
    try {
      const [created] = await this.db
        .insert(playSessions)
        .values({
          campaignId,
          title,
          status: 'active',
          startedByUserId: userId,
        })
        .returning();
      const dto = toPlaySessionDto(created);
      this.realtime.emitSessionStarted(campaignId, dto);
      return dto;
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'An active play session already exists for this campaign',
        );
      }
      throw error;
    }
  }

  async getActiveSession(
    userId: string,
    campaignId: string,
  ): Promise<PlaySessionDto | null> {
    await this.requireCampaignAccess(userId, campaignId);
    const [active] = await this.db
      .select()
      .from(playSessions)
      .where(
        and(
          eq(playSessions.campaignId, campaignId),
          eq(playSessions.status, 'active'),
        ),
      )
      .limit(1);
    return active ? toPlaySessionDto(active) : null;
  }

  async listSessions(
    userId: string,
    campaignId: string,
    query: { limit?: unknown; cursor?: unknown },
  ): Promise<PlaySessionListDto> {
    await this.requireCampaignAccess(userId, campaignId);
    const limit = parseLimit(
      query.limit,
      DEFAULT_SESSION_LIST_LIMIT,
      MAX_SESSION_LIST_LIMIT,
    );
    const cursor = parseOptionalCursor(query.cursor);
    let cursorCondition: ReturnType<typeof or> | undefined;
    if (cursor) {
      const [cursorRow] = await this.db
        .select({
          id: playSessions.id,
          startedAt: playSessions.startedAt,
        })
        .from(playSessions)
        .where(
          and(
            eq(playSessions.id, cursor),
            eq(playSessions.campaignId, campaignId),
          ),
        );
      if (!cursorRow) {
        throw new BadRequestException('cursor inválido');
      }
      cursorCondition = or(
        lt(playSessions.startedAt, cursorRow.startedAt),
        and(
          eq(playSessions.startedAt, cursorRow.startedAt),
          lt(playSessions.id, cursorRow.id),
        ),
      );
    }
    const rows = await this.db
      .select()
      .from(playSessions)
      .where(and(eq(playSessions.campaignId, campaignId), cursorCondition))
      .orderBy(desc(playSessions.startedAt), desc(playSessions.id))
      .limit(limit + 1);
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map(toPlaySessionDto);
    return {
      items,
      nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null,
    };
  }

  async endSession(
    userId: string,
    campaignId: string,
    sessionId: string,
  ): Promise<PlaySessionDto> {
    const access = await this.requireCampaignAccess(userId, campaignId);
    if (!access.isGm) {
      throw new ForbiddenException('Only the GM can end a play session');
    }
    const now = new Date().toISOString();
    const [ended] = await this.db
      .update(playSessions)
      .set({
        status: 'ended',
        endedAt: now,
        endedByUserId: userId,
      })
      .where(
        and(
          eq(playSessions.id, sessionId),
          eq(playSessions.campaignId, campaignId),
          eq(playSessions.status, 'active'),
        ),
      )
      .returning();
    if (!ended) {
      const [existing] = await this.db
        .select({ id: playSessions.id })
        .from(playSessions)
        .where(
          and(
            eq(playSessions.id, sessionId),
            eq(playSessions.campaignId, campaignId),
          ),
        );
      if (!existing) {
        throw new NotFoundException('Play session not found');
      }
      throw new ConflictException('Play session is already ended');
    }
    const dto = toPlaySessionDto(ended);
    this.realtime.emitSessionEnded(campaignId, dto);
    return dto;
  }

  async getFeed(
    userId: string,
    campaignId: string,
    sessionId: string,
    query: { limit?: unknown; beforeSequence?: unknown },
  ): Promise<SessionFeedPageDto> {
    const access = await this.requireCampaignAccess(userId, campaignId);
    await this.requireSessionInCampaign(campaignId, sessionId);
    const limit = parseLimit(query.limit, DEFAULT_FEED_LIMIT, MAX_FEED_LIMIT);
    const beforeSequence = parseOptionalSequence(query.beforeSequence);
    const conditions = [eq(sessionFeedEntries.sessionId, sessionId)];
    if (!access.isGm) {
      conditions.push(eq(sessionFeedEntries.visibility, 'table'));
    }
    if (beforeSequence !== undefined) {
      conditions.push(lt(sessionFeedEntries.sequence, beforeSequence));
    }
    const rows = await this.db
      .select({
        entry: sessionFeedEntries,
        authorName: users.name,
        characterName: characters.name,
      })
      .from(sessionFeedEntries)
      .innerJoin(users, eq(users.id, sessionFeedEntries.authorUserId))
      .leftJoin(characters, eq(characters.id, sessionFeedEntries.characterId))
      .where(and(...conditions))
      .orderBy(desc(sessionFeedEntries.sequence))
      .limit(limit + 1);
    const hasMore = rows.length > limit;
    const items = rows
      .slice(0, limit)
      .reverse()
      .map((row) => toFeedEntryDto(row));
    return {
      items,
      nextBeforeSequence:
        hasMore && items.length > 0 ? (items[0]?.sequence ?? null) : null,
    };
  }

  async postChat(
    userId: string,
    campaignId: string,
    sessionId: string,
    body: unknown,
  ): Promise<SessionFeedEntryDto> {
    const access = await this.requireCampaignAccess(userId, campaignId);
    await this.requireActiveSession(campaignId, sessionId);
    const parsed = parseChatBody(body);
    if (parsed.visibility === 'gm-only' && !access.isGm) {
      throw new ForbiddenException('Only the GM can send gm-only messages');
    }
    const character = parsed.characterId
      ? await this.requireActiveCampaignPc(
          userId,
          campaignId,
          parsed.characterId,
          access.isGm,
        )
      : null;
    return this.appendFeedEntry({
      campaignId,
      sessionId,
      authorUserId: userId,
      characterId: character?.id ?? null,
      kind: 'chat',
      visibility: parsed.visibility,
      message: parsed.message,
      payload: {},
    });
  }

  async postRoll(
    userId: string,
    campaignId: string,
    sessionId: string,
    body: unknown,
  ): Promise<SessionFeedEntryDto> {
    const access = await this.requireCampaignAccess(userId, campaignId);
    await this.requireActiveSession(campaignId, sessionId);
    if (!isRecord(body)) {
      throw new BadRequestException('Corpo da rolagem inválido');
    }
    for (const key of Object.keys(body)) {
      if (!ROLL_BODY_KEYS.has(key)) {
        throw new BadRequestException('Campo não permitido');
      }
    }
    const mode = body.mode;
    if (mode !== 'formula' && mode !== 'attribute' && mode !== 'skill') {
      throw new BadRequestException('Modo de rolagem inválido');
    }
    const visibility = parseVisibility(body.visibility);
    if (visibility === 'gm-only' && !access.isGm) {
      throw new ForbiddenException('Only the GM can make gm-only rolls');
    }
    const effectiveVisibility: SessionFeedEntryVisibility = access.isGm
      ? 'gm-only'
      : visibility;
    const bonusDice = parseIntegerField(
      body.bonusDice,
      DICE_FORMULA_LIMITS.bonusDiceMin,
      DICE_FORMULA_LIMITS.bonusDiceMax,
      0,
      'Os dados de bônus devem ser um inteiro entre 0 e 10',
    );
    const penaltyDice = parseIntegerField(
      body.penaltyDice,
      DICE_FORMULA_LIMITS.bonusDiceMin,
      DICE_FORMULA_LIMITS.bonusDiceMax,
      0,
      'Os dados de penalidade devem ser um inteiro entre 0 e 10',
    );
    const flatModifier = parseIntegerField(
      body.flatModifier,
      DICE_FORMULA_LIMITS.flatModifierMin,
      DICE_FORMULA_LIMITS.flatModifierMax,
      0,
      'O modificador fixo deve ser um inteiro entre -100 e 100',
    );
    const criticalRange = parseIntegerField(
      body.criticalRange,
      DICE_FORMULA_LIMITS.criticalRangeMin,
      DICE_FORMULA_LIMITS.criticalRangeMax,
      DEFAULT_CRITICAL_RANGE,
      'A margem de crítico deve ser um inteiro entre 1 e 20',
    );
    let criticalMultiplier: number | undefined;
    if (body.criticalMultiplier !== undefined) {
      criticalMultiplier = parseIntegerField(
        body.criticalMultiplier,
        DICE_FORMULA_LIMITS.criticalMultiplierMin,
        DICE_FORMULA_LIMITS.criticalMultiplierMax,
        DEFAULT_CRITICAL_MULTIPLIER,
        'O multiplicador de crítico deve ser um inteiro entre 2 e 6',
      );
    }
    const label = parseOptionalLabel(body.label);
    let characterId: string | undefined;
    if (body.characterId !== undefined && body.characterId !== null) {
      if (!isUuid(body.characterId)) {
        throw new BadRequestException('characterId must be a UUID');
      }
      characterId = body.characterId;
    }
    if (mode !== 'formula' && !characterId) {
      throw new BadRequestException(
        mode === 'attribute'
          ? 'characterId é obrigatório para rolagem de atributo'
          : 'characterId é obrigatório para rolagem de perícia',
      );
    }
    const character = characterId
      ? await this.requireActiveCampaignPc(
          userId,
          campaignId,
          characterId,
          access.isGm,
        )
      : null;

    let roll: DiceRollPayload;
    if (mode === 'formula') {
      const result = evaluateDiceFormula(
        body.formula as string,
        criticalMultiplier !== undefined ? { criticalMultiplier } : {},
      );
      roll = {
        mode: 'formula',
        attribute: null,
        attributeValue: null,
        skillSlug: null,
        training: null,
        trainingBonus: null,
        effectivePool: null,
        poolMode: null,
        dice: [],
        keptValue: null,
        flatModifier: 0,
        criticalRange,
        criticalMultiplier: criticalMultiplier ?? 1,
        isCritical: false,
        formula: result.formula,
        terms: result.terms,
        total: result.total,
      };
    } else if (mode === 'attribute') {
      if (!isOrdemAttribute(body.attribute)) {
        throw new BadRequestException('Atributo inválido');
      }
      if (!character) {
        throw new BadRequestException(
          'characterId é obrigatório para rolagem de atributo',
        );
      }
      const attribute: OrdemAttribute = body.attribute;
      const attributeValue = character[attribute];
      const result = rollOrdemCheck({
        baseAttribute: attributeValue,
        bonusDice,
        penaltyDice,
        training: 'untrained',
        flatModifier,
        criticalRange,
      });
      roll = {
        mode: 'attribute',
        attribute,
        attributeValue,
        skillSlug: null,
        training: 'untrained',
        trainingBonus: result.trainingBonus,
        effectivePool: result.effectivePool,
        poolMode: result.mode,
        dice: result.dice,
        keptValue: result.keptValue,
        flatModifier,
        criticalRange,
        criticalMultiplier: criticalMultiplier ?? DEFAULT_CRITICAL_MULTIPLIER,
        isCritical: result.isCritical,
        formula: null,
        terms: [],
        total: result.total,
      };
    } else {
      if (typeof body.skillSlug !== 'string' || !body.skillSlug.trim()) {
        throw new BadRequestException('skillSlug é obrigatório');
      }
      if (!isOrdemSkillSlug(body.skillSlug)) {
        throw new BadRequestException('Perícia desconhecida');
      }
      if (
        body.attributeOverride !== undefined &&
        body.attributeOverride !== null &&
        !isOrdemAttribute(body.attributeOverride)
      ) {
        throw new BadRequestException('Atributo de sobreposição inválido');
      }
      if (!character) {
        throw new BadRequestException(
          'characterId é obrigatório para rolagem de perícia',
        );
      }
      const skillSlug = body.skillSlug;
      const attribute =
        body.attributeOverride !== undefined && body.attributeOverride !== null
          ? body.attributeOverride
          : getSkillAttribute(skillSlug);
      if (!attribute) {
        throw new BadRequestException('Perícia desconhecida');
      }
      const [skillRow] = await this.db
        .select({ degree: characterSkills.degree })
        .from(characterSkills)
        .where(
          and(
            eq(characterSkills.characterId, character.id),
            eq(characterSkills.name, skillSlug),
          ),
        )
        .limit(1);
      const training: TrainingDegree = skillRow
        ? isTrainingDegree(skillRow.degree)
          ? skillRow.degree
          : 'trained'
        : 'untrained';
      const attributeValue = character[attribute];
      const result = rollOrdemCheck({
        baseAttribute: attributeValue,
        bonusDice,
        penaltyDice,
        training,
        flatModifier,
        criticalRange,
      });
      roll = {
        mode: 'skill',
        attribute,
        attributeValue,
        skillSlug,
        training,
        trainingBonus: result.trainingBonus,
        effectivePool: result.effectivePool,
        poolMode: result.mode,
        dice: result.dice,
        keptValue: result.keptValue,
        flatModifier,
        criticalRange,
        criticalMultiplier: criticalMultiplier ?? DEFAULT_CRITICAL_MULTIPLIER,
        isCritical: result.isCritical,
        formula: null,
        terms: [],
        total: result.total,
      };
    }

    return this.appendFeedEntry({
      campaignId,
      sessionId,
      authorUserId: userId,
      characterId: character?.id ?? null,
      kind: 'dice-roll',
      visibility: effectiveVisibility,
      message: label,
      payload: roll,
    });
  }

  async appendFeedEntry(
    input: AppendFeedEntryInput,
  ): Promise<SessionFeedEntryDto> {
    const entry = await this.db.transaction(async (tx) => {
      const [session] = await tx
        .select({ id: playSessions.id, status: playSessions.status })
        .from(playSessions)
        .where(
          and(
            eq(playSessions.id, input.sessionId),
            eq(playSessions.campaignId, input.campaignId),
          ),
        )
        .for('share');
      if (!session) {
        throw new NotFoundException('Play session not found');
      }
      if (session.status !== 'active') {
        throw new ConflictException('A sessão já foi encerrada');
      }
      const [created] = await tx
        .insert(sessionFeedEntries)
        .values({
          sessionId: input.sessionId,
          campaignId: input.campaignId,
          authorUserId: input.authorUserId,
          characterId: input.characterId,
          kind: input.kind,
          visibility: input.visibility,
          message: input.message,
          payload: input.payload,
        })
        .returning();
      return created;
    });
    const dto = await this.findFeedEntryDto(entry.id);
    this.realtime.emitFeedEntry(dto);
    return dto;
  }

  private async findFeedEntryDto(
    entryId: string,
  ): Promise<SessionFeedEntryDto> {
    const [row] = await this.db
      .select({
        entry: sessionFeedEntries,
        authorName: users.name,
        characterName: characters.name,
      })
      .from(sessionFeedEntries)
      .innerJoin(users, eq(users.id, sessionFeedEntries.authorUserId))
      .leftJoin(characters, eq(characters.id, sessionFeedEntries.characterId))
      .where(eq(sessionFeedEntries.id, entryId));
    if (!row) {
      throw new NotFoundException('Session feed entry not found');
    }
    return toFeedEntryDto(row);
  }

  async requireCampaignAccess(
    userId: string,
    campaignId: string,
  ): Promise<CampaignAccess> {
    const [campaign] = await this.db
      .select({ ownerUserId: campaigns.ownerUserId })
      .from(campaigns)
      .where(and(eq(campaigns.id, campaignId), isNull(campaigns.deletedAt)));
    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }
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
      );
    if (!member) {
      throw new NotFoundException('Campaign not found');
    }
    return { isGm: false };
  }

  async requireSessionInCampaign(
    campaignId: string,
    sessionId: string,
  ): Promise<PlaySessionRow> {
    const [session] = await this.db
      .select()
      .from(playSessions)
      .where(
        and(
          eq(playSessions.id, sessionId),
          eq(playSessions.campaignId, campaignId),
        ),
      );
    if (!session) {
      throw new NotFoundException('Play session not found');
    }
    return session;
  }

  async requireActiveSession(
    campaignId: string,
    sessionId: string,
  ): Promise<{ id: string; status: PlaySessionStatus }> {
    const session = await this.requireSessionInCampaign(campaignId, sessionId);
    if (session.status !== 'active') {
      throw new ConflictException('A sessão já foi encerrada');
    }
    return { id: session.id, status: session.status };
  }

  private async requireActiveCampaignPc(
    userId: string,
    campaignId: string,
    characterId: string,
    isGm: boolean,
  ): Promise<typeof characters.$inferSelect> {
    const [character] = await this.db
      .select()
      .from(characters)
      .where(and(eq(characters.id, characterId), isNull(characters.deletedAt)));
    if (
      !character ||
      character.kind !== 'pc' ||
      character.status !== 'active' ||
      character.campaignId !== campaignId
    ) {
      throw new ForbiddenException(
        'Character is not an active Player Character in this campaign',
      );
    }
    if (!isGm && character.ownerUserId !== userId) {
      throw new ForbiddenException(
        'Players can only use their own active campaign character',
      );
    }
    return character;
  }
}
