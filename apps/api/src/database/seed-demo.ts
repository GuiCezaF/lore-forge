import { and, eq, isNull, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { CampaignClueStyle } from '../campaign-clues/campaign-clues.dto';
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

const RULESET_VERSION = 'op-rpg-1.3';
const DEMO_GM_PROVIDER_SUBJECT = 'google:mock-dev-id-123';
const DEMO_PLAYER_PROVIDER_SUBJECT = 'google:mock-test-player-id';

interface DemoUserInput {
  providerSubject: string;
  email: string;
  shortCode: string;
  name: string;
  picture: string;
}

interface DemoAttributes {
  agility: number;
  strength: number;
  intellect: number;
  presence: number;
  vigor: number;
}

type DemoClassSlug = 'combatente' | 'especialista' | 'ocultista';

interface DemoClassRule {
  baseHp: number;
  hpPerNex: number;
  baseSan: number;
  sanPerNex: number;
  baseEp: number;
}

const DEMO_CLASS_RULES: Record<DemoClassSlug, DemoClassRule> = {
  combatente: {
    baseHp: 20,
    hpPerNex: 4,
    baseSan: 12,
    sanPerNex: 3,
    baseEp: 2,
  },
  especialista: {
    baseHp: 16,
    hpPerNex: 3,
    baseSan: 16,
    sanPerNex: 4,
    baseEp: 3,
  },
  ocultista: {
    baseHp: 12,
    hpPerNex: 2,
    baseSan: 20,
    sanPerNex: 5,
    baseEp: 4,
  },
};

interface DemoPcInput {
  campaignId: string | null;
  ownerUserId: string;
  name: string;
  concept: string;
  origin: string;
  characterClass: DemoClassSlug;
  path: string | null;
  nex: number;
  attributes: DemoAttributes;
  skills: string[];
  selections?: Array<{
    category: 'power' | 'ritual';
    name: string;
    rank: number;
  }>;
}

interface DemoNpcAttackInput {
  name: string;
  test: string;
  damage: string;
  range: string;
  critical: string;
  effect: string;
}

interface DemoNpcAbilityInput {
  name: string;
  description: string;
  actionCost: string;
}

interface DemoNpcInput {
  campaignId: string;
  ownerUserId: string;
  name: string;
  concept: string;
  npcMode: 'narrative' | 'threat';
  attributes?: DemoAttributes;
  statBlock?: {
    threatLevel: number;
    hp: number;
    defense: number;
    fortitude: number;
    reflex: number;
    will: number;
    perception: number;
    movement: number;
    size: string;
    senses: string;
    notes: string;
    attacks: DemoNpcAttackInput[];
    resistances: Array<{ damageType: string; value: number; kind: string }>;
    abilities: DemoNpcAbilityInput[];
  };
}

interface DemoMonsterInput {
  campaignId: string;
  ownerUserId: string;
  name: string;
  description: string;
  data: unknown;
}

interface DemoItemInput {
  campaignId: string;
  ownerUserId: string;
  name: string;
  description: string;
  space: number;
  data: unknown;
}

interface DemoClueInput {
  campaignId: string;
  gmLabel: string;
  title: string;
  privateNotes: string;
  style: CampaignClueStyle;
  text: string;
}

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
  const gm = await ensureDemoUser(tx, {
    providerSubject: DEMO_GM_PROVIDER_SUBJECT,
    email: 'investigator@loreforge.local',
    shortCode: 'lf-demo01',
    name: 'Investigador Local',
    picture: 'https://avatar.vercel.sh/investigador',
  });
  const player = await ensureDemoUser(tx, {
    providerSubject: DEMO_PLAYER_PROVIDER_SUBJECT,
    email: 'player@loreforge.test',
    shortCode: 'lf-demo02',
    name: 'Test Player',
    picture: 'https://avatar.vercel.sh/player',
  });

  const campaignOne = await ensureDemoCampaign(tx, {
    ownerUserId: gm.id,
    name: 'Arquivo do Farol Cinza',
    description:
      'Um farol desativado guarda registros de embarcações que nunca existiram.',
  });
  const campaignTwo = await ensureDemoCampaign(tx, {
    ownerUserId: gm.id,
    name: 'Turno da Estação Vazia',
    description:
      'Uma estação de trem fora de operação ainda anuncia partidas durante a madrugada.',
  });

  for (const campaign of [campaignOne, campaignTwo]) {
    await tx
      .insert(campaignMembers)
      .values({ campaignId: campaign.id, userId: player.id })
      .onConflictDoNothing();
  }

  await ensureDemoPc(tx, {
    campaignId: campaignOne.id,
    ownerUserId: player.id,
    name: 'Bianca Arraes',
    concept:
      'Ex-analista de seguros que confia mais em pegadas do que em depoimentos.',
    origin: 'policial',
    characterClass: 'combatente',
    path: 'aniquilador',
    nex: 15,
    attributes: {
      agility: 2,
      strength: 3,
      intellect: 1,
      presence: 1,
      vigor: 2,
    },
    skills: [
      'percepcao',
      'pontaria',
      'luta',
      'fortitude',
      'investigacao',
      'vontade',
    ],
    selections: [{ category: 'power', name: 'golpe-pesado', rank: 1 }],
  });

  await ensureDemoPc(tx, {
    campaignId: campaignTwo.id,
    ownerUserId: player.id,
    name: 'Tobias Valverde',
    concept:
      'Pesquisador de arquivos ferroviários que anota tudo em cadernos de bolso.',
    origin: 'academico',
    characterClass: 'especialista',
    path: 'atirador-de-elite',
    nex: 10,
    attributes: {
      agility: 3,
      strength: 1,
      intellect: 2,
      presence: 1,
      vigor: 2,
    },
    skills: [
      'ciencia',
      'investigacao',
      'acrobacia',
      'atletismo',
      'crime',
      'furtividade',
      'percepcao',
      'pontaria',
      'reflexos',
      'tecnologia',
      'vontade',
    ],
  });

  await ensureDemoPc(tx, {
    campaignId: null,
    ownerUserId: player.id,
    name: 'Selma Vilanova',
    concept: 'Restauradora de livros que escuta ecos de páginas apagadas.',
    origin: 'religioso',
    characterClass: 'ocultista',
    path: null,
    nex: 5,
    attributes: {
      agility: 1,
      strength: 1,
      intellect: 2,
      presence: 3,
      vigor: 2,
    },
    skills: [
      'religiao',
      'vontade',
      'ocultismo',
      'investigacao',
      'percepcao',
      'intuicao',
      'diplomacia',
      'medicina',
    ],
    selections: [{ category: 'ritual', name: 'detectar-ameacas', rank: 1 }],
  });

  await ensureDemoNpc(tx, {
    campaignId: campaignOne.id,
    ownerUserId: gm.id,
    name: 'Odila Vasques',
    concept: 'Zeladora do arquivo municipal e guardiã das chaves do farol.',
    npcMode: 'narrative',
  });

  await ensureDemoNpc(tx, {
    campaignId: campaignTwo.id,
    ownerUserId: gm.id,
    name: 'Vulto de Argila Fria',
    concept: 'Massa de barro úmido que imita a silhueta dos passageiros.',
    npcMode: 'threat',
    attributes: {
      agility: 1,
      strength: 4,
      intellect: 0,
      presence: 2,
      vigor: 3,
    },
    statBlock: {
      threatLevel: 40,
      hp: 45,
      defense: 14,
      fortitude: 8,
      reflex: 5,
      will: 6,
      perception: 7,
      movement: 6,
      size: 'medium',
      senses: 'Percebe vibrações no piso.',
      notes: 'Enfraquece perto de luz fria.',
      attacks: [
        {
          name: 'Golpe de argila',
          test: 'Luta +8',
          damage: '2d6+4',
          range: 'Corpo a corpo',
          critical: '20/x2',
          effect: 'Reduz o deslocamento em 3m até o próximo turno.',
        },
      ],
      resistances: [{ damageType: 'Impacto', value: 5, kind: 'resistance' }],
      abilities: [
        {
          name: 'Corpo maleável',
          description:
            'Pode atravessar frestas estreitas sem perder a forma por completo.',
          actionCost: 'Passiva',
        },
      ],
    },
  });

  await ensureDemoMonster(tx, {
    campaignId: campaignOne.id,
    ownerUserId: gm.id,
    name: 'Espectro do Relógio Parado',
    description: 'Aparição presa ao último minuto de um relógio de estação.',
    data: {
      vd: 60,
      element: 'knowledge',
      creatureType: 'Aparição',
      size: 'medium',
      defense: 20,
      hp: { max: 90, bloodied: 45 },
      presenceDisturbance: {
        dt: 20,
        damageFormula: '2d8+2',
        immunityNex: 50,
      },
      senses: 'Percebe o tempo parado ao redor.',
      movement: '9m',
      resistances: 'Conhecimento 5',
      vulnerabilities: 'Energia',
      attributes: {
        agility: 2,
        strength: 1,
        intellect: 4,
        presence: 3,
        vigor: 2,
      },
      skills: [
        { slug: 'ocultismo', bonus: 12 },
        { slug: 'percepcao', bonus: 9 },
      ],
      attacks: [
        {
          id: 'atk-ponteiro',
          name: 'Ponteiro Cortante',
          attackAttribute: 'presence',
          attackBonus: 10,
          damageFormula: '2d6+4',
          criticalRange: 19,
          criticalMultiplier: 3,
          damageType: 'Conhecimento',
          notes: 'O alvo sente o tempo passar mais devagar.',
        },
      ],
      abilities: [
        {
          id: 'ab-hora-parada',
          name: 'Hora Parada',
          actionType: 'reaction',
          description: 'Reage a ataques físicos com um sino abafado.',
        },
      ],
      fearEnigma: 'Um relógio quebrado marca sempre o mesmo minuto perto dela.',
    },
  });

  await ensureDemoMonster(tx, {
    campaignId: campaignOne.id,
    ownerUserId: gm.id,
    name: 'Criatura do Corredor Sem Portas',
    description:
      'Bestas pequenas que se movem entre paredes quando ninguém olha.',
    data: {
      vd: 40,
      element: 'fear',
      creatureType: 'Aberração',
      size: 'small',
      defense: 16,
      hp: { max: 55, bloodied: 27 },
      presenceDisturbance: {
        dt: 15,
        damageFormula: '1d8+2',
        immunityNex: 40,
      },
      senses: 'Visão no escuro.',
      movement: '12m',
      resistances: 'Medo 5',
      vulnerabilities: 'Fogo',
      attributes: {
        agility: 4,
        strength: 2,
        intellect: 1,
        presence: 2,
        vigor: 2,
      },
      skills: [
        { slug: 'furtividade', bonus: 11 },
        { slug: 'luta', bonus: 6 },
      ],
      attacks: [
        {
          id: 'atk-mordida',
          name: 'Mordida Rápida',
          attackAttribute: 'agility',
          attackBonus: 9,
          damageFormula: '1d6+3',
          criticalRange: 20,
          criticalMultiplier: 2,
          damageType: 'Perfurante',
          notes: 'Pode se esconder como ação de movimento.',
        },
      ],
      abilities: [
        {
          id: 'ab-passo-parede',
          name: 'Passo entre Paredes',
          actionType: 'movement',
          description: 'Atravessa uma parede fina uma vez por rodada.',
        },
      ],
      fearEnigma:
        'Corredores compridos demais para o prédio entregam sua presença.',
    },
  });

  await ensureDemoMonster(tx, {
    campaignId: campaignTwo.id,
    ownerUserId: gm.id,
    name: 'Guardião de Cera Negra',
    description:
      'Sentinela de cera que protege o painel de partidas da estação.',
    data: {
      vd: 80,
      element: 'death',
      creatureType: 'Constructo',
      size: 'large',
      defense: 24,
      hp: { max: 130, bloodied: 65 },
      presenceDisturbance: {
        dt: 25,
        damageFormula: '2d10+4',
        immunityNex: 60,
      },
      senses: 'Percebe calor e movimento.',
      movement: '6m',
      resistances: 'Frio 10, Perfurante 5',
      vulnerabilities: 'Fogo',
      attributes: {
        agility: 0,
        strength: 5,
        intellect: 0,
        presence: 2,
        vigor: 4,
      },
      skills: [
        { slug: 'luta', bonus: 12 },
        { slug: 'vontade', bonus: 10 },
      ],
      attacks: [
        {
          id: 'atk-machado-cera',
          name: 'Braço de Cera',
          attackAttribute: 'strength',
          attackBonus: 11,
          damageFormula: '2d8+5',
          criticalRange: 20,
          criticalMultiplier: 3,
          damageType: 'Impacto',
          notes: 'Deixa resíduos pegajosos no alvo.',
        },
      ],
      abilities: [
        {
          id: 'ab-vedacao',
          name: 'Vedação de Cera',
          actionType: 'standard',
          description: 'Fecha uma saída próxima até ser derretida ou quebrada.',
        },
      ],
      fearEnigma:
        'A cera derrete antes de tocar o chão quando o guardião desperta.',
    },
  });

  await ensureDemoItem(tx, {
    campaignId: campaignOne.id,
    ownerUserId: gm.id,
    name: 'Lâmina de Sinalização',
    description: 'Faca curta usada para abrir caixas e marcar caminhos.',
    space: 1,
    data: {
      schemaVersion: 1,
      equipmentType: 'weapon',
      category: 1,
      weapon: {
        proficiency: 'Armas simples',
        grip: 'Uma mão',
        range: 'Corpo a corpo',
        damageFormula: '1d8+2',
        damageType: 'Cortante',
        criticalThreshold: 20,
        criticalMultiplier: 2,
      },
      effects: [
        {
          name: 'Marca refletora',
          summary:
            'Reflete luz fraca e deixa um rastro visível por alguns minutos.',
        },
      ],
      notes: 'Cabo envolto em fita clara para não se perder no escuro.',
    },
  });

  await ensureDemoItem(tx, {
    campaignId: campaignOne.id,
    ownerUserId: gm.id,
    name: 'Casaco de Lona Reforçada',
    description:
      'Casaco impermeável com placas discretas costuradas por dentro.',
    space: 2,
    data: {
      schemaVersion: 1,
      equipmentType: 'protection',
      category: 2,
      protection: {
        defenseBonus: 2,
        penalty: 0,
        notes: 'Protege contra rasgos e frio sem limitar os braços.',
      },
      effects: [
        {
          name: 'Forro térmico',
          summary: 'Mantém o portador aquecido em ambientes úmidos.',
        },
      ],
      notes: 'Costuras reforçadas nos ombros e nos cotovelos.',
    },
  });

  await ensureDemoItem(tx, {
    campaignId: campaignOne.id,
    ownerUserId: gm.id,
    name: 'Kit de Primeiros Socorros',
    description:
      'Bolsa compacta com bandagens, antisséptico e tesoura sem ponta.',
    space: 1,
    data: {
      schemaVersion: 1,
      equipmentType: 'general',
      category: 1,
      effects: [
        {
          name: 'Primeiros cuidados',
          summary:
            'Fornece os suprimentos básicos para estabilizar um ferimento.',
        },
      ],
      notes: 'Conferir a validade dos itens após cada missão.',
    },
  });

  await ensureDemoItem(tx, {
    campaignId: campaignTwo.id,
    ownerUserId: gm.id,
    name: 'Relógio de Agulha Invertida',
    description: 'Relógio de pulso cuja agulha dos segundos gira para trás.',
    space: 1,
    data: {
      schemaVersion: 1,
      equipmentType: 'paranormal',
      category: 4,
      paranormal: {
        element: 'energy',
        costPe: 4,
        activation: 'Ação padrão',
        sideEffect:
          'A agulha gira ao contrário e o portador sente frio no pulso.',
      },
      effects: [
        {
          name: 'Pulso alterado',
          summary: 'Avisa quando uma fonte de energia próxima oscila.',
        },
      ],
      notes: 'Não funciona perto de imãs fortes.',
    },
  });

  await ensureDemoItem(tx, {
    campaignId: campaignTwo.id,
    ownerUserId: gm.id,
    name: 'Munição de Fósforo Frio',
    description: 'Cartuchos com ponta fosforescente que brilha sem calor.',
    space: 1,
    data: {
      schemaVersion: 1,
      equipmentType: 'ammunition',
      category: 0,
      effects: [
        {
          name: 'Rastro luminoso',
          summary: 'Marca brevemente o ponto de impacto com luz pálida.',
        },
      ],
      notes: 'Pacote com dez unidades.',
    },
  });

  await ensureDemoItem(tx, {
    campaignId: campaignTwo.id,
    ownerUserId: gm.id,
    name: 'Bússola de Latão Cego',
    description: 'Bússola antiga cuja agulha aponta para lugares sem norte.',
    space: 1,
    data: {
      schemaVersion: 1,
      equipmentType: 'accessory',
      category: 2,
      effects: [
        {
          name: 'Orientação incerta',
          summary: 'Vibra de leve quando o portador muda de direção.',
        },
      ],
      notes: 'A tampa traz arranhões que parecem mapas incompletos.',
    },
  });

  const clueOne = await ensureDemoClue(tx, {
    campaignId: campaignOne.id,
    gmLabel: 'Bilhete na Portaria',
    title: 'Aviso do Zelador',
    privateNotes: 'Entregar ao grupo depois da primeira visita ao farol.',
    style: 'handwritten-letter',
    text: 'Não use o elevador depois que as luzes do corredor apagarem.',
  });
  await ensureDemoClue(tx, {
    campaignId: campaignOne.id,
    gmLabel: 'Registro da Caixa D’Água',
    title: 'Manutenção Interrompida',
    privateNotes: 'Pista sobre a última visita técnica ao farol.',
    style: 'typewritten-report',
    text: 'A bomba foi desligada às 23h40 e religada sem registro de responsável.',
  });
  await ensureDemoClue(tx, {
    campaignId: campaignTwo.id,
    gmLabel: 'Recorte do Bairro',
    title: 'Queda de Energia na Rua das Flores',
    privateNotes: 'Pista inicial do segundo caso.',
    style: 'newspaper-clipping',
    text: 'Moradores relatam um anúncio de trem vindo da estação abandonada.',
  });

  await ensureDemoClueBoardEntry(tx, {
    campaignId: campaignOne.id,
    clueId: clueOne.id,
    publishedByUserId: gm.id,
  });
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
