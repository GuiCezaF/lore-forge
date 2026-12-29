import { BadRequestException, ForbiddenException } from '@nestjs/common';

type CampaignResourceKey = 'currentHp' | 'currentSan' | 'currentEp';

interface CampaignStatePatch {
  currentHp?: number;
  currentSan?: number;
  currentEp?: number;
  conditions?: string;
  temporaryEffects?: string;
  gmNotes?: string | null;
  prestigePoints?: number;
}

const campaignStateTextKeys = ['conditions', 'temporaryEffects'] as const;
const GM_NOTES_MAX_LENGTH = 4000;
const PRESTIGE_POINTS_MIN = 0;
const PRESTIGE_POINTS_MAX = 9999;

export function parseCampaignStatePatch(
  body: unknown,
  applicableResources: CampaignResourceKey[],
  canEditEffects = true,
  canEditGmNotes = false,
  canEditPrestigePoints = false,
): CampaignStatePatch {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new BadRequestException('Play state must be an object');
  const record = body as Record<string, unknown>;
  if ('gmNotes' in record && !canEditGmNotes)
    throw new ForbiddenException('Only the campaign GM can edit private notes');
  if ('prestigePoints' in record && !canEditPrestigePoints)
    throw new ForbiddenException(
      'Only the campaign GM can edit prestige points',
    );
  const allowedKeys = new Set<string>([
    ...applicableResources,
    ...(canEditEffects ? campaignStateTextKeys : []),
    ...(canEditGmNotes ? ['gmNotes'] : []),
    ...(canEditPrestigePoints ? ['prestigePoints'] : []),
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
  if (canEditPrestigePoints && record.prestigePoints !== undefined) {
    const value = record.prestigePoints;
    if (
      typeof value !== 'number' ||
      !Number.isInteger(value) ||
      value < PRESTIGE_POINTS_MIN ||
      value > PRESTIGE_POINTS_MAX
    ) {
      throw new BadRequestException(
        `prestigePoints must be an integer between ${PRESTIGE_POINTS_MIN} and ${PRESTIGE_POINTS_MAX}`,
      );
    }
  }
  return record;
}
