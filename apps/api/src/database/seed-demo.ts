import { and, eq, isNull, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { validateCampaignClueContent } from '../campaign-clues/campaign-clue-content';
import { loadEnvironment } from '../config/environment';
import {
  parseItemEquipmentData,
  type ItemEquipmentData,
} from '../items/item-equipment-data';
import { validateMonsterThreatData } from '../monsters/monster-threat-data';
import type { DatabaseTransaction } from './database.types';
import * as schema from './schema';
import {
  campaignCharacterStates,
  campaignClues,
  campaignMembers,
  campaigns,
  characterSelections,
  characterSkills,
  characters,
  clueBoardEntries,
  items,
  monsters,
  npcAbilities,
  npcAttacks,
  npcResistances,
  npcStatBlocks,
  users,
} from './schema';
import {
  DEMO_CAMPAIGNS,
  DEMO_CLASS_RULES,
  DEMO_CLUES,
  DEMO_GM_PROVIDER_SUBJECT,
  DEMO_ITEMS,
  DEMO_MONSTERS,
  DEMO_NPCS,
  DEMO_PCS,
  DEMO_USERS,
  RULESET_VERSION,
  type DemoAttributes,
  type DemoClassSlug,
  type DemoClueInput,
  type DemoItemInput,
  type DemoMonsterInput,
  type DemoNpcInput,
  type DemoPcInput,
  type DemoUserInput,
} from './seed-demo-data';

async function ensureDemoUser(tx: DatabaseTransaction, input: DemoUserInput) {
  const [existing] = await tx
    .select()
    .from(users)
    .where(
      or(
        eq(users.providerSubject, input.providerSubject),
        eq(users.email, input.email),
      ),
    )
    .limit(1);
  if (existing) {
    if (
      existing.providerSubject === DEMO_GM_PROVIDER_SUBJECT &&
      existing.name !== input.name
    ) {
      const [updated] = await tx
        .update(users)
        .set({
          name: input.name,
          picture: input.picture,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(users.id, existing.id))
        .returning();
      return updated;
    }
    return existing;
  }

  const now = new Date().toISOString();
  const [created] = await tx
    .insert(users)
    .values({
      provider: 'google',
      providerSubject: input.providerSubject,
      email: input.email,
      shortCode: input.shortCode,
      name: input.name,
      picture: input.picture,
      role: 'user',
      plan: 'free',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    })
    .returning();
  return created;
}

async function ensureDemoCampaign(
  tx: DatabaseTransaction,
  input: { ownerUserId: string; name: string; description: string },
) {
  const [existing] = await tx
    .select()
    .from(campaigns)
    .where(
      and(
        eq(campaigns.ownerUserId, input.ownerUserId),
        eq(campaigns.name, input.name),
        isNull(campaigns.deletedAt),
      ),
    )
    .limit(1);
  if (existing) {
    return existing;
  }

  const now = new Date().toISOString();
  const [created] = await tx
    .insert(campaigns)
    .values({
      ownerUserId: input.ownerUserId,
      name: input.name,
      description: input.description,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return created;
}

function calculateDemoDerived(
  characterClass: DemoClassSlug,
  nex: number,
  attributes: DemoAttributes,
) {
  const rule = DEMO_CLASS_RULES[characterClass];
  const advances = (nex - 5) / 5;
  return {
    maxHp:
      rule.baseHp +
      attributes.vigor +
      advances * (rule.hpPerNex + attributes.vigor),
    maxSan:
      rule.baseSan +
      attributes.presence +
      advances * (rule.sanPerNex + attributes.presence),
    maxEp:
      rule.baseEp +
      attributes.presence +
      advances * (rule.baseEp + attributes.presence),
    epLimit: advances + 1,
    defense: 10 + attributes.agility,
    dodge: attributes.agility,
    block: attributes.strength,
    movement: 9,
    carryCapacity: 5 + attributes.strength * 5,
  };
}

async function ensureDemoPc(tx: DatabaseTransaction, input: DemoPcInput) {
  const [existing] = await tx
    .select()
    .from(characters)
    .where(
      and(
        eq(characters.ownerUserId, input.ownerUserId),
        eq(characters.kind, 'pc'),
        eq(characters.name, input.name),
        isNull(characters.deletedAt),
      ),
    )
    .limit(1);
  if (existing) {
    return existing;
  }

  const now = new Date().toISOString();
  const derived = calculateDemoDerived(
    input.characterClass,
    input.nex,
    input.attributes,
  );
  const [created] = await tx
    .insert(characters)
    .values({
      campaignId: input.campaignId,
      ownerUserId: input.ownerUserId,
      kind: 'pc',
      status: 'active',
      rulesetVersion: RULESET_VERSION,
      name: input.name,
      concept: input.concept,
      origin: input.origin,
      characterClass: input.characterClass,
      path: input.path,
      nex: input.nex,
      agility: input.attributes.agility,
      strength: input.attributes.strength,
      intellect: input.attributes.intellect,
      presence: input.attributes.presence,
      vigor: input.attributes.vigor,
      ...derived,
      campaignAttachedAt: input.campaignId ? now : null,
      statusChangedAt: now,
      frozenAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (input.skills.length > 0) {
    await tx.insert(characterSkills).values(
      input.skills.map((name) => ({
        characterId: created.id,
        name,
        degree: 'trained',
      })),
    );
  }
  if (input.selections && input.selections.length > 0) {
    await tx.insert(characterSelections).values(
      input.selections.map((selection) => ({
        characterId: created.id,
        category: selection.category,
        name: selection.name,
        rank: selection.rank,
      })),
    );
  }
  if (input.campaignId) {
    await tx
      .insert(campaignCharacterStates)
      .values({
        characterId: created.id,
        currentHp: derived.maxHp,
        currentSan: derived.maxSan,
        currentEp: derived.maxEp,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  return created;
}

async function ensureDemoNpc(tx: DatabaseTransaction, input: DemoNpcInput) {
  const [existing] = await tx
    .select()
    .from(characters)
    .where(
      and(
        eq(characters.campaignId, input.campaignId),
        eq(characters.kind, 'npc'),
        eq(characters.name, input.name),
        isNull(characters.deletedAt),
      ),
    )
    .limit(1);
  if (existing) {
    return existing;
  }

  const now = new Date().toISOString();
  const attributes = input.attributes ?? {
    agility: 1,
    strength: 1,
    intellect: 1,
    presence: 1,
    vigor: 1,
  };
  const [created] = await tx
    .insert(characters)
    .values({
      campaignId: input.campaignId,
      ownerUserId: input.ownerUserId,
      kind: 'npc',
      status: 'active',
      npcMode: input.npcMode,
      rulesetVersion: RULESET_VERSION,
      name: input.name,
      concept: input.concept,
      agility: attributes.agility,
      strength: attributes.strength,
      intellect: attributes.intellect,
      presence: attributes.presence,
      vigor: attributes.vigor,
      campaignAttachedAt: now,
      statusChangedAt: now,
      frozenAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (input.statBlock) {
    const statBlock = input.statBlock;
    await tx.insert(npcStatBlocks).values({
      characterId: created.id,
      threatLevel: statBlock.threatLevel,
      hp: statBlock.hp,
      defense: statBlock.defense,
      fortitude: statBlock.fortitude,
      reflex: statBlock.reflex,
      will: statBlock.will,
      perception: statBlock.perception,
      movement: statBlock.movement,
      size: statBlock.size,
      senses: statBlock.senses,
      notes: statBlock.notes,
      updatedAt: now,
    });
    if (statBlock.attacks.length > 0) {
      await tx.insert(npcAttacks).values(
        statBlock.attacks.map((attack, sortOrder) => ({
          characterId: created.id,
          name: attack.name,
          test: attack.test,
          damage: attack.damage,
          range: attack.range,
          critical: attack.critical,
          effect: attack.effect,
          sortOrder,
        })),
      );
    }
    if (statBlock.resistances.length > 0) {
      await tx.insert(npcResistances).values(
        statBlock.resistances.map((resistance) => ({
          characterId: created.id,
          ...resistance,
        })),
      );
    }
    if (statBlock.abilities.length > 0) {
      await tx.insert(npcAbilities).values(
        statBlock.abilities.map((ability, sortOrder) => ({
          characterId: created.id,
          name: ability.name,
          description: ability.description,
          actionCost: ability.actionCost,
          sortOrder,
        })),
      );
    }
    await tx
      .insert(campaignCharacterStates)
      .values({
        characterId: created.id,
        currentHp: statBlock.hp,
        currentSan: 0,
        currentEp: 0,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  return created;
}

async function ensureDemoMonster(
  tx: DatabaseTransaction,
  input: DemoMonsterInput,
) {
  const [existing] = await tx
    .select()
    .from(monsters)
    .where(
      and(
        eq(monsters.campaignId, input.campaignId),
        eq(monsters.scope, 'campaign'),
        eq(monsters.name, input.name),
        isNull(monsters.deletedAt),
      ),
    )
    .limit(1);
  if (existing) {
    return existing;
  }

  const data = validateMonsterThreatData(input.data);
  const now = new Date().toISOString();
  const [created] = await tx
    .insert(monsters)
    .values({
      ownerUserId: input.ownerUserId,
      campaignId: input.campaignId,
      scope: 'campaign',
      name: input.name,
      description: input.description,
      data,
      locked: false,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return created;
}

async function ensureDemoItem(tx: DatabaseTransaction, input: DemoItemInput) {
  const [existing] = await tx
    .select()
    .from(items)
    .where(
      and(
        eq(items.campaignId, input.campaignId),
        eq(items.scope, 'campaign'),
        eq(items.kind, 'item'),
        eq(items.name, input.name),
        isNull(items.deletedAt),
      ),
    )
    .limit(1);
  if (existing) {
    return existing;
  }

  const data: ItemEquipmentData = parseItemEquipmentData(input.data);
  const now = new Date().toISOString();
  const [created] = await tx
    .insert(items)
    .values({
      ownerUserId: input.ownerUserId,
      campaignId: input.campaignId,
      scope: 'campaign',
      kind: 'item',
      name: input.name,
      description: input.description,
      space: input.space,
      data,
      locked: false,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return created;
}

async function ensureDemoClue(tx: DatabaseTransaction, input: DemoClueInput) {
  const [existing] = await tx
    .select()
    .from(campaignClues)
    .where(
      and(
        eq(campaignClues.campaignId, input.campaignId),
        eq(campaignClues.gmLabel, input.gmLabel),
      ),
    )
    .limit(1);
  if (existing) {
    return existing;
  }

  const content = validateCampaignClueContent({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: input.text }],
      },
    ],
  });
  const now = new Date().toISOString();
  const [created] = await tx
    .insert(campaignClues)
    .values({
      campaignId: input.campaignId,
      kind: 'text',
      gmLabel: input.gmLabel,
      title: input.title,
      privateNotes: input.privateNotes,
      content,
      style: input.style,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return created;
}

async function ensureDemoClueBoardEntry(
  tx: DatabaseTransaction,
  input: {
    campaignId: string;
    clueId: string;
    publishedByUserId: string;
  },
) {
  const [existing] = await tx
    .select()
    .from(clueBoardEntries)
    .where(
      and(
        eq(clueBoardEntries.campaignId, input.campaignId),
        eq(clueBoardEntries.clueId, input.clueId),
      ),
    )
    .limit(1);
  if (existing) {
    return existing;
  }

  const [created] = await tx
    .insert(clueBoardEntries)
    .values({
      campaignId: input.campaignId,
      clueId: input.clueId,
      publishedByUserId: input.publishedByUserId,
      publishedByRole: 'gm',
      grantCharacterId: null,
      publishedAt: new Date().toISOString(),
    })
    .returning();
  return created;
}

async function seedDemoData(tx: DatabaseTransaction): Promise<void> {
  const gm = await ensureDemoUser(tx, DEMO_USERS.gm);
  const player = await ensureDemoUser(tx, DEMO_USERS.player);

  const campaignOne = await ensureDemoCampaign(tx, {
    ownerUserId: gm.id,
    ...DEMO_CAMPAIGNS.one,
  });
  const campaignTwo = await ensureDemoCampaign(tx, {
    ownerUserId: gm.id,
    ...DEMO_CAMPAIGNS.two,
  });
  const campaignByKey = {
    one: campaignOne,
    two: campaignTwo,
  };

  for (const campaign of [campaignOne, campaignTwo]) {
    await tx
      .insert(campaignMembers)
      .values({ campaignId: campaign.id, userId: player.id })
      .onConflictDoNothing();
  }

  for (const { campaignKey, ...pc } of DEMO_PCS) {
    await ensureDemoPc(tx, {
      campaignId: campaignKey ? campaignByKey[campaignKey].id : null,
      ownerUserId: player.id,
      ...pc,
    });
  }

  for (const { campaignKey, ...npc } of DEMO_NPCS) {
    await ensureDemoNpc(tx, {
      campaignId: campaignByKey[campaignKey].id,
      ownerUserId: gm.id,
      ...npc,
    });
  }

  for (const { campaignKey, ...monster } of DEMO_MONSTERS) {
    await ensureDemoMonster(tx, {
      campaignId: campaignByKey[campaignKey].id,
      ownerUserId: gm.id,
      ...monster,
    });
  }

  for (const { campaignKey, ...item } of DEMO_ITEMS) {
    await ensureDemoItem(tx, {
      campaignId: campaignByKey[campaignKey].id,
      ownerUserId: gm.id,
      ...item,
    });
  }

  for (const { campaignKey, publishToBoard, ...clue } of DEMO_CLUES) {
    const campaign = campaignByKey[campaignKey];
    const savedClue = await ensureDemoClue(tx, {
      campaignId: campaign.id,
      ...clue,
    });
    if (publishToBoard) {
      await ensureDemoClueBoardEntry(tx, {
        campaignId: campaign.id,
        clueId: savedClue.id,
        publishedByUserId: gm.id,
      });
    }
  }
}

interface PgPool {
  end(): Promise<void>;
}

interface PgModule {
  Pool: new (config: { connectionString: string }) => PgPool;
}

async function main(): Promise<void> {
  const environment = loadEnvironment();
  const pg = (await import('pg')) as PgModule;
  const pool = new pg.Pool({ connectionString: environment.DATABASE_URL });
  const db = drizzle(pool, { schema });

  try {
    await db.transaction(async (tx) => {
      await seedDemoData(tx);
    });
    console.log(
      'Seed demo concluído: 2 usuários, 2 campanhas, 3 PCs, 2 NPCs, 3 monstros, 6 itens e 3 pistas.',
    );
  } finally {
    await pool.end();
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
