import { validateEnvironment } from './environment';

describe('validateEnvironment', () => {
  it('applies defaults and derives the post-login redirect URL', () => {
    const environment = validateEnvironment({
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/loreforge',
      REDIS_URL: 'redis://localhost:6379',
      R2_ENDPOINT: 'https://test-account.r2.cloudflarestorage.com',
      R2_BUCKET: 'loreforge-development',
      R2_ACCESS_KEY_ID: 'test-access-key',
      R2_SECRET_ACCESS_KEY: 'test-secret-key',
    });

    expect(environment.NODE_ENV).toBe('development');
    expect(environment.PORT).toBe(3000);
    expect(environment.API_BASE_URL).toBe('http://localhost:3000');
    expect(environment.FRONTEND_BASE_URL).toBe('http://localhost:3001');
    expect(environment.POST_LOGIN_REDIRECT_URL).toBe('http://localhost:3001');
    expect(environment.R2_REGION).toBe('auto');
  });

  it('requires Google OAuth credentials and a strong JWT secret in production', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/loreforge',
        REDIS_URL: 'redis://localhost:6379',
        R2_ENDPOINT: 'https://account.r2.cloudflarestorage.com',
        R2_BUCKET: 'loreforge',
        R2_ACCESS_KEY_ID: 'r2-access-key',
        R2_SECRET_ACCESS_KEY: 'r2-secret-key',
        JWT_SECRET: 'short-secret',
      }),
    ).toThrow(
      /GOOGLE_CLIENT_ID is required in production|GOOGLE_CLIENT_SECRET is required in production|JWT_SECRET must be set to a non-default value/,
    );
  });
});
