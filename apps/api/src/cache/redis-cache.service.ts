import { randomUUID } from 'node:crypto';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis, { type RedisOptions } from 'ioredis';
import { getEnvironment } from '../config/environment';
import { CACHE_KEYS } from './cache-keys';
import type { RedisClientLike } from './redis-client-like';

const DEFAULT_PREFIX = 'lf:v1';
const TEST_PREFIX_BASE = 'lf:test:';
const CONNECT_TIMEOUT_MS = 5000;
const COMMAND_TIMEOUT_MS = 2000;
const QUIT_TIMEOUT_MS = 1500;
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 250;
const MAX_RETRY_DELAY_MS = 1000;
const INITIAL_CATALOG_VERSION = 0;

function sanitizeErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = error.code;
    if (typeof code === 'string' && code.length > 0) {
      return `code=${code}`;
    }
  }
  if (error instanceof Error) {
    const message = error.message
      .replace(/rediss?:\/\/\S+/gi, '[redacted-redis-url]')
      .trim();
    return message.slice(0, 120) || 'unknown redis error';
  }
  return 'unknown redis error';
}

function buildRedisClientOptions(redisUrl: string): RedisOptions {
  return {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: CONNECT_TIMEOUT_MS,
    commandTimeout: COMMAND_TIMEOUT_MS,
    tls: redisUrl.toLowerCase().startsWith('rediss://') ? {} : undefined,
    retryStrategy: (attempt: number) => {
      if (attempt > MAX_RETRY_ATTEMPTS) {
        return null;
      }
      return Math.min(attempt * RETRY_BASE_DELAY_MS, MAX_RETRY_DELAY_MS);
    },
  };
}

function resolveKeyPrefix(
  configuredPrefix: string | undefined,
  nodeEnv: string,
): string {
  const normalized = configuredPrefix?.trim().replace(/:+$/, '');
  if (nodeEnv === 'test') {
    if (normalized && normalized.startsWith(TEST_PREFIX_BASE)) {
      return normalized;
    }
    return `${TEST_PREFIX_BASE}${randomUUID().slice(0, 8)}`;
  }
  if (normalized && normalized.length > 0) {
    return normalized;
  }
  return DEFAULT_PREFIX;
}

@Injectable()
export class RedisCacheService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisCacheService.name);
  private readonly client: RedisClientLike | null;
  private readonly keyPrefix: string;
  private readonly listTtlSeconds: number;
  private readonly rulesetTtlSeconds: number;
  private readonly trackedKeys = new Set<string>();
  private connectPromise: Promise<void> | null = null;
  private hasWarnedUnavailable = false;
  private isShuttingDown = false;

  constructor() {
    const env = getEnvironment();
    this.keyPrefix = resolveKeyPrefix(env.REDIS_KEY_PREFIX, env.NODE_ENV);
    this.listTtlSeconds = env.CACHE_LIST_TTL_SECONDS;
    this.rulesetTtlSeconds = env.CACHE_RULESET_TTL_SECONDS;

    try {
      const redisClient = new Redis(
        env.REDIS_URL,
        buildRedisClientOptions(env.REDIS_URL),
      );
      redisClient.on('error', (error: unknown) => {
        this.logWarning('client error', error);
      });
      this.client = redisClient;
    } catch (error: unknown) {
      this.logWarning('initialization failed', error);
      this.client = null;
    }
  }

  static buildClientOptions(redisUrl: string): RedisOptions {
    return buildRedisClientOptions(redisUrl);
  }

  static createForTesting(options: {
    client: RedisClientLike | null;
    keyPrefix?: string;
    listTtlSeconds?: number;
    rulesetTtlSeconds?: number;
  }): RedisCacheService {
    const env = getEnvironment();
    const instance = Object.create(
      RedisCacheService.prototype,
    ) as RedisCacheService;
    Object.assign(instance, {
      logger: new Logger(RedisCacheService.name),
      client: options.client,
      keyPrefix: resolveKeyPrefix(
        options.keyPrefix ?? env.REDIS_KEY_PREFIX,
        env.NODE_ENV,
      ),
      listTtlSeconds: options.listTtlSeconds ?? env.CACHE_LIST_TTL_SECONDS,
      rulesetTtlSeconds:
        options.rulesetTtlSeconds ?? env.CACHE_RULESET_TTL_SECONDS,
      trackedKeys: new Set<string>(),
      connectPromise: null,
      hasWarnedUnavailable: false,
      isShuttingDown: false,
    });
    return instance;
  }

  getKeyPrefix(): string {
    return this.keyPrefix;
  }

  getListTtlSeconds(): number {
    return this.listTtlSeconds;
  }

  getRulesetTtlSeconds(): number {
    return this.rulesetTtlSeconds;
  }

  getTrackedKeys(): string[] {
    return [...this.trackedKeys];
  }

  async ping(): Promise<boolean> {
    const client = await this.ensureConnectedClient();
    if (!client) {
      return false;
    }
    try {
      const reply = await client.ping();
      return reply === 'PONG';
    } catch (error: unknown) {
      this.logWarning('ping failed', error);
      return false;
    }
  }

  async getJson<T>(key: string): Promise<T | null> {
    const client = await this.ensureConnectedClient();
    if (!client) {
      return null;
    }
    const fullKey = this.toFullKey(key);
    try {
      const raw = await client.get(fullKey);
      if (raw === null) {
        return null;
      }
      return JSON.parse(raw) as T;
    } catch (error: unknown) {
      this.logWarning('read failed', error);
      return null;
    }
  }

  async setJson(
    key: string,
    value: unknown,
    ttlSeconds: number,
  ): Promise<boolean> {
    const client = await this.ensureConnectedClient();
    if (!client) {
      return false;
    }
    const safeTtl = Math.max(1, Math.trunc(ttlSeconds));
    const fullKey = this.toFullKey(key);
    try {
      const serialized = JSON.stringify(value);
      await client.set(fullKey, serialized, 'EX', safeTtl);
      this.trackKey(key);
      return true;
    } catch (error: unknown) {
      this.logWarning('write failed', error);
      return false;
    }
  }

  async del(...keys: string[]): Promise<void> {
    const uniqueKeys = [...new Set(keys.filter((key) => key.length > 0))];
    if (uniqueKeys.length === 0) {
      return;
    }
    const client = await this.ensureConnectedClient();
    if (!client) {
      return;
    }
    const fullKeys = uniqueKeys.map((key) => this.toFullKey(key));
    try {
      await client.del(...fullKeys);
      for (const key of uniqueKeys) {
        this.trackedKeys.delete(key);
      }
    } catch (error: unknown) {
      this.logWarning('delete failed', error);
    }
  }

  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    const cached = await this.getJson<T>(key);
    if (cached !== null) {
      return cached;
    }
    const value = await loader();
    await this.setJson(key, value, ttlSeconds);
    return value;
  }

  async getCatalogVersion(): Promise<number> {
    const client = await this.ensureConnectedClient();
    if (!client) {
      return INITIAL_CATALOG_VERSION;
    }
    try {
      const raw = await client.get(this.toFullKey(CACHE_KEYS.catalogVersion()));
      if (raw === null) {
        return INITIAL_CATALOG_VERSION;
      }
      const parsed = Number.parseInt(raw, 10);
      return Number.isInteger(parsed) && parsed >= 0
        ? parsed
        : INITIAL_CATALOG_VERSION;
    } catch (error: unknown) {
      this.logWarning('catalog version read failed', error);
      return INITIAL_CATALOG_VERSION;
    }
  }

  async bumpCatalogVersion(): Promise<number> {
    const client = await this.ensureConnectedClient();
    if (!client) {
      return INITIAL_CATALOG_VERSION;
    }
    const key = CACHE_KEYS.catalogVersion();
    try {
      const next = await client.incr(this.toFullKey(key));
      this.trackKey(key);
      return next;
    } catch (error: unknown) {
      this.logWarning('catalog version bump failed', error);
      return INITIAL_CATALOG_VERSION;
    }
  }

  async invalidateRuleset(version: string): Promise<void> {
    await this.del(CACHE_KEYS.ruleset(version));
  }

  async invalidateCampaignsList(
    userIds: Array<string | null | undefined>,
  ): Promise<void> {
    const keys = this.uniqueUserIds(userIds).map((userId) =>
      CACHE_KEYS.campaignsList(userId),
    );
    await this.del(...keys);
  }

  async invalidateMonstersList(
    userIds: Array<string | null | undefined>,
  ): Promise<void> {
    const ids = this.uniqueUserIds(userIds);
    if (ids.length === 0) {
      return;
    }
    const version = await this.getCatalogVersion();
    const keys = ids.map((userId) => CACHE_KEYS.monstersList(userId, version));
    await this.del(...keys);
  }

  async invalidateItemsList(
    userIds: Array<string | null | undefined>,
  ): Promise<void> {
    const ids = this.uniqueUserIds(userIds);
    if (ids.length === 0) {
      return;
    }
    const version = await this.getCatalogVersion();
    const keys = ids.map((userId) => CACHE_KEYS.itemsList(userId, version));
    await this.del(...keys);
  }

  async invalidateCharactersList(
    userIds: Array<string | null | undefined>,
  ): Promise<void> {
    const keys = this.uniqueUserIds(userIds).map((userId) =>
      CACHE_KEYS.charactersList(userId),
    );
    await this.del(...keys);
  }

  async invalidateNpcsList(
    userIds: Array<string | null | undefined>,
  ): Promise<void> {
    const keys = this.uniqueUserIds(userIds).map((userId) =>
      CACHE_KEYS.npcsList(userId),
    );
    await this.del(...keys);
  }

  async onModuleDestroy(): Promise<void> {
    this.isShuttingDown = true;
    const client = this.client;
    if (!client) {
      return;
    }
    if (client.status === 'wait' || client.status === 'end') {
      client.disconnect(false);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        client.quit(),
        new Promise<void>((resolve) => {
          timer = setTimeout(() => {
            client.disconnect(false);
            resolve();
          }, QUIT_TIMEOUT_MS);
          timer.unref?.();
        }),
      ]);
    } catch {
      client.disconnect(false);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  private toFullKey(key: string): string {
    return `${this.keyPrefix}:${key}`;
  }

  private trackKey(key: string): void {
    if (this.trackedKeys.size < 2000) {
      this.trackedKeys.add(key);
    }
  }

  private uniqueUserIds(userIds: Array<string | null | undefined>): string[] {
    return [
      ...new Set(
        userIds.filter(
          (userId): userId is string =>
            typeof userId === 'string' && userId.length > 0,
        ),
      ),
    ];
  }

  private async ensureConnectedClient(): Promise<RedisClientLike | null> {
    if (!this.client || this.isShuttingDown) {
      return null;
    }
    if (this.client.status === 'ready') {
      this.hasWarnedUnavailable = false;
      return this.client;
    }
    if (this.client.status === 'wait') {
      if (!this.connectPromise) {
        this.connectPromise = this.client
          .connect()
          .then(() => {
            this.hasWarnedUnavailable = false;
          })
          .catch((error: unknown) => {
            this.logWarning('connect failed', error);
          })
          .finally(() => {
            this.connectPromise = null;
          });
      }
      await this.connectPromise;
      return this.isClientReady(this.client) ? this.client : null;
    }
    return null;
  }

  private isClientReady(client: RedisClientLike): boolean {
    return client.status === 'ready';
  }

  private logWarning(action: string, error: unknown): void {
    if (this.isShuttingDown) {
      return;
    }
    if (action === 'client error' && this.hasWarnedUnavailable) {
      return;
    }
    if (action === 'client error' || action === 'connect failed') {
      this.hasWarnedUnavailable = true;
    }
    this.logger.warn(
      `Redis cache ${action}; falling back to database (${sanitizeErrorMessage(error)})`,
    );
  }
}
