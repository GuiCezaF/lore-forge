import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { and, eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { CampaignsService } from '../src/campaigns/campaigns.service';
import { DATABASE } from '../src/database/database.constants';
import type { Database } from '../src/database/database.types';
import { campaignMembers, items } from '../src/database/schema';
import type { ItemEquipmentData } from '../src/items/item-equipment-data';
import type { ItemDto } from '../src/items/items.service';
import { setupSwagger } from '../src/swagger';
import { UsersService } from '../src/users/users.service';

const MISSING_UUID = '00000000-0000-4000-8000-000000000099';

interface StructuredItemDto extends Omit<ItemDto, 'data'> {
  data: ItemEquipmentData;
}

interface OpenApiResponse {
  content?: Record<string, { schema?: { $ref?: string } }>;
}

interface OpenApiDocument {
  paths: Record<
    string,
    Record<string, { responses?: Record<string, OpenApiResponse> }>
  >;
  components?: {
    schemas?: Record<string, { properties?: Record<string, unknown> }>;
  };
}

function createValidEquipmentPayload(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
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
        name: 'Sinal luminoso',
        summary: 'Emite um brilho fraco por alguns instantes.',
      },
    ],
    notes: 'Equipamento de teste.',
    ...overrides,
  };
}

function readItem(body: unknown): StructuredItemDto {
  return body as StructuredItemDto;
}

function readItemList(body: unknown): StructuredItemDto[] {
  return body as StructuredItemDto[];
}

describe('Items (e2e)', () => {
  let app: INestApplication<App>;
  let database: Database;
  let gmUserId: string;
  let gmToken: string;
  let playerToken: string;
  let gmCampaignId: string;
  const createdItemIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    setupSwagger(app);
    await app.init();

    database = moduleFixture.get(DATABASE);
    const authService = moduleFixture.get(AuthService);
    const campaignsService = moduleFixture.get(CampaignsService);
    const usersService = moduleFixture.get(UsersService);

    const gm = await usersService.upsertGoogleUser({
      sub: 'items-e2e-gm',
      email: 'items-e2e-gm@loreforge.test',
      name: 'Items GM',
    });
    const player = await usersService.upsertGoogleUser({
      sub: 'items-e2e-player',
      email: 'items-e2e-player@loreforge.test',
      name: 'Items Player',
    });

    gmUserId = gm.id;
    gmToken = (await authService.createSession(gm)).accessToken;
    playerToken = (await authService.createSession(player)).accessToken;

    gmCampaignId = (
      await campaignsService.createCampaign(gm.id, {
        name: 'Items E2E Campaign',
      })
    ).id;
    await database
      .insert(campaignMembers)
      .values({ campaignId: gmCampaignId, userId: player.id })
      .onConflictDoNothing();
  });

  afterAll(async () => {
    if (createdItemIds.length > 0) {
      await database.delete(items).where(inArray(items.id, createdItemIds));
    }
    await app.close();
  });

  async function seedItem(values: typeof items.$inferInsert) {
    const [row] = await database.insert(items).values(values).returning();
    createdItemIds.push(row.id);
    return row;
  }

  it('returns 401 for unauthenticated requests on all items routes', async () => {
    await request(app.getHttpServer()).get('/items').expect(401);
    await request(app.getHttpServer()).post('/items').send({}).expect(401);
    await request(app.getHttpServer())
      .get(`/items/${MISSING_UUID}`)
      .expect(401);
    await request(app.getHttpServer())
      .patch(`/items/${MISSING_UUID}`)
      .send({})
      .expect(401);
    await request(app.getHttpServer())
      .delete(`/items/${MISSING_UUID}`)
      .expect(401);
    await request(app.getHttpServer())
      .post(`/items/${MISSING_UUID}/clone`)
      .send({})
      .expect(401);
  });

  it('returns 400 for non-uuid itemId params', async () => {
    await request(app.getHttpServer())
      .get('/items/not-a-uuid')
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .patch('/items/not-a-uuid')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ name: 'Renamed' })
      .expect(400);
    await request(app.getHttpServer())
      .delete('/items/not-a-uuid')
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .post('/items/not-a-uuid/clone')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'user' })
      .expect(400);
  });

  it('creates, reads, updates, lists, and deletes structured items with 204', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/items')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        scope: 'user',
        name: '  Lanterna de Inspeção  ',
        description: '  Item de campo  ',
        space: 2,
        data: createValidEquipmentPayload(),
      })
      .expect(201);
    const created = readItem(createRes.body);
    createdItemIds.push(created.id);

    expect(created.name).toBe('Lanterna de Inspeção');
    expect(created.description).toBe('Item de campo');
    expect(created.ownerUserId).toBe(gmUserId);
    expect(created.kind).toBe('item');
    expect(created.data.equipmentType).toBe('weapon');
    expect(created.data.weapon?.damageFormula).toBe('1d8+2');

    const getRes = await request(app.getHttpServer())
      .get(`/items/${created.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect(readItem(getRes.body)).toEqual(created);

    const listRes = await request(app.getHttpServer())
      .get('/items')
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect(
      readItemList(listRes.body).some((item) => item.id === created.id),
    ).toBe(true);

    const updateRes = await request(app.getHttpServer())
      .patch(`/items/${created.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        name: 'Casaco de Campo',
        space: 3,
        data: {
          schemaVersion: 1,
          equipmentType: 'protection',
          category: 2,
          protection: {
            defenseBonus: 3,
            penalty: -1,
            notes: 'Lona grossa com costuras reforçadas.',
          },
          effects: [],
          notes: 'Atualizado pelo teste.',
        },
      })
      .expect(200);
    const updated = readItem(updateRes.body);
    expect(updated.name).toBe('Casaco de Campo');
    expect(updated.space).toBe(3);
    expect(updated.data.equipmentType).toBe('protection');
    expect(updated.data.protection?.defenseBonus).toBe(3);
    expect(updated.data.weapon).toBeUndefined();

    const deleteRes = await request(app.getHttpServer())
      .delete(`/items/${created.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(204);
    expect(deleteRes.text).toBe('');

    await request(app.getHttpServer())
      .get(`/items/${created.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(404);
    const [deletedRow] = await database
      .select()
      .from(items)
      .where(eq(items.id, created.id));
    expect(deletedRow.deletedAt).not.toBeNull();
  });

  it('accepts an empty payload as default general category zero and normalizes legacy records', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/items')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        scope: 'user',
        name: 'Item com Dados Vazios',
        data: {},
      })
      .expect(201);
    const created = readItem(createRes.body);
    createdItemIds.push(created.id);
    expect(created.data).toEqual({
      schemaVersion: 1,
      equipmentType: 'general',
      category: 0,
      effects: [],
      notes: '',
    });

    const legacy = await seedItem({
      ownerUserId: gmUserId,
      scope: 'user',
      kind: 'item',
      name: 'Item Legado Vazio',
      data: {},
    });
    const legacyRes = await request(app.getHttpServer())
      .get(`/items/${legacy.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect(readItem(legacyRes.body).data).toEqual(created.data);
  });

  it('returns 400 for invalid equipment payloads on create and update', async () => {
    const base = createValidEquipmentPayload();
    const baseWeapon = base.weapon as Record<string, unknown>;
    const effects = Array.from({ length: 13 }, (_, index) => ({
      name: `Efeito ${index}`,
      summary: `Resumo ${index}`,
    }));
    const invalidPayloads: unknown[] = [
      createValidEquipmentPayload({ equipmentType: 'artifact' }),
      createValidEquipmentPayload({ category: 5 }),
      createValidEquipmentPayload({
        weapon: { ...baseWeapon, damageFormula: '200d6' },
      }),
      createValidEquipmentPayload({
        weapon: { ...baseWeapon, criticalThreshold: 21 },
      }),
      createValidEquipmentPayload({
        weapon: { ...baseWeapon, criticalMultiplier: 7 },
      }),
      createValidEquipmentPayload({ effects }),
      createValidEquipmentPayload({ notes: 'n'.repeat(1001) }),
      {
        schemaVersion: 1,
        equipmentType: 'protection',
        category: 2,
        protection: {
          defenseBonus: 51,
          penalty: 0,
          notes: '',
        },
        effects: [],
        notes: '',
      },
      {
        schemaVersion: 1,
        equipmentType: 'protection',
        category: 2,
        protection: {
          defenseBonus: 1,
          penalty: 1,
          notes: '',
        },
        effects: [],
        notes: '',
      },
      {
        schemaVersion: 1,
        equipmentType: 'paranormal',
        category: 3,
        paranormal: {
          element: 'chaos',
          costPe: 4,
          activation: 'Ação padrão',
          sideEffect: '',
        },
        effects: [],
        notes: '',
      },
      {
        schemaVersion: 1,
        equipmentType: 'paranormal',
        category: 3,
        paranormal: {
          element: 'energy',
          costPe: 51,
          activation: 'Ação padrão',
          sideEffect: '',
        },
        effects: [],
        notes: '',
      },
    ];

    for (const data of invalidPayloads) {
      await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ scope: 'user', name: 'Payload Inválido', data })
        .expect(400);
    }

    const ownedRes = await request(app.getHttpServer())
      .post('/items')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        scope: 'user',
        name: 'Base para Atualização Inválida',
        data: createValidEquipmentPayload(),
      })
      .expect(201);
    const owned = readItem(ownedRes.body);
    createdItemIds.push(owned.id);

    for (const data of invalidPayloads) {
      await request(app.getHttpServer())
        .patch(`/items/${owned.id}`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ data })
        .expect(400);
    }
  });

  it('rejects system scope when cloning an item and never persists it', async () => {
    const source = await seedItem({
      ownerUserId: gmUserId,
      scope: 'user',
      kind: 'item',
      name: 'Origem do Clone',
      data: createValidEquipmentPayload(),
    });

    await request(app.getHttpServer())
      .post(`/items/${source.id}/clone`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'system', name: 'Clone Sistema Proibido' })
      .expect(400);

    const rows = await database
      .select()
      .from(items)
      .where(
        and(
          eq(items.name, 'Clone Sistema Proibido'),
          eq(items.scope, 'system'),
        ),
      );
    expect(rows).toHaveLength(0);
  });

  it('clones owned items into user scope with source lineage', async () => {
    const source = await seedItem({
      ownerUserId: gmUserId,
      scope: 'user',
      kind: 'item',
      name: 'Bússola de Teste',
      data: createValidEquipmentPayload(),
    });

    const cloneRes = await request(app.getHttpServer())
      .post(`/items/${source.id}/clone`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'user', name: 'Cópia da Bússola' })
      .expect(201);
    const clone = readItem(cloneRes.body);
    createdItemIds.push(clone.id);

    expect(clone.sourceItemId).toBe(source.id);
    expect(clone.scope).toBe('user');
    expect(clone.name).toBe('Cópia da Bússola');
    expect(clone.data).toEqual(source.data);
  });

  it('returns 403 when editing or deleting system items', async () => {
    const systemItem = await seedItem({
      scope: 'system',
      kind: 'item',
      name: 'Item de Sistema Imutável',
      data: createValidEquipmentPayload(),
    });
    await database
      .update(items)
      .set({ locked: false })
      .where(eq(items.id, systemItem.id));

    for (const token of [gmToken, playerToken]) {
      await request(app.getHttpServer())
        .patch(`/items/${systemItem.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Tentativa de Alteração' })
        .expect(403);
      await request(app.getHttpServer())
        .delete(`/items/${systemItem.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    }
  });

  it('allows campaign members to read but only the GM to edit campaign items', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/items')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        scope: 'campaign',
        campaignId: gmCampaignId,
        name: 'Item da Campanha',
        data: createValidEquipmentPayload(),
      })
      .expect(201);
    const created = readItem(createRes.body);
    createdItemIds.push(created.id);

    await request(app.getHttpServer())
      .get(`/items/${created.id}`)
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/items/${created.id}`)
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ name: 'Alteração do Jogador' })
      .expect(403);
  });

  it('exposes synchronized swagger metadata including ItemResponseDto', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    const document = res.body as OpenApiDocument;
    const { paths, components } = document;

    expect(paths['/items']?.get?.responses?.['200']).toBeDefined();
    expect(paths['/items']?.post?.responses?.['201']).toBeDefined();
    expect(paths['/items/{itemId}']?.get?.responses?.['200']).toBeDefined();
    expect(paths['/items/{itemId}']?.patch?.responses?.['200']).toBeDefined();
    expect(paths['/items/{itemId}']?.delete?.responses?.['204']).toBeDefined();
    expect(
      paths['/items/{itemId}/clone']?.post?.responses?.['201'],
    ).toBeDefined();
    expect(
      paths['/items']?.post?.responses?.['201']?.content?.['application/json']
        ?.schema?.$ref,
    ).toBe('#/components/schemas/ItemResponseDto');
    const properties = components?.schemas?.ItemResponseDto?.properties;
    expect(properties).toBeDefined();
    expect(properties).toHaveProperty('id');
    expect(properties).toHaveProperty('data');
    expect(properties).toHaveProperty('kind');
    expect(properties).toHaveProperty('locked');
  });
});
