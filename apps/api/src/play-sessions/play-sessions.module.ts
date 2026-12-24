import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PlaySessionRealtimeModule } from './play-session-realtime.module';
import { PlaySessionsController } from './play-sessions.controller';
import { PlaySessionsGateway } from './play-sessions.gateway';
import { PlaySessionsService } from './play-sessions.service';

@Module({
  imports: [AuthModule, PlaySessionRealtimeModule],
  controllers: [PlaySessionsController],
  providers: [PlaySessionsService, PlaySessionsGateway],
})
export class PlaySessionsModule {}
