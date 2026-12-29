import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { io, type Socket as ClientSocket } from 'socket.io-client';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { CampaignsService } from '../src/campaigns/campaigns.service';
import { DATABASE } from '../src/database/database.constants';
import type { Database } from '../src/database/database.types';
import {
  campaignMembers,
  campaigns,
  characterSkills,
  characters,
  monsters,
  npcAbilities,
  npcAttacks,
  npcStatBlocks,
} from '../src/database/schema';
import type { MonsterThreatData } from '../src/monsters/monster-threat-data';
import { setupSwagger } from '../src/swagger';
import { UsersService } from '../src/users/users.service';

const MISSING_UUID = '00000000-0000-4000-8000-000000000099';
const OPENAPI_PATH = '/api/docs-json';

interface RecordedEvent {
  event: string;
  payload: unknown;
}

class SocketRecorder {
  readonly events: RecordedEvent[] = [];

  constructor(readonly socket: ClientSocket) {
    socket.onAny((event: string, ...args: unknown[]) => {
      this.events.push({ event, payload: args[0] });
    });
  }

  clear(): void {
    this.events.length = 0;
  }

  waitFor(
    event: string,
    predicate: (payload: unknown) => boolean = () => true,
    timeoutMs = 5000,
  ): Promise<unknown> {
    const existing = this.events.find(
      (entry) => entry.event === event && predicate(entry.payload),
    );
    if (existing) {
      return Promise.resolve(existing.payload);
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.socket.off(event, handler);
        reject(new Error(`Timed out waiting for socket event "${event}"`));
      }, timeoutMs);
      const handler = (payload: unknown): void => {
        if (!predicate(payload)) {
          return;
        }
        clearTimeout(timer);
        this.socket.off(event, handler);
        resolve(payload);
      };
      this.socket.on(event, handler);
    });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error('Expected response body to be an object');
  }
  return value;
}

function asRecords(value: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(value)) {
    throw new Error('Expected value to be an array');
  }
  return value.map((item) => asRecord(item));
}

function getString(value: unknown, key: string): string {
  const field = asRecord(value)[key];
  if (typeof field !== 'string') {
    throw new Error(`Expected field "${key}" to be a string`);
  }
  return field;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildThreatData(): MonsterThreatData {
  return {
    vd: 40,
    element: 'blood',
    secondaryElements: [],
    creatureType: 'Aberração',
    size: 'medium',
    defense: 18,
    hp: { max: 60, bloodied: 30 },
    presenceDisturbance: {
      dt: 16,
      damageFormula: '2d6',
      immunityNex: 50,
    },
    senses: 'Percepção às cegas',
    movement: '12m',
    resistances: 'Corte 5',
    vulnerabilities: 'Morte 10',
    attributes: {
      agility: 3,
      strength: 3,
      intellect: 1,
      presence: 2,
      vigor: 2,
    },
    skills: [{ slug: 'iniciativa', bonus: 5 }],
    attacks: [
      {
        id: 'claw-1',
        name: 'Garra Sangrenta',
        attackAttribute: 'strength',
        attackBonus: 10,
        damageFormula: '2d6+4',
        criticalRange: 19,
        criticalMultiplier: 2,
        damageType: 'corte',
        notes: 'Segredo de ataque',
      },
    ],
    abilities: [
      {
        id: 'ab-1',
        name: 'Frenesi Oculto',
        actionType: 'passive',
        description: 'Segredo do mestre',
      },
    ],
    fearEnigma: 'Enigma secreto da criatura',
  };
}

describe('Encounters (e2e)', () => {
  let app: INestApplication<App>;
  let database: Database;
  let baseUrl: string;
  let gmUserId: string;
  let playerUserId: string;
  let gmToken: string;
  let playerToken: string;
  let outsiderToken: string;
  let campaignId: string;
  let otherCampaignId: string;
  let deletedCampaignId: string;
  let activeSessionId: string;
  let endedSessionId: string;
  let activePcId: string;
  let inactivePcId: string;
  let foreignPcId: string;
  let threatNpcId: string;
  let narrativeNpcId: string;
  let npcAttackId: string;
  let monsterId: string;
  let gmSocket: SocketRecorder;
  let playerSocket: SocketRecorder;

  async function connectAndJoin(
    token: string,
    targetCampaignId: string,
  ): Promise<SocketRecorder> {
    const socket = io(`${baseUrl}/play-sessions`, {
      transports: ['websocket'],
      auth: { token },
      forceNew: true,
    });
    const recorder = new SocketRecorder(socket);
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Socket timeout')), 5000);
      socket.once('connect', () => {
        clearTimeout(timer);
        resolve();
      });
      socket.once('connect_error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
    const joined = recorder.waitFor('session:presence');
    socket.emit('session:join', { campaignId: targetCampaignId });
    await joined;
    recorder.clear();
    return recorder;
  }

  async function createSession(targetCampaignId: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post(`/campaigns/${targetCampaignId}/play-sessions`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ title: 'Mesa Encounters E2E' })
      .expect(201);
    return getString(res.body, 'id');
  }

  async function clearEncounter(sessionId: string): Promise<void> {
    await request(app.getHttpServer())
      .delete(`/campaigns/${campaignId}/play-sessions/${sessionId}/encounter`)
      .set('Authorization', `Bearer ${gmToken}`);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    setupSwagger(app);
    await app.listen(0);
    baseUrl = await app.getUrl();

    database = moduleFixture.get(DATABASE);
    const authService = moduleFixture.get(AuthService);
    const usersService = moduleFixture.get(UsersService);
    const campaignsService = moduleFixture.get(CampaignsService);

    const gm = await usersService.upsertGoogleUser({
      sub: 'encounters-e2e-gm',
      email: 'encounters-e2e-gm@loreforge.test',
      name: 'Encounters GM',
    });
    const player = await usersService.upsertGoogleUser({
      sub: 'encounters-e2e-player',
      email: 'encounters-e2e-player@loreforge.test',
      name: 'Encounters Player',
    });
    const outsider = await usersService.upsertGoogleUser({
      sub: 'encounters-e2e-outsider',
      email: 'encounters-e2e-outsider@loreforge.test',
      name: 'Encounters Outsider',
    });

    gmUserId = gm.id;
    playerUserId = player.id;
    gmToken = (await authService.createSession(gm)).accessToken;
    playerToken = (await authService.createSession(player)).accessToken;
    outsiderToken = (await authService.createSession(outsider)).accessToken;

    campaignId = (
      await campaignsService.createCampaign(gm.id, {
        name: 'Encounters Main Campaign',
      })
    ).id;

    otherCampaignId = (
      await campaignsService.createCampaign(gm.id, {
        name: 'Encounters Other Campaign',
      })
    ).id;

    deletedCampaignId = (
      await campaignsService.createCampaign(gm.id, {
        name: 'Encounters Deleted Campaign',
      })
    ).id;
    await database
      .update(campaigns)
      .set({ deletedAt: new Date().toISOString() })
      .where(eq(campaigns.id, deletedCampaignId));

    await database
      .insert(campaignMembers)
      .values({ campaignId, userId: playerUserId })
      .onConflictDoNothing();

    const now = new Date().toISOString();
    const [activePc] = await database
      .insert(characters)
      .values({
        campaignId,
        ownerUserId: playerUserId,
        kind: 'pc',
        status: 'active',
        name: 'Investigador Alfa',
        agility: 3,
        maxHp: 24,
        maxSan: 16,
        maxEp: 6,
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    activePcId = activePc.id;

    await database.insert(characterSkills).values({
      characterId: activePcId,
      name: 'iniciativa',
      degree: 'trained',
    });

    const [inactivePc] = await database
      .insert(characters)
      .values({
        campaignId,
        ownerUserId: playerUserId,
        kind: 'pc',
        status: 'inactive',
        name: 'Investigador Inativo',
        agility: 2,
        maxHp: 18,
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    inactivePcId = inactivePc.id;

    const [foreignPc] = await database
      .insert(characters)
      .values({
        campaignId: otherCampaignId,
        ownerUserId: playerUserId,
        kind: 'pc',
        status: 'active',
        name: 'Investigador Estrangeiro',
        agility: 2,
        maxHp: 20,
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    foreignPcId = foreignPc.id;

    const [threatNpc] = await database
      .insert(characters)
      .values({
        campaignId,
        ownerUserId: gmUserId,
        kind: 'npc',
        npcMode: 'threat',
        status: 'active',
        name: 'Ameaça NPC',
        agility: 2,
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    threatNpcId = threatNpc.id;

    await database.insert(npcStatBlocks).values({
      characterId: threatNpcId,
      threatLevel: 2,
      hp: 40,
      defense: 15,
      notes: 'Notas secretas do NPC',
    });

    const [attack] = await database
      .insert(npcAttacks)
      .values({
        characterId: threatNpcId,
        name: 'Lâmina Oculta',
        test: '1d20+6',
        damage: '1d8+2',
        critical: '19/x2',
      })
      .returning();
    npcAttackId = attack.id;

    await database.insert(npcAbilities).values({
      characterId: threatNpcId,
      name: 'Sussurro Mental',
      description: 'Habilidade oculta do NPC',
      actionCost: 'free',
    });

    const [narrativeNpc] = await database
      .insert(characters)
      .values({
        campaignId,
        ownerUserId: gmUserId,
        kind: 'npc',
        npcMode: 'narrative',
        status: 'active',
        name: 'NPC Narrativo',
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    narrativeNpcId = narrativeNpc.id;

    const [monster] = await database
      .insert(monsters)
      .values({
        ownerUserId: gmUserId,
        campaignId,
        scope: 'campaign',
        name: 'Criatura de Sangue E2E',
        data: buildThreatData(),
      })
      .returning();
    monsterId = monster.id;

    endedSessionId = await createSession(campaignId);
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/play-sessions/${endedSessionId}/end`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);

    activeSessionId = await createSession(campaignId);
    gmSocket = await connectAndJoin(gmToken, campaignId);
    playerSocket = await connectAndJoin(playerToken, campaignId);
  });

  afterAll(async () => {
    gmSocket?.socket.disconnect();
    playerSocket?.socket.disconnect();
    await app.close();
  });

  beforeEach(async () => {
    gmSocket.clear();
    playerSocket.clear();
    await clearEncounter(activeSessionId);
    gmSocket.clear();
    playerSocket.clear();
  });

  it('GM creates encounter and emits event', async () => {
    const gmEvent = gmSocket.waitFor('encounter:updated');
    const playerEvent = playerSocket.waitFor('encounter:updated');

    const res = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(201);

    expect(res.body).toMatchObject({
      sessionId: activeSessionId,
      campaignId,
      round: 1,
      status: 'active',
      activeCombatantId: null,
      combatants: [],
    });

    await expect(gmEvent).resolves.toMatchObject({
      sessionId: activeSessionId,
      round: 1,
      status: 'active',
    });
    await expect(playerEvent).resolves.toMatchObject({
      sessionId: activeSessionId,
      round: 1,
      status: 'active',
    });
  });

  it('rejects duplicate and ended encounters and deletes with 204', async () => {
    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(409);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${endedSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(409);

    const clearedEvent = playerSocket.waitFor(
      'encounter:updated',
      (payload) => payload === null,
    );
    await request(app.getHttpServer())
      .delete(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(204);
    await expect(clearedEvent).resolves.toBeNull();

    const getRes = await request(app.getHttpServer())
      .get(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect(getRes.body).toBeNull();
  });

  it('spawns independent monster instances from one template', async () => {
    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'monster-instance', monsterId })
      .expect(201);

    const second = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'monster-instance', monsterId })
      .expect(201);

    const combatants = asRecords(asRecord(second.body).combatants);
    expect(combatants).toHaveLength(2);
    expect(combatants[0].label).toBe('#1');
    expect(combatants[1].label).toBe('#2');
    expect(combatants[0].currentHp).toBe(60);
    expect(combatants[1].currentHp).toBe(60);
    expect(combatants[0].isHpVisibleToPlayers).toBe(false);
    expect(Array.isArray(combatants[0].attacks)).toBe(true);
    expect(combatants[0].id).not.toBe(combatants[1].id);
  });

  it('isolates monster instance mutations from siblings and template', async () => {
    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'monster-instance', monsterId })
      .expect(201);
    const spawned = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'monster-instance', monsterId })
      .expect(201);

    const [first, second] = asRecords(asRecord(spawned.body).combatants);
    const patched = await request(app.getHttpServer())
      .patch(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants/${getString(first, 'id')}`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        currentHp: -10,
        conditions: 'Atordoado',
        label: 'Alfa',
        initiative: 17,
        isHpVisibleToPlayers: true,
      })
      .expect(200);

    const patchedCombatants = asRecords(asRecord(patched.body).combatants);
    const firstId = getString(first, 'id');
    const secondId = getString(second, 'id');
    const updatedFirst = patchedCombatants.find((c) => c.id === firstId);
    const untouchedSecond = patchedCombatants.find((c) => c.id === secondId);
    expect(updatedFirst).toMatchObject({
      currentHp: 0,
      conditions: 'Atordoado',
      label: 'Alfa',
      initiative: 17,
      isHpVisibleToPlayers: true,
    });
    expect(untouchedSecond).toMatchObject({
      currentHp: 60,
      conditions: '',
      label: '#2',
      isHpVisibleToPlayers: false,
    });

    await request(app.getHttpServer())
      .delete(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants/${firstId}`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);

    const [catalogRow] = await database
      .select()
      .from(monsters)
      .where(eq(monsters.id, monsterId));
    expect(catalogRow.name).toBe('Criatura de Sangue E2E');
    expect(isRecord(catalogRow.data) && isRecord(catalogRow.data.hp)).toBe(
      true,
    );
    if (isRecord(catalogRow.data) && isRecord(catalogRow.data.hp)) {
      expect(catalogRow.data.hp.max).toBe(60);
    }
  });

  it('validates pc and threat npc combatants and blocks duplicates', async () => {
    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'pc', characterId: activePcId })
      .expect(201);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'pc', characterId: activePcId })
      .expect(409);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'npc', characterId: threatNpcId })
      .expect(201);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'pc', characterId: inactivePcId })
      .expect(400);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'pc', characterId: foreignPcId })
      .expect(404);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'npc', characterId: narrativeNpcId })
      .expect(400);
  });

  it('enforces encounter status codes 400 401 403 404', async () => {
    await request(app.getHttpServer())
      .get(`/campaigns/not-a-uuid/play-sessions/${activeSessionId}/encounter`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .get(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .expect(401);

    await request(app.getHttpServer())
      .get(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${outsiderToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(
        `/campaigns/${deletedCampaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .patch(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants/${MISSING_UUID}`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ currentHp: 5 })
      .expect(404);
  });

  it('rolls initiative and sorts deterministically', async () => {
    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'pc', characterId: activePcId })
      .expect(201);
    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'monster-instance', monsterId })
      .expect(201);

    const rolled = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/roll-initiative`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({})
      .expect(200);

    const combatants = asRecords(asRecord(rolled.body).combatants);
    expect(combatants).toHaveLength(2);
    expect(typeof combatants[0].initiative).toBe('number');
    expect(Number(combatants[0].initiative)).toBeGreaterThanOrEqual(
      Number(combatants[1].initiative),
    );

    const feed = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/play-sessions/${activeSessionId}/feed`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    const items = asRecords(asRecord(feed.body).items);
    const combatEvent = items.find((entry) => entry.kind === 'combat-event');
    expect(combatEvent).toBeDefined();
    const message =
      typeof combatEvent?.message === 'string' ? combatEvent.message : '';
    expect(message.startsWith('Ordem de iniciativa rolada:')).toBe(true);
    for (const combatant of combatants) {
      const name = getString(combatant, 'name');
      const initiative =
        typeof combatant.initiative === 'number'
          ? String(combatant.initiative)
          : '';
      expect(message).toContain(name);
      expect(message).toContain(`(${initiative}`);
    }
  });

  it('cycles turns and wraps rounds forward and backward', async () => {
    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'pc', characterId: activePcId, initiative: 20 })
      .expect(201);
    const added = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        sourceKind: 'monster-instance',
        monsterId,
        initiative: 10,
      })
      .expect(201);

    const [first, second] = asRecords(asRecord(added.body).combatants);
    const firstId = getString(first, 'id');
    const secondId = getString(second, 'id');

    const turn1 = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/turn`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ direction: 'next' })
      .expect(200);
    const turn1Body = asRecord(turn1.body);
    expect(turn1Body.activeCombatantId).toBe(firstId);
    expect(turn1Body.round).toBe(1);

    const turn2 = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/turn`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ direction: 'next' })
      .expect(200);
    const turn2Body = asRecord(turn2.body);
    expect(turn2Body.activeCombatantId).toBe(secondId);
    expect(turn2Body.round).toBe(1);

    const turn3 = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/turn`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ direction: 'next' })
      .expect(200);
    const turn3Body = asRecord(turn3.body);
    expect(turn3Body.activeCombatantId).toBe(firstId);
    expect(turn3Body.round).toBe(2);

    const backToRound1 = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/turn`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ direction: 'previous' })
      .expect(200);
    const backBody = asRecord(backToRound1.body);
    expect(backBody.activeCombatantId).toBe(secondId);
    expect(backBody.round).toBe(1);
  });

  it('executes monster and npc attack rolls with visibility secrecy', async () => {
    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'monster-instance', monsterId })
      .expect(201);
    const created = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'npc', characterId: threatNpcId })
      .expect(201);

    const combatants = asRecords(asRecord(created.body).combatants);
    const monsterCombatant = combatants.find(
      (c) => c.sourceKind === 'monster-instance',
    )!;
    const npcCombatant = combatants.find((c) => c.sourceKind === 'npc')!;

    gmSocket.clear();
    playerSocket.clear();

    const secretRollEvent = gmSocket.waitFor('session:feed-entry');
    const secretAttack = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants/${getString(monsterCombatant, 'id')}/attack`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        attackId: 'claw-1',
        visibility: 'gm-only',
        isCritical: true,
      })
      .expect(201);

    const secretAttackBody = asRecord(secretAttack.body);
    const secretRoll = asRecord(secretAttackBody.roll);
    const secretDamage = asRecord(secretRoll.damage);
    expect(secretAttackBody.kind).toBe('dice-roll');
    expect(secretAttackBody.visibility).toBe('gm-only');
    expect(secretDamage).toBeTruthy();
    expect(secretDamage.isCritical).toBe(true);
    await secretRollEvent;
    await delay(100);
    expect(
      playerSocket.events.some(
        (entry) =>
          entry.event === 'session:feed-entry' &&
          isRecord(entry.payload) &&
          entry.payload.id === secretAttackBody.id,
      ),
    ).toBe(false);

    const npcGmEvent = gmSocket.waitFor('session:feed-entry');
    const npcAttack = await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants/${getString(npcCombatant, 'id')}/attack`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ attackId: npcAttackId, visibility: 'table' })
      .expect(201);
    const npcAttackBody = asRecord(npcAttack.body);
    expect(npcAttackBody.kind).toBe('dice-roll');
    expect(npcAttackBody.visibility).toBe('gm-only');
    await npcGmEvent;
    await delay(100);
    expect(
      playerSocket.events.some(
        (entry) =>
          entry.event === 'session:feed-entry' &&
          isRecord(entry.payload) &&
          entry.payload.id === npcAttackBody.id,
      ),
    ).toBe(false);

    const playerFeed = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/play-sessions/${activeSessionId}/feed`)
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(200);
    const playerItems = asRecords(asRecord(playerFeed.body).items);
    expect(playerItems.some((item) => item.id === npcAttackBody.id)).toBe(
      false,
    );
    expect(playerItems.some((item) => item.id === secretAttackBody.id)).toBe(
      false,
    );
  });

  it('strips gm-private threat details and hidden hp for players', async () => {
    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(201);

    const playerWs = playerSocket.waitFor(
      'encounter:updated',
      (payload) =>
        isRecord(payload) &&
        Array.isArray(payload.combatants) &&
        payload.combatants.length === 1,
    );

    await request(app.getHttpServer())
      .post(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter/combatants`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ sourceKind: 'monster-instance', monsterId })
      .expect(201);

    const wsPayload = await playerWs;
    const httpRes = await request(app.getHttpServer())
      .get(
        `/campaigns/${campaignId}/play-sessions/${activeSessionId}/encounter`,
      )
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(200);

    const privateKeys = [
      'gmNotes',
      'abilities',
      'fearEnigma',
      'resistances',
      'vulnerabilities',
      'presenceDisturbance',
      'attacks',
      'defense',
      'monsterSnapshot',
    ];
    for (const view of [wsPayload, httpRes.body]) {
      expect(isRecord(view)).toBe(true);
      const list = (view as { combatants: Array<Record<string, unknown>> })
        .combatants;
      expect(list[0].currentHp).toBeNull();
      expect(list[0].maxHp).toBeNull();
      for (const key of privateKeys) {
        expect(key in list[0]).toBe(false);
      }
    }
  });

  it('publishes openapi schemas for encounters and clue board', async () => {
    const res = await request(app.getHttpServer())
      .get(OPENAPI_PATH)
      .expect(200);
    const paths = asRecord(asRecord(res.body).paths);
    expect(
      asRecord(
        paths['/campaigns/{campaignId}/play-sessions/{sessionId}/encounter'],
      ).get,
    ).toBeDefined();
    const boardPath = asRecord(paths['/campaigns/{campaignId}/clue-board']);
    expect(boardPath.get).toBeDefined();
    expect(boardPath.post).toBeDefined();
    expect(
      asRecord(paths['/campaigns/{campaignId}/clue-board/{clueId}']).delete,
    ).toBeDefined();
    expect(
      asRecord(paths['/campaigns/{campaignId}/clue-board/{clueId}/image']).get,
    ).toBeDefined();
    expect(
      asRecord(paths['/campaigns/{campaignId}/clues/{clueId}/archive']).post,
    ).toBeDefined();
    expect(
      asRecord(paths['/campaigns/{campaignId}/clues/{clueId}/restore']).post,
    ).toBeDefined();
    expect(
      asRecord(
        paths['/characters/{characterId}/inventory/clues/{clueId}/image'],
      ).get,
    ).toBeDefined();
  });
});
