import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CampaignsService } from './campaigns.service';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const CAMPAIGN_ID = '22222222-2222-4222-8222-222222222222';
const OWNED_ASSET_ID = '33333333-3333-4333-8333-333333333333';
const CAMPAIGN_ASSET_ID = '44444444-4444-4444-8444-444444444444';
const FOREIGN_ASSET_ID = '55555555-5555-4555-8555-555555555555';

interface CampaignRow {
  id: string;
  ownerUserId: string | null;
  name: string;
  description: string | null;
  coverImageAssetId: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface MediaAssetRow {
  id: string;
  ownerUserId: string | null;
  campaignId: string | null;
}

interface CampaignUpdate {
  name?: string;
  description?: string | null;
  coverImageAssetId?: string | null;
  updatedAt: string;
}

function createCampaignRow(): CampaignRow {
  return {
    id: CAMPAIGN_ID,
    ownerUserId: USER_ID,
    name: 'Original Campaign',
    description: 'Original description',
    coverImageAssetId: null,
    deletedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function createService(assetRows: MediaAssetRow[] = []) {
  const baseCampaign = createCampaignRow();
  let selectCalls = 0;
  let lastUpdate: CampaignUpdate | undefined;

  const select = jest.fn(() => {
    selectCalls += 1;
    if (selectCalls === 1) {
      return {
        from: jest.fn().mockReturnValue({
          leftJoin: jest.fn().mockReturnValue({
            where: jest
              .fn()
              .mockResolvedValue([{ campaign: baseCampaign, role: null }]),
          }),
        }),
      };
    }
    return {
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockResolvedValue(assetRows),
      }),
    };
  });

  const set = jest.fn((values: CampaignUpdate) => {
    lastUpdate = values;
    return {
      where: jest.fn().mockReturnValue({
        returning: jest
          .fn()
          .mockResolvedValue([{ ...baseCampaign, ...values }]),
      }),
    };
  });
  const update = jest.fn().mockReturnValue({ set });
  const db = { select, update };

  return {
    service: new CampaignsService(db as never, {} as never, {} as never),
    select,
    update,
    set,
    getLastUpdate: () => lastUpdate,
  };
}

describe('CampaignsService.updateCampaign', () => {
  it('rejects invalid runtime payload types', async () => {
    const invalidPayloads: unknown[] = [
      null,
      { name: 123 },
      { name: '   ' },
      { name: 'x'.repeat(201) },
      { description: 123 },
      { coverImageAssetId: 'not-a-uuid' },
    ];

    for (const payload of invalidPayloads) {
      const { service, update } = createService();
      await expect(
        service.updateCampaign(USER_ID, CAMPAIGN_ID, payload as never),
      ).rejects.toThrow(BadRequestException);
      expect(update).not.toHaveBeenCalled();
    }
  });

  it('rejects missing or soft-deleted cover image assets', async () => {
    const { service, set } = createService([]);

    await expect(
      service.updateCampaign(USER_ID, CAMPAIGN_ID, {
        coverImageAssetId: OWNED_ASSET_ID,
      }),
    ).rejects.toThrow(new NotFoundException('Cover image asset not found'));
    expect(set).not.toHaveBeenCalled();
  });

  it('rejects cover image assets owned by another user or campaign', async () => {
    const { service, set } = createService([
      {
        id: FOREIGN_ASSET_ID,
        ownerUserId: '66666666-6666-4666-8666-666666666666',
        campaignId: '77777777-7777-4777-8777-777777777777',
      },
    ]);

    await expect(
      service.updateCampaign(USER_ID, CAMPAIGN_ID, {
        coverImageAssetId: FOREIGN_ASSET_ID,
      }),
    ).rejects.toThrow(
      new ForbiddenException('Cover image asset is not accessible'),
    );
    expect(set).not.toHaveBeenCalled();
  });

  it.each([
    { ownerUserId: USER_ID, campaignId: null },
    { ownerUserId: null, campaignId: CAMPAIGN_ID },
  ])(
    'accepts a cover image asset owned by the GM or campaign',
    async (ownership) => {
      const assetId =
        ownership.ownerUserId === USER_ID ? OWNED_ASSET_ID : CAMPAIGN_ASSET_ID;
      const { service, getLastUpdate } = createService([
        { id: assetId, ...ownership },
      ]);

      const updated = await service.updateCampaign(USER_ID, CAMPAIGN_ID, {
        name: '  Updated Campaign  ',
        description: '  Updated description  ',
        coverImageAssetId: assetId,
      });

      expect(updated.name).toBe('Updated Campaign');
      expect(updated.description).toBe('Updated description');
      expect(updated.coverImageAssetId).toBe(assetId);
      expect(getLastUpdate()).toEqual(
        expect.objectContaining({
          name: 'Updated Campaign',
          description: 'Updated description',
          coverImageAssetId: assetId,
        }),
      );
    },
  );

  it('allows clearing the cover image without an asset lookup', async () => {
    const { service, select, getLastUpdate } = createService();

    const updated = await service.updateCampaign(USER_ID, CAMPAIGN_ID, {
      coverImageAssetId: null,
      description: null,
    });

    expect(select).toHaveBeenCalledTimes(1);
    expect(updated.coverImageAssetId).toBeNull();
    expect(updated.description).toBeNull();
    expect(getLastUpdate()).toEqual(
      expect.objectContaining({
        coverImageAssetId: null,
        description: null,
      }),
    );
  });
});
