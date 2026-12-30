import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { inArray } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { io, type Socket as ClientSocket } from 'socket.io-client';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { RedisCacheService } from '../src/cache/redis-cache.service';
import { CampaignsService } from '../src/campaigns/campaigns.service';
import { DATABASE } from '../src/database/database.constants';
import type { Database } from '../src/database/database.types';
import {
  campaignClues,
  campaignMembers,
  campaigns,
  characterSelections,
  characters,
  clueGrants,
  items,
  ruleOptions,
} from '../src/database/schema';
import { UsersService } from '../src/users/users.service';

const RULESET_SLUGS = {
  aprenderRitual: 'aprender-ritual',
  transcender: 'transcender',
} as const;

type RuleOptionResponse = {
  slug: string;
  minNex: number;
  maxRank: number;
  requiredClassSlug: string | null;
  data: Record<string, unknown> | null;
};
type RulesetResponse = {
  origins: Array<{ slug: string }>;
  classes: Array<{ paths: Array<{ slug: string }> }>;
  powers: RuleOptionResponse[];
  rituals: RuleOptionResponse[];
};
type PatentResponse = { slug: string };
type CharacterResponse = {
  id: string;
  prestigePoints: number;
  patent: PatentResponse;
};
type EditDraftResponse = { prestigePoints: number; patent: PatentResponse };
type InventoryEntryResponse = { id: string; category: number };
type InventoryResponse = {
  patent: Record<string, unknown>;
  items: InventoryEntryResponse[];
  clues: Array<{ id: string }>;
};
type PlayStateResponse = { prestigePoints: number; patent: PatentResponse };
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function waitForSocketEvent<T = Record<string, unknown>>(
  socket: ClientSocket,
  event: string,
  predicate?: (payload: unknown) => boolean,
  timeoutMs = 5000,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeoutMs);
    const handler = (payload: unknown): void => {
      if (predicate && !predicate(payload)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload as T);
    };
    socket.on(event, handler);
  });
}

function connectRealtime(
  baseUrl: string,
  token: string,
): Promise<ClientSocket> {
  return new Promise<ClientSocket>((resolve, reject) => {
    const socket = io(`${baseUrl}/play-sessions`, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      timeout: 5000,
      autoConnect: false,
      auth: { token },
    });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (error) => {
      socket.close();
      reject(error);
    });
    socket.connect();
  });
}

function optionValue(
  kind: 'ritual' | 'power',
  slug: string,
  name: string,
  minNex: number,
  maxRank: number,
  data: Record<string, unknown>,
) {
  return {
    rulesetVersion: 'op-rpg-1.3',
    kind,
    slug,
    name,
    minNex,
    maxRank,
    requiredClassSlug: null,
    data,
  };
}
describe('Patents and rituals by build (e2e)', () => {
  let app: INestApplication<App>;
  let baseUrl: string;
  let database: Database;
  let cache: RedisCacheService;
  let usersService: UsersService;
  let authService: AuthService;
  let campaignsService: CampaignsService;
  let gm: { id: string; token: string };
  let player: { id: string; token: string };
  let gt: string;
  let pt: string;
  const createdCharacterIds: string[] = [];
  const createdCampaignIds: string[] = [];
  const createdItemIds: string[] = [];
  const createdClueIds: string[] = [];

  const api = (token: string) => {
    const headers = { Authorization: `Bearer ${token}` };
    const server = request(app.getHttpServer());
    return {
      get: (path: string) => server.get(path).set(headers),
      post: (path: string) => server.post(path).set(headers),
      patch: (path: string) => server.patch(path).set(headers),
      put: (path: string) => server.put(path).set(headers),
      delete: (path: string) => server.delete(path).set(headers),
    };
  };
  async function createUser(sub: string, name: string) {
    const user = await usersService.upsertGoogleUser({
      sub,
      email: `${sub}@loreforge.test`,
      name,
    });
    const session = await authService.createSession(user);
    return { id: user.id, token: session.accessToken };
  }
  async function createCampaign(name: string, addPlayer = false) {
    const campaign = await campaignsService.createCampaign(gm.id, { name });
    createdCampaignIds.push(campaign.id);
    if (addPlayer) {
      await database
        .insert(campaignMembers)
        .values({ campaignId: campaign.id, userId: player.id })
        .onConflictDoNothing();
    }
    return campaign.id;
  }
  async function insertActiveCampaignPc(options: {
    campaignId: string;
    ownerUserId: string;
    name: string;
    characterClass?: string | null;
    nex?: number;
    intellect?: number;
    prestigePoints?: number;
  }): Promise<string> {
    const now = new Date().toISOString();
    const [row] = await database
      .insert(characters)
      .values({
        campaignId: options.campaignId,
        ownerUserId: options.ownerUserId,
        kind: 'pc',
        status: 'active',
        name: options.name,
        characterClass: options.characterClass ?? null,
        nex: options.nex ?? 5,
        prestigePoints: options.prestigePoints ?? 0,
        intellect: options.intellect ?? 1,
        campaignAttachedAt: now,
      })
      .returning({ id: characters.id });
    createdCharacterIds.push(row.id);
    return row.id;
  }
  const ritualPath = (characterId: string, ritual: string) =>
    `/characters/${characterId}/rituals/${ritual}`;
  async function failRitual(
    characterId: string,
    ritual: string,
    rank = 1,
    token = pt,
  ): Promise<string> {
    const response = await api(token)
      .put(ritualPath(characterId, ritual))
      .send({ rank })
      .expect(400);
    return (response.body as { message: string }).message;
  }
  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
    database = moduleFixture.get(DATABASE);
    cache = moduleFixture.get(RedisCacheService);
    usersService = moduleFixture.get(UsersService);
    authService = moduleFixture.get(AuthService);
    campaignsService = moduleFixture.get(CampaignsService);
    gm = await createUser('patents-rituals-e2e-gm', 'Patents E2E GM');
    player = await createUser(
      'patents-rituals-e2e-player',
      'Patents E2E Player',
    );
    gt = gm.token;
    pt = player.token;
  });

  afterAll(async () => {
    try {
      const now = new Date().toISOString();
      if (createdCharacterIds.length > 0) {
        await database
          .delete(clueGrants)
          .where(inArray(clueGrants.characterId, createdCharacterIds));
      }
      if (createdClueIds.length > 0) {
        await database
          .delete(campaignClues)
          .where(inArray(campaignClues.id, createdClueIds));
      }
      if (createdItemIds.length > 0) {
        await database.delete(items).where(inArray(items.id, createdItemIds));
      }
      if (createdCharacterIds.length > 0) {
        await database
          .update(characters)
          .set({ deletedAt: now, updatedAt: now })
          .where(inArray(characters.id, createdCharacterIds));
      }
      if (createdCampaignIds.length > 0) {
        await database
          .update(campaigns)
          .set({ deletedAt: now, updatedAt: now })
          .where(inArray(campaigns.id, createdCampaignIds));
      }
      const trackedKeys = cache.getTrackedKeys();
      if (trackedKeys.length > 0) {
        await cache.del(...trackedKeys);
      }
    } finally {
      await app.close();
    }
  });

  it('exposes 26 origins and 15 paths', async () => {
    const res = await api(pt).get('/characters/ruleset').expect(200);
    const ruleset = res.body as RulesetResponse;
    const originSlugs = ruleset.origins.map((origin) => origin.slug);
    const pathSlugs = ruleset.classes.flatMap((c) =>
      c.paths.map((path) => path.slug),
    );
    expect(ruleset.origins).toHaveLength(26);
    expect(originSlugs).toEqual(
      expect.arrayContaining(['investigador', 'lutador', 'artista']),
    );
    expect(originSlugs).not.toContain('ludico');
    expect(pathSlugs).toHaveLength(15);
    expect(pathSlugs).toEqual(
      expect.arrayContaining([
        'operacoes-especiais',
        'tropa-de-choque',
        'intuitivo',
      ]),
    );
  });

  it('unlocks ritual options across classes', async () => {
    const res = await api(pt).get('/characters/ruleset').expect(200);
    const ruleset = res.body as RulesetResponse;
    const rituals = ruleset.rituals;
    expect(rituals.length).toBeGreaterThan(0);
    expect(rituals.every((ritual) => ritual.requiredClassSlug === null)).toBe(
      true,
    );
    expect(
      [...new Set(rituals.map((ritual) => ritual.minNex))].sort(
        (left, right) => left - right,
      ),
    ).toEqual([5, 25, 55, 85]);
    const aprenderRitual = ruleset.powers.find(
      (power) => power.slug === RULESET_SLUGS.aprenderRitual,
    );
    const transcender = ruleset.powers.find(
      (power) => power.slug === RULESET_SLUGS.transcender,
    );
    expect(aprenderRitual).toMatchObject({ minNex: 5, maxRank: 5 });
    expect(transcender).toMatchObject({ minNex: 15, maxRank: 6 });
  });

  it('returns normalized option data', async () => {
    const structuredRitual = {
      schemaVersion: 1,
      circle: 2,
      baseCostPe: 3,
      elements: ['blood', 'knowledge'],
      execution: 'Padrão',
      range: 'Curto',
      target: '1 ser',
      duration: 'Instantâneo',
      resistance: 'Fortitude',
      description: 'Descrição sintética.',
      discente: 'Versão discente.',
      verdadeiro: 'Versão verdadeira.',
      requiresPath99Slug: null,
    };
    const structuredPower = {
      schemaVersion: 1,
      powerKind: 'paranormal',
      element: 'knowledge',
      prerequisites: ['ocultismo'],
      description: 'Poder sintético.',
      affinityDescription: 'Afinidade sintética.',
    };
    const inserted = await database
      .insert(ruleOptions)
      .values([
        optionValue(
          'ritual',
          'e2e-legacy-ritual',
          'Ritual Legado E2E',
          5,
          4,
          {},
        ),
        optionValue('power', 'e2e-legacy-power', 'Poder Legado E2E', 5, 1, {}),
        optionValue(
          'ritual',
          'e2e-structured-ritual',
          'Ritual Estruturado E2E',
          25,
          4,
          structuredRitual,
        ),
        optionValue(
          'power',
          'e2e-structured-power',
          'Poder Estruturado E2E',
          5,
          1,
          structuredPower,
        ),
      ])
      .returning({ id: ruleOptions.id });
    try {
      await cache.invalidateRuleset('op-rpg-1.3');
      const res = await api(pt).get('/characters/ruleset').expect(200);
      const ruleset = res.body as RulesetResponse;
      expect(
        ruleset.rituals.find((ritual) => ritual.slug === 'e2e-legacy-ritual')
          ?.data,
      ).toBeNull();
      expect(
        ruleset.powers.find((power) => power.slug === 'e2e-legacy-power')?.data,
      ).toBeNull();
      expect(
        ruleset.rituals.find((ritual) => ritual.slug === 'cicatrizacao')?.data,
      ).toBeNull();
      expect(
        ruleset.rituals.find(
          (ritual) => ritual.slug === 'e2e-structured-ritual',
        )?.data,
      ).toEqual(structuredRitual);
      expect(
        ruleset.powers.find((power) => power.slug === 'e2e-structured-power')
          ?.data,
      ).toEqual(structuredPower);
    } finally {
      const ids = inserted.map((row) => row.id);
      await database.delete(ruleOptions).where(inArray(ruleOptions.id, ids));
      await cache.invalidateRuleset('op-rpg-1.3');
    }
  });

  it('validates player ritual put', async () => {
    const combatCampaignId = await createCampaign(
      'Ritual Combatente E2E',
      true,
    );
    const combatenteId = await insertActiveCampaignPc({
      campaignId: combatCampaignId,
      ownerUserId: player.id,
      name: 'Combatente Ritual E2E',
      characterClass: 'combatente',
      nex: 5,
      intellect: 1,
    });
    const ineligible = await failRitual(combatenteId, 'cicatrizacao');
    expect(ineligible).toMatch(/Aprender Ritual/);
    await database.insert(characterSelections).values({
      characterId: combatenteId,
      category: 'power',
      name: RULESET_SLUGS.aprenderRitual,
      rank: 1,
    });
    const learned = await api(pt)
      .put(ritualPath(combatenteId, 'cicatrizacao'))
      .send({ rank: 1 })
      .expect(200);
    expect(learned.body).toMatchObject({
      slug: 'cicatrizacao',
      name: 'Cicatrização',
      rank: 1,
      maxRank: 4,
    });
    expect(await failRitual(combatenteId, 'cicatrizacao', 2)).toMatch(
      /círculo máximo/,
    );
    expect(await failRitual(combatenteId, 'detectar-ameacas')).toMatch(
      /no máximo 1 ritual/,
    );
    const updateCurrent = await api(pt)
      .put(ritualPath(combatenteId, 'cicatrizacao'))
      .send({ rank: 1 })
      .expect(200);
    expect(updateCurrent.body).toMatchObject({ slug: 'cicatrizacao', rank: 1 });
    for (const entry of [
      { nex: 25, ritual: 'amaldicoar-armadura' },
      { nex: 55, ritual: 'convocacao-instantanea' },
      { nex: 85, ritual: 'fim-da-existencia' },
    ] as const) {
      const campaignId = await createCampaign(
        `Ritual Círculo ${entry.nex} E2E`,
        true,
      );
      const pcId = await insertActiveCampaignPc({
        campaignId,
        ownerUserId: player.id,
        name: `Combatente Círculo ${entry.nex} E2E`,
        characterClass: 'combatente',
        nex: entry.nex,
        intellect: 3,
      });
      await database.insert(characterSelections).values({
        characterId: pcId,
        category: 'power',
        name: RULESET_SLUGS.aprenderRitual,
        rank: 1,
      });
      expect(await failRitual(pcId, entry.ritual)).toMatch(/círculo máximo/);
    }
    const occultCampaignId = await createCampaign('Ritual Ocultista E2E', true);
    const ocultistaId = await insertActiveCampaignPc({
      campaignId: occultCampaignId,
      ownerUserId: player.id,
      name: 'Ocultista Ritual E2E',
      characterClass: 'ocultista',
      nex: 5,
      intellect: 1,
    });
    await api(pt)
      .put(ritualPath(ocultistaId, 'cicatrizacao'))
      .send({ rank: 1 })
      .expect(200);
    expect(await failRitual(ocultistaId, 'cicatrizacao', 2)).toMatch(
      /círculo máximo/,
    );
  });

  it('allows gm narrative ritual grant', async () => {
    const campaignId = await createCampaign('Ritual GM E2E', true);
    const pcId = await insertActiveCampaignPc({
      campaignId,
      ownerUserId: player.id,
      name: 'Alvo Concessão E2E',
      characterClass: 'combatente',
      nex: 5,
      intellect: 1,
    });
    const granted = await api(gt)
      .put(ritualPath(pcId, 'fim-da-existencia'))
      .send({ rank: 4 })
      .expect(200);
    expect(granted.body).toMatchObject({
      slug: 'fim-da-existencia',
      rank: 4,
      maxRank: 4,
    });
    await failRitual(pcId, 'fim-da-existencia', 5, gt);
    await failRitual(pcId, 'ritual-inexistente', 1, gt);
  });

  it('persists prestigePoints', async () => {
    const createdRes = await api(pt)
      .post('/characters')
      .send({ name: 'Prestígio E2E', prestigePoints: 50 })
      .expect(201);
    const created = createdRes.body as CharacterResponse;
    createdCharacterIds.push(created.id);
    expect(created.prestigePoints).toBe(50);
    expect(created.patent).toMatchObject({
      slug: 'agente-especial',
      creditLimit: 'medium',
      limitsByCategory: { 1: 3, 2: 2, 3: 1, 4: 0 },
    });
    for (const invalid of [-1, 10000, 1.5, '20', null]) {
      await api(pt)
        .post('/characters')
        .send({ name: 'Prestígio Inválido', prestigePoints: invalid })
        .expect(400);
    }
    const draftRes = await api(pt)
      .post('/characters/drafts')
      .send({ origin: 'magnata', prestigePoints: 20 })
      .expect(201);
    const draft = draftRes.body as CharacterResponse;
    createdCharacterIds.push(draft.id);
    expect(draft.prestigePoints).toBe(20);
    expect(draft.patent).toMatchObject({
      slug: 'operador',
      creditLimit: 'high',
      limitsByCategory: { 1: 3, 2: 1, 3: 0, 4: 0 },
    });
    const defaultRes = await api(pt)
      .post('/characters/drafts')
      .send({})
      .expect(201);
    const defaultDraft = defaultRes.body as CharacterResponse;
    createdCharacterIds.push(defaultDraft.id);
    expect(defaultDraft.prestigePoints).toBe(0);
    expect(defaultDraft.patent).toMatchObject({
      slug: 'recruta',
      creditLimit: 'low',
    });
    const highRes = await api(pt)
      .patch(`/characters/${defaultDraft.id}`)
      .send({ prestigePoints: 100 })
      .expect(200);
    const high = highRes.body as CharacterResponse;
    expect(high.prestigePoints).toBe(100);
    expect(high.patent).toMatchObject({
      slug: 'oficial-de-operacoes',
      creditLimit: 'high',
      limitsByCategory: { 1: 3, 2: 3, 3: 2, 4: 1 },
    });
    const updatedRes = await api(pt)
      .patch(`/characters/${draft.id}`)
      .send({ prestigePoints: 100 })
      .expect(200);
    const updated = updatedRes.body as CharacterResponse;
    expect(updated.prestigePoints).toBe(100);
    expect(updated.patent).toMatchObject({
      slug: 'oficial-de-operacoes',
      creditLimit: 'unlimited',
      limitsByCategory: { 1: 3, 2: 3, 3: 2, 4: 1 },
    });
    await api(pt)
      .patch(`/characters/${draft.id}`)
      .send({ prestigePoints: 10000 })
      .expect(400);
    const savedDraftRes = await api(pt)
      .patch(`/characters/${draft.id}/draft`)
      .send({ origin: 'magnata', prestigePoints: 30 })
      .expect(200);
    const savedDraft = savedDraftRes.body as CharacterResponse;
    expect(savedDraft.prestigePoints).toBe(30);
    expect(savedDraft.patent).toMatchObject({
      slug: 'operador',
      creditLimit: 'high',
    });
    const copyRes = await api(pt)
      .post(`/characters/${draft.id}/copy`)
      .expect(201);
    const copy = copyRes.body as CharacterResponse;
    createdCharacterIds.push(copy.id);
    expect(copy.prestigePoints).toBe(30);
    expect(copy.patent).toMatchObject({
      slug: 'operador',
      creditLimit: 'high',
    });
    const activePcId = await insertActiveCampaignPc({
      campaignId: await createCampaign('Revisão Prestígio E2E'),
      ownerUserId: player.id,
      name: 'Ativo Prestígio E2E',
      characterClass: 'ocultista',
      nex: 5,
      prestigePoints: 50,
    });
    const editDraftRes = await api(pt)
      .post(`/characters/${activePcId}/edit-draft`)
      .expect(201);
    const editDraft = editDraftRes.body as EditDraftResponse;
    expect(editDraft.prestigePoints).toBe(50);
    expect(editDraft.patent).toMatchObject({
      slug: 'agente-especial',
      creditLimit: 'medium',
    });
    const savedEditRes = await api(pt)
      .put(`/characters/${activePcId}/edit-draft`)
      .send({ name: 'Revisão Prestígio E2E', prestigePoints: 200 })
      .expect(200);
    const savedEdit = savedEditRes.body as EditDraftResponse;
    expect(savedEdit.prestigePoints).toBe(200);
    expect(savedEdit.patent).toMatchObject({
      slug: 'agente-de-elite',
      creditLimit: 'unlimited',
      limitsByCategory: { 1: 3, 2: 3, 3: 3, 4: 2 },
    });
    await api(pt)
      .put(`/characters/${activePcId}/edit-draft`)
      .send({ name: 'Revisão Inválida', prestigePoints: 10000 })
      .expect(400);
  });

  it('restricts play-state prestigePoints', async () => {
    const campaignId = await createCampaign('Play-state Prestígio E2E', true);
    const pcId = await insertActiveCampaignPc({
      campaignId,
      ownerUserId: player.id,
      name: 'Personagem Play-state E2E',
      characterClass: 'ocultista',
      nex: 5,
    });
    await api(pt)
      .patch(`/characters/${pcId}/play-state`)
      .send({ prestigePoints: 50 })
      .expect(403);
    const [before] = await database
      .select({ prestigePoints: characters.prestigePoints })
      .from(characters)
      .where(inArray(characters.id, [pcId]));
    expect(before?.prestigePoints).toBe(0);
    const socket = await connectRealtime(baseUrl, gt);
    try {
      const presence = waitForSocketEvent(
        socket,
        'session:presence',
        (payload) =>
          isRecord(payload) &&
          payload.action === 'joined' &&
          payload.campaignId === campaignId &&
          payload.userId === gm.id,
      );
      socket.emit('session:join', { campaignId });
      await presence;
      const stateEvent = waitForSocketEvent(
        socket,
        'campaign:state-updated',
        (payload) => isRecord(payload) && payload.characterId === pcId,
      );
      const updatedRes = await api(gt)
        .patch(`/characters/${pcId}/play-state`)
        .send({ prestigePoints: 120 })
        .expect(200);
      const updated = updatedRes.body as PlayStateResponse;
      expect(updated.prestigePoints).toBe(120);
      expect(updated.patent).toMatchObject({
        slug: 'oficial-de-operacoes',
        creditLimit: 'high',
      });
      const event = await stateEvent;
      expect(event).toMatchObject({
        campaignId,
        characterId: pcId,
        state: {
          prestigePoints: 120,
          patent: {
            slug: 'oficial-de-operacoes',
            creditLimit: 'high',
          },
        },
      });
    } finally {
      socket.disconnect();
    }
    const persistedRes = await api(gt)
      .get(`/characters/${pcId}/play-state`)
      .expect(200);
    const persisted = persistedRes.body as PlayStateResponse;
    expect(persisted.prestigePoints).toBe(120);
    expect(persisted.patent.slug).toBe('oficial-de-operacoes');
    await api(gt)
      .patch(`/characters/${pcId}/play-state`)
      .send({ prestigePoints: 10000 })
      .expect(400);
  });

  it('inherits and overrides inventory category', async () => {
    const draftRes = await api(pt)
      .post('/characters/drafts')
      .send({})
      .expect(201);
    const pcId = (draftRes.body as CharacterResponse).id;
    createdCharacterIds.push(pcId);
    const [sourceItem] = await database
      .insert(items)
      .values({
        ownerUserId: player.id,
        scope: 'user',
        kind: 'item',
        name: 'Item Categoria E2E',
        space: 1,
        data: {
          schemaVersion: 1,
          equipmentType: 'general',
          category: 3,
          effects: [],
          notes: 'Item sintético.',
        },
      })
      .returning({ id: items.id });
    createdItemIds.push(sourceItem.id);
    const entryPath = `/characters/${pcId}/inventory`;
    const inheritedRes = await api(pt)
      .post(entryPath)
      .send({ sourceItemId: sourceItem.id, quantity: 1, isEquipped: false })
      .expect(201);
    const inherited = inheritedRes.body as InventoryEntryResponse;
    expect(inherited.category).toBe(3);
    const overriddenRes = await api(pt)
      .post(entryPath)
      .send({
        sourceItemId: sourceItem.id,
        category: 4,
        quantity: 1,
        isEquipped: false,
      })
      .expect(201);
    const overridden = overriddenRes.body as InventoryEntryResponse;
    expect(overridden.category).toBe(4);
    const customRes = await api(pt)
      .post(entryPath)
      .send({
        name: 'Caixa E2E',
        spacePerUnit: 1,
        category: 2,
        quantity: 1,
        isEquipped: false,
      })
      .expect(201);
    const custom = customRes.body as InventoryEntryResponse;
    expect(custom.category).toBe(2);
    await api(pt)
      .post(entryPath)
      .send({
        name: 'Categoria Inválida E2E',
        spacePerUnit: 1,
        category: 5,
        quantity: 1,
        isEquipped: false,
      })
      .expect(400);
    const patchedRes = await api(pt)
      .patch(`${entryPath}/${inherited.id}`)
      .send({ category: 1 })
      .expect(200);
    expect((patchedRes.body as InventoryEntryResponse).category).toBe(1);
    await api(pt)
      .patch(`${entryPath}/${inherited.id}`)
      .send({ category: 5 })
      .expect(400);
    const listRes = await api(pt).get(entryPath).expect(200);
    const inventory = listRes.body as InventoryResponse;
    expect(
      inventory.items.find((entry) => entry.id === inherited.id)?.category,
    ).toBe(1);
    expect(
      inventory.items.find((entry) => entry.id === overridden.id)?.category,
    ).toBe(4);
    expect(
      inventory.items.find((entry) => entry.id === custom.id)?.category,
    ).toBe(2);
  });

  it('reports non-blocking patent limits', async () => {
    const campaignId = await createCampaign('Patente Inventário E2E', true);
    const pcId = await insertActiveCampaignPc({
      campaignId,
      ownerUserId: player.id,
      name: 'Personagem Inventário E2E',
      characterClass: 'combatente',
      nex: 5,
      prestigePoints: 0,
    });
    const [clue] = await database
      .insert(campaignClues)
      .values({
        campaignId,
        kind: 'text',
        gmLabel: 'Pista de Inventário E2E',
        title: 'Pista E2E',
        style: 'plain-document',
        content: { type: 'doc', content: [] },
      })
      .returning({ id: campaignClues.id });
    createdClueIds.push(clue.id);
    await database
      .insert(clueGrants)
      .values({ clueId: clue.id, characterId: pcId });
    const entryPath = `/characters/${pcId}/inventory`;
    const entries: InventoryEntryResponse[] = [];
    for (const [name, category, quantity] of [
      ['Categoria I A', 1, 2],
      ['Categoria I B', 1, 1],
      ['Categoria II', 2, 1],
      ['Categoria III', 3, 1],
      ['Categoria IV', 4, 1],
      ['Categoria 0', 0, 5],
    ] as const) {
      const res = await api(pt)
        .post(entryPath)
        .send({ name, spacePerUnit: 1, category, quantity, isEquipped: false })
        .expect(201);
      entries.push(res.body as InventoryEntryResponse);
    }
    const [oneA, oneB, two, three, four] = entries;
    const overRes = await api(pt).get(entryPath).expect(200);
    const overLimit = overRes.body as InventoryResponse;
    expect(overLimit.items).toHaveLength(6);
    expect(overLimit.clues).toEqual([expect.objectContaining({ id: clue.id })]);
    expect(overLimit.patent).toEqual({
      usedByCategory: { 1: 3, 2: 1, 3: 1, 4: 1 },
      exceededCategories: [1, 2, 3, 4],
      isOverPatentLimit: true,
    });
    for (const id of [two.id, three.id, four.id]) {
      await api(pt).delete(`${entryPath}/${id}`).expect(204);
    }
    for (const id of [oneA.id, oneB.id]) {
      await api(pt)
        .patch(`${entryPath}/${id}`)
        .send({ quantity: 1 })
        .expect(200);
    }
    const withinRes = await api(pt).get(entryPath).expect(200);
    const withinLimit = withinRes.body as InventoryResponse;
    expect(withinLimit.patent).toEqual({
      usedByCategory: { 1: 2, 2: 0, 3: 0, 4: 0 },
      exceededCategories: [],
      isOverPatentLimit: false,
    });
  });
});
