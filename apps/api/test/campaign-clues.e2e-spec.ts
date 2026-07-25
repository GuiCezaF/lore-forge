import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import sharp from 'sharp';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { CampaignClueImageAssetsService } from '../src/campaign-clues/campaign-clue-image-assets.service';
import { CampaignsService } from '../src/campaigns/campaigns.service';
import { DATABASE } from '../src/database/database.constants';
import type { Database } from '../src/database/database.types';
import { campaignClues, mediaAssets } from '../src/database/schema';
import { R2_OBJECT_STORAGE } from '../src/r2/r2.constants';
import type { R2ObjectStorage } from '../src/r2/r2-object-storage';
import { UsersService } from '../src/users/users.service';
import { eq, sql } from 'drizzle-orm';

class MockR2ObjectStorage implements R2ObjectStorage {
  readonly objects = new Map<string, Buffer>();
  beforeDelete: ((key: string) => Promise<void>) | null = null;
  shouldFailNextDelete = false;
  shouldFailNextUpload = false;

  uploadObject(options: {
    body: Buffer;
    contentType: string;
    key: string;
  }): Promise<void> {
    if (this.shouldFailNextUpload) {
      this.shouldFailNextUpload = false;
      return Promise.reject(new Error('R2 upload failed'));
    }
    this.objects.set(options.key, Buffer.from(options.body));
    return Promise.resolve();
  }

  downloadObject(key: string): Promise<Buffer> {
    const body = this.objects.get(key);
    if (!body) return Promise.reject(new Error('Object not found'));
    return Promise.resolve(Buffer.from(body));
  }

  async deleteObject(key: string): Promise<void> {
    if (this.beforeDelete) await this.beforeDelete(key);
    if (this.shouldFailNextDelete) {
      this.shouldFailNextDelete = false;
      throw new Error('R2 delete failed');
    }
    this.objects.delete(key);
  }
}

describe('Campaign Clues (e2e)', () => {
  let app: INestApplication<App>;
  let authService: AuthService;
  let campaignsService: CampaignsService;
  let database: Database;
  let gmToken: string;
  let otherGmToken: string;
  let campaignId: string;
  let otherCampaignId: string;
  let imageBody: Buffer;
  const r2 = new MockR2ObjectStorage();

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(R2_OBJECT_STORAGE)
      .useValue(r2)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(false);
    await app.init();
    authService = moduleFixture.get(AuthService);
    campaignsService = moduleFixture.get(CampaignsService);
    database = moduleFixture.get(DATABASE);
    const usersService = moduleFixture.get(UsersService);

    const gm = await usersService.upsertGoogleUser({
      sub: 'campaign-clue-e2e-gm',
      email: 'campaign-clue-gm@loreforge.test',
      name: 'Campaign Clue GM',
    });
    const otherGm = await usersService.upsertGoogleUser({
      sub: 'campaign-clue-e2e-other-gm',
      email: 'campaign-clue-other-gm@loreforge.test',
      name: 'Other Campaign Clue GM',
    });
    gmToken = (await authService.createSession(gm)).accessToken;
    otherGmToken = (await authService.createSession(otherGm)).accessToken;
    campaignId = (
      await campaignsService.createCampaign(gm.id, { name: 'Private clues' })
    ).id;
    otherCampaignId = (
      await campaignsService.createCampaign(otherGm.id, {
        name: 'Other private clues',
      })
    ).id;
    imageBody = await sharp({
      create: {
        width: 16,
        height: 12,
        channels: 3,
        background: '#7f1d1d',
      },
    })
      .jpeg()
      .toBuffer();

    r2.beforeDelete = async (key) => {
      const [asset] = await database
        .select({ id: mediaAssets.id })
        .from(mediaAssets)
        .where(eq(mediaAssets.storageKey, key));
      if (!asset) return;
      const references = await database
        .select({ id: campaignClues.id })
        .from(campaignClues)
        .where(eq(campaignClues.imageAssetId, asset.id));
      expect(references).toHaveLength(0);
    };
  });

  afterAll(async () => {
    await app.close();
  });

  function createImageClue(options?: {
    altText?: string;
    transcription?: string;
  }) {
    return request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clues`)
      .set('Authorization', `Bearer ${gmToken}`)
      .field('kind', 'image')
      .field('gmLabel', 'Fotografia da cena')
      .field('title', 'Fotografia')
      .field('privateNotes', 'Somente para o mestre')
      .field('altText', options?.altText ?? 'Uma sala com uma porta vermelha')
      .field('transcription', options?.transcription ?? 'Número 42 na parede')
      .attach('file', imageBody, {
        filename: 'clue.jpg',
        contentType: 'image/jpeg',
      });
  }

  it('creates Text Clues with the JSON discriminant', async () => {
    const response = await request(app.getHttpServer())
      .post(`/campaigns/${campaignId}/clues`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        kind: 'text',
        gmLabel: 'Carta privada',
        title: 'Carta',
        privateNotes: 'Entregar na cena 3',
        style: 'handwritten-letter',
        content: { type: 'doc', content: [{ type: 'paragraph' }] },
      })
      .expect(201);

    expect(response.body).toMatchObject({
      kind: 'text',
      gmLabel: 'Carta privada',
      style: 'handwritten-letter',
    });
    expect(response.body).not.toHaveProperty('imageAssetId');
  });

  it('rejects hybrid clue states at the database boundary', async () => {
    await expect(
      database.insert(campaignClues).values({
        campaignId,
        kind: 'text',
        gmLabel: 'Hybrid clue',
        style: 'plain-document',
        content: { type: 'doc', content: [] },
        altText: 'This must not coexist with text content',
      }),
    ).rejects.toThrow();
  });

  it('creates Image Clues without exposing storage identifiers', async () => {
    const response = await createImageClue().expect(201);

    expect(response.body).toMatchObject({
      kind: 'image',
      gmLabel: 'Fotografia da cena',
      altText: 'Uma sala com uma porta vermelha',
      transcription: 'Número 42 na parede',
      image: {
        mimeType: 'image/jpeg',
        width: 16,
        height: 12,
      },
    });
    expect(response.body).not.toHaveProperty('imageAssetId');
    expect(response.body).not.toHaveProperty('bucket');
    expect(response.body).not.toHaveProperty('storageKey');

    const list = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    const summary = list.body.find(
      (clue: { id: string }) => clue.id === response.body.id,
    );
    expect(summary).not.toHaveProperty('privateNotes');
    expect(summary).not.toHaveProperty('altText');
    expect(summary).not.toHaveProperty('transcription');
  });

  it('serves private bytes with ETag only after authorization', async () => {
    const created = await createImageClue().expect(201);
    const first = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues/${created.body.id}/image`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);

    expect(first.headers['cache-control']).toBe('private, no-cache');
    expect(first.headers.vary).toBe('Cookie, Authorization');
    expect(first.headers.etag).toMatch(/^"[a-f0-9]{64}"$/);
    expect(first.headers['content-type']).toMatch(/^image\/jpeg/);

    await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues/${created.body.id}/image`)
      .set('Authorization', `Bearer ${gmToken}`)
      .set('If-None-Match', first.headers.etag)
      .expect(304);

    await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues/${created.body.id}/image`)
      .set('If-None-Match', first.headers.etag)
      .expect(401);

    await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues/${created.body.id}/image`)
      .set('Authorization', `Bearer ${otherGmToken}`)
      .set('If-None-Match', first.headers.etag)
      .expect(404);
  });

  it('keeps the previous valid image when replacement upload fails', async () => {
    const created = await createImageClue().expect(201);
    const before = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues/${created.body.id}/image`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);

    r2.shouldFailNextUpload = true;
    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${created.body.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .field('kind', 'image')
      .field('gmLabel', 'Substituição')
      .field('title', '')
      .field('privateNotes', '')
      .field('altText', 'Imagem substituta')
      .field('transcription', '')
      .attach('file', imageBody, {
        filename: 'replacement.jpg',
        contentType: 'image/jpeg',
      })
      .expect(503);

    const after = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues/${created.body.id}/image`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect(after.headers.etag).toBe(before.headers.etag);
  });

  it('edits an existing Image Clue as multipart without replacing its file', async () => {
    const created = await createImageClue().expect(201);
    const before = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues/${created.body.id}/image`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);

    const updated = await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${created.body.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .field('kind', 'image')
      .field('gmLabel', 'Fotografia revisada')
      .field('title', '')
      .field('privateNotes', '')
      .field('altText', 'Descrição alternativa revisada')
      .field('transcription', '')
      .expect(200);

    expect(updated.body).toMatchObject({
      kind: 'image',
      gmLabel: 'Fotografia revisada',
      altText: 'Descrição alternativa revisada',
    });
    const after = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues/${created.body.id}/image`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect(after.headers.etag).toBe(before.headers.etag);

    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${created.body.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        kind: 'image',
        gmLabel: 'Formato incorreto',
        title: null,
        privateNotes: null,
        altText: 'JSON não é aceito para Image Clues',
        transcription: null,
      })
      .expect(400);
  });

  it('keeps the previous valid image when the clue transaction fails', async () => {
    const created = await createImageClue().expect(201);
    const before = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues/${created.body.id}/image`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    const objectCountBefore = r2.objects.size;
    await database.execute(
      sql.raw(`
      CREATE OR REPLACE FUNCTION test_fail_campaign_clue_write()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.gm_label = 'Force transaction failure' THEN
          RAISE EXCEPTION 'forced campaign clue transaction failure';
        END IF;
        RETURN NEW;
      END;
      $$;
      CREATE TRIGGER test_fail_campaign_clue_write_trigger
      BEFORE UPDATE ON campaign_clues
      FOR EACH ROW EXECUTE FUNCTION test_fail_campaign_clue_write();
    `),
    );

    try {
      await request(app.getHttpServer())
        .put(`/campaigns/${campaignId}/clues/${created.body.id}`)
        .set('Authorization', `Bearer ${gmToken}`)
        .field('kind', 'image')
        .field('gmLabel', 'Force transaction failure')
        .field('title', '')
        .field('privateNotes', '')
        .field('altText', 'Replacement that must not commit')
        .field('transcription', '')
        .attach('file', imageBody, {
          filename: 'replacement.jpg',
          contentType: 'image/jpeg',
        })
        .expect(500);
    } finally {
      await database.execute(
        sql.raw(`
        DROP TRIGGER test_fail_campaign_clue_write_trigger ON campaign_clues;
        DROP FUNCTION test_fail_campaign_clue_write();
      `),
      );
    }

    const after = await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues/${created.body.id}/image`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(200);
    expect(after.headers.etag).toBe(before.headers.etag);
    expect(r2.objects.size).toBe(objectCountBefore);
  });

  it('commits replacement before cleanup and retries failed deletion', async () => {
    const created = await createImageClue().expect(201);
    const objectCountBefore = r2.objects.size;
    r2.shouldFailNextDelete = true;

    const replacementBody = await sharp(imageBody).rotate(90).png().toBuffer();
    const updated = await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${created.body.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .field('kind', 'image')
      .field('gmLabel', 'Imagem substituída')
      .field('title', '')
      .field('privateNotes', '')
      .field('altText', 'Imagem rotacionada')
      .field('transcription', '')
      .attach('file', replacementBody, {
        filename: 'replacement.png',
        contentType: 'image/png',
      })
      .expect(200);

    expect(updated.body.image.mimeType).toBe('image/png');
    expect(r2.objects.size).toBe(objectCountBefore + 1);

    await app.get(CampaignClueImageAssetsService).cleanupOrphans();
    expect(r2.objects.size).toBe(objectCountBefore);
  });

  it('changes modalities and requires a file when changing text to image', async () => {
    const image = await createImageClue().expect(201);
    const text = await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${image.body.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        kind: 'text',
        gmLabel: 'Agora textual',
        title: null,
        privateNotes: null,
        style: 'plain-document',
        content: { type: 'doc', content: [{ type: 'paragraph' }] },
      })
      .expect(200);
    expect(text.body.kind).toBe('text');

    await request(app.getHttpServer())
      .put(`/campaigns/${campaignId}/clues/${image.body.id}`)
      .set('Authorization', `Bearer ${gmToken}`)
      .send({
        kind: 'image',
        gmLabel: 'Sem arquivo',
        title: null,
        privateNotes: null,
        altText: 'Descrição',
        transcription: null,
      })
      .expect(400);

    await request(app.getHttpServer())
      .get(`/campaigns/${campaignId}/clues/${image.body.id}/image`)
      .set('Authorization', `Bearer ${gmToken}`)
      .expect(404);
  });

  it('does not allow a clue identifier to cross campaign ownership', async () => {
    const created = await createImageClue().expect(201);
    await request(app.getHttpServer())
      .get(`/campaigns/${otherCampaignId}/clues/${created.body.id}`)
      .set('Authorization', `Bearer ${otherGmToken}`)
      .expect(404);
  });
});
