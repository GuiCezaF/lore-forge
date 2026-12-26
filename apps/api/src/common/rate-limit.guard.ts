import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Optional,
  SetMetadata,
  type CustomDecorator,
} from '@nestjs/common';
import type { Request } from 'express';

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimitGuardConfig {
  isEnabled?: boolean;
  nodeEnv?: string;
  now?: () => number;
}

export const RATE_LIMIT_METADATA_KEY = 'loreforge:rate-limit';
const MAX_TRACKED_WINDOWS = 10_000;
const CLEANUP_INTERVAL_MS = 60_000;

interface SlidingWindow {
  timestamps: number[];
  windowMs: number;
}

export function RateLimit(options: RateLimitOptions): CustomDecorator {
  return SetMetadata(RATE_LIMIT_METADATA_KEY, options);
}

function isRateLimitOptions(value: unknown): value is RateLimitOptions {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const limit = (value as { limit?: unknown }).limit;
  const windowMs = (value as { windowMs?: unknown }).windowMs;
  return (
    typeof limit === 'number' &&
    Number.isInteger(limit) &&
    limit > 0 &&
    typeof windowMs === 'number' &&
    Number.isFinite(windowMs) &&
    windowMs > 0
  );
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly windows = new Map<string, SlidingWindow>();
  private readonly now: () => number;
  private readonly enabled: boolean;
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor(@Optional() config?: RateLimitGuardConfig) {
    this.now = config?.now ?? Date.now;
    const nodeEnv = config?.nodeEnv ?? process.env.NODE_ENV;
    this.enabled = config?.isEnabled ?? nodeEnv !== 'test';
  }

  canActivate(context: ExecutionContext): boolean {
    if (!this.enabled) {
      return true;
    }
    const options = this.resolveOptions(context);
    if (!options) {
      return true;
    }

    const now = this.now();
    this.pruneExpired(now);
    const key = this.buildKey(context);
    const existing = this.windows.get(key);
    const timestamps = (existing?.timestamps ?? []).filter(
      (timestamp) => now - timestamp < options.windowMs,
    );
    if (timestamps.length >= options.limit) {
      this.setWindow(key, { timestamps, windowMs: options.windowMs });
      throw new HttpException(
        'Too many requests',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    timestamps.push(now);
    this.setWindow(key, { timestamps, windowMs: options.windowMs });
    return true;
  }

  onModuleDestroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  private resolveOptions(
    context: ExecutionContext,
  ): RateLimitOptions | undefined {
    const handlerMetadata: unknown = Reflect.getMetadata(
      RATE_LIMIT_METADATA_KEY,
      context.getHandler(),
    );
    if (isRateLimitOptions(handlerMetadata)) {
      return handlerMetadata;
    }
    const classMetadata: unknown = Reflect.getMetadata(
      RATE_LIMIT_METADATA_KEY,
      context.getClass(),
    );
    return isRateLimitOptions(classMetadata) ? classMetadata : undefined;
  }

  private buildKey(context: ExecutionContext): string {
    const request = context.switchToHttp().getRequest<Request>();
    const address = request.ip || request.socket?.remoteAddress || 'unknown';
    return `${context.getClass().name}.${context.getHandler().name}:${address}`;
  }

  private setWindow(key: string, window: SlidingWindow): void {
    if (!this.windows.has(key) && this.windows.size >= MAX_TRACKED_WINDOWS) {
      for (const oldestKey of this.windows.keys()) {
        this.windows.delete(oldestKey);
        break;
      }
    }
    this.windows.set(key, window);
    this.ensureCleanupTimer();
  }

  private ensureCleanupTimer(): void {
    if (this.cleanupTimer) {
      return;
    }
    this.cleanupTimer = setInterval(() => {
      this.pruneExpired(this.now());
    }, CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref();
  }

  private pruneExpired(now: number): void {
    for (const [key, window] of this.windows.entries()) {
      const lastTimestamp = window.timestamps[window.timestamps.length - 1];
      if (
        lastTimestamp === undefined ||
        now - lastTimestamp >= window.windowMs
      ) {
        this.windows.delete(key);
      }
    }
  }
}
