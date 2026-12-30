import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { CACHE_KEYS } from '../src/cache/cache-keys';
import { RedisCacheService } from '../src/cache/redis-cache.service';
import { DATABASE } from '../src/database/database.constants';
import type { Database } from '../src/database/database.types';
import { campaigns, characters, items, monsters } from '../src/database/schema';
import { UsersService } from '../src/users/users.service';

interface NamedEntity {
  id: string;
  name: string;
}

function asNamedList(body: unknown): NamedEntity[] {
  if (!Array.isArray(body)) {
    throw new Error('Expected array response body');
  }
  return body.map((entry) => {
    if (
      typeof entry !== 'object' ||
      entry === null ||
      typeof (entry as Record<string, unknown>).id !== 'string' ||
      typeof (entry as Record<string, unknown>).name !== 'string'
    ) {
      throw new Error('Expected entity with string id and name');
    }
    return {
      id: (entry as Record<string, string>).id,
      name: (entry as Record<string, string>).name,
    };
  });
}

function getId(body: unknown): string {
  if (
    typeof body !== 'object' ||
    body === null ||
    typeof (body as Record<string, unknown>).id !== 'string'
  ) {
    throw new Error('Expected response body with string id');
  }
  return (body as Record<string, string>).id;
}

describe('Redis Listing Cache (e2e)', () => {
  let app: INestApplication<App>;
  let database: Database;
  let cache: RedisCacheService;
  let userAId = '';
  let tokenA = '';
  let tokenB = '';
  const createdCampaignIds: string[] = [];
  const createdMonsterIds: string[] = [];
  const createdItemIds: string[] = [];
  const createdCharacterIds: string[] = [];
  const runSuffix = randomUUID().slice(0, 8);

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.init();

    database = moduleFixture.get(DATABASE);
    cache = moduleFixture.get(RedisCacheService);
    const authService = moduleFixture.get(AuthService);
    const usersService = moduleFixture.get(UsersService);

    const userA = await usersService.upsertGoogleUser({
      sub: `redis-cache-a-${runSuffix}`,
      email: `redis-cache-a-${runSuffix}@example.com`,
      name: `Cache User A ${runSuffix}`,
    });
    const userB = await usersService.upsertGoogleUser({
      sub: `redis-cache-b-${runSuffix}`,
      email: `redis-cache-b-${runSuffix}@example.com`,
      name: `Cache User B ${runSuffix}`,
    });
    userAId = userA.id;
    tokenA = (await authService.createSession(userA)).accessToken;
    tokenB = (await authService.createSession(userB)).accessToken;
  });

  afterAll(async () => {
    try {
      for (const id of createdMonsterIds) {
        await database.delete(monsters).where(eq(monsters.id, id));
      }
      for (const id of createdItemIds) {
        await database.delete(items).where(eq(items.id, id));
      }
      for (const id of createdCharacterIds) {
        await database.delete(characters).where(eq(characters.id, id));
      }
      for (const id of createdCampaignIds) {
        await database.delete(campaigns).where(eq(campaigns.id, id));
      }
      if (cache) {
        const trackedKeys = cache.getTrackedKeys();
        if (trackedKeys.length > 0) {
          await cache.del(...trackedKeys);
        }
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });

  it('connects to live Redis with an isolated test prefix', async () => {
    expect(cache.getKeyPrefix()).toMatch(/^lf:test:/);
    await expect(cache.ping()).resolves.toBe(true);
  });

  it('caches ruleset catalog globally for repeated reads', async () => {
    const first = await request(app.getHttpServer())
      .get('/characters/ruleset')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const cached = await cache.getJson<{ version: string }>(
      CACHE_KEYS.ruleset('op-rpg-1.3'),
    );
    expect(cached).not.toBeNull();
    expect(cached?.version).toBe('op-rpg-1.3');
    expect((first.body as { version: string }).version).toBe('op-rpg-1.3');
  });

  it('isolates campaigns cache per user and revokes on create, update, and delete', async () => {
    const emptyA = await request(app.getHttpServer())
      .get('/campaigns')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(asNamedList(emptyA.body)).toHaveLength(0);
    expect(
      await cache.getJson<NamedEntity[]>(CACHE_KEYS.campaignsList(userAId)),
    ).toEqual([]);

    const created = await request(app.getHttpServer())
      .post('/campaigns')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: `Caso Cache ${runSuffix}` })
      .expect(201);
    const campaignId = getId(created.body);
    createdCampaignIds.push(campaignId);

    expect(
      await cache.getJson<NamedEntity[]>(CACHE_KEYS.campaignsList(userAId)),
    ).toBeNull();

    const listAAfterCreate = await request(app.getHttpServer())
      .get('/campaigns')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const listB = await request(app.getHttpServer())
      .get('/campaigns')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);

    expect(asNamedList(listAAfterCreate.body).map((c) => c.id)).toContain(
      campaignId,
    );
    expect(asNamedList(listB.body).map((c) => c.id)).not.toContain(campaignId);

    await request(app.getHttpServer())
      .patch(`/campaigns/${campaignId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: `Caso Cache Atualizado ${runSuffix}` })
      .expect(200);

    const listAAfterPatch = await request(app.getHttpServer())
      .get('/campaigns')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(
      asNamedList(listAAfterPatch.body).find((c) => c.id === campaignId)?.name,
    ).toBe(`Caso Cache Atualizado ${runSuffix}`);

    await request(app.getHttpServer())
      .delete(`/campaigns/${campaignId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(204);

    const listAAfterDelete = await request(app.getHttpServer())
      .get('/campaigns')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(asNamedList(listAAfterDelete.body).map((c) => c.id)).not.toContain(
      campaignId,
    );
  });

  it('isolates monsters and items caches per user and revokes immediately on mutations', async () => {
    const version = await cache.getCatalogVersion();
    await request(app.getHttpServer())
      .get('/monsters')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/items')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(
      await cache.getJson(CACHE_KEYS.monstersList(userAId, version)),
    ).not.toBeNull();
    expect(
      await cache.getJson(CACHE_KEYS.itemsList(userAId, version)),
    ).not.toBeNull();

    const monsterRes = await request(app.getHttpServer())
      .post('/monsters')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: `Ameaca Cache ${runSuffix}`, scope: 'user' })
      .expect(201);
    const monsterId = getId(monsterRes.body);
    createdMonsterIds.push(monsterId);
    expect(
      await cache.getJson(CACHE_KEYS.monstersList(userAId, version)),
    ).toBeNull();

    const monstersA = asNamedList(
      (
        await request(app.getHttpServer())
          .get('/monsters')
          .set('Authorization', `Bearer ${tokenA}`)
          .expect(200)
      ).body,
    );
    const monstersB = asNamedList(
      (
        await request(app.getHttpServer())
          .get('/monsters')
          .set('Authorization', `Bearer ${tokenB}`)
          .expect(200)
      ).body,
    );
    expect(monstersA.map((m) => m.id)).toContain(monsterId);
    expect(monstersB.map((m) => m.id)).not.toContain(monsterId);

    const itemRes = await request(app.getHttpServer())
      .post('/items')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: `Item Cache ${runSuffix}`, scope: 'user', kind: 'item' })
      .expect(201);
    const itemId = getId(itemRes.body);
    createdItemIds.push(itemId);
    expect(
      await cache.getJson(CACHE_KEYS.itemsList(userAId, version)),
    ).toBeNull();

    const itemsA = asNamedList(
      (
        await request(app.getHttpServer())
          .get('/items')
          .set('Authorization', `Bearer ${tokenA}`)
          .expect(200)
      ).body,
    );
    const itemsB = asNamedList(
      (
        await request(app.getHttpServer())
          .get('/items')
          .set('Authorization', `Bearer ${tokenB}`)
          .expect(200)
      ).body,
    );
    expect(itemsA.map((i) => i.id)).toContain(itemId);
    expect(itemsB.map((i) => i.id)).not.toContain(itemId);

    await request(app.getHttpServer())
      .delete(`/monsters/${monsterId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/items/${itemId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(204);

    expect(
      await cache.getJson(CACHE_KEYS.monstersList(userAId, version)),
    ).toBeNull();
    expect(
      await cache.getJson(CACHE_KEYS.itemsList(userAId, version)),
    ).toBeNull();
  });

  it('isolates characters and NPCs caches per user and revokes on create and delete', async () => {
    await request(app.getHttpServer())
      .get('/characters')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/characters/npcs')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(
      await cache.getJson(CACHE_KEYS.charactersList(userAId)),
    ).not.toBeNull();
    expect(await cache.getJson(CACHE_KEYS.npcsList(userAId))).not.toBeNull();

    const charRes = await request(app.getHttpServer())
      .post('/characters/drafts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: `Agente Cache ${runSuffix}` })
      .expect(201);
    const charId = getId(charRes.body);
    createdCharacterIds.push(charId);
    expect(await cache.getJson(CACHE_KEYS.charactersList(userAId))).toBeNull();

    const npcRes = await request(app.getHttpServer())
      .post('/characters/npcs/drafts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: `NPC Cache ${runSuffix}`, npcMode: 'narrative' })
      .expect(201);
    const npcId = getId(npcRes.body);
    createdCharacterIds.push(npcId);
    expect(await cache.getJson(CACHE_KEYS.npcsList(userAId))).toBeNull();

    const charsA = asNamedList(
      (
        await request(app.getHttpServer())
          .get('/characters')
          .set('Authorization', `Bearer ${tokenA}`)
          .expect(200)
      ).body,
    );
    const charsB = asNamedList(
      (
        await request(app.getHttpServer())
          .get('/characters')
          .set('Authorization', `Bearer ${tokenB}`)
          .expect(200)
      ).body,
    );
    expect(charsA.map((c) => c.id)).toContain(charId);
    expect(charsB.map((c) => c.id)).not.toContain(charId);

    const npcsA = asNamedList(
      (
        await request(app.getHttpServer())
          .get('/characters/npcs')
          .set('Authorization', `Bearer ${tokenA}`)
          .expect(200)
      ).body,
    );
    const npcsB = asNamedList(
      (
        await request(app.getHttpServer())
          .get('/characters/npcs')
          .set('Authorization', `Bearer ${tokenB}`)
          .expect(200)
      ).body,
    );
    expect(npcsA.map((n) => n.id)).toContain(npcId);
    expect(npcsB.map((n) => n.id)).not.toContain(npcId);

    await request(app.getHttpServer())
      .delete(`/characters/${charId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/characters/${npcId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(204);

    expect(await cache.getJson(CACHE_KEYS.charactersList(userAId))).toBeNull();
    expect(await cache.getJson(CACHE_KEYS.npcsList(userAId))).toBeNull();
  });
});
