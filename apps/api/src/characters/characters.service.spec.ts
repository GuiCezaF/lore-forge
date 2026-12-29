import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CharactersService } from './characters.service';

const userId = '00000000-0000-4000-8000-000000000001';
const campaignId = '00000000-0000-4000-8000-000000000002';

function createSelectDatabase(rows: unknown[]) {
  return {
    select: jest.fn(() => ({
      from: jest.fn(() => ({
        where: jest.fn().mockResolvedValue(rows),
      })),
    })),
  };
}

describe('CharactersService campaign ownership rules', () => {
  it('lists NPCs only from campaigns managed by the current GM', async () => {
    const npc = {
      id: '00000000-0000-4000-8000-000000000004',
      ownerUserId: userId,
      campaignId,
      kind: 'npc',
      deletedAt: null,
    };
    const campaignsService = {
      getCampaign: jest.fn().mockResolvedValue({
        ownerUserId: userId,
        members: [{ userId, role: 'gm' }],
      }),
    };
    const service = new CharactersService(
      createSelectDatabase([npc]) as never,
      campaignsService as never,
      {} as never,
      {} as never,
    );

    await expect(service.listNpcsForGm(userId)).resolves.toEqual([
      expect.objectContaining({ id: npc.id, kind: 'npc' }),
    ]);
  });

  it('does not list NPCs from campaigns where the user is a player', async () => {
    const npc = {
      id: '00000000-0000-4000-8000-000000000004',
      ownerUserId: userId,
      campaignId,
      kind: 'npc',
      deletedAt: null,
    };
    const campaignsService = {
      getCampaign: jest.fn().mockResolvedValue({
        ownerUserId: '00000000-0000-4000-8000-000000000003',
        members: [{ userId, role: 'player' }],
      }),
    };
    const service = new CharactersService(
      createSelectDatabase([npc]) as never,
      campaignsService as never,
      {} as never,
      {} as never,
    );

    await expect(service.listNpcsForGm(userId)).resolves.toEqual([]);
  });

  it('does not allow a legacy co-GM member to manage campaign NPCs', async () => {
    const campaignsService = {
      getCampaign: jest.fn().mockResolvedValue({
        ownerUserId: '00000000-0000-4000-8000-000000000003',
        members: [{ userId, role: 'gm' }],
      }),
    };
    const service = new CharactersService(
      createSelectDatabase([]) as never,
      campaignsService as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.createNpc(userId, campaignId, { name: 'Unapproved NPC' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('includes saved skills and class powers in a character detail response', async () => {
    const character = {
      id: '00000000-0000-4000-8000-000000000004',
      ownerUserId: userId,
      campaignId: null,
      sourceCharacterId: null,
      kind: 'pc',
      status: 'active',
      npcMode: null,
      rulesetVersion: 'op-rpg-1.3',
      name: 'Agente',
      concept: null,
      origin: 'academico',
      characterClass: 'combatente',
      path: null,
      nex: 15,
      agility: 1,
      strength: 1,
      intellect: 1,
      presence: 1,
      vigor: 1,
      maxHp: 30,
      maxSan: 20,
      maxEp: 2,
      epLimit: 2,
      defense: 10,
      dodge: 10,
      block: 1,
      movement: 9,
      carryCapacity: 10,
      imageAssetId: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
    };
    const detailDatabase = {
      select: jest.fn((fields?: unknown) => ({
        from: jest.fn(() => ({
          where: jest.fn(() =>
            fields
              ? 'id' in (fields as Record<string, unknown>)
                ? Promise.resolve([])
                : {
                    orderBy: jest.fn().mockResolvedValue(
                      'degree' in (fields as Record<string, unknown>)
                        ? [{ name: 'ciencia', degree: 'trained' }]
                        : [
                            {
                              category: 'power',
                              name: 'golpe-pesado',
                              rank: 1,
                            },
                            {
                              category: 'ritual',
                              name: 'cicatrizacao',
                              rank: 1,
                            },
                          ],
                    ),
                  }
              : Promise.resolve([character]),
          ),
        })),
      })),
    };
    const service = new CharactersService(
      detailDatabase as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.getCharacter(userId, character.id),
    ).resolves.toMatchObject({
      skills: [{ name: 'ciencia', degree: 'trained' }],
      powers: [{ name: 'golpe-pesado', rank: 1 }],
    });
  });

  it('rejects NPC creation by a non-GM campaign member', async () => {
    const campaignsService = {
      getCampaign: jest.fn().mockResolvedValue({
        ownerUserId: '00000000-0000-4000-8000-000000000003',
        members: [{ userId, role: 'player' }],
      }),
    };
    const service = new CharactersService(
      createSelectDatabase([]) as never,
      campaignsService as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.createNpc(userId, campaignId, { name: 'Unapproved NPC' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not expose campaign play state for NPCs', async () => {
    const npc = {
      id: '00000000-0000-4000-8000-000000000004',
      ownerUserId: userId,
      campaignId,
      kind: 'npc',
      deletedAt: null,
    };
    const service = new CharactersService(
      createSelectDatabase([npc]) as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.getCampaignPlayState(userId, npc.id),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('CharactersService safe character deletion', () => {
  function createDeletionService(options: {
    character:
      | {
          id: string;
          ownerUserId: string | null;
          campaignId: string | null;
          campaignAttachedAt: string | null;
          imageAssetId: string | null;
        }
      | undefined;
    draftImageAssetId?: string | null;
    deleted?: boolean;
  }) {
    const deleteReturning = jest
      .fn()
      .mockResolvedValue(options.deleted === false ? [] : [{ id: userId }]);
    const tx = {
      select: jest
        .fn()
        .mockReturnValueOnce({
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              for: jest
                .fn()
                .mockResolvedValue(
                  options.character ? [options.character] : [],
                ),
            }),
          }),
        })
        .mockReturnValueOnce({
          from: jest.fn().mockReturnValue({
            where: jest
              .fn()
              .mockResolvedValue(
                options.draftImageAssetId === undefined
                  ? []
                  : [{ imageAssetId: options.draftImageAssetId }],
              ),
          }),
        }),
      delete: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({ returning: deleteReturning }),
      }),
    };
    const mediaService = { releaseImageIfUnreferenced: jest.fn() };
    const db = {
      transaction: jest.fn((callback: (client: unknown) => Promise<unknown>) =>
        callback(tx),
      ),
    };
    return {
      service: new CharactersService(
        db as never,
        {} as never,
        {} as never,
        mediaService as never,
      ),
      deleteReturning,
      mediaService,
    };
  }

  it('hard-deletes an unbound sheet and releases distinct portraits once', async () => {
    const { service, mediaService } = createDeletionService({
      character: {
        id: userId,
        ownerUserId: userId,
        campaignId: null,
        campaignAttachedAt: null,
        imageAssetId: campaignId,
      },
      draftImageAssetId: campaignId,
    });

    await expect(
      service.deleteCharacter(userId, userId),
    ).resolves.toBeUndefined();
    expect(mediaService.releaseImageIfUnreferenced).toHaveBeenCalledTimes(1);
    expect(mediaService.releaseImageIfUnreferenced).toHaveBeenCalledWith(
      userId,
      campaignId,
    );
  });

  it('hides another owner as not found without deleting', async () => {
    const { service, deleteReturning } = createDeletionService({
      character: {
        id: userId,
        ownerUserId: campaignId,
        campaignId: null,
        campaignAttachedAt: null,
        imageAssetId: null,
      },
    });

    await expect(
      service.deleteCharacter(userId, userId),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(deleteReturning).not.toHaveBeenCalled();
  });

  it.each([
    { campaignId, campaignAttachedAt: null },
    { campaignId: null, campaignAttachedAt: '2026-07-18T00:00:00.000Z' },
  ])('rejects historically attached sheets', async (attachment) => {
    const { service } = createDeletionService({
      character: {
        id: userId,
        ownerUserId: userId,
        imageAssetId: null,
        ...attachment,
      },
    });

    await expect(
      service.deleteCharacter(userId, userId),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an attachment that wins before the guarded delete', async () => {
    const { service } = createDeletionService({
      character: {
        id: userId,
        ownerUserId: userId,
        campaignId: null,
        campaignAttachedAt: null,
        imageAssetId: null,
      },
      deleted: false,
    });

    await expect(
      service.deleteCharacter(userId, userId),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('CharactersService creation, campaign GM edit, and copies', () => {
  const gmUserId = '00000000-0000-4000-8000-000000000009';
  const charId = '00000000-0000-4000-8000-000000000004';

  it('persists optional narrative fields when creating a player character', async () => {
    const insertValues = jest.fn().mockReturnValue({
      returning: jest.fn().mockResolvedValue([
        {
          id: charId,
          ownerUserId: userId,
          campaignId: null,
          sourceCharacterId: null,
          kind: 'pc',
          status: 'draft',
          npcMode: null,
          rulesetVersion: 'op-rpg-1.3',
          name: 'Bianca',
          concept: 'Perita',
          gender: 'Feminino',
          age: 29,
          appearance: 'Cicatriz no punho',
          personality: 'Observadora',
          history: 'Trabalhou no porto',
          objective: 'Achar o irmão',
          playerNotes: 'Desconfia do vigia',
          origin: null,
          characterClass: null,
          path: null,
          nex: 5,
          agility: 1,
          strength: 1,
          intellect: 1,
          presence: 1,
          vigor: 1,
          maxHp: null,
          maxSan: null,
          maxEp: null,
          epLimit: null,
          defense: null,
          dodge: null,
          block: null,
          movement: null,
          carryCapacity: null,
          imageAssetId: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          deletedAt: null,
        },
      ]),
    });
    const db = {
      insert: jest.fn().mockReturnValue({ values: insertValues }),
      delete: jest.fn().mockReturnValue({
        where: jest.fn().mockResolvedValue(undefined),
      }),
    };
    const rulesService = {
      getCatalog: jest.fn().mockResolvedValue({
        nex: { min: 5, max: 99, step: 5 },
        origins: [],
        classes: [],
        skills: [],
        powers: [],
        rituals: [],
      }),
    };
    const service = new CharactersService(
      db as never,
      {} as never,
      rulesService as never,
      {} as never,
    );

    const created = await service.createPlayerCharacter(userId, {
      name: 'Bianca',
      concept: 'Perita',
      gender: 'Feminino',
      age: 29,
      appearance: 'Cicatriz no punho',
      personality: 'Observadora',
      history: 'Trabalhou no porto',
      objective: 'Achar o irmão',
      playerNotes: 'Desconfia do vigia',
      status: 'draft',
    });

    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        gender: 'Feminino',
        age: 29,
        appearance: 'Cicatriz no punho',
        personality: 'Observadora',
        history: 'Trabalhou no porto',
        objective: 'Achar o irmão',
        playerNotes: 'Desconfia do vigia',
      }),
    );
    expect(created.history).toBe('Trabalhou no porto');
    expect(created.permissions.isCampaignGm).toBe(false);
  });

  it('allows the campaign GM to start an edit draft on an active campaign PC', async () => {
    const campaignPc = {
      id: charId,
      ownerUserId: userId,
      campaignId,
      kind: 'pc',
      status: 'active',
      rulesetVersion: 'op-rpg-1.3',
      name: 'Bianca',
      concept: null,
      gender: null,
      age: null,
      appearance: null,
      personality: null,
      history: null,
      objective: null,
      playerNotes: null,
      origin: 'academico',
      characterClass: 'combatente',
      path: null,
      nex: 5,
      agility: 1,
      strength: 1,
      intellect: 1,
      presence: 1,
      vigor: 1,
      imageAssetId: '00000000-0000-4000-8000-000000000099',
      deletedAt: null,
    };
    const draftRow = {
      ...campaignPc,
      id: '00000000-0000-4000-8000-000000000010',
      characterId: charId,
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    let selectCount = 0;
    const db = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => {
            selectCount += 1;
            if (selectCount === 1) return Promise.resolve([campaignPc]);
            return Promise.resolve([draftRow]);
          }),
        })),
      })),
    };
    const campaignsService = {
      getCampaign: jest.fn().mockResolvedValue({
        ownerUserId: gmUserId,
        members: [{ userId: gmUserId, role: 'gm' }],
      }),
    };
    const rulesService = {
      getCatalog: jest.fn().mockResolvedValue({
        nex: { min: 5, max: 99, step: 5 },
        origins: [],
        classes: [],
        skills: [],
        powers: [],
        rituals: [],
      }),
    };
    const service = new CharactersService(
      db as never,
      campaignsService as never,
      rulesService as never,
      {} as never,
    );

    const draft = await service.beginEditDraft(gmUserId, charId);
    expect(draft.characterId).toBe(charId);
  });

  it('keeps an unchanged player portrait when a campaign GM saves an edit draft', async () => {
    const portraitAssetId = '00000000-0000-4000-8000-000000000099';
    const campaignPc = {
      id: charId,
      ownerUserId: userId,
      campaignId,
      kind: 'pc',
      status: 'active',
      rulesetVersion: 'op-rpg-1.3',
      name: 'Bianca',
      concept: null,
      gender: null,
      age: null,
      appearance: null,
      personality: null,
      history: null,
      objective: null,
      playerNotes: null,
      origin: 'academico',
      characterClass: 'combatente',
      path: null,
      nex: 5,
      agility: 1,
      strength: 1,
      intellect: 1,
      presence: 1,
      vigor: 1,
      imageAssetId: portraitAssetId,
      deletedAt: null,
    };
    const currentDraft = {
      ...campaignPc,
      id: '00000000-0000-4000-8000-000000000010',
      characterId: charId,
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    let selectCount = 0;
    const db = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => {
            selectCount += 1;
            if (selectCount === 1) return Promise.resolve([campaignPc]);
            if (selectCount === 2) return Promise.resolve([currentDraft]);
            return Promise.resolve([]);
          }),
        })),
      })),
      transaction: jest.fn((callback: (client: unknown) => Promise<unknown>) =>
        callback({
          update: jest.fn().mockReturnValue({
            set: jest.fn().mockReturnValue({
              where: jest.fn().mockReturnValue({
                returning: jest
                  .fn()
                  .mockResolvedValue([{ ...currentDraft, nex: 10 }]),
              }),
            }),
          }),
          delete: jest.fn().mockReturnValue({
            where: jest.fn().mockResolvedValue(undefined),
          }),
        }),
      ),
    };
    const campaignsService = {
      getCampaign: jest.fn().mockResolvedValue({
        ownerUserId: gmUserId,
        members: [{ userId: gmUserId, role: 'gm' }],
      }),
    };
    const rulesService = {
      getCatalog: jest.fn().mockResolvedValue({
        nex: { min: 5, max: 99, step: 5 },
        origins: [],
        classes: [],
        skills: [],
        powers: [],
        rituals: [],
      }),
    };
    const mediaService = {
      releaseImageIfUnreferenced: jest.fn(),
    };
    const service = new CharactersService(
      db as never,
      campaignsService as never,
      rulesService as never,
      mediaService as never,
    );

    const saved = await service.saveEditDraft(gmUserId, charId, {
      name: 'Bianca',
      nex: 10,
      imageAssetId: portraitAssetId,
    });
    expect(saved.nex).toBe(10);
    expect(mediaService.releaseImageIfUnreferenced).not.toHaveBeenCalled();
  });

  it('creates differentiated active copies with incremental (Cópia) names', async () => {
    const sourcePc = {
      id: charId,
      ownerUserId: userId,
      campaignId,
      campaignAttachedAt: '2026-01-01T00:00:00.000Z',
      sourceCharacterId: null,
      kind: 'pc',
      status: 'active',
      npcMode: null,
      rulesetVersion: 'op-rpg-1.3',
      name: 'Bianca',
      concept: 'Perita',
      gender: null,
      age: null,
      appearance: null,
      personality: null,
      history: null,
      objective: null,
      playerNotes: null,
      origin: 'academico',
      characterClass: 'combatente',
      path: null,
      nex: 15,
      agility: 2,
      strength: 2,
      intellect: 1,
      presence: 1,
      vigor: 2,
      maxHp: 30,
      maxSan: 20,
      maxEp: 6,
      epLimit: 3,
      defense: 12,
      dodge: 12,
      block: 0,
      movement: 9,
      carryCapacity: 10,
      imageAssetId: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
    };
    const insertValues = jest.fn().mockImplementation((values) => ({
      returning: jest.fn().mockResolvedValue([
        {
          ...sourcePc,
          ...values,
          id: '00000000-0000-4000-8000-000000000055',
        },
      ]),
    }));
    const tx = {
      select: jest
        .fn()
        .mockReturnValueOnce({
          from: jest.fn().mockReturnValue({
            where: jest
              .fn()
              .mockResolvedValue([
                { name: 'Bianca' },
                { name: 'Bianca (Cópia)' },
              ]),
          }),
        })
        .mockReturnValue({
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockResolvedValue([]),
          }),
        }),
      insert: jest.fn().mockReturnValue({ values: insertValues }),
    };
    const db = {
      select: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue([sourcePc]),
        }),
      }),
      transaction: jest.fn((callback: (client: unknown) => Promise<unknown>) =>
        callback(tx),
      ),
    };
    const service = new CharactersService(
      db as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const copy = await service.copyCharacter(userId, charId);

    expect(copy.name).toBe('Bianca (Cópia 2)');
    expect(copy.sourceCharacterId).toBe(charId);
    expect(copy.campaignId).toBeNull();
    expect(copy.campaignAttachedAt).toBeNull();
    expect(copy.status).toBe('active');
  });

  function createNpcDraftUpdateService() {
    const npcDraft = {
      id: charId,
      ownerUserId: userId,
      campaignId: null,
      campaignAttachedAt: null,
      statusChangedAt: '2026-01-01T00:00:00.000Z',
      archiveReason: null,
      sourceCharacterId: null,
      kind: 'npc',
      status: 'draft',
      npcMode: 'narrative',
      rulesetVersion: 'op-rpg-1.3',
      name: 'NPC Rascunho',
      concept: null,
      gender: null,
      age: null,
      appearance: null,
      personality: null,
      history: null,
      objective: null,
      playerNotes: null,
      origin: null,
      characterClass: null,
      path: null,
      nex: 5,
      agility: 1,
      strength: 1,
      intellect: 1,
      presence: 1,
      vigor: 1,
      maxHp: null,
      maxSan: null,
      maxEp: null,
      epLimit: null,
      defense: null,
      dodge: null,
      block: null,
      movement: null,
      carryCapacity: null,
      imageAssetId: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
    };
    const updateSet = jest.fn();
    const db = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn().mockResolvedValue([npcDraft]),
        })),
      })),
      update: jest.fn(() => ({
        set: jest.fn((values: Record<string, unknown>) => {
          updateSet(values);
          return {
            where: jest.fn(() => ({
              returning: jest
                .fn()
                .mockResolvedValue([{ ...npcDraft, ...values }]),
            })),
          };
        }),
      })),
      delete: jest.fn(() => ({
        where: jest.fn().mockResolvedValue(undefined),
      })),
    };
    const mediaService = { releaseImageIfUnreferenced: jest.fn() };
    return {
      service: new CharactersService(
        db as never,
        {} as never,
        {} as never,
        mediaService as never,
      ),
      db,
      updateSet,
      mediaService,
    };
  }

  it('normalizes empty imageAssetId to null through saveDraft and updateCharacter', async () => {
    const { service, updateSet, mediaService } = createNpcDraftUpdateService();

    await service.saveDraft(userId, charId, { imageAssetId: '   ' });
    expect(updateSet).toHaveBeenLastCalledWith(
      expect.objectContaining({ imageAssetId: null }),
    );

    await service.updateCharacter(userId, charId, {
      name: 'NPC Rascunho',
      imageAssetId: '',
    });
    expect(updateSet).toHaveBeenLastCalledWith(
      expect.objectContaining({ imageAssetId: null }),
    );
    expect(mediaService.releaseImageIfUnreferenced).not.toHaveBeenCalled();
  });

  it('rejects non-UUID imageAssetId with BadRequestException', async () => {
    const { service, db } = createNpcDraftUpdateService();

    await expect(
      service.saveDraft(userId, charId, { imageAssetId: 'not-a-uuid' }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.updateCharacter(userId, charId, {
        name: 'NPC Rascunho',
        imageAssetId: '  not-a-uuid  ',
      }),
    ).rejects.toThrow('Choose an image uploaded by this user');
    expect(db.update).not.toHaveBeenCalled();
  });

  it('rejects non-string imageAssetId with BadRequestException instead of TypeError', async () => {
    const { service, db } = createNpcDraftUpdateService();

    await expect(
      service.saveDraft(userId, charId, {
        imageAssetId: 123 as never,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.updateCharacter(userId, charId, {
        name: 'NPC Rascunho',
        imageAssetId: { invalid: true } as never,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.createDraft(userId, {
        name: 'Bianca',
        imageAssetId: ['not-an-image'] as never,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.update).not.toHaveBeenCalled();
  });

  it('validates and returns prestigePoints plus computed patent on create and update', async () => {
    const emptyCatalog = {
      nex: { min: 5, max: 99, step: 5 },
      origins: [],
      classes: [],
      skills: [],
      powers: [],
      rituals: [],
    };
    const rulesService = {
      getCatalog: jest.fn().mockResolvedValue(emptyCatalog),
    };
    const insertValues = jest.fn().mockImplementation((values) => ({
      returning: jest.fn().mockResolvedValue([
        {
          id: charId,
          ownerUserId: userId,
          campaignId: null,
          sourceCharacterId: null,
          kind: 'pc',
          npcMode: null,
          statusChangedAt: '2026-01-01T00:00:00.000Z',
          archiveReason: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          deletedAt: null,
          ...values,
        },
      ]),
    }));
    const createDb = {
      insert: jest.fn().mockReturnValue({ values: insertValues }),
    };
    const createService = new CharactersService(
      createDb as never,
      {} as never,
      rulesService as never,
      {} as never,
    );

    const created = await createService.createDraft(userId, {
      name: 'Bianca',
      prestigePoints: 50,
    });
    expect(createDb.insert).toHaveBeenCalled();
    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ prestigePoints: 50 }),
    );
    expect(created.prestigePoints).toBe(50);
    expect(created.patent).toMatchObject({
      slug: 'agente-especial',
      creditLimit: 'medium',
      limitsByCategory: { 1: 3, 2: 2, 3: 1, 4: 0 },
    });

    const defaultCreated = await createService.createDraft(userId, {
      name: 'Sem prestígio',
    });
    expect(defaultCreated.prestigePoints).toBe(0);
    expect(defaultCreated.patent.slug).toBe('recruta');

    for (const invalid of [-1, 10000, 1.5, '20', null]) {
      await expect(
        createService.createDraft(userId, {
          name: 'Inválida',
          prestigePoints: invalid as never,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

    const currentCharacter = {
      id: charId,
      ownerUserId: userId,
      campaignId: null,
      sourceCharacterId: null,
      kind: 'pc',
      status: 'draft',
      npcMode: null,
      rulesetVersion: 'op-rpg-1.3',
      name: 'Bianca',
      concept: null,
      gender: null,
      age: null,
      appearance: null,
      personality: null,
      history: null,
      objective: null,
      playerNotes: null,
      origin: 'magnata',
      characterClass: null,
      path: null,
      nex: 5,
      prestigePoints: 50,
      agility: 1,
      strength: 1,
      intellect: 1,
      presence: 1,
      vigor: 1,
      maxHp: null,
      maxSan: null,
      maxEp: null,
      epLimit: null,
      defense: null,
      dodge: null,
      block: null,
      movement: null,
      carryCapacity: null,
      imageAssetId: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
    };
    const updateSet = jest.fn().mockImplementation((values) => ({
      where: jest.fn().mockReturnValue({
        returning: jest
          .fn()
          .mockResolvedValue([{ ...currentCharacter, ...values }]),
      }),
    }));
    const updateDb = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn().mockResolvedValue([currentCharacter]),
        })),
      })),
      update: jest.fn().mockReturnValue({ set: updateSet }),
    };
    const updateService = new CharactersService(
      updateDb as never,
      {} as never,
      rulesService as never,
      {} as never,
    );

    const updated = await updateService.updateCharacter(userId, charId, {
      name: 'Bianca',
      prestigePoints: 100,
    });
    expect(updateSet).toHaveBeenCalledWith(
      expect.objectContaining({ prestigePoints: 100 }),
    );
    expect(updated.prestigePoints).toBe(100);
    expect(updated.patent).toMatchObject({
      slug: 'oficial-de-operacoes',
      creditLimit: 'unlimited',
    });

    await expect(
      updateService.updateCharacter(userId, charId, {
        name: 'Bianca',
        prestigePoints: 10000,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('masks and preserves playerNotes when a campaign GM opens or saves an edit draft', async () => {
    const campaignPc = {
      id: charId,
      ownerUserId: userId,
      campaignId,
      kind: 'pc',
      status: 'active',
      rulesetVersion: 'op-rpg-1.3',
      name: 'Bianca',
      concept: null,
      gender: null,
      age: null,
      appearance: null,
      personality: null,
      history: null,
      objective: null,
      playerNotes: 'Segredo do jogador',
      origin: 'academico',
      characterClass: 'combatente',
      path: null,
      nex: 5,
      agility: 1,
      strength: 1,
      intellect: 1,
      presence: 1,
      vigor: 1,
      imageAssetId: null,
      deletedAt: null,
    };
    const currentDraft = {
      ...campaignPc,
      id: '00000000-0000-4000-8000-000000000010',
      characterId: charId,
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    let beginSelectCount = 0;
    const beginDb = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => {
            beginSelectCount += 1;
            if (beginSelectCount === 1) return Promise.resolve([campaignPc]);
            if (beginSelectCount === 2) return Promise.resolve([currentDraft]);
            return Promise.resolve([]);
          }),
        })),
      })),
    };
    const campaignsService = {
      getCampaign: jest.fn().mockResolvedValue({
        ownerUserId: gmUserId,
        members: [{ userId: gmUserId, role: 'gm' }],
      }),
    };
    const rulesService = {
      getCatalog: jest.fn().mockResolvedValue({
        nex: { min: 5, max: 99, step: 5 },
        origins: [],
        classes: [],
        skills: [],
        powers: [],
        rituals: [],
      }),
    };
    const beginService = new CharactersService(
      beginDb as never,
      campaignsService as never,
      rulesService as never,
      {} as never,
    );
    const opened = await beginService.beginEditDraft(gmUserId, charId);
    expect(opened.playerNotes).toBeNull();

    let capturedDraftSet: Record<string, unknown> = {};
    let saveSelectCount = 0;
    const saveDb = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => {
            saveSelectCount += 1;
            if (saveSelectCount === 1) return Promise.resolve([campaignPc]);
            if (saveSelectCount === 2) return Promise.resolve([currentDraft]);
            return Promise.resolve([]);
          }),
        })),
      })),
      transaction: jest.fn((callback: (client: unknown) => Promise<unknown>) =>
        callback({
          update: jest.fn().mockReturnValue({
            set: jest.fn((value: Record<string, unknown>) => {
              capturedDraftSet = value;
              return {
                where: jest.fn().mockReturnValue({
                  returning: jest
                    .fn()
                    .mockResolvedValue([{ ...currentDraft, ...value }]),
                }),
              };
            }),
          }),
          delete: jest.fn().mockReturnValue({
            where: jest.fn().mockResolvedValue(undefined),
          }),
        }),
      ),
    };
    const saveService = new CharactersService(
      saveDb as never,
      campaignsService as never,
      rulesService as never,
      {} as never,
    );
    const saved = await saveService.saveEditDraft(gmUserId, charId, {
      name: 'Bianca',
      nex: 10,
      playerNotes: 'Alterado pelo GM',
    });

    expect(capturedDraftSet.playerNotes).toBe('Segredo do jogador');
    expect(saved.playerNotes).toBeNull();
  });

  it('rejects invalid non-integer or negative age on character creation', async () => {
    const service = new CharactersService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.createPlayerCharacter(userId, { name: 'Bianca', age: 29.5 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.createPlayerCharacter(userId, { name: 'Bianca', age: -1 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows the campaign GM to update an active player PC play state and emits realtime update', async () => {
    const campaignPc = {
      id: charId,
      ownerUserId: userId,
      campaignId,
      kind: 'pc',
      status: 'active',
      rulesetVersion: 'op-rpg-1.3',
      name: 'Tobias',
      characterClass: 'combatente',
      nex: 5,
      agility: 1,
      strength: 2,
      intellect: 1,
      presence: 2,
      vigor: 2,
      maxHp: 22,
      maxSan: 14,
      maxEp: 4,
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
    };
    const db = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => Promise.resolve([campaignPc])),
        })),
      })),
      insert: jest.fn().mockReturnValue({
        values: jest.fn().mockReturnValue({
          onConflictDoUpdate: jest.fn().mockResolvedValue(undefined),
        }),
      }),
      transaction: jest.fn(),
    };
    db.transaction.mockImplementation((callback: (tx: typeof db) => unknown) =>
      callback(db),
    );
    const campaignsService = {
      getCampaign: jest.fn().mockResolvedValue({
        ownerUserId: gmUserId,
        members: [{ userId: gmUserId, role: 'gm' }],
      }),
    };
    const rulesService = {
      getCatalog: jest.fn().mockResolvedValue({
        nex: { min: 5, max: 99, step: 5 },
        origins: [],
        classes: [
          {
            slug: 'combatente',
            name: 'Combatente',
            baseHp: 20,
            hpPerNex: 4,
            baseSan: 12,
            sanPerNex: 3,
            baseEp: 2,
            epPerNex: 2,
            trainedSkills: 1,
            grantedSkills: [],
            skillChoices: [],
            paths: [],
          },
        ],
        skills: [],
        powers: [],
        rituals: [],
      }),
    };
    const realtime = {
      emitCampaignStateUpdated: jest.fn(),
    };
    const service = new CharactersService(
      db as never,
      campaignsService as never,
      rulesService as never,
      {} as never,
      undefined,
      realtime as never,
    );

    const updated = await service.updateCampaignState(gmUserId, charId, {
      currentHp: 12,
    });
    expect(updated.maxHp).toBe(22);
    expect(realtime.emitCampaignStateUpdated).toHaveBeenCalledTimes(1);
  });

  it('rejects play-state edits from another non-GM campaign player', async () => {
    const otherPlayerId = '00000000-0000-4000-8000-000000000077';
    const campaignPc = {
      id: charId,
      ownerUserId: userId,
      campaignId,
      kind: 'pc',
      status: 'active',
      deletedAt: null,
    };
    let selectCount = 0;
    const db = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => {
            selectCount += 1;
            if (selectCount === 1) return Promise.resolve([campaignPc]);
            return Promise.resolve([{ userId: otherPlayerId }]);
          }),
        })),
      })),
    };
    const campaignsService = {
      getCampaign: jest.fn().mockResolvedValue({
        ownerUserId: gmUserId,
        members: [
          { userId, role: 'player' },
          { userId: otherPlayerId, role: 'player' },
        ],
      }),
    };
    const service = new CharactersService(
      db as never,
      campaignsService as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.updateCampaignState(otherPlayerId, charId, { currentHp: 5 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  function createPlayStateHarness(campaignOwnerUserId: string) {
    const campaignPc = {
      id: charId,
      ownerUserId: userId,
      campaignId,
      kind: 'pc',
      status: 'active',
      rulesetVersion: 'op-rpg-1.3',
      name: 'Tobias',
      characterClass: 'combatente',
      nex: 5,
      agility: 1,
      strength: 2,
      intellect: 1,
      presence: 2,
      vigor: 2,
      maxHp: 22,
      maxSan: 14,
      maxEp: 4,
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
    };
    const storedState: Record<string, unknown> = {
      characterId: charId,
      currentHp: 22,
      currentSan: 14,
      currentEp: 4,
      conditions: '',
      temporaryEffects: '',
      gmNotes: 'Segredo antigo',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    let selectCount = 0;
    const db = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => {
            selectCount += 1;
            const slot = selectCount % 3;
            if (slot === 1) return Promise.resolve([campaignPc]);
            if (slot === 2) return Promise.resolve([{ ...storedState }]);
            return Promise.resolve([]);
          }),
        })),
      })),
      insert: jest.fn(() => ({
        values: jest.fn((value: Record<string, unknown>) => ({
          onConflictDoUpdate: jest.fn(
            (config: { set: Record<string, unknown> }) => {
              Object.assign(storedState, value, config.set);
              return Promise.resolve(undefined);
            },
          ),
        })),
      })),
      transaction: jest.fn(),
    };
    db.transaction.mockImplementation((callback: (tx: typeof db) => unknown) =>
      callback(db),
    );
    const campaignsService = {
      getCampaign: jest.fn().mockResolvedValue({
        ownerUserId: campaignOwnerUserId,
        members: [
          { userId: campaignOwnerUserId, role: 'gm' },
          { userId, role: 'player' },
        ],
      }),
    };
    const rulesService = {
      getCatalog: jest.fn().mockResolvedValue({
        nex: { min: 5, max: 99, step: 5 },
        origins: [],
        classes: [
          {
            slug: 'combatente',
            name: 'Combatente',
            baseHp: 20,
            hpPerNex: 4,
            baseSan: 12,
            sanPerNex: 3,
            baseEp: 2,
            epPerNex: 2,
            trainedSkills: 1,
            grantedSkills: [],
            skillChoices: [],
            paths: [],
          },
        ],
        skills: [],
        powers: [],
        rituals: [],
      }),
    };
    const realtime = {
      emitCampaignStateUpdated: jest.fn(),
    };
    const service = new CharactersService(
      db as never,
      campaignsService as never,
      rulesService as never,
      {} as never,
      undefined,
      realtime as never,
    );
    return { service, storedState, realtime };
  }

  it('lets the campaign GM edit and clear private gmNotes', async () => {
    const { service, storedState, realtime } = createPlayStateHarness(gmUserId);

    const updated = await service.updateCampaignState(gmUserId, charId, {
      gmNotes: 'Novo segredo',
    });
    expect(updated.gmNotes).toBe('Novo segredo');
    expect(storedState.gmNotes).toBe('Novo segredo');
    expect(realtime.emitCampaignStateUpdated).toHaveBeenCalledTimes(1);

    const cleared = await service.updateCampaignState(gmUserId, charId, {
      gmNotes: '',
    });
    expect(cleared.gmNotes).toBeNull();
    expect(storedState.gmNotes).toBeNull();
    expect(realtime.emitCampaignStateUpdated).toHaveBeenCalledTimes(2);
  });

  it('forbids a non-GM PC owner from editing private gmNotes', async () => {
    const { service, storedState, realtime } = createPlayStateHarness(gmUserId);

    await expect(
      service.updateCampaignState(userId, charId, {
        gmNotes: 'Tentativa do jogador',
      }),
    ).rejects.toMatchObject({
      status: 403,
      message: 'Only the campaign GM can edit private notes',
    });
    expect(storedState.gmNotes).toBe('Segredo antigo');
    expect(realtime.emitCampaignStateUpdated).not.toHaveBeenCalled();
  });
});
