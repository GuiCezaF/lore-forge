import { Global, Module } from '@nestjs/common';
import { PlaySessionRealtimeService } from './play-session-realtime.service';

/**
 * Global realtime facade module so unrelated domains can inject
 * PlaySessionRealtimeService with `@Optional()` without importing the
 * WebSocket gateway module or creating DI cycles.
 */
@Global()
@Module({
  providers: [PlaySessionRealtimeService],
  exports: [PlaySessionRealtimeService],
})
export class PlaySessionRealtimeModule {}
