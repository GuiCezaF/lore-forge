import { ApiProperty } from '@nestjs/swagger';
import type {
  PatentCategory,
  PatentCreditLimit,
  PatentSlug,
} from './ordem-patents';

export class PatentDto {
  @ApiProperty({
    enum: [
      'recruta',
      'operador',
      'agente-especial',
      'oficial-de-operacoes',
      'agente-de-elite',
    ],
  })
  slug!: PatentSlug;

  @ApiProperty()
  name!: string;

  @ApiProperty({ minimum: 0 })
  minPrestigePoints!: number;

  @ApiProperty({ enum: ['low', 'medium', 'high', 'unlimited'] })
  creditLimit!: PatentCreditLimit;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'integer' },
    example: { 1: 2, 2: 0, 3: 0, 4: 0 },
  })
  limitsByCategory!: Record<PatentCategory, number>;
}

export class PatentLimitsSummaryDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'integer' },
    example: { 1: 1, 2: 0, 3: 0, 4: 0 },
  })
  usedByCategory!: Record<PatentCategory, number>;

  @ApiProperty({ type: [Number], example: [2] })
  exceededCategories!: PatentCategory[];

  @ApiProperty()
  isOverPatentLimit!: boolean;
}
