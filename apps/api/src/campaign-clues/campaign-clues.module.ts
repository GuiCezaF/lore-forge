import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CampaignsModule } from '../campaigns/campaigns.module';
import { CampaignCluesController } from './campaign-clues.controller';
import { CampaignCluesService } from './campaign-clues.service';
import { CampaignClueImageAssetsService } from './campaign-clue-image-assets.service';
import { CampaignClueImageProcessor } from './campaign-clue-image-processor';
import { R2Module } from '../r2/r2.module';
import { ClueCustodyService } from './clue-custody.service';

@Module({
  imports: [AuthModule, CampaignsModule, R2Module],
  controllers: [CampaignCluesController],
  providers: [
    CampaignCluesService,
    CampaignClueImageAssetsService,
    CampaignClueImageProcessor,
    ClueCustodyService,
  ],
})
export class CampaignCluesModule {}
