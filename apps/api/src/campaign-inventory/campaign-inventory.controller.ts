import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiNotModifiedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { requireUuid } from '../play-sessions/play-sessions.validation';
import { sendPrivateClueImage } from '../campaign-clues/clue-image-http';
import { CampaignInventoryService } from './campaign-inventory.service';
import {
  CampaignInventoryDto,
  CampaignInventoryEntryDto,
  CampaignInventoryClueDetailDto,
  CreateCampaignInventoryDto,
  UpdateCampaignInventoryDto,
} from './campaign-inventory.dto';

@Controller('characters/:characterId/inventory')
@ApiTags('campaign-inventory')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CampaignInventoryController {
  constructor(private readonly service: CampaignInventoryService) {}
  @Get()
  @ApiOperation({
    summary: 'Lists character inventory, granted clues, and authoritative load',
  })
  @ApiOkResponse({ type: CampaignInventoryDto })
  @Header('Cache-Control', 'private, no-store')
  list(
    @CurrentUser() user: AuthUser,
    @Param('characterId') characterId: string,
  ) {
    return this.service.list(user.id, characterId);
  }
  @Get('clues/:clueId')
  @ApiOperation({ summary: 'Reads a currently granted Text or Image Clue' })
  @ApiOkResponse({ type: CampaignInventoryClueDetailDto })
  @Header('Cache-Control', 'private, no-store')
  getClue(
    @CurrentUser() user: AuthUser,
    @Param('characterId') characterId: string,
    @Param('clueId') clueId: string,
  ) {
    return this.service.getClue(user.id, characterId, clueId);
  }
  @Get('clues/:clueId/image')
  @ApiOperation({
    summary: 'Streams a currently granted Image Clue privately',
  })
  @ApiParam({ name: 'characterId', format: 'uuid' })
  @ApiParam({ name: 'clueId', format: 'uuid' })
  @ApiHeader({
    name: 'If-None-Match',
    required: false,
    description: 'Previously authorized Image Clue ETag',
  })
  @ApiOkResponse({
    description: 'Private image binary response',
    content: {
      'image/jpeg': { schema: { type: 'string', format: 'binary' } },
      'image/png': { schema: { type: 'string', format: 'binary' } },
      'image/webp': { schema: { type: 'string', format: 'binary' } },
    },
    headers: {
      ETag: { schema: { type: 'string' } },
      'Cache-Control': { schema: { type: 'string' } },
      Vary: { schema: { type: 'string' } },
    },
  })
  @ApiNotModifiedResponse({
    description: 'The authorized Image Clue has not changed',
    headers: {
      ETag: { schema: { type: 'string' } },
      'Cache-Control': { schema: { type: 'string' } },
      Vary: { schema: { type: 'string' } },
    },
  })
  async getClueImage(
    @CurrentUser() user: AuthUser,
    @Param('characterId') characterId: string,
    @Param('clueId') clueId: string,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const image = await this.service.getClueImage(
      user.id,
      requireUuid(characterId, 'characterId'),
      requireUuid(clueId, 'clueId'),
      ifNoneMatch,
    );
    sendPrivateClueImage(response, image);
  }
  @Post()
  @ApiOperation({
    summary: 'Adds an inventory item snapshot owned by the Player Character',
  })
  @ApiCreatedResponse({ type: CampaignInventoryEntryDto })
  @Header('Cache-Control', 'private, no-store')
  create(
    @CurrentUser() user: AuthUser,
    @Param('characterId') characterId: string,
    @Body() body: CreateCampaignInventoryDto,
  ) {
    return this.service.create(user.id, characterId, body);
  }
  @Patch(':inventoryId')
  @ApiOkResponse({ type: CampaignInventoryEntryDto })
  @Header('Cache-Control', 'private, no-store')
  update(
    @CurrentUser() user: AuthUser,
    @Param('characterId') characterId: string,
    @Param('inventoryId') inventoryId: string,
    @Body() body: UpdateCampaignInventoryDto,
  ) {
    return this.service.update(user.id, characterId, inventoryId, body);
  }
  @Delete(':inventoryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @Header('Cache-Control', 'private, no-store')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('characterId') characterId: string,
    @Param('inventoryId') inventoryId: string,
  ): Promise<void> {
    await this.service.remove(user.id, characterId, inventoryId);
  }
}
