import { ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import type { Request } from 'express';
import { RateLimit, RateLimitGuard } from './rate-limit.guard';

class ProtectedController {
  @RateLimit({ limit: 2, windowMs: 1000 })
  limited(): void {}

  unlimited(): void {}
}

type HandlerName = 'limited' | 'unlimited';

function getHandler(name: HandlerName): () => void {
  const descriptor = Object.getOwnPropertyDescriptor(
    ProtectedController.prototype,
    name,
  );
  const value: unknown = descriptor?.value;
  if (typeof value !== 'function') {
    throw new Error('Missing test handler');
  }
  return value as () => void;
}

function createContext(
  handler: () => void,
  ip = '127.0.0.1',
): ExecutionContext {
  const request = { ip, socket: {} } as Request;
  return {
    switchToHttp: () => ({
      getRequest: <T = Request>() => request as T,
    }),
    getHandler: () => handler,
    getClass: () => ProtectedController,
  } as never;
}

describe('RateLimitGuard', () => {
  it('is a no-op in test mode by default', () => {
    const guard = new RateLimitGuard();
    const context = createContext(getHandler('limited'));

    expect(guard.canActivate(context)).toBe(true);
    expect(guard.canActivate(context)).toBe(true);
    expect(guard.canActivate(context)).toBe(true);
    guard.onModuleDestroy();
  });

  it('throws 429 when the sliding window limit is exceeded', () => {
    let now = 1000;
    const guard = new RateLimitGuard({
      nodeEnv: 'production',
      now: () => now,
    });
    const context = createContext(getHandler('limited'));

    expect(guard.canActivate(context)).toBe(true);
    now += 100;
    expect(guard.canActivate(context)).toBe(true);
    now += 100;
    let error: unknown;
    try {
      guard.canActivate(context);
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );

    now += 1000;
    expect(guard.canActivate(context)).toBe(true);
    guard.onModuleDestroy();
  });

  it('tracks limits independently per client IP and only applies metadata', () => {
    const guard = new RateLimitGuard({
      isEnabled: true,
      nodeEnv: 'test',
      now: () => 5000,
    });
    const firstIp = createContext(getHandler('limited'), '10.0.0.1');
    const secondIp = createContext(getHandler('limited'), '10.0.0.2');
    const unlimited = createContext(getHandler('unlimited'));

    expect(guard.canActivate(firstIp)).toBe(true);
    expect(guard.canActivate(firstIp)).toBe(true);
    expect(() => guard.canActivate(firstIp)).toThrow(HttpException);
    expect(guard.canActivate(secondIp)).toBe(true);
    expect(guard.canActivate(unlimited)).toBe(true);
    expect(guard.canActivate(unlimited)).toBe(true);
    expect(guard.canActivate(unlimited)).toBe(true);
    guard.onModuleDestroy();
  });
});
