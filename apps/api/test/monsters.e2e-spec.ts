import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { CampaignsService } from '../src/campaigns/campaigns.service';
import { DATABASE } from '../src/database/database.constants';
import type { Database } from '../src/database/database.types';
import { campaignMembers, monsters } from '../src/database/schema';
import type { MonsterDto } from '../src/monsters/monsters.service';
import { setupSwagger } from '../src/swagger';
import { UsersService } from '../src/users/users.service';

const MISSING_UUID = '00000000-0000-4000-8000-000000000099';

interface OpenApiDocument {
  paths: Record<
    string,
    Record<string, { responses?: Record<string, unknown> }>
  >;
}

function createValidThreatPayload(overrides: Record<string, unknown> = {}) {
  return {
    vd: 40,
    element: 'knowledge',
    creatureType: 'Espectro',
    size: 'medium',
    defense: 18,
    hp: { max: 80, bloodied: 40 },
    presenceDisturbance: {
      dt: 16,
      damageFormula: '2d6+2',
      immunityNex: 40,
    },
    senses: 'Percepção às cegas',
    movement: '9m',
    resistances: 'Balístico 5',
    vulnerabilities: 'Energia',
    attributes: {
      agility: 2,
      strength: 1,
      intellect: 4,
      presence: 3,
      vigor: 2,
    },
    skills: [{ slug: 'ocultismo', bonus: 10 }],
    attacks: [
      {
        id: 'atk-toque',
        name: 'Toque Gélido',
        attackAttribute: 'presence',
        attackBonus: 8,
        damageFormula: '2d8+4',
        criticalRange: 20,
        criticalMultiplier: 2,
        damageType: 'Conhecimento',
        notes: 'Reduz sanidade em caso crítico',
      },
    ],
    abilities: [
      {
        id: 'ab-eco',
        name: 'Eco Sussurrante',
        actionType: 'reaction',
        description: 'Perturba o atacante quando sofre dano físico.',
      },
    ],
    fearEnigma: 'Apenas silêncio absoluto dissipa sua aura.',
    ...overrides,
  };
}

function readMonster(body: unknown): MonsterDto {
  return body as MonsterDto;
}

function readMonsterList(body: unknown): MonsterDto[] {
  return body as MonsterDto[];
}

describe('Monsters (e2e)', () => {
  let app: INestApplication<App>;
  let database: Database;
  let gmUserId: string;
  let playerUserId: string;
  let gmToken: string;
  let playerToken: string;
  let outsiderToken: string;
  let gmCampaignId: string;
  const createdMonsterIds: string[] = [];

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
      sub: 'monsters-e2e-gm',
      email: 'monsters-e2e-gm@loreforge.test',
      name: 'Monsters GM',
    });
    const player = await usersService.upsertGoogleUser({
      sub: 'monsters-e2e-player',
      email: 'monsters-e2e-player@loreforge.test',
      name: 'Monsters Player',
    });
    const outsider = await usersService.upsertGoogleUser({
      sub: 'monsters-e2e-outsider',
      email: 'monsters-e2e-outsider@loreforge.test',
      name: 'Monsters Outsider',
    });

    gmUserId = gm.id;
    playerUserId = player.id;
    gmToken = (await authService.createSession(gm)).accessToken;
    playerToken = (await authService.createSession(player)).accessToken;
    outsiderToken = (await authService.createSession(outsider)).accessToken;

    gmCampaignId = (
      await campaignsService.createCampaign(gm.id, {
        name: 'Monsters E2E Campaign',
      })
    ).id;
    await database
      .insert(campaignMembers)
      .values({ campaignId: gmCampaignId, userId: playerUserId })
      .onConflictDoNothing();
  });

  afterAll(async () => {
    if (createdMonsterIds.length > 0) {
      await database
        .delete(monsters)
        .where(inArray(monsters.id, createdMonsterIds));
    }
    await app.close();
  });

  async function seedMonster(values: typeof monsters.$inferInsert) {
    const [row] = await database.insert(monsters).values(values).returning();
    createdMonsterIds.push(row.id);
    return row;
  }

  it('returns 401 for unauthenticated requests on all monsters routes', async () => {
    await request(app.getHttpServer()).get('/monsters').expect(401);
    await request(app.getHttpServer()).post('/monsters').send({}).expect(401);
    await request(app.getHttpServer())
      .get(`/monsters/${MISSING_UUID}`)
      .expect(401);
    await request(app.getHttpServer())
      .patch(`/monsters/${MISSING_UUID}`)
      .send({})
      .expect(401);
    await request(app.getHttpServer())
      .delete(`/monsters/${MISSING_UUID}`)
      .expect(401);
    await request(app.getHttpServer())
      .post(`/monsters/${MISSING_UUID}/clone`)
      .send({})
      .expect(401);
  });

  it('returns 400 for non-uuid monsterId params', async () => {
    await request(app.getHttpServer())
      .get('/monsters/not-a-uuid')
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .patch('/monsters/not-a-uuid')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ name: 'Renamed' })
      .expect(400);
    await request(app.getHttpServer())
      .delete('/monsters/not-a-uuid')
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .post('/monsters/not-a-uuid/clone')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'user' })
      .expect(400);
  });

  it('creates user and campaign monsters and lists only GM-visible campaign threats', async () => {
    const systemMonster = await seedMonster({
      scope: 'system',
      name: 'E2E System Threat',
      data: createValidThreatPayload(),
      locked: true,
    });

    const userAbsentRes = await request(app.getHttpServer())
      .post('/monsters')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        scope: 'user',
        name: 'User Monster Absent',
        description: '  Sem campanha  ',
        data: createValidThreatPayload({ fearEnigma: '   ' }),
      })
      .expect(201);
    const userAbsent = readMonster(userAbsentRes.body);
    createdMonsterIds.push(userAbsent.id);
    expect(userAbsent.campaignId).toBeNull();
    expect(userAbsent.data.fearEnigma).toBeNull();

    const userNullRes = await request(app.getHttpServer())
      .post('/monsters')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        scope: 'user',
        campaignId: null,
        name: 'User Monster Null',
        data: createValidThreatPayload(),
      })
      .expect(201);
    const userNull = readMonster(userNullRes.body);
    createdMonsterIds.push(userNull.id);
    expect(userNull.campaignId).toBeNull();

    const userEmptyRes = await request(app.getHttpServer())
      .post('/monsters')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        scope: 'user',
        campaignId: '',
        name: 'User Monster Empty',
        data: createValidThreatPayload(),
      })
      .expect(201);
    const userEmpty = readMonster(userEmptyRes.body);
    createdMonsterIds.push(userEmpty.id);
    expect(userEmpty.campaignId).toBeNull();

    const campaignMonsterRes = await request(app.getHttpServer())
      .post('/monsters')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        scope: 'campaign',
        campaignId: gmCampaignId,
        name: 'GM Secret Threat',
        data: createValidThreatPayload(),
      })
      .expect(201);
    const campaignMonster = readMonster(campaignMonsterRes.body);
    createdMonsterIds.push(campaignMonster.id);
    expect(campaignMonster.scope).toBe('campaign');
    expect(campaignMonster.campaignId).toBe(gmCampaignId);
    expect(campaignMonster.data.vd).toBe(40);

    const gmListRes = await request(app.getHttpServer())
      .get('/monsters')
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    const gmIds = readMonsterList(gmListRes.body).map((row) => row.id);
    expect(gmIds).toContain(systemMonster.id);
    expect(gmIds).toContain(userAbsent.id);
    expect(gmIds).toContain(campaignMonster.id);

    const playerListRes = await request(app.getHttpServer())
      .get('/monsters')
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(200);
    const playerIds = readMonsterList(playerListRes.body).map((row) => row.id);
    expect(playerIds).toContain(systemMonster.id);
    expect(playerIds).not.toContain(userAbsent.id);
    expect(playerIds).not.toContain(campaignMonster.id);
  });

  it('returns 200 with normalized legacy monster data on GET', async () => {
    const emptyLegacy = await seedMonster({
      ownerUserId: gmUserId,
      scope: 'user',
      name: 'Legacy Empty Threat',
      data: {},
      locked: false,
    });
    const hpLegacy = await seedMonster({
      ownerUserId: gmUserId,
      campaignId: gmCampaignId,
      scope: 'campaign',
      name: 'Legacy Numeric HP Threat',
      data: { hp: 45, vd: 80 },
      locked: false,
    });

    const emptyRes = await request(app.getHttpServer())
      .get(`/monsters/${emptyLegacy.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect(readMonster(emptyRes.body).data).toEqual({
      vd: 20,
      element: 'blood',
      secondaryElements: [],
      creatureType: 'Criatura',
      size: 'medium',
      defense: 10,
      hp: { max: 20, bloodied: 10 },
      presenceDisturbance: null,
      senses: '',
      movement: '9m',
      resistances: '',
      vulnerabilities: '',
      attributes: {
        agility: 1,
        strength: 1,
        intellect: 1,
        presence: 1,
        vigor: 1,
      },
      skills: [],
      attacks: [],
      abilities: [],
      fearEnigma: null,
    });

    const hpRes = await request(app.getHttpServer())
      .get(`/monsters/${hpLegacy.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    const hpMonster = readMonster(hpRes.body);
    expect(hpMonster.data.hp).toEqual({ max: 45, bloodied: 22 });
    expect(hpMonster.data.vd).toBe(80);
  });

  it('returns 404 for player outsider missing and soft-deleted monster ids', async () => {
    const campaignSecret = await seedMonster({
      ownerUserId: gmUserId,
      campaignId: gmCampaignId,
      scope: 'campaign',
      name: 'Hidden Campaign Threat',
      data: createValidThreatPayload(),
      locked: false,
    });
    const deletedMonster = await seedMonster({
      ownerUserId: gmUserId,
      scope: 'user',
      name: 'Deleted Threat',
      data: createValidThreatPayload(),
      locked: false,
      deletedAt: new Date().toISOString(),
    });

    for (const token of [playerToken, outsiderToken]) {
      const getRes = await request(app.getHttpServer())
        .get(`/monsters/${campaignSecret.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
      expect((getRes.body as { message?: string }).message).toBe(
        'Monster not found',
      );
      await request(app.getHttpServer())
        .patch(`/monsters/${campaignSecret.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Hijack' })
        .expect(404);
      await request(app.getHttpServer())
        .delete(`/monsters/${campaignSecret.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
      await request(app.getHttpServer())
        .post(`/monsters/${campaignSecret.id}/clone`)
        .set('Authorization', `Bearer ${token}`)
        .send({ scope: 'user' })
        .expect(404);
    }

    for (const id of [MISSING_UUID, deletedMonster.id]) {
      await request(app.getHttpServer())
        .get(`/monsters/${id}`)
        .set('Authorization', `Bearer ${gmToken}`)
        .expect(404);
      await request(app.getHttpServer())
        .patch(`/monsters/${id}`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ name: 'Update' })
        .expect(404);
      await request(app.getHttpServer())
        .delete(`/monsters/${id}`)
        .set('Authorization', `Bearer ${gmToken}`)
        .expect(404);
      await request(app.getHttpServer())
        .post(`/monsters/${id}/clone`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ scope: 'user' })
        .expect(404);
    }
  });

  it('returns 403 for system scope creation cloning and mutating system or locked monsters', async () => {
    const systemMonster = await seedMonster({
      scope: 'system',
      name: 'Immutable System Monster',
      data: createValidThreatPayload(),
      locked: false,
    });
    const lockedMonster = await seedMonster({
      ownerUserId: gmUserId,
      scope: 'user',
      name: 'Locked User Monster',
      data: createValidThreatPayload(),
      locked: true,
    });

    await request(app.getHttpServer())
      .post('/monsters')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        scope: 'system',
        name: 'Forbidden System',
        data: createValidThreatPayload(),
      })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/monsters/${lockedMonster.id}/clone`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'system' })
      .expect(403);

    for (const target of [systemMonster, lockedMonster]) {
      await request(app.getHttpServer())
        .patch(`/monsters/${target.id}`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ name: 'Attempt Edit' })
        .expect(403);
      await request(app.getHttpServer())
        .delete(`/monsters/${target.id}`)
        .set('Authorization', `Bearer ${gmToken}`)
        .expect(403);
    }
  });

  it('returns 403 when a campaign player creates or clones into GM campaign', async () => {
    const systemMonster = await seedMonster({
      scope: 'system',
      name: 'Clone Source For Player',
      data: createValidThreatPayload(),
      locked: true,
    });

    await request(app.getHttpServer())
      .post('/monsters')
      .set('Authorization', `Bearer ${playerToken}`)
      .send({
        scope: 'campaign',
        campaignId: gmCampaignId,
        name: 'Unauthorized Campaign Threat',
        data: createValidThreatPayload(),
      })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/monsters/${systemMonster.id}/clone`)
      .set('Authorization', `Bearer ${playerToken}`)
      .send({
        scope: 'campaign',
        campaignId: gmCampaignId,
        name: 'Unauthorized Clone',
      })
      .expect(403);
  });

  it('returns 400 for invalid scope and campaignId combinations', async () => {
    const ownMonster = await seedMonster({
      ownerUserId: gmUserId,
      scope: 'user',
      name: 'Scope Validation Source',
      data: createValidThreatPayload(),
      locked: false,
    });

    const invalidBodies = [
      { scope: 'campaign', name: 'Missing Campaign' },
      {
        scope: 'campaign',
        campaignId: 'not-a-uuid',
        name: 'Bad Campaign UUID',
      },
      {
        scope: 'user',
        campaignId: gmCampaignId,
        name: 'User With Campaign UUID',
      },
      {
        scope: 'user',
        campaignId: 'not-a-uuid',
        name: 'User With Non-Empty Campaign',
      },
    ];

    for (const body of invalidBodies) {
      await request(app.getHttpServer())
        .post('/monsters')
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ ...body, data: createValidThreatPayload() })
        .expect(400);

      await request(app.getHttpServer())
        .post(`/monsters/${ownMonster.id}/clone`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send(body)
        .expect(400);
    }
  });

  it('clones system locked and owned monsters with lineage and returns 201', async () => {
    const systemMonster = await seedMonster({
      scope: 'system',
      name: 'Base System Creature',
      data: { hp: 30 },
      locked: true,
    });
    const lockedMonster = await seedMonster({
      ownerUserId: gmUserId,
      scope: 'user',
      name: 'Base Locked Creature',
      data: createValidThreatPayload(),
      locked: true,
    });
    const ownedMonster = await seedMonster({
      ownerUserId: gmUserId,
      scope: 'user',
      name: 'Base Owned Creature',
      data: createValidThreatPayload(),
      locked: false,
    });

    const cloneFromSystemRes = await request(app.getHttpServer())
      .post(`/monsters/${systemMonster.id}/clone`)
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ scope: 'user', name: 'Player Copy' })
      .expect(201);
    const cloneFromSystem = readMonster(cloneFromSystemRes.body);
    createdMonsterIds.push(cloneFromSystem.id);
    expect(cloneFromSystem.sourceMonsterId).toBe(systemMonster.id);
    expect(cloneFromSystem.scope).toBe('user');
    expect(cloneFromSystem.locked).toBe(false);
    expect(cloneFromSystem.name).toBe('Player Copy');
    expect(cloneFromSystem.data.hp).toEqual({ max: 30, bloodied: 15 });

    const cloneFromLockedRes = await request(app.getHttpServer())
      .post(`/monsters/${lockedMonster.id}/clone`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'campaign', campaignId: gmCampaignId })
      .expect(201);
    const cloneFromLocked = readMonster(cloneFromLockedRes.body);
    createdMonsterIds.push(cloneFromLocked.id);
    expect(cloneFromLocked.sourceMonsterId).toBe(lockedMonster.id);
    expect(cloneFromLocked.scope).toBe('campaign');
    expect(cloneFromLocked.campaignId).toBe(gmCampaignId);
    expect(cloneFromLocked.locked).toBe(false);

    const cloneFromOwnedRes = await request(app.getHttpServer())
      .post(`/monsters/${ownedMonster.id}/clone`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'user', name: 'Variant Owned' })
      .expect(201);
    const cloneFromOwned = readMonster(cloneFromOwnedRes.body);
    createdMonsterIds.push(cloneFromOwned.id);
    expect(cloneFromOwned.sourceMonsterId).toBe(ownedMonster.id);
    expect(cloneFromOwned.locked).toBe(false);
  });

  it('updates owned monster with 200 and soft deletes with 204', async () => {
    const owned = await seedMonster({
      ownerUserId: gmUserId,
      scope: 'user',
      name: 'Editable Monster',
      data: createValidThreatPayload(),
      locked: false,
    });

    const updatedRes = await request(app.getHttpServer())
      .patch(`/monsters/${owned.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        name: 'Updated Monster',
        description: 'Nova descrição',
        data: createValidThreatPayload({ vd: 120, fearEnigma: '   ' }),
      })
      .expect(200);
    const updated = readMonster(updatedRes.body);
    expect(updated.name).toBe('Updated Monster');
    expect(updated.data.vd).toBe(120);
    expect(updated.data.fearEnigma).toBeNull();

    const deleted = await request(app.getHttpServer())
      .delete(`/monsters/${owned.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(204);
    expect(deleted.text).toBe('');

    const [row] = await database
      .select({ deletedAt: monsters.deletedAt })
      .from(monsters)
      .where(eq(monsters.id, owned.id));
    expect(row?.deletedAt).toBeTruthy();

    await request(app.getHttpServer())
      .get(`/monsters/${owned.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(404);
  });

  it('returns 400 for malformed threat payloads across write routes', async () => {
    const owned = await seedMonster({
      ownerUserId: gmUserId,
      scope: 'user',
      name: 'Valid Base',
      data: createValidThreatPayload(),
      locked: false,
    });

    const badDataPayloads = [
      createValidThreatPayload({ vd: 1000 }),
      createValidThreatPayload({
        hp: { max: 50, bloodied: 51 },
      }),
      createValidThreatPayload({
        presenceDisturbance: {
          dt: 15,
          damageFormula: '200d6',
          immunityNex: 50,
        },
      }),
      createValidThreatPayload({
        skills: [
          { slug: 'Luta', bonus: 5 },
          { slug: 'luta', bonus: 8 },
        ],
      }),
      createValidThreatPayload({
        attacks: [
          {
            ...createValidThreatPayload().attacks[0],
            id: 'same-id',
          },
          {
            ...createValidThreatPayload().attacks[0],
            id: 'same-id',
          },
        ],
      }),
      createValidThreatPayload({
        abilities: [
          {
            ...createValidThreatPayload().abilities[0],
            id: 'same-ab',
          },
          {
            ...createValidThreatPayload().abilities[0],
            id: 'same-ab',
          },
        ],
      }),
    ];

    await request(app.getHttpServer())
      .post('/monsters')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'user', name: '   ', data: createValidThreatPayload() })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/monsters/${owned.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ name: '   ' })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/monsters/${owned.id}/clone`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'user', name: '   ' })
      .expect(400);

    for (const data of badDataPayloads) {
      await request(app.getHttpServer())
        .post('/monsters')
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ scope: 'user', name: 'Bad Monster', data })
        .expect(400);

      await request(app.getHttpServer())
        .patch(`/monsters/${owned.id}`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ data })
        .expect(400);
    }

    await request(app.getHttpServer())
      .post(`/monsters/${owned.id}/clone`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'user', name: 'x'.repeat(200) })
      .expect(400);
  });

  it('exposes synchronized swagger metadata for monsters routes', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    const { paths } = res.body as OpenApiDocument;

    expect(paths['/monsters']?.get?.responses).toHaveProperty('200');
    expect(paths['/monsters']?.post?.responses).toHaveProperty('201');
    expect(paths['/monsters/{monsterId}']?.get?.responses).toHaveProperty(
      '200',
    );
    expect(paths['/monsters/{monsterId}']?.patch?.responses).toHaveProperty(
      '200',
    );
    expect(paths['/monsters/{monsterId}']?.delete?.responses).toHaveProperty(
      '204',
    );
    expect(
      paths['/monsters/{monsterId}/clone']?.post?.responses,
    ).toHaveProperty('201');
  });
});
