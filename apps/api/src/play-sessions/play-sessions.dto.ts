import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  PlaySessionStatus,
  SessionFeedEntryKind,
  SessionFeedEntryVisibility,
} from '../database/schema';
import type { OrdemAttribute, TrainingDegree } from './ordem-dice-engine';

export type RollMode = 'formula' | 'attribute' | 'skill';

export interface FormulaTermPayload {
  sign: 1 | -1;
  expression: string;
  dice: number[];
  sides: number | null;
  subtotal: number;
}

export interface CheckDiePayload {
  value: number;
  kept: boolean;
}

export interface AttackDamageRollPayload {
  formula: string;
  terms: FormulaTermPayload[];
  total: number;
  criticalMultiplier: number;
  isCritical: boolean;
  damageType: string | null;
}

export type DiceRollPayload = {
  mode: RollMode;
  attribute: OrdemAttribute | null;
  attributeValue: number | null;
  skillSlug: string | null;
  training: TrainingDegree | null;
  trainingBonus: number | null;
  effectivePool: number | null;
  poolMode: 'highest' | 'lowest' | null;
  dice: CheckDiePayload[];
  keptValue: number | null;
  flatModifier: number;
  criticalRange: number;
  criticalMultiplier: number;
  isCritical: boolean;
  formula: string | null;
  terms: FormulaTermPayload[];
  total: number;
  damage?: AttackDamageRollPayload | null;
};

export class FormulaTermDto implements FormulaTermPayload {
  @ApiProperty({ enum: [1, -1] })
  sign!: 1 | -1;

  @ApiProperty()
  expression!: string;

  @ApiProperty({ type: [Number] })
  dice!: number[];

  @ApiProperty({ nullable: true })
  sides!: number | null;

  @ApiProperty()
  subtotal!: number;
}

export class CheckDieDto implements CheckDiePayload {
  @ApiProperty()
  value!: number;

  @ApiProperty()
  kept!: boolean;
}

export class AttackDamageRollDto implements AttackDamageRollPayload {
  @ApiProperty()
  formula!: string;

  @ApiProperty({ type: [FormulaTermDto] })
  terms!: FormulaTermDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  criticalMultiplier!: number;

  @ApiProperty()
  isCritical!: boolean;

  @ApiProperty({ nullable: true })
  damageType!: string | null;
}

export class DiceRollResultDto implements DiceRollPayload {
  @ApiProperty({ enum: ['formula', 'attribute', 'skill'] })
  mode!: RollMode;

  @ApiProperty({
    nullable: true,
    enum: ['agility', 'strength', 'intellect', 'presence', 'vigor'],
  })
  attribute!: OrdemAttribute | null;

  @ApiProperty({ nullable: true })
  attributeValue!: number | null;

  @ApiProperty({ nullable: true })
  skillSlug!: string | null;

  @ApiProperty({
    nullable: true,
    enum: ['untrained', 'trained', 'veteran', 'expert'],
  })
  training!: TrainingDegree | null;

  @ApiProperty({ nullable: true })
  trainingBonus!: number | null;

  @ApiProperty({ nullable: true })
  effectivePool!: number | null;

  @ApiProperty({ nullable: true, enum: ['highest', 'lowest'] })
  poolMode!: 'highest' | 'lowest' | null;

  @ApiProperty({ type: [CheckDieDto] })
  dice!: CheckDieDto[];

  @ApiProperty({ nullable: true })
  keptValue!: number | null;

  @ApiProperty()
  flatModifier!: number;

  @ApiProperty()
  criticalRange!: number;

  @ApiProperty()
  criticalMultiplier!: number;

  @ApiProperty()
  isCritical!: boolean;

  @ApiProperty({ nullable: true })
  formula!: string | null;

  @ApiProperty({ type: [FormulaTermDto] })
  terms!: FormulaTermDto[];

  @ApiProperty()
  total!: number;

  @ApiPropertyOptional({ type: () => AttackDamageRollDto, nullable: true })
  damage?: AttackDamageRollDto | null;
}

export class PlaySessionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  campaignId!: string;

  @ApiProperty({ nullable: true })
  title!: string | null;

  @ApiProperty({ enum: ['active', 'ended'] })
  status!: PlaySessionStatus;

  @ApiProperty({ format: 'uuid' })
  startedByUserId!: string;

  @ApiProperty({ format: 'uuid', nullable: true })
  endedByUserId!: string | null;

  @ApiProperty()
  startedAt!: string;

  @ApiProperty({ nullable: true })
  endedAt!: string | null;
}

export class PlaySessionListDto {
  @ApiProperty({ type: [PlaySessionDto] })
  items!: PlaySessionDto[];

  @ApiProperty({ format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

export class SessionFeedEntryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  sessionId!: string;

  @ApiProperty({ format: 'uuid' })
  campaignId!: string;

  @ApiProperty({ type: 'integer' })
  sequence!: number;

  @ApiProperty({
    enum: ['chat', 'dice-roll', 'clue-event', 'combat-event'],
  })
  kind!: SessionFeedEntryKind;

  @ApiProperty({ enum: ['table', 'gm-only'] })
  visibility!: SessionFeedEntryVisibility;

  @ApiProperty({ format: 'uuid' })
  authorUserId!: string;

  @ApiProperty()
  authorName!: string;

  @ApiProperty({ format: 'uuid', nullable: true })
  characterId!: string | null;

  @ApiProperty({ nullable: true })
  characterName!: string | null;

  @ApiProperty({ nullable: true })
  message!: string | null;

  @ApiProperty({ type: DiceRollResultDto, nullable: true })
  roll!: DiceRollResultDto | null;

  @ApiProperty()
  createdAt!: string;
}

export class SessionFeedPageDto {
  @ApiProperty({ type: [SessionFeedEntryDto] })
  items!: SessionFeedEntryDto[];

  @ApiProperty({ type: 'integer', nullable: true })
  nextBeforeSequence!: number | null;
}

export class CreatePlaySessionDto {
  @ApiPropertyOptional({ maxLength: 120, nullable: true })
  title?: string | null;
}

export class SendChatMessageDto {
  @ApiProperty({ minLength: 1, maxLength: 2000 })
  message!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  characterId?: string;

  @ApiPropertyOptional({ enum: ['table', 'gm-only'], default: 'table' })
  visibility?: SessionFeedEntryVisibility;
}

export class RollDiceRequestDto {
  @ApiProperty({ enum: ['formula', 'attribute', 'skill'] })
  mode!: RollMode;

  @ApiPropertyOptional({ maxLength: 60 })
  formula?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  characterId?: string;

  @ApiPropertyOptional({
    enum: ['agility', 'strength', 'intellect', 'presence', 'vigor'],
  })
  attribute?: OrdemAttribute;

  @ApiPropertyOptional()
  skillSlug?: string;

  @ApiPropertyOptional({
    enum: ['agility', 'strength', 'intellect', 'presence', 'vigor'],
  })
  attributeOverride?: OrdemAttribute;

  @ApiPropertyOptional({ enum: ['table', 'gm-only'], default: 'table' })
  visibility?: SessionFeedEntryVisibility;

  @ApiPropertyOptional({ minimum: 0, maximum: 10, default: 0 })
  bonusDice?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 10, default: 0 })
  penaltyDice?: number;

  @ApiPropertyOptional({ minimum: -100, maximum: 100, default: 0 })
  flatModifier?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 20, default: 20 })
  criticalRange?: number;

  @ApiPropertyOptional({ minimum: 2, maximum: 6 })
  criticalMultiplier?: number;

  @ApiPropertyOptional({ maxLength: 120 })
  label?: string;
}
