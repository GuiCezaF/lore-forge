import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  CampaignClueKind,
  ClueBoardPublishedByRole,
} from '../database/schema';
import {
  CAMPAIGN_CLUE_STYLES,
  type CampaignClueStyle,
} from './campaign-clues.dto';

export class ClueBoardImageDto {
  @ApiProperty({ enum: ['image/jpeg', 'image/png', 'image/webp'] })
  mimeType!: string;

  @ApiProperty()
  sizeBytes!: number;

  @ApiProperty()
  width!: number;

  @ApiProperty()
  height!: number;
}

export class ClueBoardEntryDto {
  @ApiProperty({ format: 'uuid' })
  clueId!: string;

  @ApiProperty({ enum: ['text', 'image'] })
  kind!: CampaignClueKind;

  @ApiProperty({ nullable: true })
  title!: string | null;

  @ApiPropertyOptional({ enum: CAMPAIGN_CLUE_STYLES, nullable: true })
  style!: CampaignClueStyle | null;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  content!: Record<string, unknown> | null;

  @ApiProperty({ nullable: true })
  altText!: string | null;

  @ApiProperty({ nullable: true })
  transcription!: string | null;

  @ApiProperty({ type: ClueBoardImageDto, nullable: true })
  image!: ClueBoardImageDto | null;

  @ApiProperty({ enum: ['gm', 'player'] })
  publishedByRole!: ClueBoardPublishedByRole;

  @ApiProperty()
  publishedAt!: string;
}

export class PublishClueBoardEntryDto {
  @ApiProperty({ format: 'uuid' })
  clueId!: string;
}
