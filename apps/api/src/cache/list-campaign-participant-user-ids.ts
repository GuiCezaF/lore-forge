import { and, eq, isNull } from 'drizzle-orm';
import type { Database } from '../database/database.types';
import { campaignMembers, campaigns } from '../database/schema';

export async function listCampaignParticipantUserIds(
  db: Database,
  campaignId: string,
): Promise<string[]> {
  const [campaign] = await db
    .select({ ownerUserId: campaigns.ownerUserId })
    .from(campaigns)
    .where(and(eq(campaigns.id, campaignId), isNull(campaigns.deletedAt)));

  const members = await db
    .select({ userId: campaignMembers.userId })
    .from(campaignMembers)
    .where(eq(campaignMembers.campaignId, campaignId));

  const ids = new Set<string>();
  if (campaign?.ownerUserId) {
    ids.add(campaign.ownerUserId);
  }
  for (const member of members) {
    if (member.userId) {
      ids.add(member.userId);
    }
  }
  return [...ids];
}
