import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  CampaignMemberRole,
  CharacterArchiveReason,
  CharacterStatus,
  InvitationStatus,
  NpcMode,
} from '../database/schema';

export type CampaignViewerRole = 'gm' | 'player';
export type CampaignPlaySessionStatus = 'idle' | 'active';

export class CampaignMemberDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: 'lf-a1b2c3' })
  shortCode!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional()
  picture?: string;

  @ApiProperty({ enum: ['player'] })
  role!: CampaignMemberRole;
}

export class CampaignCharacterSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', nullable: true })
  ownerUserId!: string | null;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: ['draft', 'active', 'inactive', 'archived'] })
  status!: CharacterStatus;

  @ApiProperty({
    nullable: true,
    enum: ['replaced', 'retired', 'deceased', 'campaign-deleted'],
  })
  archiveReason!: CharacterArchiveReason | null;

  @ApiProperty({ nullable: true })
  campaignAttachedAt!: string | null;

  @ApiProperty()
  statusChangedAt!: string;
}

export class CampaignNpcSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, enum: ['narrative', 'threat'] })
  npcMode!: NpcMode | null;

  @ApiProperty({ enum: ['draft', 'active', 'inactive', 'archived'] })
  status!: CharacterStatus;

  @ApiProperty({ nullable: true })
  concept!: string | null;

  @ApiProperty({
    nullable: true,
    enum: ['replaced', 'retired', 'deceased', 'campaign-deleted'],
  })
  archiveReason!: CharacterArchiveReason | null;

  @ApiProperty({ nullable: true })
  campaignAttachedAt!: string | null;

  @ApiProperty()
  statusChangedAt!: string;
}

export class CampaignPlaySessionSummaryDto {
  @ApiProperty({ enum: ['idle', 'active'] })
  status!: CampaignPlaySessionStatus;

  @ApiProperty({ format: 'uuid', nullable: true })
  activeSessionId!: string | null;
}

export class CampaignSpectatorAccessDto {
  @ApiProperty()
  isActive!: boolean;
}

export class UpdateCampaignDto {
  @ApiPropertyOptional()
  name?: string;

  @ApiPropertyOptional({ nullable: true })
  description?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  coverImageAssetId?: string | null;
}

export class CampaignResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', nullable: true })
  ownerUserId!: string | null;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  coverImageAssetId!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiPropertyOptional({ nullable: true })
  deletedAt!: string | null;
}

export class CampaignHubResponseDto extends CampaignResponseDto {
  @ApiProperty({ type: [CampaignMemberDto] })
  members!: CampaignMemberDto[];

  @ApiProperty({ type: [CampaignCharacterSummaryDto] })
  characters!: CampaignCharacterSummaryDto[];

  @ApiProperty({ enum: ['gm', 'player'] })
  viewerRole!: CampaignViewerRole;

  @ApiProperty({ type: CampaignPlaySessionSummaryDto })
  playSession!: CampaignPlaySessionSummaryDto;

  @ApiPropertyOptional({ type: [CampaignNpcSummaryDto] })
  npcs?: CampaignNpcSummaryDto[];

  @ApiPropertyOptional({ type: CampaignSpectatorAccessDto })
  spectatorAccess?: CampaignSpectatorAccessDto;
}

export class CampaignInvitationItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  invitedUserId!: string;

  @ApiProperty()
  invitedUserName!: string;

  @ApiProperty({ example: 'lf-a1b2c3' })
  invitedUserShortCode!: string;

  @ApiProperty()
  expiresAt!: string;

  @ApiProperty({
    enum: ['pending', 'accepted', 'declined', 'cancelled', 'expired'],
  })
  status!: InvitationStatus;
}
