const testEnvironment: Record<string, string> = {
  NODE_ENV: 'test',
  GOOGLE_CLIENT_ID: 'test-google-client-id',
  GOOGLE_CLIENT_SECRET: 'test-google-client-secret',
  GOOGLE_OAUTH_REDIRECT_URI: 'http://localhost:3000/auth/google/callback',
  JWT_SECRET: 'test-jwt-secret-that-is-long-enough-for-deterministic-tests',
  DATABASE_URL:
    'postgresql://loreforge:loreforge@localhost:5432/loreforge_test',
  REDIS_URL: 'redis://localhost:6379',
  R2_ENDPOINT: 'https://test-account.r2.cloudflarestorage.com',
  R2_BUCKET: 'loreforge-test',
  R2_ACCESS_KEY_ID: 'test-access-key',
  R2_SECRET_ACCESS_KEY: 'test-secret-key',
  R2_REGION: 'auto',
};

for (const [key, value] of Object.entries(testEnvironment)) {
  if (!process.env[key]?.trim()) process.env[key] = value;
}
