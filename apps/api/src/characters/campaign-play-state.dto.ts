import { ApiProperty } from '@nestjs/swagger';
import { CampaignRitualDto } from './campaign-ritual.dto';
import { PatentDto } from './patent.dto';

export class CampaignPlayStateDto {
  @ApiProperty({ nullable: true })
  currentHp!: number | null;
  @ApiProperty({ nullable: true })
  maxHp!: number | null;
  @ApiProperty({ nullable: true })
  currentSan!: number | null;
  @ApiProperty({ nullable: true })
  maxSan!: number | null;
  @ApiProperty({ nullable: true })
  currentEp!: number | null;
  @ApiProperty({ nullable: true })
  maxEp!: number | null;
  @ApiProperty()
  conditions!: string;
  @ApiProperty()
  temporaryEffects!: string;
  @ApiProperty({ nullable: true })
  gmNotes!: string | null;
  @ApiProperty({ minimum: 0, maximum: 9999 })
  prestigePoints!: number;
  @ApiProperty({ type: PatentDto })
  patent!: PatentDto;
  @ApiProperty()
  updatedAt!: string;
  @ApiProperty({ type: CampaignRitualDto, isArray: true })
  rituals!: CampaignRitualDto[];
}
