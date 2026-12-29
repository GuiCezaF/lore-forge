import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as environmentModule from '../config/environment';
import * as oauthGoogleModule from './oauth-google';
import { signOAuthState } from './oauth-state';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { buildAccessToken, hashToken } from './jwt';
import {
  ACCESS_TOKEN_COOKIE,
  OAUTH_STATE_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from './auth.constants';
import { InMemoryUserRepository } from '../modules/users/infrastructure/repositories/in-memory-user.repository';
import { InMemoryAuthSessionRepository } from './infrastructure/in-memory-auth-session.repository';

describe('AuthService', () => {
  let service: AuthService;
  let usersService: UsersService;
  let userRepo: InMemoryUserRepository;
  let sessionRepo: InMemoryAuthSessionRepository;

  const googleProfile = {
    sub: 'google-subject-auth',
    email: 'auth@loreforge.test',
    name: 'Auth Player',
  };

  beforeEach(() => {
    process.env.JWT_SECRET = 'auth-service-test-secret';
    process.env.GOOGLE_CLIENT_ID = 'google-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'google-client-secret';

    userRepo = new InMemoryUserRepository();
    sessionRepo = new InMemoryAuthSessionRepository();
    usersService = new UsersService(userRepo);
    service = new AuthService(usersService, sessionRepo);
  });

  describe('createSession', () => {
    it('returns access and refresh tokens for a user', async () => {
      const user = await usersService.upsertGoogleUser(googleProfile);
      const session = await service.createSession(user);

      expect(session.user.id).toBe(user.id);
      expect(session.accessToken).toEqual(expect.any(String));
      expect(session.refreshToken).toEqual(expect.any(String));
    });

    it('persists refresh token in auth sessions table', async () => {
      const user = await usersService.upsertGoogleUser(googleProfile);
      const session = await service.createSession(user);

      const stored = await sessionRepo.findByRefreshTokenHash(
        hashToken(session.refreshToken, service.getJwtSecret()),
      );

      expect(stored).toMatchObject({
        userId: user.id,
        revokedAt: null,
      });
    });
  });

  describe('verifyAccessToken', () => {
    it('returns user for a valid access token', async () => {
      const user = await usersService.upsertGoogleUser(googleProfile);
      const session = await service.createSession(user);

      const verified = await service.verifyAccessToken(session.accessToken);

      expect(verified.id).toBe(user.id);
      expect(verified.email).toBe(user.email);
    });

    it('rejects token after the account is deleted', async () => {
      const user = await usersService.upsertGoogleUser(googleProfile);
      const session = await service.createSession(user);
      await usersService.deleteAccount(user.id);

      await expect(
        service.verifyAccessToken(session.accessToken),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects malformed token with a generic message', async () => {
      await expect(service.verifyAccessToken('invalid-token')).rejects.toThrow(
        new UnauthorizedException('Invalid access token'),
      );
    });

    it('rejects a refresh token used as an access token', async () => {
      const user = await usersService.upsertGoogleUser(googleProfile);
      const session = await service.createSession(user);

      await expect(
        service.verifyAccessToken(session.refreshToken),
      ).rejects.toThrow(new UnauthorizedException('Invalid access token'));
    });
  });

  describe('refreshFromCookies', () => {
    it('rotates session from refresh cookie', async () => {
      const user = await usersService.upsertGoogleUser(googleProfile);
      const session = await service.createSession(user);
      const cookieHeader = `${REFRESH_TOKEN_COOKIE}=${session.refreshToken}`;

      const refreshed = await service.refreshFromCookies(cookieHeader);

      expect(refreshed.user.id).toBe(user.id);
      expect(refreshed.refreshToken).not.toBe(session.refreshToken);
      expect((await service.verifyAccessToken(refreshed.accessToken)).id).toBe(
        user.id,
      );
    });

    it('rejects missing refresh cookie', async () => {
      await expect(service.refreshFromCookies(undefined)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rejects a lost refresh rotation race', async () => {
      const user = await usersService.upsertGoogleUser(googleProfile);
      const session = await service.createSession(user);
      const revokeSpy = jest
        .spyOn(sessionRepo, 'revokeByRefreshTokenHash')
        .mockResolvedValueOnce(false);

      await expect(
        service.refreshFromCookies(
          `${REFRESH_TOKEN_COOKIE}=${session.refreshToken}`,
        ),
      ).rejects.toThrow(new UnauthorizedException('Refresh token revoked'));
      expect(revokeSpy).toHaveBeenCalledTimes(1);
    });

    it('rejects an access token used as a refresh cookie', async () => {
      const user = await usersService.upsertGoogleUser(googleProfile);
      const session = await service.createSession(user);

      await expect(
        service.refreshFromCookies(
          `${REFRESH_TOKEN_COOKIE}=${session.accessToken}`,
        ),
      ).rejects.toThrow(new UnauthorizedException('Invalid refresh token'));
    });
  });

  describe('logoutFromCookies', () => {
    it('revokes the session and access token for a valid cookie', async () => {
      const user = await usersService.upsertGoogleUser(googleProfile);
      const session = await service.createSession(user);
      const cookieHeader = `${REFRESH_TOKEN_COOKIE}=${session.refreshToken}`;

      await service.logoutFromCookies(cookieHeader);

      const tokenRecord = await sessionRepo.findByRefreshTokenHash(
        hashToken(session.refreshToken, service.getJwtSecret()),
      );
      expect(tokenRecord?.revokedAt).toEqual(expect.any(String));
      await expect(
        service.verifyAccessToken(session.accessToken),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('ignores invalid refresh cookie silently', async () => {
      await expect(
        service.logoutFromCookies(`${REFRESH_TOKEN_COOKIE}=invalid-token`),
      ).resolves.toBeUndefined();
    });
  });

  describe('attachAuthCookies / clearAuthCookies', () => {
    it('sets and clears auth cookies on response', async () => {
      const user = await usersService.upsertGoogleUser(googleProfile);
      const session = await service.createSession(user);
      const cookies = new Map<string, string>();
      const cleared = new Map<string, unknown>();

      const res = {
        cookie: (name: string, value: string) => {
          cookies.set(name, value);
        },
        clearCookie: (name: string, options?: unknown) => {
          cleared.set(name, options);
          cookies.delete(name);
        },
      };

      service.attachAuthCookies(res as never, session);
      expect(cookies.get(ACCESS_TOKEN_COOKIE)).toBe(session.accessToken);
      expect(cookies.get(REFRESH_TOKEN_COOKIE)).toBe(session.refreshToken);
      expect(cleared.get(OAUTH_STATE_COOKIE)).toEqual(
        expect.objectContaining({ path: '/' }),
      );
      expect(cleared.get(OAUTH_STATE_COOKIE)).toHaveProperty('domain');

      service.clearAuthCookies(res as never);
      expect(cleared.has(ACCESS_TOKEN_COOKIE)).toBe(true);
      expect(cleared.has(REFRESH_TOKEN_COOKIE)).toBe(true);
    });
  });

  describe('buildGoogleLogin', () => {
    it('builds Google authorization URL and state cookie', () => {
      const result = service.buildGoogleLogin();

      expect(result.authorizationUrl).toContain('accounts.google.com');
      expect(result.oauthStateCookie).toEqual(expect.any(String));
    });
  });

  describe('redeemHandoffToken / handleGoogleCallback', () => {
    it('rejects invalid handoff token with a generic message', async () => {
      await expect(service.redeemHandoffToken('bad')).rejects.toThrow(
        new UnauthorizedException('Invalid handoff token'),
      );
    });

    it('redirects with an opaque handoff code and consumes it once', async () => {
      const user = await usersService.upsertGoogleUser(googleProfile);
      const session = await service.createSession(user);

      const redirectUrl = new URL(service.buildHandoffRedirectUrl(session));
      const code = redirectUrl.searchParams.get('handoff');
      expect(code).toBeTruthy();
      expect(code).not.toContain(session.accessToken);
      expect(code).not.toContain(session.refreshToken);
      expect(code).not.toContain('.');

      const redeemed = await service.redeemHandoffToken(code ?? '');
      expect(redeemed.user.id).toBe(user.id);
      expect(redeemed.accessToken).toBe(session.accessToken);
      expect(redeemed.refreshToken).toBe(session.refreshToken);
      await expect(service.redeemHandoffToken(code ?? '')).rejects.toThrow(
        new UnauthorizedException('Invalid handoff token'),
      );
    });

    it('rejects invalid OAuth state cookie with a generic message', async () => {
      await expect(
        service.handleGoogleCallback({
          code: 'code-1',
          state: 'state-1',
          stateCookie: `${OAUTH_STATE_COOKIE}=invalid-state`,
        }),
      ).rejects.toThrow(new UnauthorizedException('Invalid OAuth state'));
    });

    it('enforces ALLOWED_USER_EMAILS allowlist case-insensitively before creating user', async () => {
      const baseEnv = environmentModule.getEnvironment();
      const envSpy = jest
        .spyOn(environmentModule, 'getEnvironment')
        .mockReturnValue({
          ...baseEnv,
          ALLOWED_USER_EMAILS: 'Allowed@Example.com, gm@example.com',
        });
      const stateCookie = signOAuthState(
        {
          state: 'ok-state',
          codeVerifier: 'verifier-123',
          createdAt: new Date().toISOString(),
        },
        process.env.JWT_SECRET ?? 'auth-service-test-secret',
      );
      const exchangeSpy = jest
        .spyOn(oauthGoogleModule, 'exchangeGoogleCodeForProfile')
        .mockResolvedValueOnce({
          profile: {
            sub: 'google-blocked',
            email: 'intruder@example.com',
            name: 'Intruder',
          },
          tokens: {},
        } as never)
        .mockResolvedValueOnce({
          profile: {
            sub: 'google-allowed',
            email: 'allowed@example.com',
            name: 'Allowed Player',
          },
          tokens: {},
        } as never);
      const upsertSpy = jest.spyOn(usersService, 'upsertGoogleUser');

      try {
        expect(service.isEmailAllowed('ALLOWED@example.com')).toBe(true);
        expect(service.isEmailAllowed('intruder@example.com')).toBe(false);
        expect(service.getAuthErrorRedirectUrl('forbidden')).toContain(
          '/?auth=forbidden',
        );

        await expect(
          service.handleGoogleCallback({
            code: 'code-blocked',
            state: 'ok-state',
            stateCookie: `${OAUTH_STATE_COOKIE}=${stateCookie}`,
          }),
        ).rejects.toThrow(ForbiddenException);
        expect(upsertSpy).not.toHaveBeenCalled();

        const allowedSession = await service.handleGoogleCallback({
          code: 'code-allowed',
          state: 'ok-state',
          stateCookie: `${OAUTH_STATE_COOKIE}=${stateCookie}`,
        });
        expect(allowedSession.user.email).toBe('allowed@example.com');
        expect(upsertSpy).toHaveBeenCalledTimes(1);
      } finally {
        envSpy.mockRestore();
        exchangeSpy.mockRestore();
        upsertSpy.mockRestore();
      }
    });

    it('allows any email when ALLOWED_USER_EMAILS is unset or empty', () => {
      const baseEnv = environmentModule.getEnvironment();
      const envSpy = jest
        .spyOn(environmentModule, 'getEnvironment')
        .mockReturnValue({
          ...baseEnv,
          ALLOWED_USER_EMAILS: '   ',
        });

      try {
        expect(service.isEmailAllowed('anyone@example.com')).toBe(true);
      } finally {
        envSpy.mockRestore();
      }
    });
  });

  describe('verifyAccessToken with manually built token', () => {
    it('rejects token for unknown user', async () => {
      const token = buildAccessToken(
        {
          sub: 'missing-user',
          email: 'ghost@loreforge.test',
          name: 'Ghost',
          role: 'user',
          plan: 'free',
          tokenVersion: 0,
        },
        service.getJwtSecret(),
        3600,
      );

      await expect(service.verifyAccessToken(token)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
