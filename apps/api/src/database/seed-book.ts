import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sql, type SQL } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { z } from 'zod';
import { loadEnvironment } from '../config/environment';
import {
  parseItemEquipmentData,
  type ItemEquipmentData,
} from '../items/item-equipment-data';
import {
  validateMonsterThreatData,
  type MonsterThreatData,
} from '../monsters/monster-threat-data';
import {
  parsePowerOptionData,
  parseRitualOptionData,
  type PowerOptionData,
  type RitualOptionData,
} from '../rules/rule-option-data';
import * as schema from './schema';

export const OBSOLETE_RITUAL_SLUG_MAP: Readonly<Record<string, string>> = {
  'amaldicoar-armadura': 'armadura-de-sangue',
  invisibilidade: 'esconder-dos-olhos',
  'fim-da-existencia': 'inexistir',
  'detectar-ameacas': 'deteccao-de-ameacas',
  'ouvir-sussurros': 'ouvir-os-sussurros',
  'vomitar-peste': 'vomitar-pestes',
  possuicao: 'possessao',
  'amaldiçoar-arma': 'amaldicoar-arma',
  'amaldiçoar-tecnologia': 'amaldicoar-tecnologia',
  enfeitiçar: 'enfeiticar',
  'polarizacao-caeotica': 'polarizacao-caotica',
};

export interface BookCatalogOption {
  kind: 'power' | 'ritual';
  slug: string;
  name: string;
  minNex: number;
  maxRank: number;
  requiredClassSlug: string | null;
  data: PowerOptionData | RitualOptionData;
}

export interface BookCatalog {
  schemaVersion: 1;
  rulesetVersion: string;
  origins: Array<{
    slug: string;
    name: string;
    grantedSkills: string[];
  }>;
  paths: Array<{
    classSlug: string;
    slug: string;
    name: string;
    minNex: number;
  }>;
  skills: Array<{ slug: string; name: string }>;
  powers: BookCatalogOption[];
  rituals: BookCatalogOption[];
  items: Array<{
    name: string;
    description: string | null;
    space: number;
    data: ItemEquipmentData;
  }>;
  monsters: Array<{
    name: string;
    description: string | null;
    data: MonsterThreatData;
  }>;
}

export interface BookSeedCounts {
  origins: number;
  paths: number;
  skills: number;
  powers: number;
  rituals: number;
  items: number;
  monsters: number;
}

export interface SeedBookTransaction {
  execute(query: SQL): Promise<unknown>;
}

export interface SeedBookDatabase {
  transaction<T>(callback: (tx: SeedBookTransaction) => Promise<T>): Promise<T>;
}

const slugSchema = z.string().trim().min(1).max(120);
const nameSchema = z.string().trim().min(1).max(200);
const originSchema = z.strictObject({
  slug: slugSchema,
  name: nameSchema,
  grantedSkills: z.array(slugSchema).default([]),
});
const pathSchema = z.strictObject({
  classSlug: slugSchema,
  slug: slugSchema,
  name: nameSchema,
  minNex: z.number().int().min(0).max(99),
});
const skillSchema = z.strictObject({ slug: slugSchema, name: nameSchema });
function optionSchema<TKind extends 'power' | 'ritual'>(kind: TKind) {
  return z.strictObject({
    kind: z.literal(kind),
    slug: slugSchema,
    name: nameSchema,
    minNex: z.number().int().min(0).max(99),
    maxRank: z.number().int().min(1).max(10),
    requiredClassSlug: slugSchema.nullable().default(null),
    data: z.unknown(),
  });
}
const powerEntrySchema = optionSchema('power');
const ritualEntrySchema = optionSchema('ritual');
const itemEntrySchema = z.strictObject({
  name: nameSchema,
  description: z.string().trim().max(4000).nullable().default(null),
  space: z.number().int().min(0).max(100),
  data: z.unknown(),
});
const monsterEntrySchema = z.strictObject({
  name: nameSchema,
  description: z.string().trim().max(4000).nullable().default(null),
  data: z.unknown(),
});
const manifestSchema = z.strictObject({
  schemaVersion: z.literal(1, 'schemaVersion deve ser 1'),
  rulesetVersion: z.string().trim().min(1).max(80),
  origins: z.array(z.unknown()),
  paths: z.array(z.unknown()),
  skills: z.array(z.unknown()),
  powers: z.array(z.unknown()),
  rituals: z.array(z.unknown()),
  items: z.array(z.unknown()),
  monsters: z.array(z.unknown()),
});

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function formatCatalogError(
  domain: string,
  index: number,
  name: string,
  field: string,
  message: string,
): string {
  return `Invalid book catalog: domain=${domain}, index=${index}, name="${name}", field=${field}: ${message}`;
}

function readEntryName(raw: unknown): string {
  if (!isPlainRecord(raw)) {
    return '<unknown>';
  }
  return typeof raw.name === 'string' && raw.name.trim().length > 0
    ? raw.name.trim()
    : '<unnamed>';
}

function splitValidationMessage(error: unknown): {
  field: string;
  message: string;
} {
  const message =
    error instanceof Error && error.message.length > 0
      ? error.message
      : 'Invalid data';
  const separator = message.indexOf(': ');
  return separator > 0
    ? {
        field: message.slice(0, separator),
        message: message.slice(separator + 2),
      }
    : { field: 'data', message };
}

function validateEntries<TInput, TOutput>(
  rawEntries: unknown[],
  domain: string,
  entrySchema: z.ZodType<TInput>,
  transform: (entry: TInput) => TOutput,
): TOutput[] {
  return rawEntries.map((raw, index) => {
    const name = readEntryName(raw);
    const parsed = entrySchema.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path.join('.') || 'entry';
      const message = issue?.message ?? 'Invalid entry';
      throw new Error(formatCatalogError(domain, index, name, field, message));
    }
    try {
      return transform(parsed.data);
    } catch (error: unknown) {
      const { field, message } = splitValidationMessage(error);
      throw new Error(formatCatalogError(domain, index, name, field, message));
    }
  });
}

export function validateBookCatalog(raw: unknown): BookCatalog {
  const parsedManifest = manifestSchema.safeParse(raw);
  if (!parsedManifest.success) {
    const issue = parsedManifest.error.issues[0];
    const field = issue?.path.join('.') || 'catalog';
    const message = issue?.message ?? 'Invalid manifest';
    throw new Error(
      formatCatalogError('manifest', 0, 'book-catalog', field, message),
    );
  }
  const manifest = parsedManifest.data;
  const toOption = (entry: {
    kind: 'power' | 'ritual';
    slug: string;
    name: string;
    minNex: number;
    maxRank: number;
    requiredClassSlug: string | null;
    data: unknown;
  }): BookCatalogOption => ({
    ...entry,
    data:
      entry.kind === 'power'
        ? parsePowerOptionData(entry.data)
        : parseRitualOptionData(entry.data),
  });
  return {
    schemaVersion: 1,
    rulesetVersion: manifest.rulesetVersion,
    origins: validateEntries(
      manifest.origins,
      'origins',
      originSchema,
      (e) => ({
        slug: e.slug,
        name: e.name,
        grantedSkills: [...new Set(e.grantedSkills)],
      }),
    ),
    paths: validateEntries(manifest.paths, 'paths', pathSchema, (e) => ({
      ...e,
    })),
    skills: validateEntries(manifest.skills, 'skills', skillSchema, (e) => ({
      ...e,
    })),
    powers: validateEntries(
      manifest.powers,
      'powers',
      powerEntrySchema,
      toOption,
    ),
    rituals: validateEntries(
      manifest.rituals,
      'rituals',
      ritualEntrySchema,
      toOption,
    ),
    items: validateEntries(manifest.items, 'items', itemEntrySchema, (e) => ({
      name: e.name,
      description: e.description,
      space: e.space,
      data: parseItemEquipmentData(e.data),
    })),
    monsters: validateEntries(
      manifest.monsters,
      'monsters',
      monsterEntrySchema,
      (e) => ({
        name: e.name,
        description: e.description,
        data: validateMonsterThreatData(e.data),
      }),
    ),
  };
}

interface QueryRows<T> {
  rows: T[];
}

async function executeRows<T>(
  tx: SeedBookTransaction,
  query: SQL,
): Promise<T[]> {
  const raw: unknown = await tx.execute(query);
  return (raw as QueryRows<T>).rows;
}

function notInList(column: SQL, values: string[]): SQL {
  if (values.length === 0) {
    return sql`TRUE`;
  }
  const placeholders = sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  );
  return sql`${column} NOT IN (${placeholders})`;
}

async function upsertOrigins(
  tx: SeedBookTransaction,
  rulesetVersion: string,
  origins: BookCatalog['origins'],
): Promise<void> {
  for (const origin of origins) {
    const [saved] = await executeRows<{ id: string }>(
      tx,
      sql`INSERT INTO rule_origins (ruleset_version, slug, name) VALUES (${rulesetVersion}, ${origin.slug}, ${origin.name}) ON CONFLICT (ruleset_version, slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
    );
    if (!saved) {
      throw new Error(`Failed to upsert origin "${origin.slug}"`);
    }
    for (const skillSlug of origin.grantedSkills) {
      await tx.execute(
        sql`INSERT INTO rule_origin_skill_grants (origin_id, skill_slug) VALUES (${saved.id}, ${skillSlug}) ON CONFLICT (origin_id, skill_slug) DO UPDATE SET skill_slug = EXCLUDED.skill_slug`,
      );
    }
    await tx.execute(
      sql`DELETE FROM rule_origin_skill_grants WHERE origin_id = ${saved.id} AND ${notInList(sql`skill_slug`, origin.grantedSkills)}`,
    );
  }
}

async function upsertPaths(
  tx: SeedBookTransaction,
  catalog: BookCatalog,
): Promise<Array<{ id: string; slug: string }>> {
  const classRows = await executeRows<{ id: string; slug: string }>(
    tx,
    sql`SELECT id, slug FROM rule_classes WHERE ruleset_version = ${catalog.rulesetVersion}`,
  );
  const classIdBySlug = new Map(
    classRows.map((row) => [row.slug, row.id] as const),
  );
  for (const path of catalog.paths) {
    const classId = classIdBySlug.get(path.classSlug);
    if (!classId) {
      throw new Error(
        `Unknown class "${path.classSlug}" for path "${path.slug}"`,
      );
    }
    await tx.execute(
      sql`INSERT INTO rule_paths (class_id, slug, name, min_nex) VALUES (${classId}, ${path.slug}, ${path.name}, ${path.minNex}) ON CONFLICT (class_id, slug) DO UPDATE SET name = EXCLUDED.name, min_nex = EXCLUDED.min_nex`,
    );
  }
  return classRows;
}

async function upsertSkills(
  tx: SeedBookTransaction,
  catalog: BookCatalog,
): Promise<void> {
  for (const skill of catalog.skills) {
    await tx.execute(
      sql`INSERT INTO rule_skills (ruleset_version, slug, name) VALUES (${catalog.rulesetVersion}, ${skill.slug}, ${skill.name}) ON CONFLICT (ruleset_version, slug) DO UPDATE SET name = EXCLUDED.name`,
    );
  }
}

async function upsertOptions(
  tx: SeedBookTransaction,
  catalog: BookCatalog,
  options: BookCatalogOption[],
): Promise<void> {
  for (const option of options) {
    await tx.execute(
      sql`INSERT INTO rule_options (ruleset_version, kind, slug, name, min_nex, max_rank, required_class_slug, data) VALUES (${catalog.rulesetVersion}, ${option.kind}, ${option.slug}, ${option.name}, ${option.minNex}, ${option.maxRank}, ${option.requiredClassSlug}, ${JSON.stringify(option.data)}::jsonb) ON CONFLICT (ruleset_version, kind, slug) DO UPDATE SET name = EXCLUDED.name, min_nex = EXCLUDED.min_nex, max_rank = EXCLUDED.max_rank, required_class_slug = EXCLUDED.required_class_slug, data = EXCLUDED.data`,
    );
  }
}

async function remapObsoleteRitualSlugs(
  tx: SeedBookTransaction,
): Promise<void> {
  for (const [legacySlug, canonicalSlug] of Object.entries(
    OBSOLETE_RITUAL_SLUG_MAP,
  )) {
    await tx.execute(
      sql`DELETE FROM campaign_character_rituals AS legacy USING campaign_character_rituals AS target WHERE legacy.ritual_slug = ${legacySlug} AND target.character_id = legacy.character_id AND target.ritual_slug = ${canonicalSlug}`,
    );
    await tx.execute(
      sql`UPDATE campaign_character_rituals SET ritual_slug = ${canonicalSlug} WHERE ritual_slug = ${legacySlug}`,
    );
    await tx.execute(
      sql`DELETE FROM character_selections AS legacy USING character_selections AS target WHERE legacy.category = 'ritual' AND legacy.name = ${legacySlug} AND target.character_id = legacy.character_id AND target.category = 'ritual' AND target.name = ${canonicalSlug}`,
    );
    await tx.execute(
      sql`UPDATE character_selections SET name = ${canonicalSlug} WHERE category = 'ritual' AND name = ${legacySlug}`,
    );
  }
}

async function upsertMonsters(
  tx: SeedBookTransaction,
  catalogMonsters: BookCatalog['monsters'],
): Promise<void> {
  const existing = await executeRows<{ id: string; name: string }>(
    tx,
    sql`SELECT id, name FROM monsters WHERE scope = 'system' AND deleted_at IS NULL`,
  );
  const idByLowerName = new Map(
    existing.map((row) => [row.name.toLowerCase(), row.id] as const),
  );
  for (const monster of catalogMonsters) {
    const now = new Date().toISOString();
    const key = monster.name.toLowerCase();
    const data = JSON.stringify(monster.data);
    const existingId = idByLowerName.get(key);
    if (existingId) {
      await tx.execute(
        sql`UPDATE monsters SET owner_user_id = NULL, campaign_id = NULL, scope = 'system', name = ${monster.name}, description = ${monster.description}, data = ${data}::jsonb, locked = true, updated_at = ${now} WHERE id = ${existingId}`,
      );
      continue;
    }
    const [created] = await executeRows<{ id: string }>(
      tx,
      sql`INSERT INTO monsters (scope, name, description, data, locked, created_at, updated_at) VALUES ('system', ${monster.name}, ${monster.description}, ${data}::jsonb, true, ${now}, ${now}) RETURNING id`,
    );
    if (!created) {
      throw new Error(`Failed to insert monster "${monster.name}"`);
    }
    idByLowerName.set(key, created.id);
  }
}

async function upsertItems(
  tx: SeedBookTransaction,
  catalogItems: BookCatalog['items'],
): Promise<void> {
  const existing = await executeRows<{ id: string; name: string }>(
    tx,
    sql`SELECT id, name FROM items WHERE scope = 'system' AND kind = 'item' AND deleted_at IS NULL`,
  );
  const idByLowerName = new Map(
    existing.map((row) => [row.name.toLowerCase(), row.id] as const),
  );
  for (const item of catalogItems) {
    const now = new Date().toISOString();
    const key = item.name.toLowerCase();
    const data = JSON.stringify(item.data);
    const existingId = idByLowerName.get(key);
    if (existingId) {
      await tx.execute(
        sql`UPDATE items SET owner_user_id = NULL, campaign_id = NULL, scope = 'system', kind = 'item', name = ${item.name}, description = ${item.description}, space = ${item.space}, data = ${data}::jsonb, locked = true, updated_at = ${now} WHERE id = ${existingId}`,
      );
      continue;
    }
    const [created] = await executeRows<{ id: string }>(
      tx,
      sql`INSERT INTO items (scope, kind, name, description, space, data, locked, created_at, updated_at) VALUES ('system', 'item', ${item.name}, ${item.description}, ${item.space}, ${data}::jsonb, true, ${now}, ${now}) RETURNING id`,
    );
    if (!created) {
      throw new Error(`Failed to insert item "${item.name}"`);
    }
    idByLowerName.set(key, created.id);
  }
}

function assertNoDuplicates(domain: string, keys: string[]): void {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const key of keys) {
    if (seen.has(key)) {
      duplicates.add(key);
    }
    seen.add(key);
  }
  if (duplicates.size > 0) {
    throw new Error(
      `Duplicate ${domain} rows detected: ${[...duplicates].join(', ')}`,
    );
  }
}

function ensureCount(domain: string, actual: number, expected: number): void {
  if (actual !== expected) {
    throw new Error(
      `Seeded ${domain} count mismatch: expected ${expected}, got ${actual}`,
    );
  }
}

async function collectVerifiedCounts(
  tx: SeedBookTransaction,
  catalog: BookCatalog,
  classRows: Array<{ id: string; slug: string }>,
): Promise<BookSeedCounts> {
  const version = catalog.rulesetVersion;
  const originRows = await executeRows<{ slug: string }>(
    tx,
    sql`SELECT slug FROM rule_origins WHERE ruleset_version = ${version}`,
  );
  const classIds = classRows.map((row) => row.id);
  const pathRows =
    classIds.length > 0
      ? await executeRows<{ class_id: string; slug: string }>(
          tx,
          sql`SELECT class_id, slug FROM rule_paths WHERE class_id IN (${sql.join(
            classIds.map((id) => sql`${id}`),
            sql`, `,
          )})`,
        )
      : [];
  const skillRows = await executeRows<{ slug: string }>(
    tx,
    sql`SELECT slug FROM rule_skills WHERE ruleset_version = ${version}`,
  );
  const optionRows = await executeRows<{ kind: string; slug: string }>(
    tx,
    sql`SELECT kind, slug FROM rule_options WHERE ruleset_version = ${version}`,
  );
  const monsterRows = await executeRows<{ name: string }>(
    tx,
    sql`SELECT name FROM monsters WHERE scope = 'system' AND deleted_at IS NULL`,
  );
  const itemRows = await executeRows<{ name: string }>(
    tx,
    sql`SELECT name FROM items WHERE scope = 'system' AND kind = 'item' AND deleted_at IS NULL`,
  );

  assertNoDuplicates(
    'rule_origins',
    originRows.map((row) => row.slug),
  );
  assertNoDuplicates(
    'rule_paths',
    pathRows.map((row) => `${row.class_id}:${row.slug}`),
  );
  assertNoDuplicates(
    'rule_skills',
    skillRows.map((row) => row.slug),
  );
  assertNoDuplicates(
    'rule_options',
    optionRows.map((row) => `${row.kind}:${row.slug}`),
  );
  assertNoDuplicates(
    'monsters',
    monsterRows.map((row) => row.name.toLowerCase()),
  );
  assertNoDuplicates(
    'items',
    itemRows.map((row) => row.name.toLowerCase()),
  );

  const classSlugById = new Map(
    classRows.map((row) => [row.id, row.slug] as const),
  );
  const expected = {
    origins: new Set(catalog.origins.map((origin) => origin.slug)),
    paths: new Set(
      catalog.paths.map((path) => `${path.classSlug}:${path.slug}`),
    ),
    skills: new Set(catalog.skills.map((skill) => skill.slug)),
    powers: new Set(catalog.powers.map((power) => power.slug)),
    rituals: new Set(catalog.rituals.map((ritual) => ritual.slug)),
    monsters: new Set(
      catalog.monsters.map((monster) => monster.name.toLowerCase()),
    ),
    items: new Set(catalog.items.map((item) => item.name.toLowerCase())),
  };
  const counts: BookSeedCounts = {
    origins: originRows.filter((row) => expected.origins.has(row.slug)).length,
    paths: pathRows.filter((row) =>
      expected.paths.has(
        `${classSlugById.get(row.class_id) ?? ''}:${row.slug}`,
      ),
    ).length,
    skills: skillRows.filter((row) => expected.skills.has(row.slug)).length,
    powers: optionRows.filter(
      (row) => row.kind === 'power' && expected.powers.has(row.slug),
    ).length,
    rituals: optionRows.filter(
      (row) => row.kind === 'ritual' && expected.rituals.has(row.slug),
    ).length,
    monsters: monsterRows.filter((row) =>
      expected.monsters.has(row.name.toLowerCase()),
    ).length,
    items: itemRows.filter((row) => expected.items.has(row.name.toLowerCase()))
      .length,
  };

  ensureCount('origins', counts.origins, expected.origins.size);
  ensureCount('paths', counts.paths, expected.paths.size);
  ensureCount('skills', counts.skills, expected.skills.size);
  ensureCount('powers', counts.powers, expected.powers.size);
  ensureCount('rituals', counts.rituals, expected.rituals.size);
  ensureCount('monsters', counts.monsters, expected.monsters.size);
  ensureCount('items', counts.items, expected.items.size);
  return counts;
}

export async function seedBookCatalog(
  db: SeedBookDatabase,
  catalog: BookCatalog,
): Promise<BookSeedCounts> {
  return db.transaction(async (tx) => {
    await upsertOrigins(tx, catalog.rulesetVersion, catalog.origins);
    const classRows = await upsertPaths(tx, catalog);
    await upsertSkills(tx, catalog);
    await upsertOptions(tx, catalog, [...catalog.powers, ...catalog.rituals]);
    await remapObsoleteRitualSlugs(tx);
    await tx.execute(
      sql`DELETE FROM rule_options WHERE ruleset_version = ${catalog.rulesetVersion} AND kind = 'ritual' AND ${notInList(
        sql`slug`,
        catalog.rituals.map((ritual) => ritual.slug),
      )}`,
    );
    await upsertMonsters(tx, catalog.monsters);
    await upsertItems(tx, catalog.items);
    return collectVerifiedCounts(tx, catalog, classRows);
  });
}

const DEFAULT_CATALOG_RELATIVE_PATH = '.tmp/book-v1.3-catalog.json';
const REPO_ROOT = resolve(__dirname, '../../../..');

function parseFileArgument(argv: string[]): string {
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--file') {
      const value = argv[index + 1];
      if (!value) {
        throw new Error('--file requires a file path');
      }
      return resolve(process.cwd(), value);
    }
    if (argument.startsWith('--file=')) {
      const value = argument.slice('--file='.length);
      if (!value) {
        throw new Error('--file requires a file path');
      }
      return resolve(process.cwd(), value);
    }
  }
  return resolve(REPO_ROOT, DEFAULT_CATALOG_RELATIVE_PATH);
}

async function readCatalogFile(filePath: string): Promise<unknown> {
  let content: string;
  try {
    content = await readFile(filePath, 'utf8');
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to read book catalog at "${filePath}": ${message}`);
  }
  try {
    return JSON.parse(content) as unknown;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Failed to parse book catalog JSON at "${filePath}": ${message}`,
    );
  }
}

interface PgPool {
  end(): Promise<void>;
}

interface PgModule {
  Pool: new (config: { connectionString: string }) => PgPool;
}

export async function main(
  argv: string[] = process.argv.slice(2),
): Promise<void> {
  const filePath = parseFileArgument(argv);
  const rawCatalog = await readCatalogFile(filePath);
  const catalog = validateBookCatalog(rawCatalog);
  const environment = loadEnvironment();
  const pg = (await import('pg')) as PgModule;
  const pool = new pg.Pool({ connectionString: environment.DATABASE_URL });
  const db = drizzle(pool, { schema });

  try {
    const counts = await seedBookCatalog(db, catalog);
    console.log(
      `Seed book "${catalog.rulesetVersion}" concluído: ${JSON.stringify(
        counts,
      )}, duplicates: 0`,
    );
    await invalidateSeedCatalogCache(
      environment.REDIS_URL,
      environment.REDIS_KEY_PREFIX ?? 'lf:v1',
      catalog.rulesetVersion,
    );
  } finally {
    await pool.end();
  }
}

async function invalidateSeedCatalogCache(
  redisUrl: string,
  keyPrefix: string,
  rulesetVersion: string,
): Promise<void> {
  if (!redisUrl.trim()) {
    return;
  }
  const { Redis } = await import('ioredis');
  const normalizedPrefix = keyPrefix.trim().replace(/:+$/, '');
  const client = new Redis(redisUrl, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 5000,
    commandTimeout: 2000,
    tls: redisUrl.toLowerCase().startsWith('rediss://') ? {} : undefined,
    retryStrategy: () => null,
  });
  client.on('error', () => {
    // Handled by the fail-open catch block below without logging credentials.
  });
  try {
    await client.connect();
    await client.del(`${normalizedPrefix}:ruleset:${rulesetVersion}`);
    await client.incr(`${normalizedPrefix}:catalog:v`);
    console.log(
      `Cache Redis invalidado para ruleset "${rulesetVersion}" e catalog:v incrementado.`,
    );
  } catch (error: unknown) {
    const code =
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof error.code === 'string'
        ? error.code
        : 'unavailable';
    console.warn(
      `Aviso: falha ao invalidar cache Redis apos seed (${code}); TTL expirara naturalmente.`,
    );
  } finally {
    if (client.status === 'ready') {
      await client.quit().catch(() => {
        client.disconnect(false);
      });
    } else {
      client.disconnect(false);
    }
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
