import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  CampaignClueKind,
  ClueBoardNodeKind,
  ClueBoardPublishedByRole,
} from '../database/schema';
import {
  CAMPAIGN_CLUE_STYLES,
  type CampaignClueStyle,
} from './campaign-clues.dto';
import type { ClearBoardScope } from './clue-board.validation';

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

  @ApiProperty({ format: 'uuid' })
  publishedByUserId!: string;

  @ApiProperty({ enum: ['gm', 'player'] })
  publishedByRole!: ClueBoardPublishedByRole;

  @ApiProperty({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionX!: number;

  @ApiProperty({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionY!: number;

  @ApiProperty()
  publishedAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class BoardNodeRefDto {
  @ApiProperty({ enum: ['clue', 'note'] })
  kind!: ClueBoardNodeKind;

  @ApiProperty({ format: 'uuid' })
  id!: string;
}

export class ClueBoardNoteDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  authorUserId!: string;

  @ApiProperty()
  authorName!: string;

  @ApiProperty({ enum: ['gm', 'player'] })
  authorRole!: ClueBoardPublishedByRole;

  @ApiProperty({ minLength: 1, maxLength: 300 })
  text!: string;

  @ApiProperty({ pattern: '^#[0-9a-f]{6}$' })
  paperColor!: string;

  @ApiProperty({ pattern: '^#[0-9a-f]{6}$' })
  textColor!: string;

  @ApiProperty({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionX!: number;

  @ApiProperty({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionY!: number;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class ClueBoardConnectionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: BoardNodeRefDto })
  source!: BoardNodeRefDto;

  @ApiProperty({ type: BoardNodeRefDto })
  target!: BoardNodeRefDto;

  @ApiProperty({ nullable: true, maxLength: 60 })
  label!: string | null;

  @ApiProperty({ pattern: '^#[0-9a-f]{6}$' })
  threadColor!: string;

  @ApiProperty({ pattern: '^#[0-9a-f]{6}$' })
  labelTextColor!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class ClueBoardSnapshotDto {
  @ApiProperty({ type: [ClueBoardEntryDto] })
  clues!: ClueBoardEntryDto[];

  @ApiProperty({ type: [ClueBoardNoteDto] })
  notes!: ClueBoardNoteDto[];

  @ApiProperty({ type: [ClueBoardConnectionDto] })
  connections!: ClueBoardConnectionDto[];
}

export class PublishClueBoardEntryDto {
  @ApiProperty({ format: 'uuid' })
  clueId!: string;

  @ApiPropertyOptional({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionX?: number;

  @ApiPropertyOptional({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionY?: number;
}

export class UpdateClueBoardPositionDto {
  @ApiProperty({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionX!: number;

  @ApiProperty({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionY!: number;
}

export class CreateClueBoardNoteDto {
  @ApiProperty({ minLength: 1, maxLength: 300 })
  text!: string;

  @ApiPropertyOptional({ pattern: '^#[0-9a-fA-F]{6}$' })
  paperColor?: string;

  @ApiPropertyOptional({ pattern: '^#[0-9a-fA-F]{6}$' })
  textColor?: string;

  @ApiPropertyOptional({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionX?: number;

  @ApiPropertyOptional({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionY?: number;
}

export class UpdateClueBoardNoteDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 300 })
  text?: string;

  @ApiPropertyOptional({ pattern: '^#[0-9a-fA-F]{6}$' })
  paperColor?: string;

  @ApiPropertyOptional({ pattern: '^#[0-9a-fA-F]{6}$' })
  textColor?: string;

  @ApiPropertyOptional({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionX?: number;

  @ApiPropertyOptional({ type: 'integer', minimum: -5000, maximum: 5000 })
  positionY?: number;
}

export class CreateClueBoardConnectionDto {
  @ApiProperty({ type: BoardNodeRefDto })
  source!: BoardNodeRefDto;

  @ApiProperty({ type: BoardNodeRefDto })
  target!: BoardNodeRefDto;

  @ApiPropertyOptional({ nullable: true, maxLength: 60 })
  label?: string | null;

  @ApiPropertyOptional({ pattern: '^#[0-9a-fA-F]{6}$' })
  threadColor?: string;

  @ApiPropertyOptional({ pattern: '^#[0-9a-fA-F]{6}$' })
  labelTextColor?: string;
}

export class UpdateClueBoardConnectionDto {
  @ApiPropertyOptional({ nullable: true, maxLength: 60 })
  label?: string | null;

  @ApiPropertyOptional({ pattern: '^#[0-9a-fA-F]{6}$' })
  threadColor?: string;

  @ApiPropertyOptional({ pattern: '^#[0-9a-fA-F]{6}$' })
  labelTextColor?: string;
}

export class ClearClueBoardDto {
  @ApiProperty({ enum: ['notes-and-connections', 'connections-only'] })
  scope!: ClearBoardScope;
}
