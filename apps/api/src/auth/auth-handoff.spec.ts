import { loadEnvironment } from '../config/environment';
import { buildHandoffToken, verifyHandoffToken } from './auth-handoff';

const baseEnv = {
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/loreforge',
  REDIS_URL: 'redis://localhost:6379',
  R2_ENDPOINT: 'https://test-account.r2.cloudflarestorage.com',
  R2_BUCKET: 'loreforge-test',
  R2_ACCESS_KEY_ID: 'test-access-key',
  R2_SECRET_ACCESS_KEY: 'test-secret-key',
};

function loadTestEnvironment(
  overrides: Record<string, string | undefined>,
): void {
  for (const [key, value] of Object.entries({ ...baseEnv, ...overrides })) {
    if (value === undefined) {
      delete process.env[key];
      continue;
    }
    process.env[key] = value;
  }

  loadEnvironment({
    reload: true,
    envFilePath: '/dev/null',
  });
}

describe('auth-handoff', () => {
  const originalEnv = process.env;
  const secret = 'production-test-secret-with-32-characters';

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('creates and verifies a handoff token with session tokens', () => {
    loadTestEnvironment({
      NODE_ENV: 'production',
      JWT_SECRET: secret,
      GOOGLE_CLIENT_ID: 'google-client-id',
      GOOGLE_CLIENT_SECRET: 'google-client-secret',
      API_BASE_URL: 'https://lore-forge.onrender.com',
      FRONTEND_BASE_URL: 'https://lore-forge-web.vercel.app',
    });

    const session = {
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    };

    const handoffToken = buildHandoffToken(session, secret);
    const claims = verifyHandoffToken(handoffToken, secret);

    expect(claims.accessToken).toBe(session.accessToken);
    expect(claims.refreshToken).toBe(session.refreshToken);
    expect(claims.jti).toBeTruthy();
  });
});
