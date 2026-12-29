import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import request from 'supertest';
import type { App } from 'supertest/types';
import { io, type Socket as ClientSocket } from 'socket.io-client';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { CampaignCharactersService } from '../src/campaigns/campaign-characters.service';
import { CampaignsService } from '../src/campaigns/campaigns.service';
import { DATABASE } from '../src/database/database.constants';
import type { Database } from '../src/database/database.types';
import {
  campaignMembers,
  characters,
  clueBoardEntries,
  sessionFeedEntries,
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

describe('Clue Board & Archive (e2e)', () => {
  let app: INestApplication<App>;
  let database: Database;
  let campaignsService: CampaignsService;
  let campaignCharactersService: CampaignCharactersService;
  let baseUrl: string;
  let gmUserId: string;
  let p1UserId: string;
  let p2UserId: string;
  let gmToken: string;
  let p1Token: string;
  let p2Token: string;
  let outsiderToken: string;
  let campaignId: string;
  let p1CharId: string;
  let p2CharId: string;
  let imageBody: Buffer;
  let gmSocket: SocketRecorder;
  let p1Socket: SocketRecorder;
  let p2Socket: SocketRecorder;
  const r2 = new MemoryR2Storage();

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

  async function createTextClue(
    targetCampaignId: string,
    gmLabel: string,
    title: string | null,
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
              content: [{ type: 'text', text: 'Texto visível ao jogador.' }],
            },
          ],
        },
      })
      .expect(201);
    return getString(res.body, 'id');
  }

  async function createImageClue(
    targetCampaignId: string,
    gmLabel: string,
    title: string,
  ): Promise<string> {
    const res = await request(app.getHttpServer())
      .post(`/campaigns/${targetCampaignId}/clues`)
      .set('Authorization', `Bearer ${gmToken}`)
      .field('kind', 'image')
      .field('gmLabel', gmLabel)
      .field('title', title)
      .field('privateNotes', 'Nota privada de imagem')
      .field('altText', 'Foto secreta de laboratório')
      .field('transcription', 'Transcrição opcional')
      .attach('file', imageBody, {
        filename: 'clue.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201);
    return getString(res.body, 'id');
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(R2_OBJECT_STORAGE)
      .useValue(r2)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.listen(0);
    baseUrl = await app.getUrl();

    database = moduleFixture.get(DATABASE);
    campaignsService = moduleFixture.get(CampaignsService);
    campaignCharactersService = moduleFixture.get(CampaignCharactersService);
    const authService = moduleFixture.get(AuthService);
    const usersService = moduleFixture.get(UsersService);

    const gm = await usersService.upsertGoogleUser({
      sub: 'clue-board-e2e-gm',
      email: 'clue-board-e2e-gm@loreforge.test',
      name: 'Clue Board GM',
    });
    const p1 = await usersService.upsertGoogleUser({
      sub: 'clue-board-e2e-p1',
      email: 'clue-board-e2e-p1@loreforge.test',
      name: 'Clue Board P1',
    });
    const p2 = await usersService.upsertGoogleUser({
      sub: 'clue-board-e2e-p2',
      email: 'clue-board-e2e-p2@loreforge.test',
      name: 'Clue Board P2',
    });
    const outsider = await usersService.upsertGoogleUser({
      sub: 'clue-board-e2e-outsider',
      email: 'clue-board-e2e-outsider@loreforge.test',
      name: 'Clue Board Outsider',
    });

    gmUserId = gm.id;
    p1UserId = p1.id;
    p2UserId = p2.id;
    gmToken = (await authService.createSession(gm)).accessToken;
    p1Token = (await authService.createSession(p1)).accessToken;
    p2Token = (await authService.createSession(p2)).accessToken;
    outsiderToken = (await authService.createSession(outsider)).accessToken;

    campaignId = (
      await campaignsService.createCampaign(gm.id, {
        name: 'Clue Board Main Campaign',
      })
    ).id;

    await database
      .insert(campaignMembers)
      .values([
        { campaignId, userId: p1UserId },
        { campaignId, userId: p2UserId },
      ])
      .onConflictDoNothing();

    const now = new Date().toISOString();
    const [pc1] = await database
      .insert(characters)
      .values({
        campaignId,
        ownerUserId: p1UserId,
        kind: 'pc',
        status: 'active',
        name: 'Agente Um',
        carryCapacity: 10,
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    p1CharId = pc1.id;

    const [pc2] = await database
      .insert(characters)
      .values({
        campaignId,
        ownerUserId: p2UserId,
        kind: 'pc',
        status: 'active',
        name: 'Agente Dois',
        carryCapacity: 10,
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    p2CharId = pc2.id;

    imageBody = await sharp({
      create: { width: 16, height: 12, channels: 3, background: '#7f1d1d' },
    })
      .jpeg()
      .toBuffer();

    gmSocket = await connectAndJoin(gmToken, campaignId);
    p1Socket = await connectAndJoin(p1Token, campaignId);
    p2Socket = await connectAndJoin(p2Token, campaignId);
  });

  afterAll(async () => {
    gmSocket?.socket.disconnect();
    p1Socket?.socket.disconnect();
    p2Socket?.socket.disconnect();
    await app.close();
  });

  beforeEach(() => {
    gmSocket.clear();
    p1Socket.clear();
    p2Socket.clear();
  });

  it('archives clue only without active grant and clears board', async () => {
    const clueId = await createTextClue(
      campaignId,
      'SECRET_GM_LABEL_ARCHIVE',
      'Carta',
    );
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ clueId })
      .expect(201);

    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${clueId}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ action: 'deliver', toCharacterId: p1CharId })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clues/${clueId}/archive`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(409);

    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${clueId}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ action: 'reclaim', fromCharacterId: p1CharId })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ clueId })
      .expect(201);

    const removedEvent = p1Socket.waitFor(
      'clue-board:updated',
      (payload) =>
        isRecord(payload) &&
        payload.clueId === clueId &&
        payload.action === 'removed',
    );
    const archived = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clues/${clueId}/archive`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect(asRecord(archived.body).archivedAt).toBeTruthy();
    await removedEvent;

    const boardRows = await database
      .select()
      .from(clueBoardEntries)
      .where(eq(clueBoardEntries.clueId, clueId));
    expect(boardRows).toHaveLength(0);

    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clues/not-a-uuid/archive`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clues/${clueId}/archive`)
      .expect(401);
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clues/${clueId}/archive`)
      .set('Authorization', `Bearer ${p1Token}`)
      .expect(403);
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clues/${clueId}/archive`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .expect(404);
  });

  it('restores archived clue and blocks archived custody delivery', async () => {
    const clueId = await createTextClue(campaignId, 'RESTORE_LABEL', 'Recibo');
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clues/${clueId}/archive`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${clueId}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ action: 'deliver', toCharacterId: p1CharId })
      .expect(409);

    const restored = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clues/${clueId}/restore`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect(asRecord(restored.body).archivedAt).toBeNull();

    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${clueId}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ action: 'deliver', toCharacterId: p1CharId })
      .expect(200);
  });

  it('delivers text and image clues with targeted secret alerts', async () => {
    const textClueId = await createTextClue(
      campaignId,
      'TOP_SECRET_TEXT_LABEL',
      'Nota Rasgada',
    );
    const imageClueId = await createImageClue(
      campaignId,
      'TOP_SECRET_IMAGE_LABEL',
      'Foto Polaroid',
    );

    const p1TextAlert = p1Socket.waitFor(
      'clue:granted',
      (p) => isRecord(p) && p.clueId === textClueId,
    );
    const gmTextAlert = gmSocket.waitFor(
      'clue:granted',
      (p) => isRecord(p) && p.clueId === textClueId,
    );

    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${textClueId}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ action: 'deliver', toCharacterId: p1CharId })
      .expect(200);

    const receivedText = await p1TextAlert;
    await gmTextAlert;
    expect(isRecord(receivedText)).toBe(true);
    expect('gmLabel' in (receivedText as Record<string, unknown>)).toBe(false);
    expect('privateNotes' in (receivedText as Record<string, unknown>)).toBe(
      false,
    );
    expect('custodyEvents' in (receivedText as Record<string, unknown>)).toBe(
      false,
    );

    await delay(100);
    expect(p2Socket.events.some((e) => e.event === 'clue:granted')).toBe(false);

    const p1Reclaimed = p1Socket.waitFor(
      'clue:reclaimed',
      (p) => isRecord(p) && p.clueId === textClueId,
    );
    const p2Granted = p2Socket.waitFor(
      'clue:granted',
      (p) => isRecord(p) && p.clueId === textClueId,
    );
    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${textClueId}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        action: 'transfer',
        fromCharacterId: p1CharId,
        toCharacterId: p2CharId,
      })
      .expect(200);
    await p1Reclaimed;
    await p2Granted;

    const p1ImageGranted = p1Socket.waitFor(
      'clue:granted',
      (p) => isRecord(p) && p.clueId === imageClueId,
    );
    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${imageClueId}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ action: 'deliver', toCharacterId: p1CharId })
      .expect(200);
    const receivedImage = await p1ImageGranted;
    expect(isRecord(receivedImage)).toBe(true);
    expect('gmLabel' in (receivedImage as Record<string, unknown>)).toBe(false);
  });

  it('persists safe clue-event feed entries during active play sessions', async () => {
    const clueId = await createTextClue(
      campaignId,
      'FEED_TOP_SECRET_LABEL',
      'Pista do Feed',
    );
    const started = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/play-sessions`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({})
      .expect(201);
    const sessionId = getString(started.body, 'id');

    try {
      const deliverEvent = p1Socket.waitFor(
        'session:feed-entry',
        (payload) =>
          isRecord(payload) &&
          payload.sessionId === sessionId &&
          payload.kind === 'clue-event' &&
          payload.visibility === 'table',
      );
      await request(app.getHttpServer())
        .put(`/campaigns/${campaignId}/clues/${clueId}/custody`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ action: 'deliver', toCharacterId: p1CharId })
        .expect(200);
      const deliveredEvent = asRecord(await deliverEvent);
      expect(deliveredEvent.message).toBe(
        'Pista "Pista do Feed" entregue a Agente Um.',
      );
      expect(JSON.stringify(deliveredEvent)).not.toContain(
        'FEED_TOP_SECRET_LABEL',
      );
      expect(JSON.stringify(deliveredEvent)).not.toContain(
        'Nota privada secreta',
      );

      const deliveredRows = await database
        .select()
        .from(sessionFeedEntries)
        .where(eq(sessionFeedEntries.sessionId, sessionId));
      const clueDeliverRows = deliveredRows.filter(
        (row) => row.kind === 'clue-event',
      );
      expect(clueDeliverRows).toHaveLength(1);
      expect(clueDeliverRows[0]?.message).toBe(
        'Pista "Pista do Feed" entregue a Agente Um.',
      );
      const deliverPayload = asRecord(clueDeliverRows[0]?.payload);
      expect(deliverPayload).toEqual({
        action: 'deliver',
        clueId,
        clueKind: 'text',
        title: 'Pista do Feed',
        toCharacterId: p1CharId,
      });
      expect(Object.keys(deliverPayload).sort()).toEqual([
        'action',
        'clueId',
        'clueKind',
        'title',
        'toCharacterId',
      ]);
      expect('gmLabel' in deliverPayload).toBe(false);
      expect('privateNotes' in deliverPayload).toBe(false);

      const transferEvent = p2Socket.waitFor(
        'session:feed-entry',
        (payload) =>
          isRecord(payload) &&
          payload.sessionId === sessionId &&
          payload.kind === 'clue-event',
      );
      await request(app.getHttpServer())
        .put(`/campaigns/${campaignId}/clues/${clueId}/custody`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({
          action: 'transfer',
          fromCharacterId: p1CharId,
          toCharacterId: p2CharId,
        })
        .expect(200);
      await transferEvent;

      const transferredRows = await database
        .select()
        .from(sessionFeedEntries)
        .where(eq(sessionFeedEntries.sessionId, sessionId));
      const clueTransferRows = transferredRows.filter(
        (row) => row.kind === 'clue-event',
      );
      expect(clueTransferRows).toHaveLength(2);
      const transferRow = clueTransferRows.find(
        (row) => asRecord(row.payload).action === 'transfer',
      );
      expect(transferRow).toBeDefined();
      expect(transferRow?.message).toBe(
        'Pista "Pista do Feed" transferida para Agente Dois.',
      );
      expect(transferRow?.payload).toEqual({
        action: 'transfer',
        clueId,
        clueKind: 'text',
        title: 'Pista do Feed',
        toCharacterId: p2CharId,
      });
      expect(transferRow?.payload).not.toHaveProperty('gmLabel');
      expect(transferRow?.payload).not.toHaveProperty('privateNotes');

      const untitledClueId = await createTextClue(
        campaignId,
        'UNTITLED_SECRET_LABEL',
        null,
      );
      const untitledDeliverEvent = p1Socket.waitFor(
        'session:feed-entry',
        (payload) =>
          isRecord(payload) &&
          payload.sessionId === sessionId &&
          payload.kind === 'clue-event' &&
          payload.message === 'Pista "sem título" entregue a Agente Um.',
      );
      await request(app.getHttpServer())
        .put(`/campaigns/${campaignId}/clues/${untitledClueId}/custody`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ action: 'deliver', toCharacterId: p1CharId })
        .expect(200);
      const receivedUntitledEvent = asRecord(await untitledDeliverEvent);
      expect(receivedUntitledEvent.message).toBe(
        'Pista "sem título" entregue a Agente Um.',
      );
      expect(JSON.stringify(receivedUntitledEvent)).not.toContain(
        'UNTITLED_SECRET_LABEL',
      );
    } finally {
      await request(app.getHttpServer())
        .post(`/campaigns/${campaignId}/play-sessions/${sessionId}/end`)
        .set('Authorization', `Bearer ${gmToken}`)
        .expect(200);
    }
  });

  it('streams granted image clues privately through inventory', async () => {
    const imageClueId = await createImageClue(
      campaignId,
      'INV_SECRET_LABEL',
      'Mapa do Porão',
    );
    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${imageClueId}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ action: 'deliver', toCharacterId: p1CharId })
      .expect(200);

    const invRes = await request(app.getHttpServer())
      .get(`/characters/${p1CharId}/inventory`)
      .set('Authorization', `Bearer ${p1Token}`)
      .expect(200);
    const invClues = asRecord(invRes.body).clues;
    expect(invClues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: imageClueId,
          kind: 'image',
          totalSpace: 0,
        }),
      ]),
    );

    const imgRes = await request(app.getHttpServer())
      .get(`/characters/${p1CharId}/inventory/clues/${imageClueId}/image`)
      .set('Authorization', `Bearer ${p1Token}`)
      .expect(200);
    expect(imgRes.headers['cache-control']).toBe('private, no-cache');
    expect(imgRes.headers['vary']).toBe('Cookie, Authorization');
    expect(imgRes.headers['etag']).toBeTruthy();

    await request(app.getHttpServer())
      .get(`/characters/${p1CharId}/inventory/clues/${imageClueId}/image`)
      .set('Authorization', `Bearer ${p1Token}`)
      .set('If-None-Match', imgRes.headers['etag'])
      .expect(304);

    await request(app.getHttpServer())
      .get(`/characters/${p1CharId}/inventory/clues/${imageClueId}/image`)
      .set('Authorization', `Bearer ${p2Token}`)
      .expect(404);
  });

  it('publishes clues to clue board with grant authorization', async () => {
    const clueId = await createTextClue(
      campaignId,
      'BOARD_SECRET_LABEL',
      'Recorte',
    );

    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ clueId })
      .expect(403);

    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${clueId}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ action: 'deliver', toCharacterId: p1CharId })
      .expect(200);

    const boardEvent = p2Socket.waitFor(
      'clue-board:updated',
      (p) => isRecord(p) && p.clueId === clueId && p.action === 'published',
    );
    const published = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ clueId })
      .expect(201);
    expect(asRecord(published.body).publishedByRole).toBe('player');
    await boardEvent;

    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ clueId })
      .expect(409);

    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({ clueId })
      .expect(403);
  });

  it('lists clue board entries without gm-private fields', async () => {
    const clueId = await createTextClue(
      campaignId,
      'DO_NOT_LEAK_GM_LABEL',
      'Jornal Antigo',
    );
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ clueId })
      .expect(201);

    const res = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${p2Token}`)
      .expect(200);
    const snapshot = asRecord(res.body);
    expect(Array.isArray(snapshot.clues)).toBe(true);
    expect(Array.isArray(snapshot.notes)).toBe(true);
    expect(Array.isArray(snapshot.connections)).toBe(true);
    const entry = (snapshot.clues as Array<Record<string, unknown>>).find(
      (item) => item.clueId === clueId,
    );
    expect(entry).toBeDefined();
    expect(entry?.title).toBe('Jornal Antigo');
    expect(typeof entry?.positionX).toBe('number');
    expect(typeof entry?.positionY).toBe('number');
    expect(typeof entry?.publishedByUserId).toBe('string');
    expect('gmLabel' in entry!).toBe(false);
    expect('privateNotes' in entry!).toBe(false);
    expect('clueCustodyEvents' in entry!).toBe(false);
  });

  it('removes clue board entries with owner or gm authorization', async () => {
    const clueId = await createTextClue(campaignId, 'REMOVE_LABEL', 'Bilhete');
    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${clueId}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ action: 'deliver', toCharacterId: p1CharId })
      .expect(200);
    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ clueId })
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/campaigns/${campaignId}/clue-board/${clueId}`)
      .set('Authorization', `Bearer ${p2Token}`)
      .expect(403);

    const removedEvent = p2Socket.waitFor(
      'clue-board:updated',
      (p) => isRecord(p) && p.clueId === clueId && p.action === 'removed',
    );
    await request(app.getHttpServer())
      .delete(`/campaigns/${campaignId}/clue-board/${clueId}`)
      .set('Authorization', `Bearer ${p1Token}`)
      .expect(204);
    await removedEvent;

    await request(app.getHttpServer())
      .delete(`/campaigns/${campaignId}/clue-board/${clueId}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(404);
  });

  it('serves published board image privately with 304 and 404 guards', async () => {
    const clueId = await createImageClue(
      campaignId,
      'BOARD_IMAGE_SECRET',
      'Evidência Fotográfica',
    );
    await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clue-board/${clueId}/image`)
      .set('Authorization', `Bearer ${p2Token}`)
      .expect(404);

    await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clue-board`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ clueId })
      .expect(201);

    const imgRes = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clue-board/${clueId}/image`)
      .set('Authorization', `Bearer ${p2Token}`)
      .expect(200);
    expect(imgRes.headers['cache-control']).toBe('private, no-cache');
    expect(imgRes.headers['vary']).toBe('Cookie, Authorization');
    expect(imgRes.headers['etag']).toBeTruthy();

    await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clue-board/${clueId}/image`)
      .set('Authorization', `Bearer ${p2Token}`)
      .set('If-None-Match', imgRes.headers['etag'])
      .expect(304);

    await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clue-board/${clueId}/image`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .expect(404);
  });

  it('cascades clue board removal transactionally on revocation events', async () => {
    const tempCampaignId = (
      await campaignsService.createCampaign(gmUserId, {
        name: 'Cascade Test Campaign',
      })
    ).id;

    await database.insert(campaignMembers).values([
      { campaignId: tempCampaignId, userId: p1UserId },
      { campaignId: tempCampaignId, userId: p2UserId },
    ]);
    const now = new Date().toISOString();
    const [tc1] = await database
      .insert(characters)
      .values({
        campaignId: tempCampaignId,
        ownerUserId: p1UserId,
        kind: 'pc',
        status: 'active',
        name: 'Cascade PC1',
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    const [tc2] = await database
      .insert(characters)
      .values({
        campaignId: tempCampaignId,
        ownerUserId: p2UserId,
        kind: 'pc',
        status: 'active',
        name: 'Cascade PC2',
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();

    const clueA = await createTextClue(tempCampaignId, 'A', 'Pista A');
    await request(app.getHttpServer())
      .put(`/campaigns/${tempCampaignId}/clues/${clueA}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ action: 'deliver', toCharacterId: tc1.id })
      .expect(200);
    await request(app.getHttpServer())
      .post(`/campaigns/${tempCampaignId}/clue-board`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ clueId: clueA })
      .expect(201);

    await request(app.getHttpServer())
      .put(`/campaigns/${tempCampaignId}/clues/${clueA}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        action: 'transfer',
        fromCharacterId: tc1.id,
        toCharacterId: tc2.id,
      })
      .expect(200);
    expect(
      await database
        .select()
        .from(clueBoardEntries)
        .where(eq(clueBoardEntries.clueId, clueA)),
    ).toHaveLength(0);

    await request(app.getHttpServer())
      .post(`/campaigns/${tempCampaignId}/clue-board`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({ clueId: clueA })
      .expect(201);
    await campaignCharactersService.leaveCampaign(
      gmUserId,
      tempCampaignId,
      p2UserId,
    );
    expect(
      await database
        .select()
        .from(clueBoardEntries)
        .where(eq(clueBoardEntries.clueId, clueA)),
    ).toHaveLength(0);

    const clueB = await createTextClue(tempCampaignId, 'B', 'Pista B');
    await request(app.getHttpServer())
      .put(`/campaigns/${tempCampaignId}/clues/${clueB}/custody`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ action: 'deliver', toCharacterId: tc1.id })
      .expect(200);
    await request(app.getHttpServer())
      .post(`/campaigns/${tempCampaignId}/clue-board`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ clueId: clueB })
      .expect(201);

    await campaignCharactersService.archiveCharacter(
      gmUserId,
      tempCampaignId,
      tc1.id,
      'retired',
    );
    expect(
      await database
        .select()
        .from(clueBoardEntries)
        .where(eq(clueBoardEntries.clueId, clueB)),
    ).toHaveLength(0);

    const clueC = await createTextClue(tempCampaignId, 'C', 'Pista C');
    await request(app.getHttpServer())
      .post(`/campaigns/${tempCampaignId}/clue-board`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ clueId: clueC })
      .expect(201);

    await campaignsService.deleteCampaign(gmUserId, tempCampaignId);
    expect(
      await database
        .select()
        .from(clueBoardEntries)
        .where(eq(clueBoardEntries.campaignId, tempCampaignId)),
    ).toHaveLength(0);
  });
});
