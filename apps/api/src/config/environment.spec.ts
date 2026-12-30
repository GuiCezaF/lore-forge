import { parseAllowedUserEmails, validateEnvironment } from './environment';

describe('validateEnvironment', () => {
  it('applies development defaults when NODE_ENV is explicitly development', () => {
    const environment = validateEnvironment({
      NODE_ENV: 'development',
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
    expect(environment.CACHE_LIST_TTL_SECONDS).toBe(300);
    expect(environment.CACHE_RULESET_TTL_SECONDS).toBe(900);
    expect(environment.REDIS_KEY_PREFIX).toBeUndefined();
  });

  it('validates optional Redis key prefix and cache TTL bounds', () => {
    const baseEnvironment = {
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/loreforge',
      REDIS_URL: 'rediss://default:token@example.upstash.io:6379',
      R2_ENDPOINT: 'https://test-account.r2.cloudflarestorage.com',
      R2_BUCKET: 'loreforge-development',
      R2_ACCESS_KEY_ID: 'test-access-key',
      R2_SECRET_ACCESS_KEY: 'test-secret-key',
    };

    const valid = validateEnvironment({
      ...baseEnvironment,
      REDIS_KEY_PREFIX: 'lf:staging',
      CACHE_LIST_TTL_SECONDS: '180',
      CACHE_RULESET_TTL_SECONDS: '1200',
    });
    expect(valid.REDIS_KEY_PREFIX).toBe('lf:staging');
    expect(valid.CACHE_LIST_TTL_SECONDS).toBe(180);
    expect(valid.CACHE_RULESET_TTL_SECONDS).toBe(1200);

    expect(() =>
      validateEnvironment({
        ...baseEnvironment,
        REDIS_KEY_PREFIX: 'bad prefix!*',
      }),
    ).toThrow(/REDIS_KEY_PREFIX/);
    expect(() =>
      validateEnvironment({
        ...baseEnvironment,
        CACHE_LIST_TTL_SECONDS: '5',
      }),
    ).toThrow(/CACHE_LIST_TTL_SECONDS/);
    expect(() =>
      validateEnvironment({
        ...baseEnvironment,
        CACHE_RULESET_TTL_SECONDS: '10',
      }),
    ).toThrow(/CACHE_RULESET_TTL_SECONDS/);
  });

  it('defaults omitted NODE_ENV to production and rejects insecure defaults', () => {
    const baseEnvironment = {
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/loreforge',
      REDIS_URL: 'redis://localhost:6379',
      R2_ENDPOINT: 'https://test-account.r2.cloudflarestorage.com',
      R2_BUCKET: 'loreforge-development',
      R2_ACCESS_KEY_ID: 'test-access-key',
      R2_SECRET_ACCESS_KEY: 'test-secret-key',
    };

    expect(() => validateEnvironment(baseEnvironment)).toThrow(
      /JWT_SECRET must be set to a non-default value/,
    );
    expect(() => validateEnvironment(baseEnvironment)).toThrow(
      /GOOGLE_CLIENT_ID is required in production/,
    );

    const environment = validateEnvironment({
      ...baseEnvironment,
      JWT_SECRET: 'production-test-secret-with-32-characters',
      GOOGLE_CLIENT_ID: 'google-client-id',
      GOOGLE_CLIENT_SECRET: 'google-client-secret',
    });
    expect(environment.NODE_ENV).toBe('production');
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

  it('parses ALLOWED_USER_EMAILS into a normalized lowercase set', () => {
    expect(parseAllowedUserEmails(undefined).size).toBe(0);
    expect(parseAllowedUserEmails(' ,  ').size).toBe(0);
    expect(
      Array.from(
        parseAllowedUserEmails(
          'Alice@Example.com,  bob@example.com , ALICE@example.com ',
        ),
      ),
    ).toEqual(['alice@example.com', 'bob@example.com']);
  });
});
