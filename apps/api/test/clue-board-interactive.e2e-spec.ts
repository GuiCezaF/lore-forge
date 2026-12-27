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
  characters,
  clueBoardConnections,
  clueBoardNotes,
} from '../src/database/schema';
import { R2_OBJECT_STORAGE } from '../src/r2/r2.constants';
import type { R2ObjectStorage } from '../src/r2/r2-object-storage';
import { UsersService } from '../src/users/users.service';

class MemoryR2Storage implements R2ObjectStorage {
  readonly objects = new Map<string, Buffer>();

  uploadObject(options: {
    body: Buffer;
    contentType: string;
    key: string;
  }): Promise<void> {
    this.objects.set(options.key, Buffer.from(options.body));
    return Promise.resolve();
  }

  downloadObject(key: string): Promise<Buffer> {
    const body = this.objects.get(key);
    if (!body) return Promise.reject(new Error('Object not found'));
    return Promise.resolve(Buffer.from(body));
  }

  deleteObject(key: string): Promise<void> {
    this.objects.delete(key);
    return Promise.resolve();
  }
}

class SocketRecorder {
  readonly events: Array<{ event: string; payload: unknown }> = [];

  constructor(readonly socket: ClientSocket) {
    socket.onAny((event: string, ...args: unknown[]) => {
      this.events.push({ event, payload: args[0] });
    });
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
        if (!predicate(payload)) return;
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
    throw new Error(`Expected object, got ${typeof value}`);
  }
  return value;
}

const MISSING_UUID = '00000000-0000-4000-8000-000000000000';

describe('Interactive Clue Board (e2e)', () => {
  let app: INestApplication<App>;
  let database: Database;
  let authService: AuthService;
  let usersService: UsersService;
  let campaignsService: CampaignsService;
  let serverUrl = '';

  let gmUserId = '';
  let p1UserId = '';
  let p2UserId = '';
  let gmToken = '';
  let p1Token = '';
  let p2Token = '';
  let outsiderToken = '';
  let spectatorToken = '';
  let campaignId = '';
  let p1CharId = '';
  const sockets: SocketRecorder[] = [];
  let p2Socket: SocketRecorder;

  async function createUser(prefix: string, name: string) {
    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
    const user = await usersService.upsertGoogleUser({
      sub: `${prefix}-${suffix}`,
      email: `${prefix}-${suffix}@loreforge.test`,
      name,
    });
    const session = await authService.createSession(user);
    return { userId: user.id, token: session.accessToken };
  }

  async function createTextClue(
    targetCampaignId: string,
    gmLabel: string,
    title: string,
  ): Promise<string> {
    const res = await request(app.getHttpServer())
      .post(`/campaigns/${targetCampaignId}/clues`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        kind: 'text',
        gmLabel,
        title,
        privateNotes: 'Nota privada secreta',
        style: 'plain-document',
        content: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: `Conteúdo de ${title}` }],
            },
          ],
        },
      })
      .expect(201);
    return String(asRecord(res.body).id);
  }

  async function connectAndJoin(token: string): Promise<SocketRecorder> {
    const socket = io(`${serverUrl}/play-sessions`, {
      transports: ['websocket'],
      auth: { token },
      reconnection: false,
    });
    const recorder = new SocketRecorder(socket);
    sockets.push(recorder);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    const joined = recorder.waitFor(
      'session:presence',
      (p) =>
        isRecord(p) && p.campaignId === campaignId && p.action === 'joined',
    );
    socket.emit('session:join', { campaignId });
    await joined;
    return recorder;
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(R2_OBJECT_STORAGE)
      .useValue(new MemoryR2Storage())
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    await app.listen(0);
    serverUrl = await app.getUrl();

    database = app.get<Database>(DATABASE);
    authService = app.get(AuthService);
    usersService = app.get(UsersService);
    campaignsService = app.get(CampaignsService);

    const gm = await createUser('icb-gm', 'Mestre Lousa');
    const p1 = await createUser('icb-p1', 'Agente Alfa');
    const p2 = await createUser('icb-p2', 'Agente Beta');
    const outsider = await createUser('icb-out', 'Forasteiro');
    gmUserId = gm.userId;
    p1UserId = p1.userId;
    p2UserId = p2.userId;
    gmToken = gm.token;
    p1Token = p1.token;
    p2Token = p2.token;
    outsiderToken = outsider.token;

    const campaign = await campaignsService.createCampaign(gmUserId, {
      name: 'Interactive Board Test Campaign',
    });
    campaignId = campaign.id;
    await database.insert(campaignMembers).values([
      { campaignId, userId: p1UserId },
      { campaignId, userId: p2UserId },
    ]);
    const now = new Date().toISOString();
    const [pc1] = await database
      .insert(characters)
      .values({
        campaignId,
        ownerUserId: p1UserId,
        kind: 'pc',
        status: 'active',
        name: 'Alfa PC',
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    p1CharId = pc1.id;

    const specRes = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/spectator-access`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ enabled: true })
      .expect(201);
    const rawSpectatorToken = asRecord(specRes.body).token;
    spectatorToken =
      typeof rawSpectatorToken === 'string'
        ? rawSpectatorToken
        : 'spectator-token';
    p2Socket = await connectAndJoin(p2Token);
  });

  afterAll(async () => {
    for (const recorder of sockets) {
      recorder.socket.disconnect();
    }
    await app.close();
  });

  it('moves pinned clue coordinates collaboratively with bounds validation', async () => {
    const clueId = await createTextClue(campaignId, 'POS_A', 'Recorte A');
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ clueId, positionX: 120, positionY: -80 })
      .expect(201);

    const movedEvent = p2Socket.waitFor(
      'clue-board:updated',
      (p) =>
        isRecord(p) &&
        p.action === 'moved' &&
        p.clueId === clueId &&
        p.actorUserId === p1UserId,
    );
    const moved = await request(app.getHttpServer())
      .patch(`/campaigns/${campaignId}/clue-board/${clueId}/position`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ positionX: 340.4, positionY: 199.6 })
      .expect(200);
    expect(asRecord(moved.body).positionX).toBe(340);
    expect(asRecord(moved.body).positionY).toBe(200);
    await movedEvent;

    await request(app.getHttpServer())
      .patch(`/campaigns/${campaignId}/clue-board/${clueId}/position`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ positionX: 5001, positionY: 0 })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/campaigns/${campaignId}/clue-board/${clueId}/position`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ positionX: 10, positionY: 20, extra: true })
      .expect(400);
  });

  it('enforces clue board auth spectator and anti-oracle guards', async () => {
    await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clue-board`)
      .expect(401);

    await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${spectatorToken}`)
      .expect(401);

    await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/campaigns/${MISSING_UUID}/clue-board`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .get('/campaigns/not-a-uuid/clue-board')
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/notes`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ text: 'Intruso' })
      .expect(404);

    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/clear`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ scope: 'connections-only' })
      .expect(404);
  });

  it('creates post-it notes with hex validation and campaign cap', async () => {
    const capCampaign = await campaignsService.createCampaign(gmUserId, {
      name: 'Cap Campaign',
    });
    const createdEvent = p2Socket.waitFor(
      'clue-board:updated',
      (p) =>
        isRecord(p) &&
        p.action === 'note-created' &&
        p.actorUserId === p1UserId,
    );
    const created = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/notes`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({
        text: '  Suspeito no farol  ',
        paperColor: '#FDE68A',
        textColor: '#1F1915',
        positionX: 40,
        positionY: 80,
      })
      .expect(201);
    const note = asRecord(created.body);
    expect(note.text).toBe('Suspeito no farol');
    expect(note.paperColor).toBe('#fde68a');
    expect(note.textColor).toBe('#1f1915');
    expect(note.authorRole).toBe('player');
    await createdEvent;

    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/notes`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ text: 'Cor inválida', paperColor: 'red' })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/notes`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ text: 'a'.repeat(301) })
      .expect(400);

    const rows = Array.from({ length: 150 }, (_, index) => ({
      campaignId: capCampaign.id,
      authorUserId: gmUserId,
      authorRole: 'gm' as const,
      text: `Nota ${index + 1}`,
      paperColor: '#f5e1a4',
      textColor: '#1f1915',
      positionX: 0,
      positionY: 0,
    }));
    await database.insert(clueBoardNotes).values(rows);

    await request(app.getHttpServer())
      .post(`/campaigns/${capCampaign.id}/clue-board/notes`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ text: 'Nota 151' })
      .expect(409);
  });

  it('enforces post-it authorship rules while allowing collaborative moves', async () => {
    const created = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/notes`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ text: 'Nota do P1', positionX: 0, positionY: 0 })
      .expect(201);
    const noteId = String(asRecord(created.body).id);

    const moved = await request(app.getHttpServer())
      .patch(`/campaigns/${campaignId}/clue-board/notes/${noteId}`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({ positionX: 222, positionY: -111 })
      .expect(200);
    expect(asRecord(moved.body).positionX).toBe(222);
    expect(asRecord(moved.body).positionY).toBe(-111);

    await request(app.getHttpServer())
      .patch(`/campaigns/${campaignId}/clue-board/notes/${noteId}`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({ text: 'Sobrescrito' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/campaigns/${campaignId}/clue-board/notes/${noteId}`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({ paperColor: '#000000' })
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/campaigns/${campaignId}/clue-board/notes/${noteId}`)
      .set('Authorization', `Bearer ${p2Token}`)
      .expect(403);
  });

  it('updates and deletes post-it notes for author and gm', async () => {
    const created = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/notes`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ text: 'Rascunho inicial' })
      .expect(201);
    const noteId = String(asRecord(created.body).id);

    const updatedByAuthor = await request(app.getHttpServer())
      .patch(`/campaigns/${campaignId}/clue-board/notes/${noteId}`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ text: 'Revisado', paperColor: '#FCA5A5', textColor: '#111827' })
      .expect(200);
    expect(asRecord(updatedByAuthor.body).text).toBe('Revisado');
    expect(asRecord(updatedByAuthor.body).paperColor).toBe('#fca5a5');

    await request(app.getHttpServer())
      .patch(`/campaigns/${campaignId}/clue-board/notes/${noteId}`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ textColor: 'url(javascript:alert(1))' })
      .expect(400);

    await request(app.getHttpServer())
      .delete(`/campaigns/${campaignId}/clue-board/notes/${noteId}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(204);
  });

  it('manages undirected board connections across clues and notes', async () => {
    const clue1 = await createTextClue(campaignId, 'CON_1', 'Pista 1');
    const clue2 = await createTextClue(campaignId, 'CON_2', 'Pista 2');
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ clueId: clue1 })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ clueId: clue2 })
      .expect(201);

    const n1Res = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/notes`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ text: 'Teoria 1' })
      .expect(201);
    const n2Res = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/notes`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({ text: 'Teoria 2' })
      .expect(201);
    const note1 = String(asRecord(n1Res.body).id);
    const note2 = String(asRecord(n2Res.body).id);

    const cc = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/connections`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({
        source: { kind: 'clue', id: clue1 },
        target: { kind: 'clue', id: clue2 },
        label: 'mesmo símbolo',
        threadColor: '#EAB308',
        labelTextColor: '#0D0A09',
      })
      .expect(201);
    const ccId = String(asRecord(cc.body).id);
    expect(asRecord(cc.body).threadColor).toBe('#eab308');

    // Reversed duplicate must conflict
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/connections`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({
        source: { kind: 'clue', id: clue2 },
        target: { kind: 'clue', id: clue1 },
      })
      .expect(409);

    // Self-loop must fail 400
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/connections`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({
        source: { kind: 'note', id: note1 },
        target: { kind: 'note', id: note1 },
      })
      .expect(400);

    // Missing endpoint must fail 404
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/connections`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({
        source: { kind: 'note', id: note1 },
        target: { kind: 'clue', id: MISSING_UUID },
      })
      .expect(404);

    // clue <-> note and note <-> note
    const cn = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/connections`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({
        source: { kind: 'clue', id: clue1 },
        target: { kind: 'note', id: note1 },
      })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board/connections`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({
        source: { kind: 'note', id: note1 },
        target: { kind: 'note', id: note2 },
      })
      .expect(201);

    const patched = await request(app.getHttpServer())
      .patch(`/campaigns/${campaignId}/clue-board/connections/${ccId}`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({
        label: 'contradiz',
        threadColor: '#9333EA',
        labelTextColor: '#FFFFFF',
      })
      .expect(200);
    expect(asRecord(patched.body).label).toBe('contradiz');
    expect(asRecord(patched.body).threadColor).toBe('#9333ea');

    await request(app.getHttpServer())
      .delete(`/campaigns/${campaignId}/clue-board/connections/${ccId}`)
      .set('Authorization', `Bearer ${p1Token}`)
      .expect(204);

    // Reclaiming/unpinning clue1 cascades only clue1's thread while keeping note1
    const cnId = String(asRecord(cn.body).id);
    await request(app.getHttpServer())
      .delete(`/campaigns/${campaignId}/clue-board/${clue1}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(204);
    expect(
      await database
        .select()
        .from(clueBoardConnections)
        .where(eq(clueBoardConnections.id, cnId)),
    ).toHaveLength(0);
    expect(
      await database
        .select()
        .from(clueBoardNotes)
        .where(eq(clueBoardNotes.id, note1)),
    ).toHaveLength(1);
  });

  it('allows gm to clear board notes and connections safely', async () => {
    const clearCampaign = await campaignsService.createCampaign(gmUserId, {
      name: 'Clear Campaign',
    });
    await database
      .insert(campaignMembers)
      .values({ campaignId: clearCampaign.id, userId: p1UserId });
    const clueId = await createTextClue(
      clearCampaign.id,
      'KEEP_CLUE',
      'Pista Preservada',
    );
    await request(app.getHttpServer())
      .post(`/campaigns/${clearCampaign.id}/clue-board`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ clueId })
      .expect(201);
    const noteRes = await request(app.getHttpServer())
      .post(`/campaigns/${clearCampaign.id}/clue-board/notes`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ text: 'Nota descartável' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/campaigns/${clearCampaign.id}/clue-board/connections`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        source: { kind: 'clue', id: clueId },
        target: { kind: 'note', id: String(asRecord(noteRes.body).id) },
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/campaigns/${clearCampaign.id}/clue-board/clear`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ scope: 'connections-only' })
      .expect(403);

    const onlyThreads = await request(app.getHttpServer())
      .post(`/campaigns/${clearCampaign.id}/clue-board/clear`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'connections-only' })
      .expect(200);
    expect(asRecord(onlyThreads.body).connections).toHaveLength(0);
    expect(asRecord(onlyThreads.body).notes).toHaveLength(1);
    expect(asRecord(onlyThreads.body).clues).toHaveLength(1);

    const clearedAll = await request(app.getHttpServer())
      .post(`/campaigns/${clearCampaign.id}/clue-board/clear`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ scope: 'notes-and-connections' })
      .expect(200);
    expect(asRecord(clearedAll.body).connections).toHaveLength(0);
    expect(asRecord(clearedAll.body).notes).toHaveLength(0);
    expect(asRecord(clearedAll.body).clues).toHaveLength(1);
    expect(p1CharId).toBeTruthy();
  });
});
