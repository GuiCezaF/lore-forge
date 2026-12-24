import { and, eq, inArray, or } from 'drizzle-orm';
import type { DatabaseTransaction } from '../database/database.types';
import { clueBoardEntries, clueGrants } from '../database/schema';

export async function deleteClueBoardEntryForClue(
  tx: DatabaseTransaction,
  clueId: string,
): Promise<boolean> {
  const deleted = await tx
    .delete(clueBoardEntries)
    .where(eq(clueBoardEntries.clueId, clueId))
    .returning({ clueId: clueBoardEntries.clueId });
  return deleted.length > 0;
}

export async function deleteClueBoardEntriesForCharacters(
  tx: DatabaseTransaction,
  campaignId: string,
  characterIds: string[],
): Promise<string[]> {
  if (!characterIds.length) {
    return [];
  }
  const grants = await tx
    .select({ clueId: clueGrants.clueId })
    .from(clueGrants)
    .where(inArray(clueGrants.characterId, characterIds));
  const grantedClueIds = [...new Set(grants.map((grant) => grant.clueId))];
  const match = grantedClueIds.length
    ? or(
        inArray(clueBoardEntries.grantCharacterId, characterIds),
        inArray(clueBoardEntries.clueId, grantedClueIds),
      )
    : inArray(clueBoardEntries.grantCharacterId, characterIds);
  const deleted = await tx
    .delete(clueBoardEntries)
    .where(and(eq(clueBoardEntries.campaignId, campaignId), match))
    .returning({ clueId: clueBoardEntries.clueId });
  return [...new Set(deleted.map((entry) => entry.clueId))];
}

export async function deleteClueBoardEntriesForCampaign(
  tx: DatabaseTransaction,
  campaignId: string,
): Promise<string[]> {
  const deleted = await tx
    .delete(clueBoardEntries)
    .where(eq(clueBoardEntries.campaignId, campaignId))
    .returning({ clueId: clueBoardEntries.clueId });
  return deleted.map((entry) => entry.clueId);
}
