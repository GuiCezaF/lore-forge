import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RateLimit, RateLimitGuard } from '../common/rate-limit.guard';
import {
  CreatePlaySessionDto,
  PlaySessionDto,
  PlaySessionListDto,
  RollDiceRequestDto,
  SendChatMessageDto,
  SessionFeedEntryDto,
  SessionFeedPageDto,
} from './play-sessions.dto';
import { PlaySessionsService } from './play-sessions.service';
import { isUuid } from './play-sessions.validation';

function requireUuid(value: string, field: string): string {
  if (!isUuid(value)) {
    throw new BadRequestException(`${field} must be a UUID`);
  }
  return value;
}

@Controller('campaigns/:campaignId/play-sessions')
@ApiTags('play-sessions')
@ApiBearerAuth()
@ApiBadRequestResponse({ description: 'Parâmetros ou corpo inválidos' })
@ApiUnauthorizedResponse({ description: 'Não autenticado' })
@ApiNotFoundResponse({ description: 'Campanha ou sessão não encontrada' })
@UseGuards(JwtAuthGuard, RateLimitGuard)
export class PlaySessionsController {
  constructor(private readonly playSessionsService: PlaySessionsService) {}

  @Post()
  @ApiOperation({ summary: 'Inicia uma Play Session na campanha (GM)' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiBody({ type: CreatePlaySessionDto, required: false })
  @ApiCreatedResponse({ type: PlaySessionDto })
  @ApiForbiddenResponse({ description: 'Apenas o GM pode iniciar sessões' })
  @ApiConflictResponse({ description: 'Já existe uma sessão ativa' })
  async start(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Body() body: unknown,
  ): Promise<PlaySessionDto> {
    return this.playSessionsService.startSession(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      body,
    );
  }

  @Get('active')
  @ApiOperation({ summary: 'Consulta a Play Session ativa da campanha' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiExtraModels(PlaySessionDto)
  @ApiOkResponse({
    description: 'Sessão ativa ou null quando ociosa',
    schema: {
      oneOf: [{ $ref: getSchemaPath(PlaySessionDto) }, { type: 'null' }],
    },
  })
  async active(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Res() response: Response,
  ): Promise<void> {
    const session = await this.playSessionsService.getActiveSession(
      user.id,
      requireUuid(campaignId, 'campaignId'),
    );
    response.status(HttpStatus.OK).json(session);
  }

  @Get()
  @ApiOperation({
    summary: 'Lista Play Sessions da campanha em ordem decrescente',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: 'integer',
    minimum: 1,
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    type: 'string',
    format: 'uuid',
  })
  @ApiOkResponse({ type: PlaySessionListDto })
  async list(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Query() query: Record<string, unknown>,
  ): Promise<PlaySessionListDto> {
    return this.playSessionsService.listSessions(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      { limit: query.limit, cursor: query.cursor },
    );
  }

  @Post(':sessionId/end')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Encerra uma Play Session ativa (GM)' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiOkResponse({ type: PlaySessionDto })
  @ApiForbiddenResponse({ description: 'Apenas o GM pode encerrar sessões' })
  @ApiConflictResponse({ description: 'Sessão já encerrada' })
  async end(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
  ): Promise<PlaySessionDto> {
    return this.playSessionsService.endSession(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
    );
  }

  @Get(':sessionId/feed')
  @ApiOperation({ summary: 'Lista o feed cronológico da sessão' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: 'integer',
    minimum: 1,
  })
  @ApiQuery({
    name: 'beforeSequence',
    required: false,
    type: 'integer',
    minimum: 1,
  })
  @ApiOkResponse({ type: SessionFeedPageDto })
  async feed(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
    @Query() query: Record<string, unknown>,
  ): Promise<SessionFeedPageDto> {
    return this.playSessionsService.getFeed(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
      { limit: query.limit, beforeSequence: query.beforeSequence },
    );
  }

  @Post(':sessionId/chat')
  @RateLimit({ limit: 60, windowMs: 60_000 })
  @ApiOperation({ summary: 'Publica uma mensagem no feed da sessão' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiBody({ type: SendChatMessageDto })
  @ApiCreatedResponse({ type: SessionFeedEntryDto })
  @ApiForbiddenResponse({
    description: 'Mensagem gm-only ou personagem inválido',
  })
  @ApiConflictResponse({ description: 'Sessão já encerrada' })
  async chat(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
    @Body() body: unknown,
  ): Promise<SessionFeedEntryDto> {
    return this.playSessionsService.postChat(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
      body,
    );
  }

  @Post(':sessionId/rolls')
  @RateLimit({ limit: 60, windowMs: 60_000 })
  @ApiOperation({
    summary: 'Executa uma rolagem autoritativa no feed da sessão',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiBody({ type: RollDiceRequestDto })
  @ApiCreatedResponse({ type: SessionFeedEntryDto })
  @ApiForbiddenResponse({
    description: 'Rolagem gm-only ou personagem inválido',
  })
  @ApiConflictResponse({ description: 'Sessão já encerrada' })
  async roll(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
    @Body() body: unknown,
  ): Promise<SessionFeedEntryDto> {
    return this.playSessionsService.postRoll(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
      body,
    );
  }
}
