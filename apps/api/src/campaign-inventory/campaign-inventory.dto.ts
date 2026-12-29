import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { CampaignClueKind, CampaignClueStyle } from '../database/schema';
import { PatentLimitsSummaryDto } from '../characters/patent.dto';

export class CampaignInventoryEntryDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ minimum: 0, maximum: 4, type: 'integer' })
  category!: number;
  @ApiProperty() quantity!: number;
  @ApiProperty() spacePerUnit!: number;
  @ApiProperty() totalSpace!: number;
  @ApiProperty() isEquipped!: boolean;
  @ApiPropertyOptional({ nullable: true }) visibleNotes!: string | null;
  @ApiPropertyOptional({ nullable: true }) gmNotes?: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class CampaignInventoryDto {
  @ApiProperty({ type: Object }) load!: {
    capacity: number;
    used: number;
    excess: number;
    isOverloaded: boolean;
  };
  @ApiProperty({ type: PatentLimitsSummaryDto })
  patent!: PatentLimitsSummaryDto;
  @ApiProperty({ type: CampaignInventoryEntryDto, isArray: true })
  items!: CampaignInventoryEntryDto[];
  @ApiProperty({ type: Object, isArray: true })
  clues!: CampaignInventoryClueDto[];
}

export class CampaignInventoryClueDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['text', 'image'] }) kind!: CampaignClueKind;
  @ApiProperty() title!: string;
  @ApiProperty({ nullable: true }) style!: CampaignClueStyle | null;
  @ApiProperty() totalSpace!: 0;
  @ApiProperty() updatedAt!: string;
}

export class CampaignInventoryClueDetailDto extends CampaignInventoryClueDto {
  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  content!: Record<string, unknown> | null;
  @ApiPropertyOptional({ nullable: true }) altText!: string | null;
  @ApiPropertyOptional({ nullable: true }) transcription!: string | null;
}

export class CreateCampaignInventoryDto {
  @ApiPropertyOptional() sourceItemId?: string;
  @ApiPropertyOptional() name?: string;
  @ApiPropertyOptional() spacePerUnit?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 4, type: 'integer' })
  category?: number;
  @ApiProperty() quantity!: number;
  @ApiProperty() isEquipped!: boolean;
  @ApiPropertyOptional({ nullable: true }) visibleNotes?: string | null;
  @ApiPropertyOptional({ nullable: true }) gmNotes?: string | null;
}

export class UpdateCampaignInventoryDto {
  @ApiPropertyOptional() quantity?: number;
  @ApiPropertyOptional() spacePerUnit?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 4, type: 'integer' })
  category?: number;
  @ApiPropertyOptional() isEquipped?: boolean;
  @ApiPropertyOptional({ nullable: true }) visibleNotes?: string | null;
  @ApiPropertyOptional({ nullable: true }) gmNotes?: string | null;
}
