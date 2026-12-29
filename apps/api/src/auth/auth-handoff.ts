import { createHash, randomBytes } from 'node:crypto';

export const HANDOFF_TOKEN_LIFETIME_SECONDS = 180;
const MAX_HANDOFF_ENTRIES = 1000;
const HANDOFF_CLEANUP_INTERVAL_MS = 30_000;

export interface HandoffSession {
  accessToken: string;
  refreshToken: string;
}

interface StoredHandoffEntry {
  session: HandoffSession;
  expiresAt: number;
}

const handoffEntries = new Map<string, StoredHandoffEntry>();
let cleanupTimer: NodeJS.Timeout | null = null;

function hashHandoffToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function removeExpiredEntries(now = Date.now()): void {
  for (const [key, entry] of handoffEntries.entries()) {
    if (entry.expiresAt <= now) {
      handoffEntries.delete(key);
    }
  }
}

function ensureCleanupTimer(): void {
  if (cleanupTimer) {
    return;
  }
  cleanupTimer = setInterval(() => {
    removeExpiredEntries();
  }, HANDOFF_CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();
}

export function buildHandoffToken(session: HandoffSession): string {
  const now = Date.now();
  removeExpiredEntries(now);
  if (handoffEntries.size >= MAX_HANDOFF_ENTRIES) {
    for (const oldestKey of handoffEntries.keys()) {
      handoffEntries.delete(oldestKey);
      break;
    }
  }

  ensureCleanupTimer();
  const token = randomBytes(32).toString('base64url');
  handoffEntries.set(hashHandoffToken(token), {
    session: {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
    },
    expiresAt: now + HANDOFF_TOKEN_LIFETIME_SECONDS * 1000,
  });
  return token;
}

/**
 * Atomically consumes a handoff code. Entries are indexed by the code hash so
 * the raw token is never retained in memory; a replay always returns null.
 */
export function consumeHandoffToken(token: string): HandoffSession | null {
  if (!token) {
    return null;
  }
  const key = hashHandoffToken(token);
  const entry = handoffEntries.get(key);
  if (!entry) {
    return null;
  }
  handoffEntries.delete(key);
  if (entry.expiresAt <= Date.now()) {
    return null;
  }
  return entry.session;
}
