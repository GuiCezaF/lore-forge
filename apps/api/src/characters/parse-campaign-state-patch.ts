import { BadRequestException, ForbiddenException } from '@nestjs/common';

type CampaignResourceKey = 'currentHp' | 'currentSan' | 'currentEp';

interface CampaignStatePatch {
  currentHp?: number;
  currentSan?: number;
  currentEp?: number;
  conditions?: string;
  temporaryEffects?: string;
  gmNotes?: string | null;
}

const campaignStateTextKeys = ['conditions', 'temporaryEffects'] as const;
const GM_NOTES_MAX_LENGTH = 4000;

export function parseCampaignStatePatch(
  body: unknown,
  applicableResources: CampaignResourceKey[],
  canEditEffects = true,
  canEditGmNotes = false,
): CampaignStatePatch {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new BadRequestException('Play state must be an object');
  const record = body as Record<string, unknown>;
  if ('gmNotes' in record && !canEditGmNotes)
    throw new ForbiddenException('Only the campaign GM can edit private notes');
  const allowedKeys = new Set<string>([
    ...applicableResources,
    ...(canEditEffects ? campaignStateTextKeys : []),
    ...(canEditGmNotes ? ['gmNotes'] : []),
  ]);
  const keys = Object.keys(record);
  if (!keys.length) throw new BadRequestException('Play state cannot be empty');
  for (const key of keys) {
    if (!allowedKeys.has(key))
      throw new BadRequestException(`Unknown or inapplicable field: ${key}`);
  }
  for (const key of applicableResources) {
    const value = record[key];
    if (value !== undefined && !Number.isInteger(value))
      throw new BadRequestException(`${key} must be an integer`);
  }
  for (const key of campaignStateTextKeys) {
    const value = record[key];
    if (value !== undefined && typeof value !== 'string')
      throw new BadRequestException(`${key} must be a string`);
  }
  if (canEditGmNotes && record.gmNotes !== undefined) {
    const value = record.gmNotes;
    const isValidGmNotes =
      value === null ||
      (typeof value === 'string' && value.length <= GM_NOTES_MAX_LENGTH);
    if (!isValidGmNotes)
      throw new BadRequestException(
        `gmNotes must be a string with at most ${GM_NOTES_MAX_LENGTH} characters or null`,
      );
  }
  return record;
}
