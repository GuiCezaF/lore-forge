import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import {
  campaignCharacterStates,
  characters,
  characterSkills,
  encounterCombatants,
  monsters,
  npcAbilities,
  npcAttacks,
  npcStatBlocks,
  sessionEncounters,
  type EncounterCombatantRow,
  type EncounterCombatantSourceKind,
  type SessionEncounterRow,
} from '../database/schema';
import { normalizeMonsterThreatData } from '../monsters/monster-threat-data';
import {
  type AttackDamageRollPayload,
  type DiceRollPayload,
  type SessionFeedEntryDto,
} from './play-sessions.dto';
import {
  PlaySessionsService,
  type CampaignAccess,
} from './play-sessions.service';
import { PlaySessionRealtimeService } from './play-session-realtime.service';
import { isRecord, isUuid } from './play-sessions.validation';
import {
  type EncounterCombatantDto,
  type EncounterDto,
  toPlayerEncounterDto,
} from './encounters.dto';
import {
  DEFAULT_CRITICAL_RANGE,
  DICE_FORMULA_LIMITS,
  evaluateDiceFormula,
  rollOrdemCheck,
  type FormulaRollResult,
} from './ordem-dice-engine';

const MAX_LABEL_LENGTH = 120;
const MAX_CONDITIONS_LENGTH = 2000;
const MAX_MONSTER_ATTACK_ID = 64;
const MAX_INITIATIVE_ABSOLUTE = 1000;
const MIN_ORDEM_ATTRIBUTE = -20;
const MAX_ORDEM_ATTRIBUTE = 20;
const MAX_MONSTER_LABEL_ATTEMPTS = 10_000;
const NPC_DEFAULT_CRITICAL_MULTIPLIER = 2;
const MONSTER_LABEL_PREFIX = '#';
const ROLL_BODY_KEYS = new Set([
  'attackId',
  'visibility',
  'bonusDice',
  'penaltyDice',
  'flatModifier',
  'isCritical',
]);
const CREATE_COMBATANT_KEYS = new Set([
  'sourceKind',
  'characterId',
  'monsterId',
  'sourceId',
  'label',
  'initiative',
  'isHpVisibleToPlayers',
]);
const UPDATE_COMBATANT_KEYS = new Set([
  'label',
  'initiative',
  'currentHp',
  'conditions',
  'isHpVisibleToPlayers',
]);
const ROLL_INITIATIVE_KEYS = new Set(['combatantIds']);
const TURN_KEYS = new Set(['direction']);

interface EncounterAttackInput {
  attackId: string;
  visibility: 'table' | 'gm-only';
  bonusDice: number;
  penaltyDice: number;
  flatModifier: number;
  isCritical?: boolean;
}

interface UpdateCombatantInput {
  label?: string | null;
  initiative?: number | null;
  currentHp?: number;
  conditions?: string;
  isHpVisibleToPlayers?: boolean;
}

interface CreateCombatantInput {
  sourceKind: EncounterCombatantSourceKind;
  characterId: string | null;
  monsterId: string | null;
  label: string | null | undefined;
  initiative: number | null | undefined;
  isHpVisibleToPlayers: boolean;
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

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function parseIntegerInRange(
  value: unknown,
  min: number,
  max: number,
  message: string,
): number {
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

function parseOptionalNullableLabel(value: unknown): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new BadRequestException('label deve ser um texto');
  }
  const trimmed = value.trim();
  if (trimmed.length > MAX_LABEL_LENGTH) {
    throw new BadRequestException(
      `label deve ter no máximo ${MAX_LABEL_LENGTH} caracteres`,
    );
  }
  return trimmed || null;
}

function parseOptionalInitiative(value: unknown): number | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  return parseIntegerInRange(
    value,
    -MAX_INITIATIVE_ABSOLUTE,
    MAX_INITIATIVE_ABSOLUTE,
    `initiative deve ser um inteiro entre -${MAX_INITIATIVE_ABSOLUTE} e ${MAX_INITIATIVE_ABSOLUTE}`,
  );
}

function parseBooleanField(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw new BadRequestException(`${field} deve ser booleano`);
  }
  return value;
}

function rejectUnknownKeys(
  body: Record<string, unknown>,
  allowed: Set<string>,
): void {
  for (const key of Object.keys(body)) {
    if (!allowed.has(key)) {
      throw new BadRequestException('Campo não permitido');
    }
  }
}

function parseCreateCombatantInput(body: unknown): CreateCombatantInput {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo do combatente inválido');
  }
  rejectUnknownKeys(body, CREATE_COMBATANT_KEYS);
  const sourceKind = body.sourceKind;
  if (
    sourceKind !== 'pc' &&
    sourceKind !== 'npc' &&
    sourceKind !== 'monster-instance'
  ) {
    throw new BadRequestException('sourceKind inválido');
  }
  const rawSourceId = body.sourceId;
  if (rawSourceId !== undefined && !isUuid(rawSourceId)) {
    throw new BadRequestException('sourceId must be a UUID');
  }
  let characterId: string | null = null;
  let monsterId: string | null = null;
  if (sourceKind === 'monster-instance') {
    const candidate = body.monsterId ?? rawSourceId;
    if (!isUuid(candidate)) {
      throw new BadRequestException('monsterId must be a UUID');
    }
    monsterId = candidate;
  } else {
    const candidate = body.characterId ?? rawSourceId;
    if (!isUuid(candidate)) {
      throw new BadRequestException('characterId must be a UUID');
    }
    characterId = candidate;
  }
  const label = parseOptionalNullableLabel(body.label);
  const initiative = parseOptionalInitiative(body.initiative);
  const isHpVisibleToPlayers =
    body.isHpVisibleToPlayers === undefined
      ? false
      : parseBooleanField(body.isHpVisibleToPlayers, 'isHpVisibleToPlayers');
  return {
    sourceKind,
    characterId,
    monsterId,
    label,
    initiative,
    isHpVisibleToPlayers,
  };
}

function parseUpdateCombatantInput(body: unknown): UpdateCombatantInput {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo do combatente inválido');
  }
  rejectUnknownKeys(body, UPDATE_COMBATANT_KEYS);
  const patch: UpdateCombatantInput = {};
  if ('label' in body) {
    patch.label = parseOptionalNullableLabel(body.label) ?? null;
  }
  if ('initiative' in body) {
    const initiative = parseOptionalInitiative(body.initiative);
    patch.initiative = initiative ?? null;
  }
  if ('currentHp' in body) {
    patch.currentHp = parseIntegerInRange(
      body.currentHp,
      -1_000_000,
      1_000_000,
      'currentHp deve ser um número inteiro',
    );
  }
  if ('conditions' in body) {
    if (typeof body.conditions !== 'string') {
      throw new BadRequestException('conditions deve ser um texto');
    }
    if (body.conditions.length > MAX_CONDITIONS_LENGTH) {
      throw new BadRequestException(
        `conditions deve ter no máximo ${MAX_CONDITIONS_LENGTH} caracteres`,
      );
    }
    patch.conditions = body.conditions.trim();
  }
  if ('isHpVisibleToPlayers' in body) {
    patch.isHpVisibleToPlayers = parseBooleanField(
      body.isHpVisibleToPlayers,
      'isHpVisibleToPlayers',
    );
  }
  return patch;
}

function parseAttackInput(body: unknown): EncounterAttackInput {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo do ataque inválido');
  }
  rejectUnknownKeys(body, ROLL_BODY_KEYS);
  if (typeof body.attackId !== 'string' || !body.attackId.trim()) {
    throw new BadRequestException('attackId é obrigatório');
  }
  const attackId = body.attackId.trim();
  if (attackId.length > MAX_MONSTER_ATTACK_ID) {
    throw new BadRequestException(
      `attackId deve ter no máximo ${MAX_MONSTER_ATTACK_ID} caracteres`,
    );
  }
  let visibility: 'table' | 'gm-only' = 'table';
  if (body.visibility !== undefined) {
    if (body.visibility !== 'table' && body.visibility !== 'gm-only') {
      throw new BadRequestException('Visibilidade inválida');
    }
    visibility = body.visibility;
  }
  const bonusDice =
    body.bonusDice === undefined
      ? 0
      : parseIntegerInRange(
          body.bonusDice,
          DICE_FORMULA_LIMITS.bonusDiceMin,
          DICE_FORMULA_LIMITS.bonusDiceMax,
          'Os dados de bônus devem ser um inteiro entre 0 e 10',
        );
  const penaltyDice =
    body.penaltyDice === undefined
      ? 0
      : parseIntegerInRange(
          body.penaltyDice,
          DICE_FORMULA_LIMITS.bonusDiceMin,
          DICE_FORMULA_LIMITS.bonusDiceMax,
          'Os dados de penalidade devem ser um inteiro entre 0 e 10',
        );
  const flatModifier =
    body.flatModifier === undefined
      ? 0
      : parseIntegerInRange(
          body.flatModifier,
          DICE_FORMULA_LIMITS.flatModifierMin,
          DICE_FORMULA_LIMITS.flatModifierMax,
          'O modificador fixo deve ser um inteiro entre -100 e 100',
        );
  let isCritical: boolean | undefined;
  if (body.isCritical !== undefined) {
    isCritical = parseBooleanField(body.isCritical, 'isCritical');
  }
  return {
    attackId,
    visibility,
    bonusDice,
    penaltyDice,
    flatModifier,
    isCritical,
  };
}

function parseRollInitiativeBody(body: unknown): string[] | null {
  if (body === undefined || body === null) {
    return null;
  }
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo da iniciativa inválido');
  }
  rejectUnknownKeys(body, ROLL_INITIATIVE_KEYS);
  if (body.combatantIds === undefined) {
    return null;
  }
  if (!Array.isArray(body.combatantIds)) {
    throw new BadRequestException('combatantIds deve ser uma lista');
  }
  const ids: string[] = [];
  for (const value of body.combatantIds) {
    if (!isUuid(value)) {
      throw new BadRequestException('combatantId inválido');
    }
    if (!ids.includes(value)) {
      ids.push(value);
    }
  }
  return ids;
}

function parseTurnDirection(body: unknown): 'next' | 'previous' {
  if (!isRecord(body)) {
    throw new BadRequestException('Corpo do turno inválido');
  }
  rejectUnknownKeys(body, TURN_KEYS);
  if (body.direction !== 'next' && body.direction !== 'previous') {
    throw new BadRequestException('direction deve ser next ou previous');
  }
  return body.direction;
}

function sortCombatants(
  combatants: EncounterCombatantDto[],
): EncounterCombatantDto[] {
  return [...combatants].sort((left, right) => {
    const leftInitiative = left.initiative;
    const rightInitiative = right.initiative;
    if (leftInitiative !== rightInitiative) {
      if (leftInitiative === null) return 1;
      if (rightInitiative === null) return -1;
      return rightInitiative - leftInitiative;
    }
    const leftAgility = left.initiativeAgility;
    const rightAgility = right.initiativeAgility;
    if (leftAgility !== rightAgility) {
      if (leftAgility === null) return 1;
      if (rightAgility === null) return -1;
      return rightAgility - leftAgility;
    }
    return left.insertionOrder - right.insertionOrder;
  });
}

function findNextMonsterLabel(existingLabels: Array<string | null>): string {
  const used = new Set(existingLabels);
  for (let index = 1; index <= MAX_MONSTER_LABEL_ATTEMPTS; index += 1) {
    const label = `${MONSTER_LABEL_PREFIX}${index}`;
    if (!used.has(label)) {
      return label;
    }
  }
  throw new ConflictException('Não foi possível gerar um rótulo de instância');
}

function toDamagePayload(
  result: FormulaRollResult,
  isCritical: boolean,
  damageType: string | null,
): AttackDamageRollPayload {
  return {
    formula: result.formula,
    terms: result.terms,
    total: result.total,
    criticalMultiplier: result.criticalMultiplier,
    isCritical,
    damageType,
  };
}

function normalizeNpcAbilityAction(
  actionCost: string | null,
): 'passive' | 'free' | 'standard' | 'movement' | 'reaction' | 'full' {
  if (
    actionCost === 'passive' ||
    actionCost === 'free' ||
    actionCost === 'standard' ||
    actionCost === 'movement' ||
    actionCost === 'reaction' ||
    actionCost === 'full'
  ) {
    return actionCost;
  }
  return 'passive';
}

@Injectable()
export class EncountersService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly playSessionsService: PlaySessionsService,
    private readonly realtime: PlaySessionRealtimeService,
  ) {}

  async getEncounter(
    userId: string,
    campaignId: string,
    sessionId: string,
  ): Promise<EncounterDto | null> {
    const access = await this.requireCampaignAccess(userId, campaignId);
    await this.playSessionsService.requireSessionInCampaign(
      campaignId,
      sessionId,
    );
    const encounter = await this.findEncounter(sessionId);
    if (!encounter) {
      return null;
    }
    const full = await this.buildEncounterDto(campaignId, encounter);
    return access.isGm ? full : toPlayerEncounterDto(full);
  }

  async createEncounter(
    userId: string,
    campaignId: string,
    sessionId: string,
  ): Promise<EncounterDto> {
    await this.requireGmAccess(userId, campaignId);
    const session = await this.playSessionsService.requireSessionInCampaign(
      campaignId,
      sessionId,
    );
    if (session.status !== 'active') {
      throw new ConflictException('A sessão já foi encerrada');
    }
    const existing = await this.findEncounter(sessionId);
    if (existing) {
      throw new ConflictException('Já existe um encontro ativo nesta sessão');
    }
    let created: SessionEncounterRow;
    try {
      const [row] = await this.db
        .insert(sessionEncounters)
        .values({ sessionId, round: 1, status: 'active' })
        .returning();
      if (!row) {
        throw new ConflictException('Não foi possível criar o encontro');
      }
      created = row;
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Já existe um encontro ativo nesta sessão');
      }
      throw error;
    }
    const dto = await this.buildEncounterDto(campaignId, created);
    this.realtime.emitEncounterUpdated(campaignId, dto);
    return dto;
  }

  async deleteEncounter(
    userId: string,
    campaignId: string,
    sessionId: string,
  ): Promise<void> {
    await this.requireGmAccess(userId, campaignId);
    const session = await this.playSessionsService.requireSessionInCampaign(
      campaignId,
      sessionId,
    );
    if (session.status !== 'active') {
      throw new ConflictException('A sessão já foi encerrada');
    }
    const encounter = await this.findEncounter(sessionId);
    if (!encounter) {
      throw new NotFoundException('Encontro não encontrado');
    }
    await this.db.transaction(async (tx) => {
      await tx
        .delete(encounterCombatants)
        .where(eq(encounterCombatants.sessionId, sessionId));
      await tx
        .delete(sessionEncounters)
        .where(eq(sessionEncounters.sessionId, sessionId));
    });
    this.realtime.emitEncounterUpdated(campaignId, null);
  }

  async addCombatant(
    userId: string,
    campaignId: string,
    sessionId: string,
    body: unknown,
  ): Promise<EncounterDto> {
    await this.requireGmAccess(userId, campaignId);
    await this.playSessionsService.requireActiveSession(campaignId, sessionId);
    await this.requireEncounter(sessionId);
    const input = parseCreateCombatantInput(body);
    const values = await this.buildCombatantInsert(
      userId,
      campaignId,
      sessionId,
      input,
    );
    try {
      await this.db.insert(encounterCombatants).values(values);
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'Este personagem já está no encontro da sessão',
        );
      }
      throw error;
    }
    await this.touchEncounter(sessionId);
    return this.emitAndReturnEncounter(campaignId, sessionId);
  }

  async updateCombatant(
    userId: string,
    campaignId: string,
    sessionId: string,
    combatantId: string,
    body: unknown,
  ): Promise<EncounterDto> {
    await this.requireGmAccess(userId, campaignId);
    await this.playSessionsService.requireActiveSession(campaignId, sessionId);
    await this.requireEncounter(sessionId);
    const combatant = await this.requireCombatant(sessionId, combatantId);
    const patch = parseUpdateCombatantInput(body);
    const now = new Date().toISOString();
    const updates: Partial<typeof encounterCombatants.$inferInsert> = {
      updatedAt: now,
    };
    if (patch.label !== undefined) updates.label = patch.label;
    if (patch.initiative !== undefined) updates.initiative = patch.initiative;
    if (patch.currentHp !== undefined) {
      updates.currentHp = clamp(patch.currentHp, 0, combatant.maxHp);
    }
    if (patch.conditions !== undefined) updates.conditions = patch.conditions;
    if (patch.isHpVisibleToPlayers !== undefined) {
      updates.isHpVisibleToPlayers = patch.isHpVisibleToPlayers;
    }
    await this.db
      .update(encounterCombatants)
      .set(updates)
      .where(eq(encounterCombatants.id, combatant.id));
    await this.touchEncounter(sessionId);
    return this.emitAndReturnEncounter(campaignId, sessionId);
  }

  async deleteCombatant(
    userId: string,
    campaignId: string,
    sessionId: string,
    combatantId: string,
  ): Promise<EncounterDto> {
    await this.requireGmAccess(userId, campaignId);
    await this.playSessionsService.requireActiveSession(campaignId, sessionId);
    const encounter = await this.requireEncounter(sessionId);
    const combatant = await this.requireCombatant(sessionId, combatantId);
    await this.db
      .delete(encounterCombatants)
      .where(eq(encounterCombatants.id, combatant.id));
    if (encounter.activeCombatantId === combatant.id) {
      await this.db
        .update(sessionEncounters)
        .set({ activeCombatantId: null, updatedAt: new Date().toISOString() })
        .where(eq(sessionEncounters.sessionId, sessionId));
    } else {
      await this.touchEncounter(sessionId);
    }
    return this.emitAndReturnEncounter(campaignId, sessionId);
  }

  async rollInitiative(
    userId: string,
    campaignId: string,
    sessionId: string,
    body: unknown,
  ): Promise<EncounterDto> {
    await this.requireGmAccess(userId, campaignId);
    await this.playSessionsService.requireActiveSession(campaignId, sessionId);
    await this.requireEncounter(sessionId);
    const requestedIds = parseRollInitiativeBody(body);
    const combatants = await this.db
      .select()
      .from(encounterCombatants)
      .where(eq(encounterCombatants.sessionId, sessionId));
    if (!combatants.length) {
      throw new ConflictException('Não há combatentes no encontro');
    }
    let targets = combatants;
    if (requestedIds !== null) {
      if (!requestedIds.length) {
        throw new BadRequestException('Informe ao menos um combatente');
      }
      const byId = new Map(combatants.map((row) => [row.id, row]));
      targets = requestedIds.map((id) => {
        const target = byId.get(id);
        if (!target) {
          throw new NotFoundException('Combatente não encontrado');
        }
        return target;
      });
    }
    const now = new Date().toISOString();
    const results: Array<{
      combatantId: string;
      name: string;
      displayName: string;
      total: number;
      initiativeAgility: number;
      insertionOrder: number;
      isCritical: boolean;
    }> = [];
    await this.db.transaction(async (tx) => {
      for (const combatant of targets) {
        const rolled = await this.rollCombatantInitiative(combatant);
        await tx
          .update(encounterCombatants)
          .set({
            initiative: rolled.total,
            initiativeAgility: rolled.initiativeAgility,
            updatedAt: now,
          })
          .where(eq(encounterCombatants.id, combatant.id));
        const label = combatant.label?.trim();
        const displayName =
          label && !combatant.name.includes(label)
            ? `${combatant.name} ${label}`
            : combatant.name;
        results.push({
          combatantId: combatant.id,
          name: combatant.name,
          displayName,
          total: rolled.total,
          initiativeAgility: rolled.initiativeAgility,
          insertionOrder: combatant.insertionOrder,
          isCritical: rolled.isCritical,
        });
      }
    });
    const sortedResults = [...results].sort((left, right) => {
      if (left.total !== right.total) {
        return right.total - left.total;
      }
      if (left.initiativeAgility !== right.initiativeAgility) {
        return right.initiativeAgility - left.initiativeAgility;
      }
      return left.insertionOrder - right.insertionOrder;
    });
    const initiativeSummary = sortedResults
      .map((item) =>
        item.isCritical
          ? `${item.displayName} (${item.total} · Crítico)`
          : `${item.displayName} (${item.total})`,
      )
      .join(', ');
    await this.playSessionsService.appendFeedEntry({
      campaignId,
      sessionId,
      authorUserId: userId,
      characterId: null,
      kind: 'combat-event',
      visibility: 'table',
      message: `Ordem de iniciativa rolada: ${initiativeSummary}`,
      payload: {
        type: 'initiative',
        results: sortedResults,
      },
    });
    await this.touchEncounter(sessionId);
    return this.emitAndReturnEncounter(campaignId, sessionId);
  }

  async advanceTurn(
    userId: string,
    campaignId: string,
    sessionId: string,
    body: unknown,
  ): Promise<EncounterDto> {
    await this.requireGmAccess(userId, campaignId);
    await this.playSessionsService.requireActiveSession(campaignId, sessionId);
    const encounter = await this.requireEncounter(sessionId);
    const direction = parseTurnDirection(body);
    const current = await this.buildEncounterDto(campaignId, encounter);
    const combatants = current.combatants;
    if (!combatants.length) {
      throw new ConflictException('Não há combatentes no encontro');
    }
    const activeIndex = combatants.findIndex(
      (combatant) => combatant.id === encounter.activeCombatantId,
    );
    let nextIndex: number;
    let nextRound = encounter.round;
    if (direction === 'next') {
      if (activeIndex < 0) {
        nextIndex = 0;
      } else if (activeIndex === combatants.length - 1) {
        nextIndex = 0;
        nextRound = encounter.round + 1;
      } else {
        nextIndex = activeIndex + 1;
      }
    } else if (activeIndex < 0) {
      nextIndex = combatants.length - 1;
    } else if (activeIndex === 0) {
      nextIndex = combatants.length - 1;
      nextRound = Math.max(1, encounter.round - 1);
    } else {
      nextIndex = activeIndex - 1;
    }
    const nextCombatant = combatants[nextIndex];
    if (!nextCombatant) {
      throw new ConflictException(
        'Não foi possível determinar o próximo turno',
      );
    }
    await this.db
      .update(sessionEncounters)
      .set({
        activeCombatantId: nextCombatant.id,
        round: nextRound,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(sessionEncounters.sessionId, sessionId));
    return this.emitAndReturnEncounter(campaignId, sessionId);
  }

  async attack(
    userId: string,
    campaignId: string,
    sessionId: string,
    combatantId: string,
    body: unknown,
  ): Promise<SessionFeedEntryDto> {
    await this.requireGmAccess(userId, campaignId);
    await this.playSessionsService.requireActiveSession(campaignId, sessionId);
    await this.requireEncounter(sessionId);
    const combatant = await this.requireCombatant(sessionId, combatantId);
    if (
      combatant.sourceKind !== 'monster-instance' &&
      combatant.sourceKind !== 'npc'
    ) {
      throw new BadRequestException(
        'Somente monstros e NPCs ameaça podem atacar',
      );
    }
    const input = parseAttackInput(body);
    const prepared =
      combatant.sourceKind === 'monster-instance'
        ? this.prepareMonsterAttack(combatant, input)
        : await this.prepareNpcAttack(combatant, input);
    return this.playSessionsService.appendFeedEntry({
      campaignId,
      sessionId,
      authorUserId: userId,
      characterId:
        combatant.sourceKind === 'npc' ? combatant.characterId : null,
      kind: 'dice-roll',
      visibility: 'gm-only',
      message: `Ataque: ${prepared.attackName}`,
      payload: { ...prepared.roll },
    });
  }

  private async buildCombatantInsert(
    userId: string,
    campaignId: string,
    sessionId: string,
    input: CreateCombatantInput,
  ): Promise<typeof encounterCombatants.$inferInsert> {
    if (input.sourceKind === 'monster-instance') {
      const monsterId = input.monsterId!;
      const [monster] = await this.db
        .select()
        .from(monsters)
        .where(and(eq(monsters.id, monsterId), isNull(monsters.deletedAt)))
        .limit(1);
      if (
        !monster ||
        (monster.scope !== 'system' &&
          monster.ownerUserId !== userId &&
          monster.campaignId !== campaignId)
      ) {
        throw new NotFoundException('Monstro não encontrado');
      }
      const snapshot = normalizeMonsterThreatData(monster.data);
      const existing = await this.db
        .select({ label: encounterCombatants.label })
        .from(encounterCombatants)
        .where(
          and(
            eq(encounterCombatants.sessionId, sessionId),
            eq(encounterCombatants.monsterId, monsterId),
            eq(encounterCombatants.sourceKind, 'monster-instance'),
          ),
        );
      const label =
        input.label !== undefined
          ? input.label
          : findNextMonsterLabel(existing.map((row) => row.label));
      return {
        sessionId,
        sourceKind: 'monster-instance',
        characterId: null,
        monsterId: monster.id,
        name: monster.name,
        label,
        monsterSnapshot: snapshot,
        currentHp: snapshot.hp.max,
        maxHp: snapshot.hp.max,
        conditions: '',
        initiative: input.initiative ?? null,
        initiativeAgility: snapshot.attributes.agility,
        isHpVisibleToPlayers: input.isHpVisibleToPlayers,
      };
    }
    const characterId = input.characterId!;
    const [row] = await this.db
      .select({
        character: characters,
        state: campaignCharacterStates,
      })
      .from(characters)
      .leftJoin(
        campaignCharacterStates,
        eq(campaignCharacterStates.characterId, characters.id),
      )
      .where(
        and(
          eq(characters.id, characterId),
          eq(characters.campaignId, campaignId),
          isNull(characters.deletedAt),
        ),
      )
      .limit(1);
    if (!row) {
      throw new NotFoundException('Personagem não encontrado');
    }
    const character = row.character;
    let maxHp: number;
    if (input.sourceKind === 'pc') {
      if (
        character.kind !== 'pc' ||
        character.campaignId !== campaignId ||
        character.status !== 'active'
      ) {
        throw new BadRequestException(
          'O personagem não é um Personagem de Campanha ativo desta campanha',
        );
      }
      maxHp = Math.max(1, character.maxHp ?? 1);
    } else {
      if (
        character.kind !== 'npc' ||
        character.npcMode !== 'threat' ||
        character.campaignId !== campaignId ||
        character.status !== 'active'
      ) {
        throw new BadRequestException(
          'O personagem não é um NPC ameaça ativo desta campanha',
        );
      }
      const [block] = await this.db
        .select({ hp: npcStatBlocks.hp })
        .from(npcStatBlocks)
        .where(eq(npcStatBlocks.characterId, characterId))
        .limit(1);
      maxHp = Math.max(1, block?.hp ?? 1);
    }
    const rawCurrentHp = row.state?.currentHp ?? maxHp;
    return {
      sessionId,
      sourceKind: input.sourceKind,
      characterId: character.id,
      monsterId: null,
      name: character.name,
      label: input.label ?? null,
      monsterSnapshot: null,
      currentHp: clamp(rawCurrentHp, 0, maxHp),
      maxHp,
      conditions: row.state?.conditions ?? '',
      initiative: input.initiative ?? null,
      initiativeAgility: character.agility,
      isHpVisibleToPlayers: input.isHpVisibleToPlayers,
    };
  }

  private async rollCombatantInitiative(
    combatant: EncounterCombatantRow,
  ): Promise<{
    total: number;
    initiativeAgility: number;
    isCritical: boolean;
  }> {
    if (combatant.sourceKind === 'monster-instance') {
      const snapshot = combatant.monsterSnapshot;
      const agility =
        snapshot?.attributes.agility ?? combatant.initiativeAgility ?? 0;
      const skill = snapshot?.skills.find(
        (entry) => entry.slug.toLowerCase() === 'iniciativa',
      );
      const flatModifier = clamp(
        skill?.bonus ?? 0,
        DICE_FORMULA_LIMITS.flatModifierMin,
        DICE_FORMULA_LIMITS.flatModifierMax,
      );
      const result = rollOrdemCheck({
        baseAttribute: clamp(agility, MIN_ORDEM_ATTRIBUTE, MAX_ORDEM_ATTRIBUTE),
        training: 'untrained',
        flatModifier,
      });
      return {
        total: result.total,
        initiativeAgility: agility,
        isCritical: result.isCritical,
      };
    }
    const characterId = combatant.characterId;
    let agility = combatant.initiativeAgility ?? 0;
    let training: 'untrained' | 'trained' | 'veteran' | 'expert' = 'untrained';
    if (characterId) {
      const [character] = await this.db
        .select({ agility: characters.agility })
        .from(characters)
        .where(
          and(eq(characters.id, characterId), isNull(characters.deletedAt)),
        )
        .limit(1);
      if (character) {
        agility = character.agility;
      }
      if (combatant.sourceKind === 'pc') {
        const [skill] = await this.db
          .select({ degree: characterSkills.degree })
          .from(characterSkills)
          .where(
            and(
              eq(characterSkills.characterId, characterId),
              eq(characterSkills.name, 'iniciativa'),
            ),
          )
          .limit(1);
        if (skill) {
          training =
            skill.degree === 'trained' ||
            skill.degree === 'veteran' ||
            skill.degree === 'expert'
              ? skill.degree
              : 'trained';
        }
      }
    }
    const result = rollOrdemCheck({
      baseAttribute: clamp(agility, MIN_ORDEM_ATTRIBUTE, MAX_ORDEM_ATTRIBUTE),
      training,
    });
    return {
      total: result.total,
      initiativeAgility: agility,
      isCritical: result.isCritical,
    };
  }

  private prepareMonsterAttack(
    combatant: EncounterCombatantRow,
    input: EncounterAttackInput,
  ): { attackName: string; roll: DiceRollPayload } {
    const snapshot = combatant.monsterSnapshot;
    if (!snapshot) {
      throw new ConflictException('Instantâneo do monstro indisponível');
    }
    const attack = snapshot.attacks.find(
      (entry) => entry.id === input.attackId,
    );
    if (!attack) {
      throw new NotFoundException('Ataque não encontrado');
    }
    const attributeValue = snapshot.attributes[attack.attackAttribute];
    const flatModifier = clamp(
      attack.attackBonus + input.flatModifier,
      DICE_FORMULA_LIMITS.flatModifierMin,
      DICE_FORMULA_LIMITS.flatModifierMax,
    );
    const test = rollOrdemCheck({
      baseAttribute: clamp(
        attributeValue,
        MIN_ORDEM_ATTRIBUTE,
        MAX_ORDEM_ATTRIBUTE,
      ),
      bonusDice: input.bonusDice,
      penaltyDice: input.penaltyDice,
      training: 'untrained',
      flatModifier,
      criticalRange: attack.criticalRange,
    });
    const isCritical = input.isCritical ?? test.isCritical;
    const damage = evaluateDiceFormula(
      attack.damageFormula,
      isCritical ? { criticalMultiplier: attack.criticalMultiplier } : {},
    );
    return {
      attackName: attack.name,
      roll: {
        mode: 'attribute',
        attribute: attack.attackAttribute,
        attributeValue,
        skillSlug: null,
        training: 'untrained',
        trainingBonus: test.trainingBonus,
        effectivePool: test.effectivePool,
        poolMode: test.mode,
        dice: test.dice,
        keptValue: test.keptValue,
        flatModifier: test.flatModifier,
        criticalRange: attack.criticalRange,
        criticalMultiplier: attack.criticalMultiplier,
        isCritical,
        formula: null,
        terms: [],
        total: test.total,
        damage: toDamagePayload(damage, isCritical, attack.damageType),
      },
    };
  }

  private async prepareNpcAttack(
    combatant: EncounterCombatantRow,
    input: EncounterAttackInput,
  ): Promise<{ attackName: string; roll: DiceRollPayload }> {
    if (!combatant.characterId) {
      throw new ConflictException('NPC sem personagem vinculado');
    }
    const [attack] = await this.db
      .select()
      .from(npcAttacks)
      .where(
        and(
          eq(npcAttacks.id, input.attackId),
          eq(npcAttacks.characterId, combatant.characterId),
        ),
      )
      .limit(1);
    if (!attack) {
      throw new NotFoundException('Ataque não encontrado');
    }
    const [character] = await this.db
      .select({ agility: characters.agility })
      .from(characters)
      .where(eq(characters.id, combatant.characterId))
      .limit(1);
    const agility = character?.agility ?? combatant.initiativeAgility ?? 0;
    const testText = attack.test?.trim() ?? '';
    let roll: DiceRollPayload;
    if (/[dD]/.test(testText)) {
      const formulaResult = evaluateDiceFormula(testText);
      const formulaCritical = formulaResult.terms.some(
        (term) =>
          term.sides === 20 &&
          term.dice.some((die) => die >= DEFAULT_CRITICAL_RANGE),
      );
      const isCritical = input.isCritical ?? formulaCritical;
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
        criticalRange: DEFAULT_CRITICAL_RANGE,
        criticalMultiplier: NPC_DEFAULT_CRITICAL_MULTIPLIER,
        isCritical,
        formula: formulaResult.formula,
        terms: formulaResult.terms,
        total: formulaResult.total,
      };
    } else {
      const numericTest = /^[+-]?\d+$/.test(testText) ? Number(testText) : 0;
      const modifier = clamp(
        numericTest + input.flatModifier,
        DICE_FORMULA_LIMITS.flatModifierMin,
        DICE_FORMULA_LIMITS.flatModifierMax,
      );
      const test = rollOrdemCheck({
        baseAttribute: clamp(agility, MIN_ORDEM_ATTRIBUTE, MAX_ORDEM_ATTRIBUTE),
        bonusDice: input.bonusDice,
        penaltyDice: input.penaltyDice,
        training: 'untrained',
        flatModifier: modifier,
        criticalRange: DEFAULT_CRITICAL_RANGE,
      });
      const isCritical = input.isCritical ?? test.isCritical;
      roll = {
        mode: 'attribute',
        attribute: 'agility',
        attributeValue: agility,
        skillSlug: null,
        training: 'untrained',
        trainingBonus: test.trainingBonus,
        effectivePool: test.effectivePool,
        poolMode: test.mode,
        dice: test.dice,
        keptValue: test.keptValue,
        flatModifier: test.flatModifier,
        criticalRange: DEFAULT_CRITICAL_RANGE,
        criticalMultiplier: NPC_DEFAULT_CRITICAL_MULTIPLIER,
        isCritical,
        formula: null,
        terms: [],
        total: test.total,
      };
    }
    const isCritical = roll.isCritical;
    const damageFormula = attack.damage?.trim();
    if (!damageFormula) {
      throw new BadRequestException('O ataque não possui fórmula de dano');
    }
    const damage = evaluateDiceFormula(
      damageFormula,
      isCritical ? { criticalMultiplier: NPC_DEFAULT_CRITICAL_MULTIPLIER } : {},
    );
    roll.damage = toDamagePayload(damage, isCritical, null);
    return { attackName: attack.name, roll };
  }

  private async buildEncounterDto(
    campaignId: string,
    encounter: SessionEncounterRow,
  ): Promise<EncounterDto> {
    const rows = await this.db
      .select()
      .from(encounterCombatants)
      .where(eq(encounterCombatants.sessionId, encounter.sessionId));
    const characterIds = [
      ...new Set(
        rows
          .map((row) => row.characterId)
          .filter((id): id is string => id !== null),
      ),
    ];
    const stateByCharacter = new Map<
      string,
      typeof campaignCharacterStates.$inferSelect
    >();
    const blockByCharacter = new Map<
      string,
      typeof npcStatBlocks.$inferSelect
    >();
    const attacksByCharacter = new Map<
      string,
      Array<typeof npcAttacks.$inferSelect>
    >();
    const abilitiesByCharacter = new Map<
      string,
      Array<typeof npcAbilities.$inferSelect>
    >();
    if (characterIds.length) {
      const states = await this.db
        .select()
        .from(campaignCharacterStates)
        .where(inArray(campaignCharacterStates.characterId, characterIds));
      for (const state of states) {
        stateByCharacter.set(state.characterId, state);
      }
      const blocks = await this.db
        .select()
        .from(npcStatBlocks)
        .where(inArray(npcStatBlocks.characterId, characterIds));
      for (const block of blocks) {
        blockByCharacter.set(block.characterId, block);
      }
      const attacks = await this.db
        .select()
        .from(npcAttacks)
        .where(inArray(npcAttacks.characterId, characterIds));
      for (const attack of attacks) {
        const list = attacksByCharacter.get(attack.characterId) ?? [];
        list.push(attack);
        attacksByCharacter.set(attack.characterId, list);
      }
      const abilities = await this.db
        .select()
        .from(npcAbilities)
        .where(inArray(npcAbilities.characterId, characterIds));
      for (const ability of abilities) {
        const list = abilitiesByCharacter.get(ability.characterId) ?? [];
        list.push(ability);
        abilitiesByCharacter.set(ability.characterId, list);
      }
    }
    const combatants = sortCombatants(
      rows.map((row) =>
        this.toCombatantDto(
          row,
          stateByCharacter,
          blockByCharacter,
          attacksByCharacter,
          abilitiesByCharacter,
        ),
      ),
    );
    return {
      sessionId: encounter.sessionId,
      campaignId,
      round: encounter.round,
      status: encounter.status,
      activeCombatantId: encounter.activeCombatantId ?? null,
      combatants,
      createdAt: encounter.createdAt,
      updatedAt: encounter.updatedAt,
    };
  }

  private toCombatantDto(
    row: EncounterCombatantRow,
    stateByCharacter: Map<string, typeof campaignCharacterStates.$inferSelect>,
    blockByCharacter: Map<string, typeof npcStatBlocks.$inferSelect>,
    attacksByCharacter: Map<string, Array<typeof npcAttacks.$inferSelect>>,
    abilitiesByCharacter: Map<string, Array<typeof npcAbilities.$inferSelect>>,
  ): EncounterCombatantDto {
    const base: EncounterCombatantDto = {
      id: row.id,
      sessionId: row.sessionId,
      sourceKind: row.sourceKind,
      characterId: row.characterId ?? null,
      monsterId: row.monsterId ?? null,
      name: row.name,
      label: row.label ?? null,
      currentHp: row.currentHp,
      maxHp: row.maxHp,
      conditions: row.conditions,
      initiative: row.initiative ?? null,
      initiativeAgility: row.initiativeAgility ?? null,
      isHpVisibleToPlayers: row.isHpVisibleToPlayers,
      insertionOrder: row.insertionOrder,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
    if (row.sourceKind === 'monster-instance') {
      const snapshot = row.monsterSnapshot;
      base.gmNotes = null;
      base.defense = snapshot?.defense ?? null;
      base.attacks = snapshot
        ? snapshot.attacks.map((attack) => ({
            id: attack.id,
            name: attack.name,
            attackAttribute: attack.attackAttribute,
            attackBonus: attack.attackBonus,
            damageFormula: attack.damageFormula,
            criticalRange: attack.criticalRange,
            criticalMultiplier: attack.criticalMultiplier,
            damageType: attack.damageType,
            notes: attack.notes,
          }))
        : [];
      base.abilities = snapshot
        ? snapshot.abilities.map((ability) => ({
            id: ability.id,
            name: ability.name,
            actionType: ability.actionType,
            description: ability.description,
          }))
        : [];
      base.fearEnigma = snapshot?.fearEnigma ?? null;
      base.resistances = snapshot?.resistances ?? null;
      base.vulnerabilities = snapshot?.vulnerabilities ?? null;
      base.presenceDisturbance = snapshot?.presenceDisturbance
        ? { ...snapshot.presenceDisturbance }
        : null;
      base.monsterSnapshot = snapshot;
      return base;
    }
    const characterId = row.characterId;
    if (!characterId) {
      return base;
    }
    const state = stateByCharacter.get(characterId);
    base.gmNotes = state?.gmNotes ?? null;
    if (row.sourceKind === 'npc') {
      const block = blockByCharacter.get(characterId);
      base.defense = block?.defense ?? null;
      base.attacks = (attacksByCharacter.get(characterId) ?? []).map(
        (attack) => ({
          id: attack.id,
          name: attack.name,
          test: attack.test ?? null,
          damage: attack.damage ?? null,
          range: attack.range ?? null,
          critical: attack.critical ?? null,
          effect: attack.effect ?? null,
        }),
      );
      base.abilities = (abilitiesByCharacter.get(characterId) ?? []).map(
        (ability) => ({
          id: ability.id,
          name: ability.name,
          actionType: normalizeNpcAbilityAction(ability.actionCost),
          description: ability.description,
        }),
      );
      base.fearEnigma = null;
      base.resistances = null;
      base.vulnerabilities = null;
      base.presenceDisturbance = null;
      base.monsterSnapshot = null;
    }
    return base;
  }

  private async requireCampaignAccess(
    userId: string,
    campaignId: string,
  ): Promise<CampaignAccess> {
    return this.playSessionsService.requireCampaignAccess(userId, campaignId);
  }

  private async requireGmAccess(
    userId: string,
    campaignId: string,
  ): Promise<CampaignAccess> {
    const access = await this.requireCampaignAccess(userId, campaignId);
    if (!access.isGm) {
      throw new ForbiddenException('Apenas o GM pode gerenciar encontros');
    }
    return access;
  }

  private async findEncounter(
    sessionId: string,
  ): Promise<SessionEncounterRow | null> {
    const [row] = await this.db
      .select()
      .from(sessionEncounters)
      .where(eq(sessionEncounters.sessionId, sessionId))
      .limit(1);
    return row ?? null;
  }

  private async requireEncounter(
    sessionId: string,
  ): Promise<SessionEncounterRow> {
    const encounter = await this.findEncounter(sessionId);
    if (!encounter) {
      throw new ConflictException('Não há encontro ativo nesta sessão');
    }
    return encounter;
  }

  private async requireCombatant(
    sessionId: string,
    combatantId: string,
  ): Promise<EncounterCombatantRow> {
    const [combatant] = await this.db
      .select()
      .from(encounterCombatants)
      .where(
        and(
          eq(encounterCombatants.id, combatantId),
          eq(encounterCombatants.sessionId, sessionId),
        ),
      )
      .limit(1);
    if (!combatant) {
      throw new NotFoundException('Combatente não encontrado');
    }
    return combatant;
  }

  private async touchEncounter(sessionId: string): Promise<void> {
    await this.db
      .update(sessionEncounters)
      .set({ updatedAt: new Date().toISOString() })
      .where(eq(sessionEncounters.sessionId, sessionId));
  }

  private async emitAndReturnEncounter(
    campaignId: string,
    sessionId: string,
  ): Promise<EncounterDto> {
    const encounter = await this.requireEncounter(sessionId);
    const dto = await this.buildEncounterDto(campaignId, encounter);
    this.realtime.emitEncounterUpdated(campaignId, dto);
    return dto;
  }
}
