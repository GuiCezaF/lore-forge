import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  io,
  type ManagerOptions,
  type Socket as ClientSocket,
  type SocketOptions,
} from 'socket.io-client';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from '../src/auth/auth.constants';
import type { AuthUser } from '../src/auth/auth.types';
import { CampaignCharactersService } from '../src/campaigns/campaign-characters.service';
import { CampaignsService } from '../src/campaigns/campaigns.service';
import { CharactersService } from '../src/characters/characters.service';
import { DATABASE } from '../src/database/database.constants';
import type { Database } from '../src/database/database.types';
import {
  campaignCharacterStates,
  campaignMembers,
  campaigns,
  characterSkills,
  characters,
  npcStatBlocks,
  playSessions,
  sessionFeedEntries,
} from '../src/database/schema';
import { createSpectatorToken } from '../src/spectator-access/spectator-access.tokens';
import { setupSwagger } from '../src/swagger';
import { UsersService } from '../src/users/users.service';

const MISSING_UUID = '00000000-0000-4000-8000-000000000099';
const OPENAPI_BASE = '/api/docs-json';

interface RecorderEntry {
  event: string;
  payload: unknown;
}

interface Waiter {
  event: string;
  predicate?: (payload: unknown) => boolean;
  resolve: (payload: unknown) => void;
  timer: NodeJS.Timeout;
}

interface OpenApiParameter {
  name?: string;
  in?: string;
  schema?: {
    type?: string;
    format?: string;
    minimum?: number;
  };
}

interface OpenApiOperation {
  parameters?: OpenApiParameter[];
  responses?: Record<
    string,
    {
      content?: Record<
        string,
        {
          schema?: {
            oneOf?: Array<Record<string, unknown>>;
          };
        }
      >;
    }
  >;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitDisconnected(recorder: SocketRecorder): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!recorder.socket.connected) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out waiting for disconnect'));
    }, 5000);
    const cleanup = (): void => {
      clearTimeout(timer);
      recorder.socket.off('disconnect', onDisconnect);
    };
    const onDisconnect = (): void => {
      cleanup();
      resolve();
    };
    recorder.socket.once('disconnect', onDisconnect);
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

class SocketRecorder {
  private readonly entries: RecorderEntry[] = [];
  private readonly waiters: Waiter[] = [];
  private readonly consumed = new Map<string, number>();

  constructor(readonly socket: ClientSocket) {
    socket.onAny((event: string, ...args: unknown[]) => {
      this.entries.push({ event, payload: args[0] });
      this.resolveWaiters();
    });
    socket.on('disconnect', (reason: string) => {
      this.entries.push({ event: 'disconnect', payload: reason });
      this.resolveWaiters();
    });
  }

  private resolveWaiters(): void {
    for (let waiterIndex = 0; waiterIndex < this.waiters.length; ) {
      const waiter = this.waiters[waiterIndex];
      const matching = this.entries.filter(
        (entry) => entry.event === waiter.event,
      );
      const consumed = this.consumed.get(waiter.event) ?? 0;
      const candidateIndex = matching.findIndex(
        (entry, index) =>
          index >= consumed &&
          (!waiter.predicate || waiter.predicate(entry.payload)),
      );
      if (candidateIndex < 0) {
        waiterIndex += 1;
        continue;
      }
      this.consumed.set(waiter.event, candidateIndex + 1);
      this.waiters.splice(waiterIndex, 1);
      clearTimeout(waiter.timer);
      waiter.resolve(matching[candidateIndex].payload);
    }
  }

  waitFor<T = unknown>(
    event: string,
    predicate?: (payload: unknown) => boolean,
    timeoutMs = 5000,
  ): Promise<T> {
    const matching = this.entries.filter((entry) => entry.event === event);
    const consumed = this.consumed.get(event) ?? 0;
    const candidateIndex = matching.findIndex(
      (entry, index) =>
        index >= consumed && (!predicate || predicate(entry.payload)),
    );
    if (candidateIndex >= 0) {
      this.consumed.set(event, candidateIndex + 1);
      return Promise.resolve(matching[candidateIndex].payload as T);
    }
    return new Promise<T>((resolve, reject) => {
      const waiter: Waiter = {
        event,
        predicate,
        resolve: (payload) => resolve(payload as T),
        timer: setTimeout(() => {
          const index = this.waiters.indexOf(waiter);
          if (index >= 0) {
            this.waiters.splice(index, 1);
          }
          reject(new Error(`Timed out waiting for ${event}`));
        }, timeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  count(event: string): number {
    return this.entries.filter((entry) => entry.event === event).length;
  }

  async expectNoEvent(event: string, waitMs = 150): Promise<void> {
    const before = this.count(event);
    await delay(waitMs);
    expect(this.count(event)).toBe(before);
  }
}

describe('Play Sessions and Dice API (e2e)', () => {
  let app: INestApplication<App>;
  let database: Database;
  let baseUrl: string;
  let authService: AuthService;
  let usersService: UsersService;
  let campaignsService: CampaignsService;
  let campaignCharactersService: CampaignCharactersService;
  let charactersService: CharactersService;

  let gmUser: AuthUser;
  let gmToken: string;
  let outsiderToken: string;
  let players: Array<{ user: AuthUser; token: string; pcId: string }> = [];
  let mainCampaignId: string;
  let lifecycleCampaignId: string;
  let otherCampaignId: string;
  let deletedCampaignId: string;
  let threatNpcId: string;
  let inactivePcId: string;

  let activeRecorders: SocketRecorder[] = [];

  async function createUser(
    sub: string,
    name: string,
  ): Promise<{ user: AuthUser; token: string }> {
    const user = await usersService.upsertGoogleUser({
      sub,
      email: `${sub}@loreforge.test`,
      name,
    });
    const session = await authService.createSession(user);
    return { user: session.user, token: session.accessToken };
  }

  async function addMember(campaignId: string, userId: string): Promise<void> {
    await database
      .insert(campaignMembers)
      .values({ campaignId, userId })
      .onConflictDoNothing();
  }

  async function createPlayerCharacter(
    campaignId: string,
    ownerUserId: string,
    name: string,
    overrides: Partial<typeof characters.$inferInsert> = {},
  ): Promise<string> {
    const now = new Date().toISOString();
    const [created] = await database
      .insert(characters)
      .values({
        campaignId,
        ownerUserId,
        kind: 'pc',
        status: 'active',
        name,
        campaignAttachedAt: now,
        statusChangedAt: now,
        agility: 2,
        strength: 3,
        intellect: 1,
        presence: 0,
        vigor: 1,
        maxHp: 20,
        maxSan: 10,
        maxEp: 10,
        ...overrides,
      })
      .returning({ id: characters.id });
    return created.id;
  }

  async function resetSessions(
    campaignId: string,
    token = gmToken,
  ): Promise<string> {
    await database
      .delete(playSessions)
      .where(eq(playSessions.campaignId, campaignId));
    const response = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/play-sessions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Sessão ativa' })
      .expect(201);
    const body = response.body as Record<string, unknown>;
    return body.id as string;
  }

  function createSocket(options: {
    token?: string;
    source?: 'auth' | 'bearer' | 'cookie';
    campaignId?: string;
    origin?: string;
  }): SocketRecorder {
    const socketOptions: Partial<ManagerOptions & SocketOptions> = {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      timeout: 5000,
      autoConnect: false,
    };
    const extraHeaders: Record<string, string> = {};
    if (options.source === 'bearer') {
      extraHeaders.Authorization = `Bearer ${options.token ?? ''}`;
    } else if (options.source === 'cookie') {
      extraHeaders.Cookie = `${ACCESS_TOKEN_COOKIE}=${options.token ?? ''}`;
    } else {
      socketOptions.auth = { token: options.token };
    }
    if (options.origin !== undefined) {
      extraHeaders.origin = options.origin;
    }
    if (Object.keys(extraHeaders).length > 0) {
      socketOptions.extraHeaders = extraHeaders;
    }
    const socket = io(`${baseUrl}/play-sessions`, socketOptions);
    const recorder = new SocketRecorder(socket);
    activeRecorders.push(recorder);
    return recorder;
  }

  function waitConnected(recorder: SocketRecorder): Promise<void> {
    return new Promise((resolve, reject) => {
      if (recorder.socket.connected) {
        resolve();
        return;
      }
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('Timed out connecting socket'));
      }, 5000);
      const cleanup = (): void => {
        clearTimeout(timer);
        recorder.socket.off('connect', onConnect);
        recorder.socket.off('connect_error', onError);
      };
      const onConnect = (): void => {
        cleanup();
        resolve();
      };
      const onError = (error: Error): void => {
        cleanup();
        reject(error);
      };
      recorder.socket.once('connect', onConnect);
      recorder.socket.once('connect_error', onError);
      recorder.socket.connect();
    });
  }

  async function joinCampaign(
    recorder: SocketRecorder,
    campaignId: string,
    userId: string,
  ): Promise<Record<string, unknown>> {
    const presencePromise = recorder.waitFor<Record<string, unknown>>(
      'session:presence',
      (payload) =>
        isRecord(payload) &&
        payload.action === 'joined' &&
        payload.userId === userId &&
        payload.campaignId === campaignId,
    );
    recorder.socket.emit('session:join', { campaignId });
    const presence = await presencePromise;
    return presence;
  }

  async function connectAndJoin(options: {
    token: string;
    userId: string;
    campaignId: string;
    source?: 'auth' | 'bearer' | 'cookie';
  }): Promise<{
    recorder: SocketRecorder;
    presence: Record<string, unknown>;
  }> {
    const recorder = createSocket(options);
    const connected = waitConnected(recorder);
    recorder.socket.connect();
    await connected;
    const presence = await joinCampaign(
      recorder,
      options.campaignId,
      options.userId,
    );
    return { recorder, presence };
  }

  async function expectSocketRejected(options: {
    token?: string;
    source?: 'auth' | 'bearer' | 'cookie';
    origin?: string;
  }): Promise<void> {
    const recorder = createSocket(options);
    const error = await new Promise<Error>((resolve, reject) => {
      const timer = setTimeout(() => {
        recorder.socket.off('connect_error', onError);
        recorder.socket.off('connect', onConnect);
        reject(new Error('Timed out waiting for socket rejection'));
      }, 5000);
      const onError = (err: Error): void => {
        clearTimeout(timer);
        recorder.socket.off('connect', onConnect);
        resolve(err);
      };
      const onConnect = (): void => {
        clearTimeout(timer);
        recorder.socket.off('connect_error', onError);
        reject(new Error('Socket connected unexpectedly'));
      };
      recorder.socket.once('connect_error', onError);
      recorder.socket.once('connect', onConnect);
      recorder.socket.connect();
    });
    expect(error).toBeInstanceOf(Error);
    expect(recorder.socket.connected).toBe(false);
    await delay(30);
    expect(recorder.count('session:presence')).toBe(0);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    setupSwagger(app);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();

    database = moduleFixture.get(DATABASE);
    authService = moduleFixture.get(AuthService);
    usersService = moduleFixture.get(UsersService);
    campaignsService = moduleFixture.get(CampaignsService);
    campaignCharactersService = moduleFixture.get(CampaignCharactersService);
    charactersService = moduleFixture.get(CharactersService);

    const gm = await createUser('play-sessions-e2e-gm', 'Play E2E GM');
    gmUser = gm.user;
    gmToken = gm.token;

    const outsider = await createUser(
      'play-sessions-e2e-outsider',
      'Play E2E Outsider',
    );
    outsiderToken = outsider.token;

    mainCampaignId = (
      await campaignsService.createCampaign(gmUser.id, {
        name: 'Play E2E Main Campaign',
      })
    ).id;
    lifecycleCampaignId = (
      await campaignsService.createCampaign(gmUser.id, {
        name: 'Play E2E Lifecycle Campaign',
      })
    ).id;
    otherCampaignId = (
      await campaignsService.createCampaign(gmUser.id, {
        name: 'Play E2E Other Campaign',
      })
    ).id;
    deletedCampaignId = (
      await campaignsService.createCampaign(gmUser.id, {
        name: 'Play E2E Deleted Campaign',
      })
    ).id;
    await database
      .update(campaigns)
      .set({ deletedAt: new Date().toISOString() })
      .where(eq(campaigns.id, deletedCampaignId));

    players = [];
    for (let index = 1; index <= 4; index += 1) {
      const account = await createUser(
        `play-sessions-e2e-player-${index}`,
        `Play E2E Player ${index}`,
      );
      await addMember(mainCampaignId, account.user.id);
      const overrides: Partial<typeof characters.$inferInsert> =
        index === 1 ? { characterClass: 'ocultista', nex: 5 } : {};
      const pcId = await createPlayerCharacter(
        mainCampaignId,
        account.user.id,
        `Agente ${index}`,
        overrides,
      );
      players.push({ ...account, pcId });
    }
    await addMember(lifecycleCampaignId, players[0].user.id);
    await addMember(lifecycleCampaignId, players[1].user.id);

    await database.insert(characterSkills).values({
      characterId: players[0].pcId,
      name: 'atletismo',
      degree: 'veteran',
    });

    inactivePcId = await createPlayerCharacter(
      mainCampaignId,
      players[0].user.id,
      'Agente Inativo',
      { status: 'inactive' },
    );

    const [threatNpc] = await database
      .insert(characters)
      .values({
        campaignId: mainCampaignId,
        ownerUserId: gmUser.id,
        kind: 'npc',
        npcMode: 'threat',
        status: 'active',
        name: 'Criatura E2E',
        campaignAttachedAt: new Date().toISOString(),
        statusChangedAt: new Date().toISOString(),
      })
      .returning({ id: characters.id });
    threatNpcId = threatNpc.id;
    await database.insert(npcStatBlocks).values({
      characterId: threatNpcId,
      hp: 25,
      defense: 14,
    });
  });

  afterEach(() => {
    for (const recorder of activeRecorders) {
      recorder.socket.disconnect();
    }
    activeRecorders = [];
  });

  afterAll(async () => {
    await app.close();
  });

  it('GM starts play session and emits event', async () => {
    await database
      .delete(playSessions)
      .where(eq(playSessions.campaignId, lifecycleCampaignId));
    const { recorder } = await connectAndJoin({
      token: gmToken,
      userId: gmUser.id,
      campaignId: lifecycleCampaignId,
      source: 'bearer',
    });
    const startedPromise =
      recorder.waitFor<Record<string, unknown>>('session:started');

    const response = await request(app.getHttpServer())
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ title: '  Sessão 01  ' })
      .expect(201);

    const body = response.body as Record<string, unknown>;
    expect(body).toMatchObject({
      campaignId: lifecycleCampaignId,
      title: 'Sessão 01',
      status: 'active',
      startedByUserId: gmUser.id,
      endedByUserId: null,
      endedAt: null,
    });
    expect(typeof body.id).toBe('string');
    expect(typeof body.startedAt).toBe('string');

    const startedEvent = await startedPromise;
    expect(startedEvent).toMatchObject({
      id: body.id,
      campaignId: lifecycleCampaignId,
      status: 'active',
    });

    const [stored] = await database
      .select()
      .from(playSessions)
      .where(eq(playSessions.id, body.id as string));
    expect(stored).toMatchObject({
      id: body.id,
      campaignId: lifecycleCampaignId,
      status: 'active',
      title: 'Sessão 01',
      startedByUserId: gmUser.id,
    });
  });

  it('rejects duplicate and concurrent active play sessions with 409', async () => {
    await database
      .delete(playSessions)
      .where(eq(playSessions.campaignId, lifecycleCampaignId));
    await request(app.getHttpServer())
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({})
      .expect(201);
    await request(app.getHttpServer())
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({})
      .expect(409);

    await database
      .delete(playSessions)
      .where(eq(playSessions.campaignId, lifecycleCampaignId));
    const [first, second] = await Promise.all([
      request(app.getHttpServer())
        .post(`/campaigns/${lifecycleCampaignId}/play-sessions`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({}),
      request(app.getHttpServer())
        .post(`/campaigns/${lifecycleCampaignId}/play-sessions`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({}),
    ]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    const activeRows = await database
      .select({ id: playSessions.id })
      .from(playSessions)
      .where(eq(playSessions.campaignId, lifecycleCampaignId));
    expect(activeRows).toHaveLength(1);
  });

  it('GM ends active play session and emits event', async () => {
    const sessionId = await resetSessions(lifecycleCampaignId);
    const { recorder } = await connectAndJoin({
      token: gmToken,
      userId: gmUser.id,
      campaignId: lifecycleCampaignId,
    });
    const endedPromise =
      recorder.waitFor<Record<string, unknown>>('session:ended');

    const response = await request(app.getHttpServer())
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions/${sessionId}/end`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);

    const body = response.body as Record<string, unknown>;
    expect(body).toMatchObject({
      id: sessionId,
      campaignId: lifecycleCampaignId,
      status: 'ended',
      endedByUserId: gmUser.id,
    });
    expect(typeof body.endedAt).toBe('string');
    const endedEvent = await endedPromise;
    expect(endedEvent).toMatchObject({
      id: sessionId,
      status: 'ended',
    });

    const [stored] = await database
      .select()
      .from(playSessions)
      .where(eq(playSessions.id, sessionId));
    expect(stored.status).toBe('ended');
    expect(stored.endedAt).not.toBeNull();
    expect(stored.endedByUserId).toBe(gmUser.id);
  });

  it('rejects ending an already ended session with 409', async () => {
    const sessionId = await resetSessions(lifecycleCampaignId);
    await request(app.getHttpServer())
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions/${sessionId}/end`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions/${sessionId}/end`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(409);
  });

  it('returns active play session or null when idle', async () => {
    await database
      .delete(playSessions)
      .where(eq(playSessions.campaignId, lifecycleCampaignId));

    const idle = await request(app.getHttpServer())
      .get(`/campaigns/${lifecycleCampaignId}/play-sessions/active`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect(idle.body).toBeNull();

    const started = await request(app.getHttpServer())
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({})
      .expect(201);
    const startedBody = started.body as Record<string, unknown>;

    const active = await request(app.getHttpServer())
      .get(`/campaigns/${lifecycleCampaignId}/play-sessions/active`)
      .set('Authorization', `Bearer ${players[0].token}`)
      .expect(200);
    expect(active.body).toMatchObject({
      id: startedBody.id,
      campaignId: lifecycleCampaignId,
      status: 'active',
    });
  });

  it('lists play sessions newest first with pagination', async () => {
    await database
      .delete(playSessions)
      .where(eq(playSessions.campaignId, lifecycleCampaignId));
    const baseTime = Date.now();
    const createdIds: string[] = [];
    for (let index = 0; index < 3; index += 1) {
      const [created] = await database
        .insert(playSessions)
        .values({
          campaignId: lifecycleCampaignId,
          title: `Sessão ${index + 1}`,
          status: 'ended',
          startedByUserId: gmUser.id,
          startedAt: new Date(baseTime + index * 60_000).toISOString(),
          endedAt: new Date(baseTime + index * 60_000 + 30_000).toISOString(),
          endedByUserId: gmUser.id,
        })
        .returning({ id: playSessions.id });
      createdIds.push(created.id);
    }

    const firstPage = await request(app.getHttpServer())
      .get(`/campaigns/${lifecycleCampaignId}/play-sessions?limit=2`)
      .set('Authorization', `Bearer ${players[0].token}`)
      .expect(200);
    const firstBody = firstPage.body as {
      items: Array<Record<string, unknown>>;
      nextCursor: string | null;
    };
    expect(firstBody.items.map((item) => item.id)).toEqual([
      createdIds[2],
      createdIds[1],
    ]);
    expect(firstBody.nextCursor).toBe(createdIds[1]);

    const secondPage = await request(app.getHttpServer())
      .get(
        `/campaigns/${lifecycleCampaignId}/play-sessions?limit=2&cursor=${firstBody.nextCursor}`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    const secondBody = secondPage.body as {
      items: Array<Record<string, unknown>>;
      nextCursor: string | null;
    };
    expect(secondBody.items.map((item) => item.id)).toEqual([createdIds[0]]);
    expect(secondBody.nextCursor).toBeNull();

    await request(app.getHttpServer())
      .get(`/campaigns/${lifecycleCampaignId}/play-sessions?limit=0`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .get(`/campaigns/${lifecycleCampaignId}/play-sessions?cursor=not-a-uuid`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
  });

  it('reflects live playSession status on campaign hub', async () => {
    await database
      .delete(playSessions)
      .where(eq(playSessions.campaignId, lifecycleCampaignId));

    const idle = await request(app.getHttpServer())
      .get(`/campaigns/${lifecycleCampaignId}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect((idle.body as Record<string, unknown>).playSession).toEqual({
      status: 'idle',
      activeSessionId: null,
    });

    const started = await request(app.getHttpServer())
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({})
      .expect(201);
    const sessionId = (started.body as Record<string, unknown>).id as string;

    const activeAsGm = await request(app.getHttpServer())
      .get(`/campaigns/${lifecycleCampaignId}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect((activeAsGm.body as Record<string, unknown>).playSession).toEqual({
      status: 'active',
      activeSessionId: sessionId,
    });

    const activeAsPlayer = await request(app.getHttpServer())
      .get(`/campaigns/${lifecycleCampaignId}`)
      .set('Authorization', `Bearer ${players[0].token}`)
      .expect(200);
    expect(
      (activeAsPlayer.body as Record<string, unknown>).playSession,
    ).toEqual({
      status: 'active',
      activeSessionId: sessionId,
    });

    await request(app.getHttpServer())
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions/${sessionId}/end`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);

    const afterEnd = await request(app.getHttpServer())
      .get(`/campaigns/${lifecycleCampaignId}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect((afterEnd.body as Record<string, unknown>).playSession).toEqual({
      status: 'idle',
      activeSessionId: null,
    });
  });

  it('enforces lifecycle status codes 400 401 403 404', async () => {
    await database
      .delete(playSessions)
      .where(eq(playSessions.campaignId, lifecycleCampaignId));
    const activeSessionId = await resetSessions(lifecycleCampaignId);
    const [otherSession] = await database
      .insert(playSessions)
      .values({
        campaignId: otherCampaignId,
        status: 'active',
        startedByUserId: gmUser.id,
      })
      .returning({ id: playSessions.id });

    const server = app.getHttpServer();
    const bad = 'not-a-uuid';
    await request(server)
      .post(`/campaigns/${bad}/play-sessions`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({})
      .expect(400);
    await request(server)
      .get(`/campaigns/${bad}/play-sessions/active`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(server)
      .get(`/campaigns/${bad}/play-sessions`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(server)
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions/${bad}/end`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(server)
      .get(`/campaigns/${lifecycleCampaignId}/play-sessions/${bad}/feed`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(server)
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions/${bad}/chat`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ message: 'oi' })
      .expect(400);
    await request(server)
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions/${bad}/rolls`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ mode: 'formula', formula: '1d20' })
      .expect(400);

    await request(server)
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions`)
      .send({})
      .expect(401);
    await request(server)
      .get(`/campaigns/${lifecycleCampaignId}/play-sessions/active`)
      .expect(401);
    await request(server)
      .get(`/campaigns/${lifecycleCampaignId}/play-sessions`)
      .expect(401);
    await request(server)
      .post(
        `/campaigns/${lifecycleCampaignId}/play-sessions/${activeSessionId}/end`,
      )
      .expect(401);
    await request(server)
      .get(
        `/campaigns/${lifecycleCampaignId}/play-sessions/${activeSessionId}/feed`,
      )
      .expect(401);
    await request(server)
      .post(
        `/campaigns/${lifecycleCampaignId}/play-sessions/${activeSessionId}/chat`,
      )
      .send({ message: 'oi' })
      .expect(401);
    await request(server)
      .post(
        `/campaigns/${lifecycleCampaignId}/play-sessions/${activeSessionId}/rolls`,
      )
      .send({ mode: 'formula', formula: '1d20' })
      .expect(401);

    await request(server)
      .post(`/campaigns/${MISSING_UUID}/play-sessions`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({})
      .expect(404);
    await request(server)
      .get(`/campaigns/${MISSING_UUID}/play-sessions/active`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(404);
    await request(server)
      .get(`/campaigns/${deletedCampaignId}/play-sessions`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(404);
    await request(server)
      .get(`/campaigns/${mainCampaignId}/play-sessions/active`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .expect(404);
    await request(server)
      .post(
        `/campaigns/${lifecycleCampaignId}/play-sessions/${otherSession.id}/end`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(404);
    await request(server)
      .get(
        `/campaigns/${lifecycleCampaignId}/play-sessions/${otherSession.id}/feed`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(404);
    await request(server)
      .post(
        `/campaigns/${lifecycleCampaignId}/play-sessions/${otherSession.id}/chat`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ message: 'oi' })
      .expect(404);
    await request(server)
      .post(
        `/campaigns/${lifecycleCampaignId}/play-sessions/${otherSession.id}/rolls`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ mode: 'formula', formula: '1d20' })
      .expect(404);

    await request(server)
      .post(`/campaigns/${lifecycleCampaignId}/play-sessions`)
      .set('Authorization', `Bearer ${players[0].token}`)
      .send({})
      .expect(403);
    await request(server)
      .post(
        `/campaigns/${lifecycleCampaignId}/play-sessions/${activeSessionId}/end`,
      )
      .set('Authorization', `Bearer ${players[0].token}`)
      .expect(403);
  });

  it('publishes openapi schemas for play sessions', async () => {
    const response = await request(app.getHttpServer())
      .get(OPENAPI_BASE)
      .expect(200);
    const document = response.body as {
      paths: Record<string, Record<string, OpenApiOperation>>;
      components?: {
        schemas?: Record<string, Record<string, unknown>>;
      };
    };
    const paths = document.paths;
    const collectionPath = paths['/campaigns/{campaignId}/play-sessions'];
    expect(collectionPath).toHaveProperty('get');
    expect(collectionPath).toHaveProperty('post');
    const activePath = paths['/campaigns/{campaignId}/play-sessions/active'];
    expect(activePath).toHaveProperty('get');
    const endPath =
      paths['/campaigns/{campaignId}/play-sessions/{sessionId}/end'];
    expect(endPath).toHaveProperty('post');
    const feedPath =
      paths['/campaigns/{campaignId}/play-sessions/{sessionId}/feed'];
    expect(feedPath).toHaveProperty('get');
    const chatPath =
      paths['/campaigns/{campaignId}/play-sessions/{sessionId}/chat'];
    expect(chatPath).toHaveProperty('post');
    const rollsPath =
      paths['/campaigns/{campaignId}/play-sessions/{sessionId}/rolls'];
    expect(rollsPath).toHaveProperty('post');

    const findParameter = (
      operation: OpenApiOperation | undefined,
      name: string,
    ): OpenApiParameter | undefined =>
      operation?.parameters?.find((parameter) => parameter.name === name);

    expect(findParameter(collectionPath.post, 'campaignId')).toMatchObject({
      name: 'campaignId',
      in: 'path',
      schema: { format: 'uuid' },
    });
    expect(findParameter(collectionPath.get, 'campaignId')).toMatchObject({
      name: 'campaignId',
      in: 'path',
      schema: { format: 'uuid' },
    });
    expect(findParameter(collectionPath.get, 'limit')).toMatchObject({
      name: 'limit',
      in: 'query',
    });
    expect(findParameter(collectionPath.get, 'cursor')).toMatchObject({
      name: 'cursor',
      in: 'query',
    });
    expect(findParameter(feedPath.get, 'limit')).toMatchObject({
      name: 'limit',
      in: 'query',
    });
    expect(findParameter(feedPath.get, 'beforeSequence')).toMatchObject({
      name: 'beforeSequence',
      in: 'query',
    });
    const activeSchema =
      activePath.get?.responses?.['200']?.content?.['application/json']?.schema;
    expect(activeSchema?.oneOf).toEqual([
      { $ref: '#/components/schemas/PlaySessionDto' },
      { type: 'null' },
    ]);

    const schemas = document.components?.schemas;
    expect(schemas).toBeDefined();
    for (const schemaName of [
      'PlaySessionDto',
      'PlaySessionListDto',
      'SessionFeedEntryDto',
      'SessionFeedPageDto',
      'DiceRollResultDto',
      'CreatePlaySessionDto',
      'SendChatMessageDto',
      'RollDiceRequestDto',
    ]) {
      expect(schemas?.[schemaName]).toBeDefined();
    }
    const summary = schemas?.CampaignPlaySessionSummaryDto as
      | { properties?: { status?: { enum?: string[] } } }
      | undefined;
    expect(summary?.properties?.status?.enum).toEqual(['idle', 'active']);
    expect(schemas?.CampaignHubResponseDto).toBeDefined();
  });

  it('posts chat message and persists sequence', async () => {
    const sessionId = await resetSessions(mainCampaignId);
    const { recorder } = await connectAndJoin({
      token: players[0].token,
      userId: players[0].user.id,
      campaignId: mainCampaignId,
    });
    const eventPromise =
      recorder.waitFor<Record<string, unknown>>('session:feed-entry');

    const firstResponse = await request(app.getHttpServer())
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${players[0].token}`)
      .send({ message: '  Olá, mesa!  ' })
      .expect(201);
    const first = firstResponse.body as Record<string, unknown>;
    expect(first).toMatchObject({
      sessionId,
      campaignId: mainCampaignId,
      kind: 'chat',
      visibility: 'table',
      authorUserId: players[0].user.id,
      authorName: players[0].user.name,
      characterId: null,
      characterName: null,
      message: 'Olá, mesa!',
      roll: null,
    });
    expect(typeof first.sequence).toBe('number');
    expect(typeof first.createdAt).toBe('string');

    const event = await eventPromise;
    expect(event.id).toBe(first.id);
    expect(event.message).toBe('Olá, mesa!');

    const secondResponse = await request(app.getHttpServer())
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ message: 'Segunda mensagem' })
      .expect(201);
    const second = secondResponse.body as Record<string, unknown>;
    expect(second.sequence as number).toBeGreaterThan(first.sequence as number);

    const stored = await database
      .select()
      .from(sessionFeedEntries)
      .where(eq(sessionFeedEntries.sessionId, sessionId));
    expect(stored).toHaveLength(2);
    const storedFirst = stored.find((entry) => entry.id === first.id);
    expect(storedFirst).toMatchObject({
      kind: 'chat',
      visibility: 'table',
      message: 'Olá, mesa!',
      sequence: first.sequence,
    });
  });

  it('forbids player gm-only and foreign character rolls', async () => {
    const sessionId = await resetSessions(mainCampaignId);
    const server = app.getHttpServer();
    const playerToken = players[0].token;

    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ message: 'segredo', visibility: 'gm-only' })
      .expect(403);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ mode: 'formula', formula: '1d20', visibility: 'gm-only' })
      .expect(403);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${playerToken}`)
      .send({
        message: 'usurpando',
        characterId: players[1].pcId,
      })
      .expect(403);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${playerToken}`)
      .send({
        mode: 'attribute',
        characterId: players[1].pcId,
        attribute: 'strength',
      })
      .expect(403);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ message: 'inativo', characterId: inactivePcId })
      .expect(403);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${playerToken}`)
      .send({
        mode: 'skill',
        characterId: threatNpcId,
        skillSlug: 'atletismo',
      })
      .expect(403);

    const feed = await database
      .select()
      .from(sessionFeedEntries)
      .where(eq(sessionFeedEntries.sessionId, sessionId));
    expect(feed).toHaveLength(0);
  });

  it('isolates gm-only chat and rolls from players', async () => {
    const sessionId = await resetSessions(mainCampaignId);
    const gm = await connectAndJoin({
      token: gmToken,
      userId: gmUser.id,
      campaignId: mainCampaignId,
    });
    const player = await connectAndJoin({
      token: players[0].token,
      userId: players[0].user.id,
      campaignId: mainCampaignId,
    });

    const gmChatPromise =
      gm.recorder.waitFor<Record<string, unknown>>('session:feed-entry');
    const playerNoChat = player.recorder.expectNoEvent(
      'session:feed-entry',
      200,
    );
    const chatResponse = await request(app.getHttpServer())
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ message: 'Apenas GM', visibility: 'gm-only' })
      .expect(201);
    const chatEntry = chatResponse.body as Record<string, unknown>;
    expect(chatEntry.visibility).toBe('gm-only');
    const gmChatEvent = await gmChatPromise;
    expect(gmChatEvent.id).toBe(chatEntry.id);
    await playerNoChat;

    const gmRollPromise =
      gm.recorder.waitFor<Record<string, unknown>>('session:feed-entry');
    const playerNoRoll = player.recorder.expectNoEvent(
      'session:feed-entry',
      200,
    );
    const rollResponse = await request(app.getHttpServer())
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        mode: 'formula',
        formula: '1d20 + 2',
        visibility: 'gm-only',
      })
      .expect(201);
    const rollEntry = rollResponse.body as Record<string, unknown>;
    expect(rollEntry.visibility).toBe('gm-only');
    const gmRollEvent = await gmRollPromise;
    expect(gmRollEvent.id).toBe(rollEntry.id);
    await playerNoRoll;

    const gmTableAttemptPromise =
      gm.recorder.waitFor<Record<string, unknown>>('session:feed-entry');
    const playerNoTableRoll = player.recorder.expectNoEvent(
      'session:feed-entry',
      200,
    );
    const tableAttemptResponse = await request(app.getHttpServer())
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        mode: 'formula',
        formula: '2d6 + 1',
        visibility: 'table',
      })
      .expect(201);
    const tableAttemptEntry = tableAttemptResponse.body as Record<
      string,
      unknown
    >;
    expect(tableAttemptEntry.visibility).toBe('gm-only');
    const gmTableAttemptEvent = await gmTableAttemptPromise;
    expect(gmTableAttemptEvent.id).toBe(tableAttemptEntry.id);
    await playerNoTableRoll;

    const gmDefaultRollPromise =
      gm.recorder.waitFor<Record<string, unknown>>('session:feed-entry');
    const playerNoDefaultRoll = player.recorder.expectNoEvent(
      'session:feed-entry',
      200,
    );
    const defaultRollResponse = await request(app.getHttpServer())
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        mode: 'formula',
        formula: '1d8',
      })
      .expect(201);
    const defaultRollEntry = defaultRollResponse.body as Record<
      string,
      unknown
    >;
    expect(defaultRollEntry.visibility).toBe('gm-only');
    const gmDefaultRollEvent = await gmDefaultRollPromise;
    expect(gmDefaultRollEvent.id).toBe(defaultRollEntry.id);
    await playerNoDefaultRoll;

    const playerFeed = await request(app.getHttpServer())
      .get(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/feed`)
      .set('Authorization', `Bearer ${players[0].token}`)
      .expect(200);
    const playerBody = playerFeed.body as { items: unknown[] };
    expect(playerBody.items).toHaveLength(0);

    const gmFeed = await request(app.getHttpServer())
      .get(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/feed`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    const gmBody = gmFeed.body as {
      items: Array<Record<string, unknown>>;
    };
    expect(gmBody.items).toHaveLength(4);
    expect(gmBody.items.every((item) => item.visibility === 'gm-only')).toBe(
      true,
    );
  });

  it('executes formula attribute and skill rolls authoritatively', async () => {
    const sessionId = await resetSessions(mainCampaignId);
    const { recorder } = await connectAndJoin({
      token: players[0].token,
      userId: players[0].user.id,
      campaignId: mainCampaignId,
    });
    const server = app.getHttpServer();
    const token = players[0].token;
    const pcId = players[0].pcId;

    const formulaEventPromise =
      recorder.waitFor<Record<string, unknown>>('session:feed-entry');
    const formulaResponse = await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'formula',
        formula: '/r 2d6 + 3',
        label: 'Dano',
      })
      .expect(201);
    const formulaEntry = formulaResponse.body as Record<string, unknown>;
    const formulaEvent = await formulaEventPromise;
    expect(formulaEvent.id).toBe(formulaEntry.id);
    expect(formulaEntry).toMatchObject({
      kind: 'dice-roll',
      visibility: 'table',
      authorUserId: players[0].user.id,
      message: 'Dano',
    });
    const formulaRoll = formulaEntry.roll as Record<string, unknown>;
    expect(formulaRoll).toMatchObject({
      mode: 'formula',
      attribute: null,
      formula: '2d6 + 3',
      criticalMultiplier: 1,
      criticalRange: 20,
    });
    const terms = formulaRoll.terms as Array<{
      expression: string;
      dice: number[];
      subtotal: number;
    }>;
    expect(terms).toHaveLength(2);
    expect(terms[0].expression).toBe('2d6');
    expect(terms[0].dice).toHaveLength(2);
    for (const die of terms[0].dice) {
      expect(die).toBeGreaterThanOrEqual(1);
      expect(die).toBeLessThanOrEqual(6);
    }
    expect(terms[0].subtotal).toBe(
      terms[0].dice.reduce((sum, die) => sum + die, 0),
    );
    expect(terms[1].subtotal).toBe(3);
    expect(formulaRoll.total).toBe(terms[0].subtotal + terms[1].subtotal);

    const attributeResponse = await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'attribute',
        characterId: pcId,
        attribute: 'strength',
        bonusDice: 1,
        penaltyDice: 0,
        flatModifier: 2,
      })
      .expect(201);
    const attributeEntry = attributeResponse.body as Record<string, unknown>;
    const attributeRoll = attributeEntry.roll as Record<string, unknown>;
    expect(attributeRoll).toMatchObject({
      mode: 'attribute',
      attribute: 'strength',
      attributeValue: 3,
      skillSlug: null,
      training: 'untrained',
      trainingBonus: 0,
      effectivePool: 4,
      poolMode: 'highest',
      flatModifier: 2,
    });
    const attributeDice = attributeRoll.dice as Array<{
      value: number;
      kept: boolean;
    }>;
    expect(attributeDice).toHaveLength(4);
    expect(attributeDice.filter((die) => die.kept)).toHaveLength(1);
    const attributeKept = attributeDice.find((die) => die.kept);
    expect(attributeRoll.keptValue).toBe(attributeKept?.value);
    expect(attributeRoll.total).toBe((attributeKept?.value ?? 0) + 0 + 2);

    const skillResponse = await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'skill',
        characterId: pcId,
        skillSlug: 'atletismo',
        flatModifier: 1,
      })
      .expect(201);
    const skillEntry = skillResponse.body as Record<string, unknown>;
    const skillRoll = skillEntry.roll as Record<string, unknown>;
    expect(skillRoll).toMatchObject({
      mode: 'skill',
      attribute: 'strength',
      attributeValue: 3,
      skillSlug: 'atletismo',
      training: 'veteran',
      trainingBonus: 10,
      effectivePool: 3,
      poolMode: 'highest',
      flatModifier: 1,
    });
    const skillDice = skillRoll.dice as Array<{
      value: number;
      kept: boolean;
    }>;
    expect(skillDice).toHaveLength(3);
    const skillKept = skillDice.find((die) => die.kept);
    expect(skillRoll.keptValue).toBe(skillKept?.value);
    expect(skillRoll.total).toBe((skillKept?.value ?? 0) + 10 + 1);

    const stored = await database
      .select()
      .from(sessionFeedEntries)
      .where(eq(sessionFeedEntries.sessionId, sessionId));
    expect(stored).toHaveLength(3);
    expect(stored.every((entry) => entry.kind === 'dice-roll')).toBe(true);
  });

  it('rejects chat and rolls on ended session or invalid payloads', async () => {
    const endedSessionId = await resetSessions(mainCampaignId);
    await request(app.getHttpServer())
      .post(`/campaigns/${mainCampaignId}/play-sessions/${endedSessionId}/end`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    const server = app.getHttpServer();

    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${endedSessionId}/chat`)
      .set('Authorization', `Bearer ${players[0].token}`)
      .send({ message: 'tarde demais' })
      .expect(409);
    await request(server)
      .post(
        `/campaigns/${mainCampaignId}/play-sessions/${endedSessionId}/rolls`,
      )
      .set('Authorization', `Bearer ${players[0].token}`)
      .send({ mode: 'formula', formula: '1d20' })
      .expect(409);

    const sessionId = await resetSessions(mainCampaignId);
    const token = players[0].token;
    const pcId = players[0].pcId;

    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${token}`)
      .send({ message: '   ' })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'x'.repeat(2001) })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'oi', visibility: 'public' })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'oi', extra: true })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({ mode: 'formula', formula: '2*3' })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({ mode: 'bogus', formula: '1d20' })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({ mode: 'skill', characterId: pcId, skillSlug: 'inexistente' })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'formula',
        formula: '1d20',
        bonusDice: 11,
      })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'formula',
        formula: '1d20',
        penaltyDice: -1,
      })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'formula',
        formula: '1d20',
        flatModifier: 101,
      })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({ mode: 'attribute', attribute: 'strength' })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({ mode: 'skill', skillSlug: 'atletismo' })
      .expect(400);
    await request(server)
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        mode: 'attribute',
        characterId: 'not-a-uuid',
        attribute: 'strength',
      })
      .expect(400);

    const feed = await database
      .select()
      .from(sessionFeedEntries)
      .where(eq(sessionFeedEntries.sessionId, sessionId));
    expect(feed).toHaveLength(0);
  });

  it('paginates feed chronologically and filters gm-only', async () => {
    const sessionId = await resetSessions(mainCampaignId);
    const server = app.getHttpServer();
    const chatPath = `/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`;
    const rollPath = `/campaigns/${mainCampaignId}/play-sessions/${sessionId}/rolls`;

    const e1 = (
      await request(server)
        .post(chatPath)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ message: 'mesa 1' })
        .expect(201)
    ).body as Record<string, unknown>;
    const e2 = (
      await request(server)
        .post(chatPath)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ message: 'gm 1', visibility: 'gm-only' })
        .expect(201)
    ).body as Record<string, unknown>;
    const e3 = (
      await request(server)
        .post(chatPath)
        .set('Authorization', `Bearer ${players[0].token}`)
        .send({ message: 'mesa 2' })
        .expect(201)
    ).body as Record<string, unknown>;
    const e4 = (
      await request(server)
        .post(rollPath)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({
          mode: 'formula',
          formula: '1d20',
          visibility: 'gm-only',
        })
        .expect(201)
    ).body as Record<string, unknown>;
    const e5 = (
      await request(server)
        .post(rollPath)
        .set('Authorization', `Bearer ${players[0].token}`)
        .send({ mode: 'formula', formula: '1d6 + 1' })
        .expect(201)
    ).body as Record<string, unknown>;

    const playerFirst = await request(server)
      .get(
        `/campaigns/${mainCampaignId}/play-sessions/${sessionId}/feed?limit=2`,
      )
      .set('Authorization', `Bearer ${players[0].token}`)
      .expect(200);
    const playerFirstBody = playerFirst.body as {
      items: Array<Record<string, unknown>>;
      nextBeforeSequence: number | null;
    };
    expect(playerFirstBody.items.map((item) => item.id)).toEqual([
      e3.id,
      e5.id,
    ]);
    expect(playerFirstBody.items.map((item) => item.sequence)).toEqual([
      e3.sequence,
      e5.sequence,
    ]);
    expect(playerFirstBody.nextBeforeSequence).toBe(e3.sequence);

    const playerSecond = await request(server)
      .get(
        `/campaigns/${mainCampaignId}/play-sessions/${sessionId}/feed?limit=2&beforeSequence=${String(e3.sequence)}`,
      )
      .set('Authorization', `Bearer ${players[0].token}`)
      .expect(200);
    const playerSecondBody = playerSecond.body as {
      items: Array<Record<string, unknown>>;
      nextBeforeSequence: number | null;
    };
    expect(playerSecondBody.items.map((item) => item.id)).toEqual([e1.id]);
    expect(playerSecondBody.nextBeforeSequence).toBeNull();

    const gmFeed = await request(server)
      .get(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/feed`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    const gmBody = gmFeed.body as {
      items: Array<Record<string, unknown>>;
      nextBeforeSequence: number | null;
    };
    expect(gmBody.items.map((item) => item.id)).toEqual([
      e1.id,
      e2.id,
      e3.id,
      e4.id,
      e5.id,
    ]);
    const sequences = gmBody.items.map((item) => item.sequence as number);
    expect(sequences).toEqual([...sequences].sort((a, b) => a - b));
    expect(gmBody.nextBeforeSequence).toBeNull();

    await request(server)
      .get(
        `/campaigns/${mainCampaignId}/play-sessions/${sessionId}/feed?limit=101`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    await request(server)
      .get(
        `/campaigns/${mainCampaignId}/play-sessions/${sessionId}/feed?beforeSequence=bad`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
  });

  it('authenticates websocket join and broadcasts presence', async () => {
    const sessionId = await resetSessions(mainCampaignId);
    const observer = await connectAndJoin({
      token: players[0].token,
      userId: players[0].user.id,
      campaignId: mainCampaignId,
      source: 'bearer',
    });
    const gmPresencePromise = observer.recorder.waitFor<
      Record<string, unknown>
    >(
      'session:presence',
      (payload) =>
        isRecord(payload) &&
        payload.userId === gmUser.id &&
        payload.action === 'joined',
    );
    const gm = await connectAndJoin({
      token: gmToken,
      userId: gmUser.id,
      campaignId: mainCampaignId,
      source: 'auth',
    });
    const gmPresence = await gmPresencePromise;
    expect(gmPresence).toMatchObject({
      campaignId: mainCampaignId,
      userId: gmUser.id,
      role: 'gm',
      action: 'joined',
      connected: true,
    });
    expect(Array.isArray(gmPresence.onlineUserIds)).toBe(true);
    expect(gmPresence.onlineUserIds as string[]).toContain(gmUser.id);
    expect(typeof gmPresence.occurredAt).toBe('string');

    const playerPresencePromise = observer.recorder.waitFor<
      Record<string, unknown>
    >(
      'session:presence',
      (payload) =>
        isRecord(payload) &&
        payload.userId === players[1].user.id &&
        payload.action === 'joined',
    );
    const cookiePlayer = await connectAndJoin({
      token: players[1].token,
      userId: players[1].user.id,
      campaignId: mainCampaignId,
      source: 'cookie',
    });
    const playerPresence = await playerPresencePromise;
    expect(playerPresence).toMatchObject({
      campaignId: mainCampaignId,
      userId: players[1].user.id,
      role: 'player',
      action: 'joined',
      connected: true,
    });
    expect(playerPresence.onlineUserIds as string[]).toContain(
      players[1].user.id,
    );

    const gmOnlyEvent =
      gm.recorder.waitFor<Record<string, unknown>>('session:feed-entry');
    const observerNoEvent = observer.recorder.expectNoEvent(
      'session:feed-entry',
      200,
    );
    const cookieNoEvent = cookiePlayer.recorder.expectNoEvent(
      'session:feed-entry',
      200,
    );
    await request(app.getHttpServer())
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ message: 'só GM', visibility: 'gm-only' })
      .expect(201);
    const event = await gmOnlyEvent;
    expect(event.visibility).toBe('gm-only');
    await observerNoEvent;
    await cookieNoEvent;
  });

  it('rejects unauthenticated revoked and spectator sockets', async () => {
    await expectSocketRejected({ source: 'auth' });
    await expectSocketRejected({ source: 'bearer', token: 'not-a-jwt' });
    await expectSocketRejected({
      source: 'auth',
      token: createSpectatorToken(),
    });
    await expectSocketRejected({
      source: 'bearer',
      token: createSpectatorToken(),
    });

    const revoked = await createUser(
      'play-sessions-e2e-revoked',
      'Play E2E Revoked',
    );
    await usersService.invalidateAccessTokens(revoked.user.id);
    await expectSocketRejected({ source: 'auth', token: revoked.token });
    await expectSocketRejected({ source: 'cookie', token: revoked.token });
  });

  it('rejects cross-site websocket upgrades from disallowed origins', async () => {
    await expectSocketRejected({
      source: 'cookie',
      token: gmToken,
      origin: 'https://evil.example',
    });
  });

  it('keeps a user online when one of multiple tabs disconnects', async () => {
    const player = players[2];
    const first = await connectAndJoin({
      token: player.token,
      userId: player.user.id,
      campaignId: mainCampaignId,
    });
    const second = await connectAndJoin({
      token: player.token,
      userId: player.user.id,
      campaignId: mainCampaignId,
    });
    const leftPresencePromise = second.recorder.waitFor<
      Record<string, unknown>
    >(
      'session:presence',
      (payload) =>
        isRecord(payload) &&
        payload.userId === player.user.id &&
        payload.action === 'left',
    );
    first.recorder.socket.disconnect();
    const leftPresence = await leftPresencePromise;
    expect(leftPresence).toMatchObject({
      campaignId: mainCampaignId,
      userId: player.user.id,
      action: 'left',
      connected: true,
    });
    expect(leftPresence.onlineUserIds as string[]).toContain(player.user.id);
  });

  it('denies outsider socket join with not-found error', async () => {
    const outsider = createSocket({
      token: outsiderToken,
      source: 'auth',
    });
    const connected = waitConnected(outsider);
    outsider.socket.connect();
    await connected;

    const missingErrorPromise =
      outsider.waitFor<Record<string, unknown>>('session:error');
    outsider.socket.emit('session:join', { campaignId: MISSING_UUID });
    const missingError = await missingErrorPromise;
    expect(missingError.code).toBe('not-found');

    const outsiderErrorPromise =
      outsider.waitFor<Record<string, unknown>>('session:error');
    outsider.socket.emit('session:join', { campaignId: mainCampaignId });
    const outsiderError = await outsiderErrorPromise;
    expect(outsiderError.code).toBe('not-found');

    const deletedErrorPromise =
      outsider.waitFor<Record<string, unknown>>('session:error');
    outsider.socket.emit('session:join', { campaignId: deletedCampaignId });
    const deletedError = await deletedErrorPromise;
    expect(deletedError.code).toBe('not-found');

    const sessionId = await resetSessions(mainCampaignId);
    const noFeed = outsider.expectNoEvent('session:feed-entry', 200);
    await request(app.getHttpServer())
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ message: 'evento público' })
      .expect(201);
    await noFeed;
    expect(outsider.count('session:presence')).toBe(0);
  });

  it('broadcasts to four concurrent players with gm secrecy', async () => {
    const sessionId = await resetSessions(mainCampaignId);
    const gm = await connectAndJoin({
      token: gmToken,
      userId: gmUser.id,
      campaignId: mainCampaignId,
    });
    const playerRecorders: SocketRecorder[] = [];
    for (const player of players) {
      const joined = await connectAndJoin({
        token: player.token,
        userId: player.user.id,
        campaignId: mainCampaignId,
      });
      playerRecorders.push(joined.recorder);
    }
    expect(playerRecorders).toHaveLength(4);

    const tablePromises = [
      gm.recorder.waitFor<Record<string, unknown>>('session:feed-entry'),
      ...playerRecorders.map((recorder) =>
        recorder.waitFor<Record<string, unknown>>('session:feed-entry'),
      ),
    ];
    const tableResponse = await request(app.getHttpServer())
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ message: 'para toda a mesa' })
      .expect(201);
    const tableEntry = tableResponse.body as Record<string, unknown>;
    const tableEvents = await Promise.all(tablePromises);
    expect(tableEvents).toHaveLength(5);
    for (const event of tableEvents) {
      expect(event.id).toBe(tableEntry.id);
      expect(event.visibility).toBe('table');
    }

    const gmSecretPromise =
      gm.recorder.waitFor<Record<string, unknown>>('session:feed-entry');
    const noSecretPromises = playerRecorders.map((recorder) =>
      recorder.expectNoEvent('session:feed-entry', 250),
    );
    const secretResponse = await request(app.getHttpServer())
      .post(`/campaigns/${mainCampaignId}/play-sessions/${sessionId}/chat`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ message: 'segredo da mesa', visibility: 'gm-only' })
      .expect(201);
    const secretEntry = secretResponse.body as Record<string, unknown>;
    const gmSecretEvent = await gmSecretPromise;
    expect(gmSecretEvent.id).toBe(secretEntry.id);
    expect(gmSecretEvent.visibility).toBe('gm-only');
    await Promise.all(noSecretPromises);
  });

  it('broadcasts clamped campaign state with gmNotes and npc isolation', async () => {
    await database
      .insert(campaignCharacterStates)
      .values({
        characterId: players[0].pcId,
        currentHp: 20,
        currentSan: 10,
        currentEp: 10,
        gmNotes: 'Segredo do mestre',
      })
      .onConflictDoUpdate({
        target: campaignCharacterStates.characterId,
        set: { gmNotes: 'Segredo do mestre' },
      });

    const gm = await connectAndJoin({
      token: gmToken,
      userId: gmUser.id,
      campaignId: mainCampaignId,
    });
    const player = await connectAndJoin({
      token: players[0].token,
      userId: players[0].user.id,
      campaignId: mainCampaignId,
    });

    const gmUpdatePromise = gm.recorder.waitFor<Record<string, unknown>>(
      'campaign:state-updated',
    );
    const playerUpdatePromise = player.recorder.waitFor<
      Record<string, unknown>
    >('campaign:state-updated');
    await charactersService.updateCampaignState(
      players[0].user.id,
      players[0].pcId,
      {
        currentHp: 999,
        conditions: 'Sangrando',
        temporaryEffects: 'Atordoado',
      },
    );
    const gmUpdate = await gmUpdatePromise;
    const playerUpdate = await playerUpdatePromise;
    expect(playerUpdate).toMatchObject({
      campaignId: mainCampaignId,
      characterId: players[0].pcId,
    });
    const playerState = playerUpdate.state as Record<string, unknown>;
    expect(playerState).toMatchObject({
      currentHp: 20,
      maxHp: 20,
      currentSan: 10,
      maxSan: 10,
      currentEp: 10,
      maxEp: 10,
      conditions: 'Sangrando',
      temporaryEffects: 'Atordoado',
      gmNotes: null,
    });
    expect(Array.isArray(playerState.rituals)).toBe(true);

    const gmState = gmUpdate.state as Record<string, unknown>;
    expect(gmState).toMatchObject({
      currentHp: 20,
      maxHp: 20,
      conditions: 'Sangrando',
      gmNotes: 'Segredo do mestre',
    });

    const npcGmPromise = gm.recorder.waitFor<Record<string, unknown>>(
      'campaign:state-updated',
      (payload) => isRecord(payload) && payload.characterId === threatNpcId,
    );
    const npcPlayerNoEvent = player.recorder.expectNoEvent(
      'campaign:state-updated',
      250,
    );
    await charactersService.updateCampaignState(gmUser.id, threatNpcId, {
      currentHp: 999,
    });
    const npcUpdate = await npcGmPromise;
    expect(npcUpdate).toMatchObject({
      campaignId: mainCampaignId,
      characterId: threatNpcId,
    });
    const npcState = npcUpdate.state as Record<string, unknown>;
    expect(npcState).toMatchObject({
      currentHp: 25,
      maxHp: 25,
      currentSan: null,
      maxSan: null,
      currentEp: null,
      maxEp: null,
    });
    await npcPlayerNoEvent;

    const ritualGmPromise = gm.recorder.waitFor<Record<string, unknown>>(
      'campaign:state-updated',
    );
    const ritualPlayerPromise = player.recorder.waitFor<
      Record<string, unknown>
    >('campaign:state-updated');
    await charactersService.putCampaignRitual(
      players[0].user.id,
      players[0].pcId,
      'cicatrizacao',
      { rank: 1 },
    );
    const ritualGmUpdate = await ritualGmPromise;
    const ritualPlayerUpdate = await ritualPlayerPromise;
    const ritualPlayerState = ritualPlayerUpdate.state as Record<
      string,
      unknown
    >;
    expect(ritualPlayerState.gmNotes).toBeNull();
    expect(ritualPlayerState.rituals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          slug: 'cicatrizacao',
          rank: 1,
        }),
      ]),
    );
    const ritualGmState = ritualGmUpdate.state as Record<string, unknown>;
    expect(ritualGmState.gmNotes).toBe('Segredo do mestre');

    const deleteGmPromise = gm.recorder.waitFor<Record<string, unknown>>(
      'campaign:state-updated',
    );
    const deletePlayerPromise = player.recorder.waitFor<
      Record<string, unknown>
    >('campaign:state-updated');
    await charactersService.deleteCampaignRitual(
      players[0].user.id,
      players[0].pcId,
      'cicatrizacao',
    );
    const deleteGmUpdate = await deleteGmPromise;
    const deletePlayerUpdate = await deletePlayerPromise;
    expect(
      (deletePlayerUpdate.state as Record<string, unknown>).rituals,
    ).toEqual([]);
    expect((deleteGmUpdate.state as Record<string, unknown>).gmNotes).toBe(
      'Segredo do mestre',
    );

    const playerRestState = await request(app.getHttpServer())
      .get(`/characters/${players[0].pcId}/play-state`)
      .set('Authorization', `Bearer ${players[0].token}`)
      .expect(200);
    expect(
      (playerRestState.body as Record<string, unknown>).gmNotes,
    ).toBeNull();

    const gmRestState = await request(app.getHttpServer())
      .get(`/characters/${players[0].pcId}/play-state`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect((gmRestState.body as Record<string, unknown>).gmNotes).toBe(
      'Segredo do mestre',
    );
  });

  it('disconnects sockets on member removal campaign delete and logout', async () => {
    const server = app.getHttpServer();

    const removalCampaign = await campaignsService.createCampaign(gmUser.id, {
      name: 'Revocation Member Campaign',
    });
    const removedMember = await createUser(
      'play-sessions-e2e-removed',
      'Play E2E Removed',
    );
    await addMember(removalCampaign.id, removedMember.user.id);
    const removalSession = await resetSessions(removalCampaign.id);
    const gmRemoval = await connectAndJoin({
      token: gmToken,
      userId: gmUser.id,
      campaignId: removalCampaign.id,
    });
    const removedSocket = await connectAndJoin({
      token: removedMember.token,
      userId: removedMember.user.id,
      campaignId: removalCampaign.id,
    });
    const removedEventPromise =
      removedSocket.recorder.waitFor<Record<string, unknown>>(
        'session:revoked',
      );
    const removedDisconnect = waitDisconnected(removedSocket.recorder);
    await campaignCharactersService.leaveCampaign(
      gmUser.id,
      removalCampaign.id,
      removedMember.user.id,
    );
    const removedEvent = await removedEventPromise;
    await removedDisconnect;
    expect(removedEvent).toMatchObject({
      campaignId: removalCampaign.id,
      userId: removedMember.user.id,
      reason: 'removed',
    });
    expect(removedSocket.recorder.socket.connected).toBe(false);

    const feedCountBefore = removedSocket.recorder.count('session:feed-entry');
    await request(server)
      .post(
        `/campaigns/${removalCampaign.id}/play-sessions/${removalSession}/chat`,
      )
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ message: 'depois da remoção' })
      .expect(201);
    await gmRemoval.recorder.waitFor('session:feed-entry');
    await delay(150);
    expect(removedSocket.recorder.count('session:feed-entry')).toBe(
      feedCountBefore,
    );

    const deletionCampaign = await campaignsService.createCampaign(gmUser.id, {
      name: 'Revocation Deletion Campaign',
    });
    const deletedMember = await createUser(
      'play-sessions-e2e-deleted',
      'Play E2E Deleted',
    );
    await addMember(deletionCampaign.id, deletedMember.user.id);
    const gmDeletion = await connectAndJoin({
      token: gmToken,
      userId: gmUser.id,
      campaignId: deletionCampaign.id,
    });
    const deletedSocket = await connectAndJoin({
      token: deletedMember.token,
      userId: deletedMember.user.id,
      campaignId: deletionCampaign.id,
    });
    const gmDeletedEventPromise =
      gmDeletion.recorder.waitFor<Record<string, unknown>>('session:revoked');
    const gmDeletedDisconnect = waitDisconnected(gmDeletion.recorder);
    const memberDeletedEventPromise =
      deletedSocket.recorder.waitFor<Record<string, unknown>>(
        'session:revoked',
      );
    const memberDeletedDisconnect = waitDisconnected(deletedSocket.recorder);
    await campaignsService.deleteCampaign(gmUser.id, deletionCampaign.id);
    expect(await gmDeletedEventPromise).toMatchObject({
      campaignId: deletionCampaign.id,
      reason: 'campaign-deleted',
    });
    expect(await memberDeletedEventPromise).toMatchObject({
      campaignId: deletionCampaign.id,
      reason: 'campaign-deleted',
    });
    await gmDeletedDisconnect;
    await memberDeletedDisconnect;
    expect(gmDeletion.recorder.socket.connected).toBe(false);
    expect(deletedSocket.recorder.socket.connected).toBe(false);

    const logoutCampaign = await campaignsService.createCampaign(gmUser.id, {
      name: 'Revocation Logout Campaign',
    });
    const logoutUser = await createUser(
      'play-sessions-e2e-logout',
      'Play E2E Logout',
    );
    await addMember(logoutCampaign.id, logoutUser.user.id);
    const logoutSocket = await connectAndJoin({
      token: logoutUser.token,
      userId: logoutUser.user.id,
      campaignId: logoutCampaign.id,
    });
    const logoutSession = await authService.createSession(logoutUser.user);
    const logoutEventPromise =
      logoutSocket.recorder.waitFor<Record<string, unknown>>('session:revoked');
    const logoutDisconnect = waitDisconnected(logoutSocket.recorder);
    await authService.logoutFromCookies(
      `${REFRESH_TOKEN_COOKIE}=${logoutSession.refreshToken}`,
    );
    expect(await logoutEventPromise).toMatchObject({
      userId: logoutUser.user.id,
      reason: 'logout',
    });
    await logoutDisconnect;
    expect(logoutSocket.recorder.socket.connected).toBe(false);

    await request(server)
      .get(`/campaigns/${logoutCampaign.id}/play-sessions/active`)
      .set('Authorization', `Bearer ${logoutUser.token}`)
      .expect(401);
  });
});
