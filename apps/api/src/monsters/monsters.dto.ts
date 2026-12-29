import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { EntityScope } from '../database/schema';
import {
  MONSTER_ACTION_TYPES,
  MONSTER_ATTRIBUTES,
  MONSTER_ELEMENTS,
  MONSTER_LIMITS,
  MONSTER_SIZES,
  type MonsterAbility,
  type MonsterActionType,
  type MonsterAttack,
  type MonsterAttribute,
  type MonsterAttributes,
  type MonsterElement,
  type MonsterHp,
  type MonsterPresenceDisturbance,
  type MonsterSize,
  type MonsterSkill,
  type MonsterThreatData,
} from './monster-threat-data';

export class MonsterHpDto implements MonsterHp {
  @ApiProperty({
    minimum: MONSTER_LIMITS.hpMaxMin,
    maximum: MONSTER_LIMITS.hpMaxMax,
  })
  max!: number;

  @ApiProperty({ minimum: 0, maximum: MONSTER_LIMITS.hpMaxMax })
  bloodied!: number;
}

export class MonsterPresenceDisturbanceDto implements MonsterPresenceDisturbance {
  @ApiProperty({ minimum: MONSTER_LIMITS.dtMin, maximum: MONSTER_LIMITS.dtMax })
  dt!: number;

  @ApiProperty({
    minLength: 1,
    maxLength: MONSTER_LIMITS.diceFormulaMaxLength,
    example: '2d8+4',
  })
  damageFormula!: string;

  @ApiProperty({
    nullable: true,
    minimum: MONSTER_LIMITS.immunityNexMin,
    maximum: MONSTER_LIMITS.immunityNexMax,
  })
  immunityNex!: number | null;
}

export class MonsterAttributesDto implements MonsterAttributes {
  @ApiProperty({
    minimum: MONSTER_LIMITS.attributeMin,
    maximum: MONSTER_LIMITS.attributeMax,
  })
  agility!: number;

  @ApiProperty({
    minimum: MONSTER_LIMITS.attributeMin,
    maximum: MONSTER_LIMITS.attributeMax,
  })
  strength!: number;

  @ApiProperty({
    minimum: MONSTER_LIMITS.attributeMin,
    maximum: MONSTER_LIMITS.attributeMax,
  })
  intellect!: number;

  @ApiProperty({
    minimum: MONSTER_LIMITS.attributeMin,
    maximum: MONSTER_LIMITS.attributeMax,
  })
  presence!: number;

  @ApiProperty({
    minimum: MONSTER_LIMITS.attributeMin,
    maximum: MONSTER_LIMITS.attributeMax,
  })
  vigor!: number;
}

export class MonsterSkillDto implements MonsterSkill {
  @ApiProperty({
    minLength: MONSTER_LIMITS.skillSlugMin,
    maxLength: MONSTER_LIMITS.skillSlugMax,
  })
  slug!: string;

  @ApiProperty({
    minimum: MONSTER_LIMITS.bonusMin,
    maximum: MONSTER_LIMITS.bonusMax,
  })
  bonus!: number;
}

export class MonsterAttackDto implements MonsterAttack {
  @ApiProperty({
    minLength: MONSTER_LIMITS.entryIdMin,
    maxLength: MONSTER_LIMITS.entryIdMax,
  })
  id!: string;

  @ApiProperty({
    minLength: MONSTER_LIMITS.entryNameMin,
    maxLength: MONSTER_LIMITS.entryNameMax,
  })
  name!: string;

  @ApiProperty({ enum: MONSTER_ATTRIBUTES })
  attackAttribute!: MonsterAttribute;

  @ApiProperty({
    minimum: MONSTER_LIMITS.bonusMin,
    maximum: MONSTER_LIMITS.bonusMax,
  })
  attackBonus!: number;

  @ApiProperty({
    minLength: 1,
    maxLength: MONSTER_LIMITS.diceFormulaMaxLength,
    example: '2d6+5',
  })
  damageFormula!: string;

  @ApiProperty({
    minimum: MONSTER_LIMITS.criticalRangeMin,
    maximum: MONSTER_LIMITS.criticalRangeMax,
  })
  criticalRange!: number;

  @ApiProperty({
    minimum: MONSTER_LIMITS.criticalMultiplierMin,
    maximum: MONSTER_LIMITS.criticalMultiplierMax,
  })
  criticalMultiplier!: number;

  @ApiProperty({
    minLength: MONSTER_LIMITS.damageTypeMin,
    maxLength: MONSTER_LIMITS.damageTypeMax,
  })
  damageType!: string;

  @ApiProperty({ maxLength: MONSTER_LIMITS.notesMax })
  notes!: string;
}

export class MonsterAbilityDto implements MonsterAbility {
  @ApiProperty({
    minLength: MONSTER_LIMITS.entryIdMin,
    maxLength: MONSTER_LIMITS.entryIdMax,
  })
  id!: string;

  @ApiProperty({
    minLength: MONSTER_LIMITS.entryNameMin,
    maxLength: MONSTER_LIMITS.entryNameMax,
  })
  name!: string;

  @ApiProperty({ enum: MONSTER_ACTION_TYPES })
  actionType!: MonsterActionType;

  @ApiProperty({ minLength: 1, maxLength: MONSTER_LIMITS.descriptionMax })
  description!: string;
}

export class MonsterThreatDataDto implements MonsterThreatData {
  @ApiProperty({ minimum: MONSTER_LIMITS.vdMin, maximum: MONSTER_LIMITS.vdMax })
  vd!: number;

  @ApiProperty({ enum: MONSTER_ELEMENTS })
  element!: MonsterElement;

  @ApiPropertyOptional({ enum: MONSTER_ELEMENTS, isArray: true })
  secondaryElements!: MonsterElement[];

  @ApiProperty({
    minLength: MONSTER_LIMITS.creatureTypeMin,
    maxLength: MONSTER_LIMITS.creatureTypeMax,
  })
  creatureType!: string;

  @ApiProperty({ enum: MONSTER_SIZES })
  size!: MonsterSize;

  @ApiProperty({
    minimum: MONSTER_LIMITS.defenseMin,
    maximum: MONSTER_LIMITS.defenseMax,
  })
  defense!: number;

  @ApiProperty({ type: MonsterHpDto })
  hp!: MonsterHpDto;

  @ApiProperty({ type: MonsterPresenceDisturbanceDto, nullable: true })
  presenceDisturbance!: MonsterPresenceDisturbanceDto | null;

  @ApiProperty({ maxLength: MONSTER_LIMITS.shortTextMax })
  senses!: string;

  @ApiProperty({
    minLength: MONSTER_LIMITS.movementMin,
    maxLength: MONSTER_LIMITS.movementMax,
  })
  movement!: string;

  @ApiProperty({ maxLength: MONSTER_LIMITS.shortTextMax })
  resistances!: string;

  @ApiProperty({ maxLength: MONSTER_LIMITS.shortTextMax })
  vulnerabilities!: string;

  @ApiProperty({ type: MonsterAttributesDto })
  attributes!: MonsterAttributesDto;

  @ApiProperty({ type: [MonsterSkillDto], maxItems: MONSTER_LIMITS.skillsMax })
  skills!: MonsterSkillDto[];

  @ApiProperty({
    type: [MonsterAttackDto],
    maxItems: MONSTER_LIMITS.attacksMax,
  })
  attacks!: MonsterAttackDto[];

  @ApiProperty({
    type: [MonsterAbilityDto],
    maxItems: MONSTER_LIMITS.abilitiesMax,
  })
  abilities!: MonsterAbilityDto[];

  @ApiProperty({ nullable: true, maxLength: MONSTER_LIMITS.fearEnigmaMax })
  fearEnigma!: string | null;
}

export class CreateMonsterDto {
  @ApiPropertyOptional({ enum: ['user', 'campaign'], default: 'user' })
  scope?: EntityScope;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  campaignId?: string | null;

  @ApiProperty({ minLength: 1, maxLength: MONSTER_LIMITS.entryNameMax })
  name!: string;

  @ApiPropertyOptional({
    nullable: true,
    maxLength: MONSTER_LIMITS.descriptionMax,
  })
  description?: string | null;

  @ApiPropertyOptional({ type: MonsterThreatDataDto })
  data?: MonsterThreatDataDto;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  imageAssetId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  sourceMonsterId?: string | null;
}

export class UpdateMonsterDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: MONSTER_LIMITS.entryNameMax })
  name?: string;

  @ApiPropertyOptional({
    nullable: true,
    maxLength: MONSTER_LIMITS.descriptionMax,
  })
  description?: string | null;

  @ApiPropertyOptional({ type: MonsterThreatDataDto })
  data?: MonsterThreatDataDto;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  imageAssetId?: string | null;
}

export class CloneMonsterDto {
  @ApiPropertyOptional({ enum: ['user', 'campaign'], default: 'user' })
  scope?: EntityScope;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  campaignId?: string | null;

  @ApiPropertyOptional({ minLength: 1, maxLength: MONSTER_LIMITS.entryNameMax })
  name?: string;
}

export class MonsterResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', nullable: true })
  ownerUserId!: string | null;

  @ApiProperty({ format: 'uuid', nullable: true })
  campaignId!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  sourceMonsterId!: string | null;

  @ApiProperty({ enum: ['system', 'user', 'campaign'] })
  scope!: EntityScope;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty({ type: MonsterThreatDataDto })
  data!: MonsterThreatDataDto;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  imageAssetId!: string | null;

  @ApiProperty()
  locked!: boolean;

  @ApiPropertyOptional({ nullable: true })
  deletedAt!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}
