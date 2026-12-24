import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  EncounterCombatantSourceKind,
  SessionEncounterStatus,
  SessionFeedEntryVisibility,
} from '../database/schema';
import type {
  MonsterAbility,
  MonsterAttack,
  MonsterAttribute,
  MonsterElement,
  MonsterPresenceDisturbance,
  MonsterSize,
  MonsterSkill,
} from '../monsters/monster-threat-data';

export interface EncounterMonsterSnapshot {
  vd: number;
  element: MonsterElement;
  creatureType: string;
  size: MonsterSize;
  defense: number;
  hp: { max: number; bloodied: number };
  presenceDisturbance: MonsterPresenceDisturbance | null;
  senses: string;
  movement: string;
  resistances: string;
  vulnerabilities: string;
  attributes: {
    agility: number;
    strength: number;
    intellect: number;
    presence: number;
    vigor: number;
  };
  skills: MonsterSkill[];
  attacks: MonsterAttack[];
  abilities: MonsterAbility[];
  fearEnigma: string | null;
}

export type EncounterCombatantAttack =
  | {
      id: string;
      name: string;
      attackAttribute: MonsterAttribute;
      attackBonus: number;
      damageFormula: string;
      criticalRange: number;
      criticalMultiplier: number;
      damageType: string;
      notes: string;
    }
  | {
      id: string;
      name: string;
      test: string | null;
      damage: string | null;
      range: string | null;
      critical: string | null;
      effect: string | null;
    };

export class EncounterMonsterHpDto {
  @ApiProperty()
  max!: number;

  @ApiProperty()
  bloodied!: number;
}

export class EncounterPresenceDisturbanceDto {
  @ApiProperty()
  dt!: number;

  @ApiProperty()
  damageFormula!: string;

  @ApiProperty({ nullable: true })
  immunityNex!: number | null;
}

export class EncounterSkillDto {
  @ApiProperty()
  slug!: string;

  @ApiProperty()
  bonus!: number;
}

export class EncounterMonsterAttackDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({
    enum: ['agility', 'strength', 'intellect', 'presence', 'vigor'],
  })
  attackAttribute!: MonsterAttribute;

  @ApiProperty()
  attackBonus!: number;

  @ApiProperty()
  damageFormula!: string;

  @ApiProperty()
  criticalRange!: number;

  @ApiProperty()
  criticalMultiplier!: number;

  @ApiProperty()
  damageType!: string;

  @ApiProperty()
  notes!: string;
}

export class EncounterAbilityDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({
    enum: ['passive', 'free', 'standard', 'movement', 'reaction', 'full'],
  })
  actionType!: MonsterAbility['actionType'];

  @ApiProperty()
  description!: string;
}

export class EncounterAttributesDto {
  @ApiProperty()
  agility!: number;

  @ApiProperty()
  strength!: number;

  @ApiProperty()
  intellect!: number;

  @ApiProperty()
  presence!: number;

  @ApiProperty()
  vigor!: number;
}

export class EncounterMonsterSnapshotDto {
  @ApiProperty()
  vd!: number;

  @ApiProperty({
    enum: ['blood', 'death', 'knowledge', 'energy', 'fear', 'mundane'],
  })
  element!: MonsterElement;

  @ApiProperty()
  creatureType!: string;

  @ApiProperty({
    enum: ['tiny', 'small', 'medium', 'large', 'huge', 'colossal'],
  })
  size!: MonsterSize;

  @ApiProperty()
  defense!: number;

  @ApiProperty({ type: EncounterMonsterHpDto })
  hp!: EncounterMonsterHpDto;

  @ApiProperty({ type: EncounterPresenceDisturbanceDto, nullable: true })
  presenceDisturbance!: EncounterPresenceDisturbanceDto | null;

  @ApiProperty()
  senses!: string;

  @ApiProperty()
  movement!: string;

  @ApiProperty()
  resistances!: string;

  @ApiProperty()
  vulnerabilities!: string;

  @ApiProperty({ type: EncounterAttributesDto })
  attributes!: EncounterAttributesDto;

  @ApiProperty({ type: [EncounterSkillDto] })
  skills!: EncounterSkillDto[];

  @ApiProperty({ type: [EncounterMonsterAttackDto] })
  attacks!: EncounterMonsterAttackDto[];

  @ApiProperty({ type: [EncounterAbilityDto] })
  abilities!: EncounterAbilityDto[];

  @ApiProperty({ nullable: true })
  fearEnigma!: string | null;
}

export class EncounterCombatantAttackDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({
    nullable: true,
    enum: ['agility', 'strength', 'intellect', 'presence', 'vigor'],
  })
  attackAttribute?: MonsterAttribute | null;

  @ApiPropertyOptional({ nullable: true })
  attackBonus?: number | null;

  @ApiPropertyOptional({ nullable: true })
  damageFormula?: string | null;

  @ApiPropertyOptional({ nullable: true })
  criticalRange?: number | null;

  @ApiPropertyOptional({ nullable: true })
  criticalMultiplier?: number | null;

  @ApiPropertyOptional({ nullable: true })
  damageType?: string | null;

  @ApiPropertyOptional({ nullable: true })
  notes?: string | null;

  @ApiPropertyOptional({ nullable: true })
  test?: string | null;

  @ApiPropertyOptional({ nullable: true })
  damage?: string | null;

  @ApiPropertyOptional({ nullable: true })
  range?: string | null;

  @ApiPropertyOptional({ nullable: true })
  critical?: string | null;

  @ApiPropertyOptional({ nullable: true })
  effect?: string | null;
}

export class EncounterCombatantDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  sessionId!: string;

  @ApiProperty({ enum: ['pc', 'npc', 'monster-instance'] })
  sourceKind!: EncounterCombatantSourceKind;

  @ApiProperty({ format: 'uuid', nullable: true })
  characterId!: string | null;

  @ApiProperty({ format: 'uuid', nullable: true })
  monsterId!: string | null;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true })
  label!: string | null;

  @ApiProperty({ nullable: true })
  currentHp!: number | null;

  @ApiProperty({ nullable: true })
  maxHp!: number | null;

  @ApiProperty()
  conditions!: string;

  @ApiProperty({ nullable: true })
  initiative!: number | null;

  @ApiProperty({ nullable: true })
  initiativeAgility!: number | null;

  @ApiProperty()
  isHpVisibleToPlayers!: boolean;

  @ApiProperty()
  insertionOrder!: number;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiPropertyOptional({ nullable: true })
  gmNotes?: string | null;

  @ApiPropertyOptional({ nullable: true })
  defense?: number | null;

  @ApiPropertyOptional({ type: [EncounterCombatantAttackDto] })
  attacks?: EncounterCombatantAttackDto[];

  @ApiPropertyOptional({ type: [EncounterAbilityDto] })
  abilities?: EncounterAbilityDto[];

  @ApiPropertyOptional({ nullable: true })
  fearEnigma?: string | null;

  @ApiPropertyOptional({ nullable: true })
  resistances?: string | null;

  @ApiPropertyOptional({ nullable: true })
  vulnerabilities?: string | null;

  @ApiPropertyOptional({
    type: EncounterPresenceDisturbanceDto,
    nullable: true,
  })
  presenceDisturbance?: EncounterPresenceDisturbanceDto | null;

  @ApiPropertyOptional({
    type: EncounterMonsterSnapshotDto,
    nullable: true,
  })
  monsterSnapshot?: EncounterMonsterSnapshotDto | null;
}

export class EncounterDto {
  @ApiProperty({ format: 'uuid' })
  sessionId!: string;

  @ApiProperty({ format: 'uuid' })
  campaignId!: string;

  @ApiProperty()
  round!: number;

  @ApiProperty({ enum: ['active', 'ended'] })
  status!: SessionEncounterStatus;

  @ApiProperty({ format: 'uuid', nullable: true })
  activeCombatantId!: string | null;

  @ApiProperty({ type: [EncounterCombatantDto] })
  combatants!: EncounterCombatantDto[];

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class CreateEncounterCombatantDto {
  @ApiProperty({ enum: ['pc', 'npc', 'monster-instance'] })
  sourceKind!: EncounterCombatantSourceKind;

  @ApiPropertyOptional({ format: 'uuid' })
  characterId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  monsterId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  sourceId?: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 120 })
  label?: string | null;

  @ApiPropertyOptional({ minimum: -1000, maximum: 1000 })
  initiative?: number;

  @ApiPropertyOptional({ default: false })
  isHpVisibleToPlayers?: boolean;
}

export class UpdateEncounterCombatantDto {
  @ApiPropertyOptional({ nullable: true, maxLength: 120 })
  label?: string | null;

  @ApiPropertyOptional({ nullable: true, minimum: -1000, maximum: 1000 })
  initiative?: number | null;

  @ApiPropertyOptional({ minimum: 0 })
  currentHp?: number;

  @ApiPropertyOptional({ maxLength: 2000 })
  conditions?: string;

  @ApiPropertyOptional()
  isHpVisibleToPlayers?: boolean;
}

export class RollInitiativeDto {
  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  combatantIds?: string[];
}

export class AdvanceEncounterTurnDto {
  @ApiProperty({ enum: ['next', 'previous'] })
  direction!: 'next' | 'previous';
}

export class EncounterAttackRequestDto {
  @ApiProperty({ maxLength: 64 })
  attackId!: string;

  @ApiPropertyOptional({ enum: ['table', 'gm-only'], default: 'table' })
  visibility?: SessionFeedEntryVisibility;

  @ApiPropertyOptional({ minimum: 0, maximum: 10, default: 0 })
  bonusDice?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 10, default: 0 })
  penaltyDice?: number;

  @ApiPropertyOptional({ minimum: -100, maximum: 100, default: 0 })
  flatModifier?: number;

  @ApiPropertyOptional()
  isCritical?: boolean;
}

export function toPlayerEncounterDto(encounter: EncounterDto): EncounterDto {
  return {
    sessionId: encounter.sessionId,
    campaignId: encounter.campaignId,
    round: encounter.round,
    status: encounter.status,
    activeCombatantId: encounter.activeCombatantId,
    combatants: encounter.combatants.map(toPlayerCombatantDto),
    createdAt: encounter.createdAt,
    updatedAt: encounter.updatedAt,
  };
}

function toPlayerCombatantDto(
  combatant: EncounterCombatantDto,
): EncounterCombatantDto {
  const hideHp = !combatant.isHpVisibleToPlayers;
  return {
    id: combatant.id,
    sessionId: combatant.sessionId,
    sourceKind: combatant.sourceKind,
    characterId: combatant.characterId,
    monsterId: combatant.monsterId,
    name: combatant.name,
    label: combatant.label,
    currentHp: hideHp ? null : combatant.currentHp,
    maxHp: hideHp ? null : combatant.maxHp,
    conditions: combatant.conditions,
    initiative: combatant.initiative,
    initiativeAgility: combatant.initiativeAgility,
    isHpVisibleToPlayers: combatant.isHpVisibleToPlayers,
    insertionOrder: combatant.insertionOrder,
    createdAt: combatant.createdAt,
    updatedAt: combatant.updatedAt,
  };
}
