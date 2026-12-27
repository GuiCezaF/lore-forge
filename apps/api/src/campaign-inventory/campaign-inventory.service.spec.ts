import { ConflictException, NotFoundException } from '@nestjs/common';
import { CampaignInventoryService } from './campaign-inventory.service';

const ownerId = '00000000-0000-4000-8000-000000000001';
const gmId = '00000000-0000-4000-8000-000000000002';
const outsiderId = '00000000-0000-4000-8000-000000000003';
const campaignId = '00000000-0000-4000-8000-000000000010';
const characterId = '00000000-0000-4000-8000-000000000020';
const inventoryId = '00000000-0000-4000-8000-000000000030';

describe('CampaignInventoryService character-owned inventory', () => {
  it('allows the owner to add an item to an unassigned PC and strips gmNotes', async () => {
    const pc = {
      id: characterId,
      ownerUserId: ownerId,
      campaignId: null,
      kind: 'pc',
      status: 'active',
      carryCapacity: 10,
      deletedAt: null,
    };
    const insertValues = jest.fn().mockImplementation((values) => ({
      returning: jest.fn().mockResolvedValue([
        {
          id: inventoryId,
          ...values,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ]),
    }));
    const db = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn().mockResolvedValue([pc]),
        })),
      })),
      insert: jest.fn().mockReturnValue({ values: insertValues }),
    };
    const service = new CampaignInventoryService(db as never, {} as never);

    const created = await service.create(ownerId, characterId, {
      name: 'Lanterna',
      spacePerUnit: 1,
      quantity: 2,
      isEquipped: true,
      visibleNotes: 'Com pilhas',
      gmNotes: 'Tentativa do jogador',
    });

    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ gmNotes: null, name: 'Lanterna' }),
    );
    expect(created.gmNotes).toBeUndefined();
    expect(created.totalSpace).toBe(2);
  });

  it('denies an outsider access to an unassigned PC inventory with 404', async () => {
    const pc = {
      id: characterId,
      ownerUserId: ownerId,
      campaignId: null,
      kind: 'pc',
      status: 'active',
      carryCapacity: 10,
      deletedAt: null,
    };
    const db = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn().mockResolvedValue([pc]),
        })),
      })),
    };
    const service = new CampaignInventoryService(db as never, {} as never);

    await expect(service.list(outsiderId, characterId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('strips gmNotes when a campaign PC owner updates an inventory entry', async () => {
    const pc = {
      id: characterId,
      ownerUserId: ownerId,
      campaignId,
      kind: 'pc',
      status: 'active',
      carryCapacity: 10,
      deletedAt: null,
    };
    let capturedPayload: Record<string, unknown> = {};
    const updateSet = jest.fn((value: Record<string, unknown>) => {
      capturedPayload = value;
      return {
        where: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([
            {
              id: inventoryId,
              characterId,
              name: 'Lanterna',
              spacePerUnit: 1,
              quantity: 3,
              isEquipped: true,
              visibleNotes: 'Nova nota',
              gmNotes: 'Segredo do mestre',
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
            },
          ]),
        }),
      };
    });
    let selectCall = 0;
    const db = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => {
            selectCall += 1;
            if (selectCall === 1) return Promise.resolve([pc]);
            if (selectCall === 2)
              return Promise.resolve([{ ownerUserId: gmId }]);
            return Promise.resolve([{ userId: ownerId }]);
          }),
        })),
      })),
      update: jest.fn().mockReturnValue({ set: updateSet }),
    };
    const service = new CampaignInventoryService(db as never, {} as never);

    const updated = await service.update(ownerId, characterId, inventoryId, {
      quantity: 3,
      visibleNotes: 'Nova nota',
      gmNotes: 'Sobrescrever',
    });

    expect('gmNotes' in capturedPayload).toBe(false);
    expect(updated.gmNotes).toBeUndefined();
    expect(updated.quantity).toBe(3);
  });

  it('rejects mutations on archived PCs', async () => {
    const pc = {
      id: characterId,
      ownerUserId: ownerId,
      campaignId: null,
      kind: 'pc',
      status: 'archived',
      carryCapacity: 10,
      deletedAt: null,
    };
    const db = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn().mockResolvedValue([pc]),
        })),
      })),
    };
    const service = new CampaignInventoryService(db as never, {} as never);

    await expect(
      service.remove(ownerId, characterId, inventoryId),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
