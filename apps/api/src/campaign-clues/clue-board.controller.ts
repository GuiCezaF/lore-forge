import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiNotModifiedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { requireUuid } from '../play-sessions/play-sessions.validation';
import { ClueBoardEntryDto, PublishClueBoardEntryDto } from './clue-board.dto';
import { ClueBoardService } from './clue-board.service';
import { sendPrivateClueImage } from './clue-image-http';

@Controller('campaigns/:campaignId/clue-board')
@ApiTags('clue-board')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Não autenticado' })
@ApiBadRequestResponse({ description: 'Identificador ou corpo inválidos' })
export class ClueBoardController {
  constructor(private readonly clueBoardService: ClueBoardService) {}

  @Get()
  @ApiOperation({ summary: 'Lista as pistas publicadas no Clue Board' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiOkResponse({ type: ClueBoardEntryDto, isArray: true })
  @ApiNotFoundResponse({ description: 'Campanha não encontrada' })
  list(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
  ): Promise<ClueBoardEntryDto[]> {
    return this.clueBoardService.list(
      user.id,
      requireUuid(campaignId, 'campaignId'),
    );
  }

  @Post()
  @ApiOperation({
    summary: 'Publica uma Campaign Clue no Clue Board (GM ou detentor ativo)',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiBody({ type: PublishClueBoardEntryDto })
  @ApiCreatedResponse({ type: ClueBoardEntryDto })
  @ApiForbiddenResponse({
    description: 'Jogador sem Clue Grant ativo não pode publicar',
  })
  @ApiNotFoundResponse({ description: 'Campanha ou pista não encontrada' })
  @ApiConflictResponse({
    description: 'Pista já publicada ou arquivada',
  })
  publish(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Body() body: unknown,
  ): Promise<ClueBoardEntryDto> {
    return this.clueBoardService.publish(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      body,
    );
  }

  @Delete(':clueId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove uma pista do Clue Board (GM, publicador ou detentor)',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'clueId', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Entrada removida do Clue Board' })
  @ApiForbiddenResponse({ description: 'Sem permissão para remover' })
  @ApiNotFoundResponse({ description: 'Campanha ou entrada não encontrada' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('clueId') clueId: string,
  ): Promise<void> {
    await this.clueBoardService.remove(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(clueId, 'clueId'),
    );
  }

  @Get(':clueId/image')
  @ApiOperation({
    summary: 'Entrega a imagem privada de uma Image Clue publicada no board',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'clueId', format: 'uuid' })
  @ApiHeader({
    name: 'If-None-Match',
    required: false,
    description: 'ETag previamente autorizado da imagem',
  })
  @ApiOkResponse({
    description: 'Resposta binária privada da imagem',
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
    description: 'A imagem autorizada não mudou',
    headers: {
      ETag: { schema: { type: 'string' } },
      'Cache-Control': { schema: { type: 'string' } },
      Vary: { schema: { type: 'string' } },
    },
  })
  @ApiNotFoundResponse({
    description: 'Pista não publicada, arquivada ou sem imagem',
  })
  async image(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('clueId') clueId: string,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const image = await this.clueBoardService.getImage(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(clueId, 'clueId'),
      ifNoneMatch,
    );
    sendPrivateClueImage(response, image);
  }
}
