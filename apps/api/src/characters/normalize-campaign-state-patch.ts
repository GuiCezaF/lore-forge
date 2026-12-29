type CampaignResourceKey = 'currentHp' | 'currentSan' | 'currentEp';
type CampaignResourceMaximums = Record<CampaignResourceKey, number>;
interface CampaignStatePatch {
  currentHp?: number;
  currentSan?: number;
  currentEp?: number;
  conditions?: string;
  temporaryEffects?: string;
  gmNotes?: string | null;
  prestigePoints?: number;
}

const campaignResourceKeys: CampaignResourceKey[] = [
  'currentHp',
  'currentSan',
  'currentEp',
];

export function normalizeCampaignStatePatch(
  patch: CampaignStatePatch,
  maximums: CampaignResourceMaximums,
): CampaignStatePatch {
  const normalized: CampaignStatePatch = {
    ...(patch.conditions !== undefined ? { conditions: patch.conditions } : {}),
    ...(patch.temporaryEffects !== undefined
      ? { temporaryEffects: patch.temporaryEffects }
      : {}),
    ...(patch.gmNotes !== undefined
      ? { gmNotes: patch.gmNotes === '' ? null : patch.gmNotes }
      : {}),
    ...(patch.prestigePoints !== undefined
      ? { prestigePoints: patch.prestigePoints }
      : {}),
  };
  for (const key of campaignResourceKeys) {
    const value = patch[key];
    if (value !== undefined)
      normalized[key] = Math.min(Math.max(value, 0), maximums[key]);
  }
  return normalized;
}
