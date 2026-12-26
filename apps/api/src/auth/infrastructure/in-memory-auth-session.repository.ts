import type { AuthSessionRecord } from '../auth-session.types';
import type { IAuthSessionRepository } from '../auth-session.repository.interface';

export class InMemoryAuthSessionRepository implements IAuthSessionRepository {
  private readonly sessions = new Map<string, AuthSessionRecord>();

  create(session: AuthSessionRecord): Promise<void> {
    this.sessions.set(session.refreshTokenHash, session);
    return Promise.resolve();
  }

  findByRefreshTokenHash(
    refreshTokenHash: string,
  ): Promise<AuthSessionRecord | null> {
    return Promise.resolve(this.sessions.get(refreshTokenHash) ?? null);
  }

  revokeByRefreshTokenHash(
    refreshTokenHash: string,
    revokedAt: string,
  ): Promise<boolean> {
    const session = this.sessions.get(refreshTokenHash);
    if (!session || session.revokedAt) {
      return Promise.resolve(false);
    }
    this.sessions.set(refreshTokenHash, {
      ...session,
      revokedAt,
    });
    return Promise.resolve(true);
  }

  revokeByUserId(userId: string, revokedAt: string): Promise<void> {
    for (const [hash, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        this.sessions.set(hash, {
          ...session,
          revokedAt,
        });
      }
    }
    return Promise.resolve();
  }
}
