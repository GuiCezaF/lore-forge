import { Logger } from '@nestjs/common';
import { CampaignsService } from '../campaigns/campaigns.service';
import type { CampaignCharactersService } from '../campaigns/campaign-characters.service';
import { CharactersService } from '../characters/characters.service';
import type { Database } from '../database/database.types';
import { ItemsService } from '../items/items.service';
import type { MediaService } from '../media/media.service';
import { MonstersService } from '../monsters/monsters.service';
import { RulesService, type RulesetCatalog } from '../rules/rules.service';
import type { UsersService } from '../users/users.service';
import { CACHE_KEYS } from './cache-keys';
import { RedisCacheService } from './redis-cache.service';
import type { RedisClientLike } from './redis-client-like';

interface FakeRedisClient extends RedisClientLike {
  status: string;
  connect: jest.Mock<Promise<void>, []>;
  ping: jest.Mock<Promise<string>, []>;
  get: jest.Mock<Promise<string | null>, [string]>;
  set: jest.Mock<Promise<'OK'>, [string, string, 'EX', number]>;
  del: jest.Mock<Promise<number>, string[]>;
  incr: jest.Mock<Promise<number>, [string]>;
  quit: jest.Mock<Promise<'OK'>, []>;
  disconnect: jest.Mock<void, [boolean?]>;
  on: jest.Mock<FakeRedisClient, [string, (...args: unknown[]) => void]>;
}

function createFakeRedisClient(
  store = new Map<string, string>(),
): FakeRedisClient {
  const client: FakeRedisClient = {
    status: 'ready',
    connect: jest.fn(() => {
      client.status = 'ready';
      return Promise.resolve();
    }),
    ping: jest.fn(() => Promise.resolve('PONG')),
    get: jest.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
    set: jest.fn<Promise<'OK'>, [string, string, 'EX', number]>(
      (key, value) => {
        store.set(key, value);
        return Promise.resolve('OK');
      },
    ),
    del: jest.fn((...keys: string[]) => {
      let deleted = 0;
      for (const key of keys) {
        if (store.delete(key)) {
          deleted += 1;
        }
      }
      return Promise.resolve(deleted);
    }),
    incr: jest.fn((key: string) => {
      const current = Number.parseInt(store.get(key) ?? '0', 10);
      const next = (Number.isFinite(current) ? current : 0) + 1;
      store.set(key, String(next));
      return Promise.resolve(next);
    }),
    quit: jest.fn(() => {
      client.status = 'end';
      return Promise.resolve('OK');
    }),
    disconnect: jest.fn(() => {
      client.status = 'end';
    }),
    on: jest.fn<FakeRedisClient, [string, (...args: unknown[]) => void]>(
      () => client,
    ),
  };
  return client;
}

function createCache(store = new Map<string, string>()) {
  const fakeClient = createFakeRedisClient(store);
  const service = RedisCacheService.createForTesting({
    client: fakeClient,
    keyPrefix: 'lf:test:unit',
    listTtlSeconds: 300,
    rulesetTtlSeconds: 900,
  });
  return { service, fakeClient, store };
}

interface SelectChain {
  from: jest.Mock<SelectChain, []>;
  innerJoin: jest.Mock<SelectChain, []>;
  leftJoin: jest.Mock<SelectChain, []>;
  where: jest.Mock<Promise<unknown[]>, []>;
}

function buildSelectDb(rowsSequence: unknown[][]): {
  select: jest.Mock<SelectChain, []>;
} {
  let index = 0;
  return {
    select: jest.fn(() => {
      const rows = rowsSequence[index] ?? [];
      index += 1;
      const chain: SelectChain = {
        from: jest.fn(() => chain),
        innerJoin: jest.fn(() => chain),
        leftJoin: jest.fn(() => chain),
        where: jest.fn(() => Promise.resolve(rows)),
      };
      return chain;
    }),
  };
}

function asDatabase(db: { select: jest.Mock<SelectChain, []> }): Database {
  return db as never;
}

function asStub<T>(value: Partial<T>): T {
  return value as never;
}

describe('RedisCacheService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('configures TLS and prefix isolation without logging REDIS_URL', async () => {
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const previousUrl = process.env.REDIS_URL;
    const previousPrefix = process.env.REDIS_KEY_PREFIX;
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.REDIS_URL =
      'rediss://default:super-secret-token@example.upstash.io:6379';
    delete process.env.REDIS_KEY_PREFIX;
    process.env.NODE_ENV = 'test';

    const service = RedisCacheService.createForTesting({
      client: createFakeRedisClient(),
    });
    expect(service.getKeyPrefix()).toMatch(/^lf:test:[0-9a-f]{8}$/);
    expect(service.getListTtlSeconds()).toBe(300);
    expect(service.getRulesetTtlSeconds()).toBe(900);

    process.env.REDIS_KEY_PREFIX = 'lf:prod';
    const isolatedTestService = RedisCacheService.createForTesting({
      client: createFakeRedisClient(),
    });
    expect(isolatedTestService.getKeyPrefix()).toMatch(/^lf:test:[0-9a-f]{8}$/);

    const tlsOptions = RedisCacheService.buildClientOptions(
      'REDISS://default:super-secret-token@example.upstash.io:6379',
    );
    expect(tlsOptions.tls).toEqual({});
    expect(tlsOptions.lazyConnect).toBe(true);
    expect(tlsOptions.enableOfflineQueue).toBe(false);
    const plainOptions = RedisCacheService.buildClientOptions(
      'redis://localhost:6379',
    );
    expect(plainOptions.tls).toBeUndefined();

    await service.onModuleDestroy();
    for (const call of warnSpy.mock.calls) {
      expect(String(call[0])).not.toContain('super-secret-token');
    }

    process.env.REDIS_URL = previousUrl;
    if (previousPrefix === undefined) {
      delete process.env.REDIS_KEY_PREFIX;
    } else {
      process.env.REDIS_KEY_PREFIX = previousPrefix;
    }
    process.env.NODE_ENV = previousNodeEnv;
  });

  it('fails open on Redis errors, timeouts, and malformed JSON', async () => {
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const { service, fakeClient, store } = createCache();

    store.set('lf:test:unit:campaigns:list:u1', '{bad-json');
    const parsedFallback = await service.getOrSet(
      CACHE_KEYS.campaignsList('u1'),
      300,
      () => Promise.resolve(['db-value']),
    );
    expect(parsedFallback).toEqual(['db-value']);

    fakeClient.get.mockRejectedValueOnce(new Error('Connection timed out'));
    fakeClient.set.mockRejectedValueOnce(
      new Error('Failed rediss://default:secret@upstash.io:6379'),
    );
    const errorFallback = await service.getOrSet(
      CACHE_KEYS.campaignsList('u2'),
      300,
      () => Promise.resolve(['fresh-db-value']),
    );
    expect(errorFallback).toEqual(['fresh-db-value']);
    expect(warnSpy).toHaveBeenCalled();
    for (const call of warnSpy.mock.calls) {
      expect(String(call[0])).not.toContain('secret@upstash.io');
    }

    await service.onModuleDestroy();
    expect(fakeClient.quit).toHaveBeenCalled();
  });

  it('caches ruleset catalog with ruleset TTL and skips repeat DB reads', async () => {
    const { service, fakeClient } = createCache();
    const db = buildSelectDb([
      [
        {
          id: 'rs-1',
          version: 'op-rpg-1.3',
          name: 'OP 1.3',
          minNex: 5,
          maxNex: 99,
          nexStep: 5,
          isActive: true,
        },
      ],
      [],
      [],
      [],
      [],
      [],
      [],
      [],
      [],
      [],
    ]);
    const rulesService = new RulesService(asDatabase(db), service);

    const first: RulesetCatalog = await rulesService.getCatalog('op-rpg-1.3');
    const second: RulesetCatalog = await rulesService.getCatalog('op-rpg-1.3');

    expect(first).toEqual(second);
    expect(db.select).toHaveBeenCalledTimes(10);
    expect(fakeClient.set).toHaveBeenCalledWith(
      'lf:test:unit:ruleset:op-rpg-1.3',
      expect.any(String),
      'EX',
      900,
    );
  });

  it('serves cached lists per userId across campaigns, monsters, items, and characters', async () => {
    const { service, fakeClient } = createCache();

    const campaignDb = buildSelectDb([
      [
        {
          id: 'camp-1',
          ownerUserId: 'u1',
          name: 'Caso A',
          description: null,
          coverImageAssetId: null,
          deletedAt: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      [],
    ]);
    const campaignsService = new CampaignsService(
      asDatabase(campaignDb),
      asStub<UsersService>({}),
      asStub<CampaignCharactersService>({}),
      undefined,
      service,
    );
    expect(await campaignsService.listMyCampaigns('u1')).toHaveLength(1);
    expect(await campaignsService.listMyCampaigns('u1')).toHaveLength(1);
    expect(campaignDb.select).toHaveBeenCalledTimes(2);

    const listCampaignsStub = asStub<CampaignsService>({
      listMyCampaigns: jest.fn(() =>
        Promise.resolve([
          {
            id: 'camp-1',
            ownerUserId: 'u1',
            name: 'Caso A',
            description: null,
            coverImageAssetId: null,
            deletedAt: null,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ]),
      ),
    });

    const monstersDb = buildSelectDb([
      [
        {
          id: 'mon-1',
          ownerUserId: null,
          campaignId: null,
          sourceMonsterId: null,
          scope: 'system',
          name: 'Vulto',
          description: null,
          data: {},
          imageAssetId: null,
          locked: true,
          deletedAt: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    ]);
    const monstersService = new MonstersService(
      asDatabase(monstersDb),
      listCampaignsStub,
      service,
    );
    expect(await monstersService.listMyMonsters('u1')).toHaveLength(1);
    expect(await monstersService.listMyMonsters('u1')).toHaveLength(1);
    expect(monstersDb.select).toHaveBeenCalledTimes(1);

    const itemsDb = buildSelectDb([
      [
        {
          id: 'item-1',
          ownerUserId: null,
          campaignId: null,
          sourceItemId: null,
          scope: 'system',
          kind: 'item',
          name: 'Lanterna',
          description: null,
          space: 1,
          data: {},
          imageAssetId: null,
          locked: true,
          deletedAt: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    ]);
    const itemsService = new ItemsService(
      asDatabase(itemsDb),
      listCampaignsStub,
      service,
    );
    expect(await itemsService.listMyItems('u1')).toHaveLength(1);
    expect(await itemsService.listMyItems('u1')).toHaveLength(1);
    expect(itemsDb.select).toHaveBeenCalledTimes(1);

    const charactersDb = buildSelectDb([
      [
        {
          id: 'char-1',
          campaignId: null,
          campaignAttachedAt: null,
          statusChangedAt: '2026-01-01T00:00:00.000Z',
          archiveReason: null,
          ownerUserId: 'u1',
          sourceCharacterId: null,
          kind: 'pc',
          status: 'draft',
          npcMode: null,
          rulesetVersion: 'op-rpg-1.3',
          name: 'Agente',
          concept: null,
          gender: null,
          age: null,
          appearance: null,
          personality: null,
          history: null,
          objective: null,
          playerNotes: null,
          origin: null,
          characterClass: null,
          path: null,
          nex: 5,
          prestigePoints: 0,
          agility: 1,
          strength: 1,
          intellect: 1,
          presence: 1,
          vigor: 1,
          maxHp: null,
          maxSan: null,
          maxEp: null,
          epLimit: null,
          defense: null,
          dodge: null,
          block: null,
          movement: null,
          carryCapacity: null,
          imageAssetId: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      [],
    ]);
    const charactersService = new CharactersService(
      asDatabase(charactersDb),
      listCampaignsStub,
      asStub<RulesService>({}),
      asStub<MediaService>({}),
      undefined,
      undefined,
      service,
    );
    expect(await charactersService.listMyCharacters('u1')).toHaveLength(1);
    expect(await charactersService.listMyCharacters('u1')).toHaveLength(1);
    expect(await charactersService.listNpcsForGm('u1')).toHaveLength(0);
    expect(await charactersService.listNpcsForGm('u1')).toHaveLength(0);
    expect(charactersDb.select).toHaveBeenCalledTimes(2);
    expect(fakeClient.set).toHaveBeenCalledWith(
      'lf:test:unit:campaigns:list:u1',
      expect.any(String),
      'EX',
      300,
    );
    expect(fakeClient.set).toHaveBeenCalledWith(
      'lf:test:unit:monsters:list:u1:v0',
      expect.any(String),
      'EX',
      300,
    );
    expect(fakeClient.set).toHaveBeenCalledWith(
      'lf:test:unit:items:list:u1:v0',
      expect.any(String),
      'EX',
      300,
    );
    expect(fakeClient.set).toHaveBeenCalledWith(
      'lf:test:unit:characters:list:u1',
      expect.any(String),
      'EX',
      300,
    );
    expect(fakeClient.set).toHaveBeenCalledWith(
      'lf:test:unit:npcs:list:u1',
      expect.any(String),
      'EX',
      300,
    );
  });

  it('invalidates user and catalog keys explicitly after mutations', async () => {
    const { service, store } = createCache();
    await service.setJson(CACHE_KEYS.campaignsList('u1'), ['a'], 300);
    await service.setJson(CACHE_KEYS.monstersList('u1', 0), ['m'], 300);
    await service.setJson(CACHE_KEYS.itemsList('u1', 0), ['i'], 300);
    await service.setJson(CACHE_KEYS.charactersList('u1'), ['c'], 300);
    await service.setJson(CACHE_KEYS.npcsList('u1'), ['n'], 300);
    await service.setJson(CACHE_KEYS.ruleset('op-rpg-1.3'), { v: 1 }, 900);

    await service.invalidateCampaignsList(['u1', null, 'u1']);
    await service.invalidateMonstersList(['u1']);
    await service.invalidateItemsList(['u1']);
    await service.invalidateCharactersList(['u1']);
    await service.invalidateNpcsList(['u1']);
    await service.invalidateRuleset('op-rpg-1.3');
    const nextVersion = await service.bumpCatalogVersion();

    expect(nextVersion).toBe(1);
    expect(store.get('lf:test:unit:catalog:v')).toBe('1');
    expect(await service.getJson(CACHE_KEYS.campaignsList('u1'))).toBeNull();
    expect(await service.getJson(CACHE_KEYS.monstersList('u1', 0))).toBeNull();
    expect(await service.getJson(CACHE_KEYS.itemsList('u1', 0))).toBeNull();
    expect(await service.getJson(CACHE_KEYS.charactersList('u1'))).toBeNull();
    expect(await service.getJson(CACHE_KEYS.npcsList('u1'))).toBeNull();
    expect(await service.getJson(CACHE_KEYS.ruleset('op-rpg-1.3'))).toBeNull();
  });
});
