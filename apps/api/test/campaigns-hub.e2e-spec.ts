import { randomUUID } from 'node:crypto';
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
import {
  campaignInvitations,
  campaignMembers,
  campaignSpectatorAccess,
  campaigns,
  characters,
  mediaAssets,
} from '../src/database/schema';
import { setupSwagger } from '../src/swagger';
import { UsersService } from '../src/users/users.service';

const MISSING_UUID = '00000000-0000-4000-8000-000000000099';

interface OpenApiSchemaRef {
  $ref?: string;
  type?: string;
  items?: OpenApiSchemaRef;
  properties?: Record<string, OpenApiSchemaRef>;
  required?: string[];
}

interface OpenApiOperation {
  requestBody?: {
    content?: Record<string, { schema?: OpenApiSchemaRef }>;
  };
  responses?: Record<
    string,
    {
      content?: Record<string, { schema?: OpenApiSchemaRef }>;
    }
  >;
}

interface OpenApiDocument {
  paths: Record<string, Record<string, OpenApiOperation>>;
  components?: {
    schemas?: Record<string, OpenApiSchemaRef>;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

describe('Campaigns Hub (e2e)', () => {
  let app: INestApplication<App>;
  let database: Database;
  let campaignsService: CampaignsService;
  let gmUserId: string;
  let playerUserId: string;
  let inviteeUserId: string;
  let expiredInviteeUserId: string;
  let inviteeName: string;
  let inviteeShortCode: string;
  let gmToken: string;
  let playerToken: string;
  let outsiderToken: string;
  let mainCampaignId: string;
  let otherCampaignId: string;
  let deletedCampaignId: string;
  let activeNpcId: string;
  let archivedNpcId: string;
  let coverAssetId: string;
  const createdCampaignIds: string[] = [];
  const createdCharacterIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    setupSwagger(app);
    await app.init();

    database = moduleFixture.get(DATABASE);
    campaignsService = moduleFixture.get(CampaignsService);
    const authService = moduleFixture.get(AuthService);
    const usersService = moduleFixture.get(UsersService);

    const gm = await usersService.upsertGoogleUser({
      sub: 'campaigns-hub-e2e-gm',
      email: 'campaigns-hub-e2e-gm@loreforge.test',
      name: 'Hub E2E GM',
    });
    const player = await usersService.upsertGoogleUser({
      sub: 'campaigns-hub-e2e-player',
      email: 'campaigns-hub-e2e-player@loreforge.test',
      name: 'Hub E2E Player',
    });
    const outsider = await usersService.upsertGoogleUser({
      sub: 'campaigns-hub-e2e-outsider',
      email: 'campaigns-hub-e2e-outsider@loreforge.test',
      name: 'Hub E2E Outsider',
    });
    const invitee = await usersService.upsertGoogleUser({
      sub: 'campaigns-hub-e2e-invitee',
      email: 'campaigns-hub-e2e-invitee@loreforge.test',
      name: 'Hub E2E Invitee',
    });
    const expiredInvitee = await usersService.upsertGoogleUser({
      sub: 'campaigns-hub-e2e-expired-invitee',
      email: 'campaigns-hub-e2e-expired-invitee@loreforge.test',
      name: 'Hub E2E Expired Invitee',
    });

    gmUserId = gm.id;
    playerUserId = player.id;
    inviteeUserId = invitee.id;
    expiredInviteeUserId = expiredInvitee.id;
    inviteeName = invitee.name;
    inviteeShortCode = invitee.shortCode;
    gmToken = (await authService.createSession(gm)).accessToken;
    playerToken = (await authService.createSession(player)).accessToken;
    outsiderToken = (await authService.createSession(outsider)).accessToken;

    mainCampaignId = (
      await campaignsService.createCampaign(gm.id, {
        name: 'Hub E2E Main Campaign',
        description: 'Initial hub description',
      })
    ).id;
    createdCampaignIds.push(mainCampaignId);

    otherCampaignId = (
      await campaignsService.createCampaign(gm.id, {
        name: 'Hub E2E Other Campaign',
      })
    ).id;
    createdCampaignIds.push(otherCampaignId);

    deletedCampaignId = (
      await campaignsService.createCampaign(gm.id, {
        name: 'Hub E2E Soft Deleted',
      })
    ).id;
    createdCampaignIds.push(deletedCampaignId);
    await database
      .update(campaigns)
      .set({ deletedAt: new Date().toISOString() })
      .where(eq(campaigns.id, deletedCampaignId));

    await database
      .insert(campaignMembers)
      .values({ campaignId: mainCampaignId, userId: playerUserId })
      .onConflictDoNothing();

    const now = new Date().toISOString();
    const [activePc] = await database
      .insert(characters)
      .values({
        campaignId: mainCampaignId,
        ownerUserId: playerUserId,
        kind: 'pc',
        status: 'active',
        name: 'Agente Ativo',
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    createdCharacterIds.push(activePc.id);

    const [activeNpc] = await database
      .insert(characters)
      .values({
        campaignId: mainCampaignId,
        ownerUserId: gmUserId,
        kind: 'npc',
        npcMode: 'threat',
        status: 'active',
        name: 'Ocultista Anônimo',
        concept: 'Informante suspeito',
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    activeNpcId = activeNpc.id;
    createdCharacterIds.push(activeNpc.id);

    const [archivedNpc] = await database
      .insert(characters)
      .values({
        campaignId: mainCampaignId,
        ownerUserId: gmUserId,
        kind: 'npc',
        npcMode: 'narrative',
        status: 'archived',
        name: 'Arquivista Desaparecido',
        concept: 'Antigo contato da biblioteca',
        archiveReason: 'retired',
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    archivedNpcId = archivedNpc.id;
    createdCharacterIds.push(archivedNpc.id);

    const [deletedNpc] = await database
      .insert(characters)
      .values({
        campaignId: mainCampaignId,
        ownerUserId: gmUserId,
        kind: 'npc',
        npcMode: 'narrative',
        status: 'active',
        name: 'NPC Apagado',
        deletedAt: now,
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    createdCharacterIds.push(deletedNpc.id);

    const [otherCampaignNpc] = await database
      .insert(characters)
      .values({
        campaignId: otherCampaignId,
        ownerUserId: gmUserId,
        kind: 'npc',
        npcMode: 'narrative',
        status: 'active',
        name: 'NPC de Outra Campanha',
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    createdCharacterIds.push(otherCampaignNpc.id);

    const [coverAsset] = await database
      .insert(mediaAssets)
      .values({
        ownerUserId: gmUserId,
        campaignId: mainCampaignId,
        bucket: 'loreforge-test',
        storageKey: `campaigns-hub-e2e/${randomUUID()}.jpg`,
        fileName: 'cover.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 1024,
        storageState: 'uploaded',
      })
      .returning();
    coverAssetId = coverAsset.id;
  });

  afterAll(async () => {
    const now = new Date().toISOString();
    if (createdCampaignIds.length > 0) {
      await database
        .delete(campaignSpectatorAccess)
        .where(inArray(campaignSpectatorAccess.campaignId, createdCampaignIds));
      await database
        .delete(campaignInvitations)
        .where(inArray(campaignInvitations.campaignId, createdCampaignIds));
      await database
        .update(campaigns)
        .set({ deletedAt: now, updatedAt: now })
        .where(inArray(campaigns.id, createdCampaignIds));
    }
    if (createdCharacterIds.length > 0) {
      await database
        .update(characters)
        .set({ deletedAt: now, updatedAt: now })
        .where(inArray(characters.id, createdCharacterIds));
    }
    await app.close();
  });

  it('GM gets enriched hub summary', async () => {
    await database
      .delete(campaignSpectatorAccess)
      .where(eq(campaignSpectatorAccess.campaignId, mainCampaignId));

    const withoutSpectatorRes = await request(app.getHttpServer())
      .get(`/campaigns/${mainCampaignId}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);

    const withoutSpectator = withoutSpectatorRes.body as Record<
      string,
      unknown
    >;
    expect(withoutSpectator.id).toBe(mainCampaignId);
    expect(withoutSpectator.ownerUserId).toBe(gmUserId);
    expect(withoutSpectator.name).toBe('Hub E2E Main Campaign');
    expect(withoutSpectator.description).toBe('Initial hub description');
    expect(withoutSpectator.coverImageAssetId).toBeNull();
    expect(withoutSpectator.deletedAt).toBeNull();
    expect(typeof withoutSpectator.createdAt).toBe('string');
    expect(typeof withoutSpectator.updatedAt).toBe('string');
    expect(Array.isArray(withoutSpectator.members)).toBe(true);
    expect(Array.isArray(withoutSpectator.characters)).toBe(true);
    expect(withoutSpectator.viewerRole).toBe('gm');
    expect(withoutSpectator.playSession).toEqual({
      status: 'idle',
      activeSessionId: null,
    });
    expect(withoutSpectator.spectatorAccess).toEqual({ isActive: false });

    const npcs = withoutSpectator.npcs;
    expect(Array.isArray(npcs)).toBe(true);
    if (!Array.isArray(npcs)) {
      throw new Error('Expected npcs array');
    }
    const npcRecords = npcs.filter(isRecord);
    const npcIds = npcRecords.map((npc) => npc.id);
    expect(npcIds).toContain(activeNpcId);
    expect(npcIds).toContain(archivedNpcId);
    expect(npcIds).toHaveLength(2);

    const activeNpcRecord = npcRecords.find((npc) => npc.id === activeNpcId);
    expect(activeNpcRecord).toBeDefined();
    expect(Object.keys(activeNpcRecord ?? {}).sort()).toEqual(
      [
        'archiveReason',
        'campaignAttachedAt',
        'concept',
        'id',
        'name',
        'npcMode',
        'status',
        'statusChangedAt',
      ].sort(),
    );
    expect(activeNpcRecord).toMatchObject({
      id: activeNpcId,
      name: 'Ocultista Anônimo',
      npcMode: 'threat',
      status: 'active',
      concept: 'Informante suspeito',
      archiveReason: null,
    });

    const archivedNpcRecord = npcRecords.find(
      (npc) => npc.id === archivedNpcId,
    );
    expect(archivedNpcRecord).toMatchObject({
      id: archivedNpcId,
      name: 'Arquivista Desaparecido',
      npcMode: 'narrative',
      status: 'archived',
      concept: 'Antigo contato da biblioteca',
      archiveReason: 'retired',
    });

    await database.insert(campaignSpectatorAccess).values({
      campaignId: mainCampaignId,
      tokenHash: `campaigns-hub-e2e-hash-${randomUUID()}`,
    });

    const withSpectatorRes = await request(app.getHttpServer())
      .get(`/campaigns/${mainCampaignId}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);

    expect(withSpectatorRes.body).toMatchObject({
      viewerRole: 'gm',
      playSession: { status: 'idle', activeSessionId: null },
      spectatorAccess: { isActive: true },
    });
  });

  it('player summary omits gm-only fields', async () => {
    const res = await request(app.getHttpServer())
      .get(`/campaigns/${mainCampaignId}`)
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(200);

    const body = res.body as Record<string, unknown>;
    expect(body.id).toBe(mainCampaignId);
    expect(body.viewerRole).toBe('player');
    expect(body.playSession).toEqual({
      status: 'idle',
      activeSessionId: null,
    });
    expect('npcs' in body).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(body, 'npcs')).toBe(false);
    expect('spectatorAccess' in body).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(body, 'spectatorAccess')).toBe(
      false,
    );
  });

  it('rejects malformed campaignId uuid with 400', async () => {
    await request(app.getHttpServer())
      .get('/campaigns/not-a-uuid')
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .patch('/campaigns/not-a-uuid')
      .set('Authorization', `Bearer ${gmToken}`)
      .send({ name: 'Renamed' })
      .expect(400);
    await request(app.getHttpServer())
      .delete('/campaigns/not-a-uuid')
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .get('/campaigns/not-a-uuid/invitations')
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(400);
  });

  it('rejects unauthenticated requests with 401', async () => {
    await request(app.getHttpServer())
      .get(`/campaigns/${mainCampaignId}`)
      .expect(401);
    await request(app.getHttpServer())
      .patch(`/campaigns/${mainCampaignId}`)
      .send({ name: 'Unauthorized' })
      .expect(401);
    await request(app.getHttpServer())
      .delete(`/campaigns/${mainCampaignId}`)
      .expect(401);
    await request(app.getHttpServer())
      .get(`/campaigns/${mainCampaignId}/invitations`)
      .expect(401);
  });

  it('returns 404 for outsider or missing campaign', async () => {
    await request(app.getHttpServer())
      .get(`/campaigns/${mainCampaignId}`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/campaigns/${mainCampaignId}`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ name: 'Outsider Edit' })
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/campaigns/${mainCampaignId}`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .expect(404);
    await request(app.getHttpServer())
      .get(`/campaigns/${mainCampaignId}/invitations`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .expect(404);

    for (const id of [MISSING_UUID, deletedCampaignId]) {
      await request(app.getHttpServer())
        .get(`/campaigns/${id}`)
        .set('Authorization', `Bearer ${gmToken}`)
        .expect(404);
      await request(app.getHttpServer())
        .patch(`/campaigns/${id}`)
        .set('Authorization', `Bearer ${gmToken}`)
        .send({ name: 'Missing Edit' })
        .expect(404);
      await request(app.getHttpServer())
        .delete(`/campaigns/${id}`)
        .set('Authorization', `Bearer ${gmToken}`)
        .expect(404);
      await request(app.getHttpServer())
        .get(`/campaigns/${id}/invitations`)
        .set('Authorization', `Bearer ${gmToken}`)
        .expect(404);
    }
  });

  it('returns 403 for non-gm member', async () => {
    await request(app.getHttpServer())
      .patch(`/campaigns/${mainCampaignId}`)
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ name: 'Player Edit' })
      .expect(403);
    await request(app.getHttpServer())
      .delete(`/campaigns/${mainCampaignId}`)
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/campaigns/${mainCampaignId}/invitations`)
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(403);
  });

  it('GM updates campaign', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/campaigns/${mainCampaignId}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        name: 'Hub E2E Main Updated',
        description: '  Updated hub description  ',
        coverImageAssetId: coverAssetId,
      })
      .expect(200);

    expect(res.body).toMatchObject({
      id: mainCampaignId,
      ownerUserId: gmUserId,
      name: 'Hub E2E Main Updated',
      description: 'Updated hub description',
      coverImageAssetId: coverAssetId,
      deletedAt: null,
    });
  });

  it('GM lists pending invitations', async () => {
    const futureExpiry = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const pastExpiry = new Date(Date.now() - 60 * 1000).toISOString();

    const [pendingInvitation] = await database
      .insert(campaignInvitations)
      .values({
        campaignId: mainCampaignId,
        invitedUserId: inviteeUserId,
        invitedByUserId: gmUserId,
        status: 'pending',
        expiresAt: futureExpiry,
      })
      .returning();

    await database.insert(campaignInvitations).values({
      campaignId: mainCampaignId,
      invitedUserId: expiredInviteeUserId,
      invitedByUserId: gmUserId,
      status: 'pending',
      expiresAt: pastExpiry,
    });

    await database.insert(campaignInvitations).values({
      campaignId: mainCampaignId,
      invitedUserId: inviteeUserId,
      invitedByUserId: gmUserId,
      status: 'cancelled',
      expiresAt: futureExpiry,
      resolvedAt: new Date().toISOString(),
    });

    const res = await request(app.getHttpServer())
      .get(`/campaigns/${mainCampaignId}/invitations`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(1);
    const list = res.body as Record<string, unknown>[];
    expect(list[0]).toMatchObject({
      id: pendingInvitation.id,
      invitedUserId: inviteeUserId,
      invitedUserName: inviteeName,
      invitedUserShortCode: inviteeShortCode,
      status: 'pending',
    });
    expect(typeof list[0]?.expiresAt).toBe('string');
  });

  it('GM deletes campaign with 204', async () => {
    const tempCampaign = await campaignsService.createCampaign(gmUserId, {
      name: 'Hub E2E Disposable Campaign',
    });
    createdCampaignIds.push(tempCampaign.id);

    await database.insert(campaignSpectatorAccess).values({
      campaignId: tempCampaign.id,
      tokenHash: `campaigns-hub-e2e-del-${randomUUID()}`,
    });

    const now = new Date().toISOString();
    const [attachedChar] = await database
      .insert(characters)
      .values({
        campaignId: tempCampaign.id,
        ownerUserId: playerUserId,
        kind: 'pc',
        status: 'active',
        name: 'Personagem Arquivado',
        campaignAttachedAt: now,
        statusChangedAt: now,
      })
      .returning();
    createdCharacterIds.push(attachedChar.id);

    const deleteRes = await request(app.getHttpServer())
      .delete(`/campaigns/${tempCampaign.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(204);
    expect(deleteRes.text).toBe('');

    const [campaignRow] = await database
      .select({ deletedAt: campaigns.deletedAt })
      .from(campaigns)
      .where(eq(campaigns.id, tempCampaign.id));
    expect(campaignRow?.deletedAt).toBeTruthy();

    const spectatorRows = await database
      .select()
      .from(campaignSpectatorAccess)
      .where(eq(campaignSpectatorAccess.campaignId, tempCampaign.id));
    expect(spectatorRows).toHaveLength(0);

    const [characterRow] = await database
      .select({
        status: characters.status,
        archiveReason: characters.archiveReason,
      })
      .from(characters)
      .where(eq(characters.id, attachedChar.id));
    expect(characterRow).toEqual({
      status: 'archived',
      archiveReason: 'campaign-deleted',
    });
  });

  it('publishes openapi schemas for campaign hub endpoints', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    const document = res.body as OpenApiDocument;
    const schemas = document.components?.schemas ?? {};

    const getOp = document.paths['/campaigns/{campaignId}']?.get;
    expect(
      getOp?.responses?.['200']?.content?.['application/json']?.schema?.$ref,
    ).toBe('#/components/schemas/CampaignHubResponseDto');
    expect(getOp?.responses).toHaveProperty('400');
    expect(getOp?.responses).toHaveProperty('401');
    expect(getOp?.responses).toHaveProperty('404');

    const hubSchema = schemas.CampaignHubResponseDto;
    expect(hubSchema?.properties).toHaveProperty('viewerRole');
    expect(hubSchema?.properties).toHaveProperty('playSession');
    expect(hubSchema?.properties).toHaveProperty('npcs');
    expect(hubSchema?.properties).toHaveProperty('spectatorAccess');

    const patchOp = document.paths['/campaigns/{campaignId}']?.patch;
    expect(
      patchOp?.requestBody?.content?.['application/json']?.schema?.$ref,
    ).toBe('#/components/schemas/UpdateCampaignDto');
    expect(
      patchOp?.responses?.['200']?.content?.['application/json']?.schema?.$ref,
    ).toBe('#/components/schemas/CampaignResponseDto');
    expect(patchOp?.responses).toHaveProperty('400');
    expect(patchOp?.responses).toHaveProperty('401');
    expect(patchOp?.responses).toHaveProperty('403');
    expect(patchOp?.responses).toHaveProperty('404');

    const deleteOp = document.paths['/campaigns/{campaignId}']?.delete;
    expect(deleteOp?.responses).toHaveProperty('204');
    expect(deleteOp?.responses).toHaveProperty('400');
    expect(deleteOp?.responses).toHaveProperty('401');
    expect(deleteOp?.responses).toHaveProperty('403');
    expect(deleteOp?.responses).toHaveProperty('404');

    const invitationsOp =
      document.paths['/campaigns/{campaignId}/invitations']?.get;
    expect(
      invitationsOp?.responses?.['200']?.content?.['application/json']?.schema
        ?.type,
    ).toBe('array');
    expect(
      invitationsOp?.responses?.['200']?.content?.['application/json']?.schema
        ?.items?.$ref,
    ).toBe('#/components/schemas/CampaignInvitationItemDto');
    expect(invitationsOp?.responses).toHaveProperty('400');
    expect(invitationsOp?.responses).toHaveProperty('401');
    expect(invitationsOp?.responses).toHaveProperty('403');
    expect(invitationsOp?.responses).toHaveProperty('404');
  });
});
