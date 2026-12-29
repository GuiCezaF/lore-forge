import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateCampaignPlayStateDto {
  @ApiPropertyOptional({ minimum: 0, type: 'integer' })
  currentHp?: number;

  @ApiPropertyOptional({ minimum: 0, type: 'integer' })
  currentSan?: number;

  @ApiPropertyOptional({ minimum: 0, type: 'integer' })
  currentEp?: number;

  @ApiPropertyOptional()
  conditions?: string;

  @ApiPropertyOptional()
  temporaryEffects?: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 4000 })
  gmNotes?: string | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 9999, type: 'integer' })
  prestigePoints?: number;
}
