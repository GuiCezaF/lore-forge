import {
  buildHandoffToken,
  consumeHandoffToken,
  HANDOFF_TOKEN_LIFETIME_SECONDS,
} from './auth-handoff';

describe('auth-handoff', () => {
  const session = {
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
  };

  it('stores an opaque single-use code that does not expose session tokens', () => {
    const code = buildHandoffToken(session);

    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(code).not.toContain(session.accessToken);
    expect(code).not.toContain(session.refreshToken);
    expect(code.split('.')).toHaveLength(1);

    const redeemed = consumeHandoffToken(code);
    expect(redeemed).toEqual(session);
    expect(consumeHandoffToken(code)).toBeNull();
  });

  it('rejects unknown handoff codes', () => {
    expect(consumeHandoffToken('unknown-code')).toBeNull();
    expect(consumeHandoffToken('')).toBeNull();
  });

  it('rejects expired handoff codes even on first redemption', () => {
    const now = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(now);
    try {
      const code = buildHandoffToken(session);
      clock.mockReturnValue(now + HANDOFF_TOKEN_LIFETIME_SECONDS * 1000 + 1);
      expect(consumeHandoffToken(code)).toBeNull();
    } finally {
      clock.mockRestore();
    }
  });

  it('bounds the handoff store and evicts the oldest entry', () => {
    const firstCode = buildHandoffToken(session);
    for (let index = 0; index < 1000; index += 1) {
      buildHandoffToken(session);
    }

    expect(consumeHandoffToken(firstCode)).toBeNull();
    const latestCode = buildHandoffToken(session);
    expect(consumeHandoffToken(latestCode)).toEqual(session);
  });
});
