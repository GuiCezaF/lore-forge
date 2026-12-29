import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { normalizeCampaignStatePatch } from './normalize-campaign-state-patch';
import { parseCampaignStatePatch } from './parse-campaign-state-patch';

describe('campaign play-state patches', () => {
  it('clamps resource values to their applicable maximums', () => {
    const patch = parseCampaignStatePatch(
      { currentHp: 99, currentSan: -4, currentEp: 3 },
      ['currentHp', 'currentSan', 'currentEp'],
    );

    expect(
      normalizeCampaignStatePatch(patch, {
        currentHp: 20,
        currentSan: 10,
        currentEp: 5,
      }),
    ).toEqual({ currentHp: 20, currentSan: 0, currentEp: 3 });
  });

  it('rejects non-integer, unknown, and inapplicable state fields', () => {
    expect(() =>
      parseCampaignStatePatch({ currentHp: 1.5 }, [
        'currentHp',
        'currentSan',
        'currentEp',
      ]),
    ).toThrow(BadRequestException);
    expect(() =>
      parseCampaignStatePatch(
        { gmNotes: 'private' },
        ['currentHp'],
        true,
        false,
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      parseCampaignStatePatch({ currentSan: 1 }, ['currentHp']),
    ).toThrow(BadRequestException);
  });

  it('allows the GM to set or clear gmNotes within the size limit', () => {
    expect(
      parseCampaignStatePatch(
        { gmNotes: 'Segredo' },
        ['currentHp'],
        true,
        true,
      ),
    ).toEqual({ gmNotes: 'Segredo' });
    expect(
      parseCampaignStatePatch({ gmNotes: null }, ['currentHp'], true, true),
    ).toEqual({ gmNotes: null });
    expect(
      normalizeCampaignStatePatch(
        { gmNotes: '' },
        {
          currentHp: 20,
          currentSan: 10,
          currentEp: 5,
        },
      ),
    ).toEqual({ gmNotes: null });
  });

  it('rejects invalid gmNotes values from the GM', () => {
    expect(() =>
      parseCampaignStatePatch({ gmNotes: 42 }, ['currentHp'], true, true),
    ).toThrow(BadRequestException);
    expect(() =>
      parseCampaignStatePatch(
        { gmNotes: 'x'.repeat(4001) },
        ['currentHp'],
        true,
        true,
      ),
    ).toThrow(BadRequestException);
  });

  it('restricts prestigePoints to the GM with integer bounds 0..9999', () => {
    const gmPatch = parseCampaignStatePatch(
      { prestigePoints: 125 },
      ['currentHp'],
      true,
      true,
      true,
    );
    expect(gmPatch).toEqual({ prestigePoints: 125 });
    expect(
      normalizeCampaignStatePatch(gmPatch, {
        currentHp: 20,
        currentSan: 10,
        currentEp: 5,
      }),
    ).toEqual({ prestigePoints: 125 });
    expect(
      parseCampaignStatePatch(
        { prestigePoints: 0 },
        ['currentHp'],
        true,
        true,
        true,
      ),
    ).toEqual({ prestigePoints: 0 });
    expect(
      parseCampaignStatePatch(
        { prestigePoints: 9999 },
        ['currentHp'],
        true,
        true,
        true,
      ),
    ).toEqual({ prestigePoints: 9999 });

    expect(() =>
      parseCampaignStatePatch(
        { prestigePoints: 10 },
        ['currentHp'],
        true,
        true,
        false,
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      parseCampaignStatePatch(
        { prestigePoints: 10 },
        ['currentHp'],
        true,
        false,
      ),
    ).toThrow(ForbiddenException);

    for (const invalid of [-1, 10000, 1.5, '10', null]) {
      expect(() =>
        parseCampaignStatePatch(
          { prestigePoints: invalid },
          ['currentHp'],
          true,
          true,
          true,
        ),
      ).toThrow(BadRequestException);
    }
  });
});
