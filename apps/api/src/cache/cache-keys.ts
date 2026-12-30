export const CACHE_KEYS = {
  ruleset: (version: string) => `ruleset:${version}`,
  catalogVersion: () => 'catalog:v',
  campaignsList: (userId: string) => `campaigns:list:${userId}`,
  monstersList: (userId: string, catalogVersion: number) =>
    `monsters:list:${userId}:v${catalogVersion}`,
  itemsList: (userId: string, catalogVersion: number) =>
    `items:list:${userId}:v${catalogVersion}`,
  charactersList: (userId: string) => `characters:list:${userId}`,
  npcsList: (userId: string) => `npcs:list:${userId}`,
} as const;
