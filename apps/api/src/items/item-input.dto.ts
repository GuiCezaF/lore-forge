import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { EntityScope, ItemKind } from '../database/schema';
import {
  ITEM_CATEGORIES,
  ITEM_ELEMENTS,
  ITEM_EQUIPMENT_TYPES,
  ITEM_LIMITS,
  ITEM_SCHEMA_VERSION,
  type ItemCategory,
  type ItemEffectEntry,
  type ItemElement,
  type ItemEquipmentData,
  type ItemEquipmentType,
  type ItemModificationStats,
  type ItemParanormalStats,
  type ItemProtectionStats,
  type ItemWeaponStats,
} from './item-equipment-data';

export class ItemWeaponStatsDto implements ItemWeaponStats {
  @ApiProperty({ minLength: 1, maxLength: ITEM_LIMITS.weaponProficiencyMax })
  proficiency!: string;

  @ApiProperty({ minLength: 1, maxLength: ITEM_LIMITS.weaponGripMax })
  grip!: string;

  @ApiProperty({ minLength: 1, maxLength: ITEM_LIMITS.weaponRangeMax })
  range!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: ITEM_LIMITS.diceFormulaMaxLength,
    example: '1d8+2',
  })
  damageFormula!: string;

  @ApiProperty({ minLength: 1, maxLength: ITEM_LIMITS.weaponDamageTypeMax })
  damageType!: string;

  @ApiProperty({
    minimum: ITEM_LIMITS.criticalThresholdMin,
    maximum: ITEM_LIMITS.criticalThresholdMax,
  })
  criticalThreshold!: number;

  @ApiProperty({
    minimum: ITEM_LIMITS.criticalMultiplierMin,
    maximum: ITEM_LIMITS.criticalMultiplierMax,
  })
  criticalMultiplier!: number;

  @ApiPropertyOptional({
    minLength: 1,
    maxLength: ITEM_LIMITS.diceFormulaMaxLength,
    example: '1d6',
  })
  secondaryDamageFormula?: string;

  @ApiPropertyOptional({
    type: [String],
    maxItems: ITEM_LIMITS.weaponPropertiesMax,
  })
  properties?: string[];
}

export class ItemProtectionStatsDto implements ItemProtectionStats {
  @ApiProperty({
    minimum: ITEM_LIMITS.defenseBonusMin,
    maximum: ITEM_LIMITS.defenseBonusMax,
  })
  defenseBonus!: number;

  @ApiProperty({
    minimum: ITEM_LIMITS.penaltyMin,
    maximum: ITEM_LIMITS.penaltyMax,
  })
  penalty!: number;

  @ApiProperty({ maxLength: ITEM_LIMITS.protectionNotesMax })
  notes!: string;
}

export class ItemParanormalStatsDto implements ItemParanormalStats {
  @ApiProperty({ enum: ITEM_ELEMENTS })
  element!: ItemElement;

  @ApiProperty({
    minimum: ITEM_LIMITS.costPeMin,
    maximum: ITEM_LIMITS.costPeMax,
  })
  costPe!: number;

  @ApiProperty({ maxLength: ITEM_LIMITS.activationMax })
  activation!: string;

  @ApiProperty({ maxLength: ITEM_LIMITS.sideEffectMax })
  sideEffect!: string;
}

export class ItemEffectEntryDto implements ItemEffectEntry {
  @ApiProperty({ minLength: 1, maxLength: ITEM_LIMITS.effectNameMax })
  name!: string;

  @ApiProperty({ minLength: 1, maxLength: ITEM_LIMITS.effectSummaryMax })
  summary!: string;
}

export class ItemModificationStatsDto implements ItemModificationStats {
  @ApiProperty({
    type: [String],
    maxItems: ITEM_LIMITS.modificationTargetTypesMax,
  })
  targetTypes!: string[];

  @ApiProperty({
    minimum: ITEM_LIMITS.modificationCategoryDeltaMin,
    maximum: ITEM_LIMITS.modificationCategoryDeltaMax,
  })
  categoryDelta!: number;

  @ApiPropertyOptional({ enum: ITEM_ELEMENTS })
  element?: ItemElement;

  @ApiProperty({
    type: [String],
    maxItems: ITEM_LIMITS.modificationPrerequisitesMax,
  })
  prerequisites!: string[];
}

export class ItemEquipmentDataDto implements ItemEquipmentData {
  @ApiProperty({ enum: [ITEM_SCHEMA_VERSION], example: ITEM_SCHEMA_VERSION })
  schemaVersion!: 1;

  @ApiProperty({ enum: ITEM_EQUIPMENT_TYPES })
  equipmentType!: ItemEquipmentType;

  @ApiProperty({
    enum: ITEM_CATEGORIES,
    minimum: ITEM_LIMITS.categoryMin,
    maximum: ITEM_LIMITS.categoryMax,
  })
  category!: ItemCategory;

  @ApiPropertyOptional({ type: ItemWeaponStatsDto })
  weapon?: ItemWeaponStatsDto;

  @ApiPropertyOptional({ type: ItemProtectionStatsDto })
  protection?: ItemProtectionStatsDto;

  @ApiPropertyOptional({ type: ItemParanormalStatsDto })
  paranormal?: ItemParanormalStatsDto;

  @ApiPropertyOptional({ type: ItemModificationStatsDto })
  modification?: ItemModificationStatsDto;

  @ApiProperty({
    type: [ItemEffectEntryDto],
    maxItems: ITEM_LIMITS.effectsMax,
  })
  effects!: ItemEffectEntryDto[];

  @ApiProperty({ maxLength: ITEM_LIMITS.notesMax })
  notes!: string;
}

export class CreateItemDto {
  @ApiProperty({ minLength: 1, maxLength: 200 })
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  description?: string | null;

  @ApiPropertyOptional({ type: ItemEquipmentDataDto })
  data?: ItemEquipmentDataDto;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  imageAssetId?: string | null;

  @ApiPropertyOptional({ enum: ['user', 'campaign'], default: 'user' })
  scope?: EntityScope;

  @ApiPropertyOptional({ enum: ['item', 'document'], default: 'item' })
  kind?: ItemKind;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  campaignId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  sourceItemId?: string | null;

  @ApiPropertyOptional({
    minimum: 0,
    maximum: 9999,
    default: 0,
  })
  space?: number;
}

export class UpdateItemDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 200 })
  name?: string;

  @ApiPropertyOptional({ nullable: true })
  description?: string | null;

  @ApiPropertyOptional({ type: ItemEquipmentDataDto })
  data?: ItemEquipmentDataDto;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  imageAssetId?: string | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 9999 })
  space?: number;
}

export class CloneItemDto {
  @ApiPropertyOptional({ enum: ['user', 'campaign'], default: 'user' })
  scope?: 'user' | 'campaign';

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  campaignId?: string | null;

  @ApiPropertyOptional({ minLength: 1, maxLength: 200 })
  name?: string;
}

export class ItemResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', nullable: true })
  ownerUserId!: string | null;

  @ApiProperty({ format: 'uuid', nullable: true })
  campaignId!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  sourceItemId!: string | null;

  @ApiProperty({ enum: ['system', 'user', 'campaign'] })
  scope!: EntityScope;

  @ApiProperty({ enum: ['item', 'document'] })
  kind!: ItemKind;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty({ minimum: 0, maximum: 9999 })
  space!: number;

  @ApiProperty({ type: ItemEquipmentDataDto })
  data!: ItemEquipmentDataDto;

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
