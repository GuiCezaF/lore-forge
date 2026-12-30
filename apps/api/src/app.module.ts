import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import path from 'node:path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { RedisCacheModule } from './cache/redis-cache.module';
import { AuthModule } from './auth/auth.module';
import { CampaignsModule } from './campaigns/campaigns.module';
import { CharactersModule } from './characters/characters.module';
import { ItemsModule } from './items/items.module';
import { MediaModule } from './media/media.module';
import { MonstersModule } from './monsters/monsters.module';
import { UsersModule } from './users/users.module';
import { RulesModule } from './rules/rules.module';
import { CampaignCluesModule } from './campaign-clues/campaign-clues.module';
import { SpectatorAccessModule } from './spectator-access/spectator-access.module';
import { CampaignInventoryModule } from './campaign-inventory/campaign-inventory.module';
import { PlaySessionRealtimeModule } from './play-sessions/play-session-realtime.module';
import { PlaySessionsModule } from './play-sessions/play-sessions.module';
import { validateEnvironment } from './config/environment';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: [path.resolve(process.cwd(), '.env')],
      validate: (rawEnvironment) =>
        validateEnvironment(rawEnvironment as Record<string, unknown>),
    }),
    DatabaseModule,
    RedisCacheModule,
    AuthModule,
    UsersModule,
    MediaModule,
    CampaignsModule,
    CampaignCluesModule,
    SpectatorAccessModule,
    CharactersModule,
    CampaignInventoryModule,
    PlaySessionRealtimeModule,
    PlaySessionsModule,
    MonstersModule,
    ItemsModule,
    RulesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
