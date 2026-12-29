import {
  Body,
  Controller,
  Delete,
  Get,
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
import {
  ClearClueBoardDto,
  ClueBoardConnectionDto,
  ClueBoardEntryDto,
  ClueBoardNoteDto,
  ClueBoardSnapshotDto,
  CreateClueBoardConnectionDto,
  CreateClueBoardNoteDto,
  PublishClueBoardEntryDto,
  UpdateClueBoardConnectionDto,
  UpdateClueBoardNoteDto,
  UpdateClueBoardPositionDto,
} from './clue-board.dto';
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
  @ApiOperation({
    summary: 'Retorna o snapshot completo do Clue Board interativo',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiOkResponse({ type: ClueBoardSnapshotDto })
  @ApiNotFoundResponse({ description: 'Campanha não encontrada' })
  getSnapshot(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
  ): Promise<ClueBoardSnapshotDto> {
    return this.clueBoardService.getSnapshot(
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

  @Post('notes')
  @ApiOperation({ summary: 'Cria um Post-it no Clue Board' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiBody({ type: CreateClueBoardNoteDto })
  @ApiCreatedResponse({ type: ClueBoardNoteDto })
  @ApiNotFoundResponse({ description: 'Campanha não encontrada' })
  @ApiConflictResponse({ description: 'Limite máximo de Post-its atingido' })
  createNote(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Body() body: unknown,
  ): Promise<ClueBoardNoteDto> {
    return this.clueBoardService.createNote(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      body,
    );
  }

  @Patch('notes/:noteId')
  @ApiOperation({
    summary:
      'Atualiza posição (qualquer membro) ou texto/cores (autor ou GM) de um Post-it',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'noteId', format: 'uuid' })
  @ApiBody({ type: UpdateClueBoardNoteDto })
  @ApiOkResponse({ type: ClueBoardNoteDto })
  @ApiForbiddenResponse({
    description: 'Somente autor ou GM podem editar texto/cores',
  })
  @ApiNotFoundResponse({ description: 'Campanha ou Post-it não encontrado' })
  updateNote(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('noteId') noteId: string,
    @Body() body: unknown,
  ): Promise<ClueBoardNoteDto> {
    return this.clueBoardService.updateNote(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(noteId, 'noteId'),
      body,
    );
  }

  @Delete('notes/:noteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove um Post-it do Clue Board (autor ou GM)',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'noteId', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Post-it removido' })
  @ApiForbiddenResponse({
    description: 'Somente autor ou GM podem remover',
  })
  @ApiNotFoundResponse({ description: 'Campanha ou Post-it não encontrado' })
  async deleteNote(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('noteId') noteId: string,
  ): Promise<void> {
    await this.clueBoardService.deleteNote(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(noteId, 'noteId'),
    );
  }

  @Post('connections')
  @ApiOperation({
    summary: 'Cria um fio entre dois itens distintos do Clue Board',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiBody({ type: CreateClueBoardConnectionDto })
  @ApiCreatedResponse({ type: ClueBoardConnectionDto })
  @ApiNotFoundResponse({ description: 'Campanha ou item não encontrado' })
  @ApiConflictResponse({
    description: 'Fio duplicado ou limite de conexões atingido',
  })
  createConnection(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Body() body: unknown,
  ): Promise<ClueBoardConnectionDto> {
    return this.clueBoardService.createConnection(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      body,
    );
  }

  @Patch('connections/:connectionId')
  @ApiOperation({ summary: 'Atualiza rótulo ou cores de um fio no Clue Board' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'connectionId', format: 'uuid' })
  @ApiBody({ type: UpdateClueBoardConnectionDto })
  @ApiOkResponse({ type: ClueBoardConnectionDto })
  @ApiNotFoundResponse({ description: 'Campanha ou fio não encontrado' })
  updateConnection(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('connectionId') connectionId: string,
    @Body() body: unknown,
  ): Promise<ClueBoardConnectionDto> {
    return this.clueBoardService.updateConnection(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(connectionId, 'connectionId'),
      body,
    );
  }

  @Delete('connections/:connectionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Corta (remove) um fio do Clue Board' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'connectionId', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Fio cortado' })
  @ApiNotFoundResponse({ description: 'Campanha ou fio não encontrado' })
  async deleteConnection(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('connectionId') connectionId: string,
  ): Promise<void> {
    await this.clueBoardService.deleteConnection(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(connectionId, 'connectionId'),
    );
  }

  @Post('clear')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Limpa Post-its e/ou fios da lousa sem revogar pistas (somente GM)',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiBody({ type: ClearClueBoardDto })
  @ApiOkResponse({ type: ClueBoardSnapshotDto })
  @ApiForbiddenResponse({ description: 'Somente o GM pode limpar a lousa' })
  @ApiNotFoundResponse({ description: 'Campanha não encontrada' })
  clearBoard(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Body() body: unknown,
  ): Promise<ClueBoardSnapshotDto> {
    return this.clueBoardService.clearBoard(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      body,
    );
  }

  @Patch(':clueId/position')
  @ApiOperation({
    summary: 'Atualiza as coordenadas (x, y) de uma pista fixada na lousa',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'clueId', format: 'uuid' })
  @ApiBody({ type: UpdateClueBoardPositionDto })
  @ApiOkResponse({ type: ClueBoardEntryDto })
  @ApiNotFoundResponse({ description: 'Campanha ou pista não encontrada' })
  updateCluePosition(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('clueId') clueId: string,
    @Body() body: unknown,
  ): Promise<ClueBoardEntryDto> {
    return this.clueBoardService.updateCluePosition(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(clueId, 'clueId'),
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
