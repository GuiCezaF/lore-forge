import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const CAMPAIGN_CLUE_STYLES = [
  'plain-document',
  'handwritten-letter',
  'typewritten-report',
  'newspaper-clipping',
  'confidential-dossier',
] as const;

export type CampaignClueStyle = (typeof CAMPAIGN_CLUE_STYLES)[number];

export class SaveTextCampaignClueDto {
  @ApiProperty({ enum: ['text'] }) kind!: 'text';
  @ApiProperty({ minLength: 1, maxLength: 120 }) gmLabel!: string;
  @ApiProperty({ nullable: true, maxLength: 200 }) title!: string | null;
  @ApiProperty({ nullable: true, maxLength: 10000 })
  privateNotes!: string | null;
  @ApiProperty({ enum: CAMPAIGN_CLUE_STYLES }) style!: CampaignClueStyle;
  @ApiProperty({ type: 'object', additionalProperties: true })
  content!: Record<string, unknown>;
}

export class SaveImageCampaignClueDto {
  @ApiProperty({ enum: ['image'] }) kind!: 'image';
  @ApiProperty({ minLength: 1, maxLength: 120 }) gmLabel!: string;
  @ApiProperty({ nullable: true, maxLength: 200 }) title!: string | null;
  @ApiProperty({ nullable: true, maxLength: 10000 })
  privateNotes!: string | null;
  @ApiProperty({ minLength: 1, maxLength: 2000 }) altText!: string;
  @ApiPropertyOptional({ nullable: true, maxLength: 50000 })
  transcription?: string | null;
}

export class SaveImageCampaignClueMultipartDto extends SaveImageCampaignClueDto {
  @ApiProperty({ type: 'string', format: 'binary' }) file!: string;
}

export class UpdateImageCampaignClueMultipartDto extends SaveImageCampaignClueDto {
  @ApiPropertyOptional({ type: 'string', format: 'binary' }) file?: string;
}

export class CampaignClueImageMetadataDto {
  @ApiProperty({ enum: ['image/jpeg', 'image/png', 'image/webp'] })
  mimeType!: string;
  @ApiProperty() sizeBytes!: number;
  @ApiProperty() width!: number;
  @ApiProperty() height!: number;
}

export class ClueCustodyDto {
  @ApiPropertyOptional({ nullable: true }) characterId!: string | null;
  @ApiPropertyOptional({ nullable: true }) characterName!: string | null;
  @ApiProperty() isDormant!: boolean;
  @ApiPropertyOptional({ nullable: true }) updatedAt!: string | null;
}

class CampaignClueSummaryBaseDto {
  @ApiProperty() id!: string;
  @ApiProperty() campaignId!: string;
  @ApiProperty() gmLabel!: string;
  @ApiPropertyOptional({ nullable: true }) title!: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
  @ApiProperty({ nullable: true }) archivedAt!: string | null;
  @ApiPropertyOptional({ type: () => ClueCustodyDto, nullable: true })
  custody?: ClueCustodyDto;
}

export class TextCampaignClueSummaryDto extends CampaignClueSummaryBaseDto {
  @ApiProperty({ enum: ['text'] }) kind!: 'text';
  @ApiProperty({ enum: CAMPAIGN_CLUE_STYLES }) style!: CampaignClueStyle;
}

export class ImageCampaignClueSummaryDto extends CampaignClueSummaryBaseDto {
  @ApiProperty({ enum: ['image'] }) kind!: 'image';
  @ApiProperty({ type: CampaignClueImageMetadataDto })
  image!: CampaignClueImageMetadataDto;
}

export class TextCampaignClueDetailDto extends TextCampaignClueSummaryDto {
  @ApiPropertyOptional({ nullable: true }) privateNotes!: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true })
  content!: Record<string, unknown>;
}

export class ImageCampaignClueDetailDto extends ImageCampaignClueSummaryDto {
  @ApiPropertyOptional({ nullable: true }) privateNotes!: string | null;
  @ApiProperty({ minLength: 1, maxLength: 2000 }) altText!: string;
  @ApiPropertyOptional({ nullable: true, maxLength: 50000 })
  transcription!: string | null;
}

export type SaveCampaignClueDto =
  | SaveTextCampaignClueDto
  | SaveImageCampaignClueDto;

export type CampaignClueSummaryDto =
  | TextCampaignClueSummaryDto
  | ImageCampaignClueSummaryDto;

export type CampaignClueDetailDto =
  | TextCampaignClueDetailDto
  | ImageCampaignClueDetailDto;

export class DeliverClueCustodyDto {
  @ApiProperty({ enum: ['deliver'] }) action!: 'deliver';
  @ApiProperty() toCharacterId!: string;
}
export class TransferClueCustodyDto {
  @ApiProperty({ enum: ['transfer'] }) action!: 'transfer';
  @ApiProperty() fromCharacterId!: string;
  @ApiProperty() toCharacterId!: string;
}
export class ReclaimClueCustodyDto {
  @ApiProperty({ enum: ['reclaim'] }) action!: 'reclaim';
  @ApiProperty() fromCharacterId!: string;
}
export type ClueCustodyCommandDto =
  | DeliverClueCustodyDto
  | TransferClueCustodyDto
  | ReclaimClueCustodyDto;

export class ClueCustodyEventDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['deliver', 'transfer', 'reclaim'] }) action!:
    | 'deliver'
    | 'transfer'
    | 'reclaim';
  @ApiProperty() actorUserId!: string;
  @ApiProperty() actorName!: string;
  @ApiPropertyOptional({ nullable: true }) fromCharacterId!: string | null;
  @ApiPropertyOptional({ nullable: true }) toCharacterId!: string | null;
  @ApiProperty() createdAt!: string;
}
