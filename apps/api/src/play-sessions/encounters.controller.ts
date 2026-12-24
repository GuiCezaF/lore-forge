import {
  Body,
  Controller,
  Delete,
  Get,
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
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AdvanceEncounterTurnDto,
  CreateEncounterCombatantDto,
  EncounterAttackRequestDto,
  EncounterCombatantDto,
  EncounterDto,
  RollInitiativeDto,
  UpdateEncounterCombatantDto,
} from './encounters.dto';
import { EncountersService } from './encounters.service';
import { SessionFeedEntryDto } from './play-sessions.dto';
import { requireUuid } from './play-sessions.validation';

@Controller('campaigns/:campaignId/play-sessions/:sessionId/encounter')
@ApiTags('play-sessions')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Não autenticado' })
@ApiBadRequestResponse({ description: 'Identificador ou corpo inválidos' })
@ApiForbiddenResponse({ description: 'Apenas o GM pode gerenciar encontros' })
@ApiNotFoundResponse({
  description: 'Campanha, sessão ou combatente não encontrado',
})
@ApiConflictResponse({
  description:
    'Sessão encerrada, encontro ausente/duplicado ou conflito de estado',
})
@ApiExtraModels(EncounterDto, EncounterCombatantDto)
export class EncountersController {
  constructor(private readonly encountersService: EncountersService) {}

  @Get()
  @ApiOperation({
    summary: 'Consulta o encontro da sessão com projeção por papel',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiOkResponse({
    description: 'Encontro ativo ou null quando ausente',
    schema: {
      oneOf: [{ $ref: getSchemaPath(EncounterDto) }, { type: 'null' }],
    },
  })
  async get(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
    @Res() response: Response,
  ): Promise<void> {
    const encounter = await this.encountersService.getEncounter(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
    );
    response.status(HttpStatus.OK).json(encounter);
  }

  @Post()
  @ApiOperation({ summary: 'Inicia um encontro na Play Session ativa (GM)' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiCreatedResponse({ type: EncounterDto })
  async create(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
  ): Promise<EncounterDto> {
    return this.encountersService.createEncounter(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
    );
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Encerra e remove o encontro da sessão (GM)' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Encontro removido' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
  ): Promise<void> {
    await this.encountersService.deleteEncounter(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
    );
  }

  @Post('combatants')
  @ApiOperation({
    summary: 'Adiciona um PC, NPC ameaça ou instância isolada de monstro (GM)',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiBody({ type: CreateEncounterCombatantDto })
  @ApiCreatedResponse({ type: EncounterDto })
  async addCombatant(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
    @Body() body: unknown,
  ): Promise<EncounterDto> {
    return this.encountersService.addCombatant(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
      body,
    );
  }

  @Patch('combatants/:combatantId')
  @ApiOperation({
    summary: 'Atualiza HP, condições, rótulo ou iniciativa (GM)',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiParam({ name: 'combatantId', format: 'uuid' })
  @ApiBody({ type: UpdateEncounterCombatantDto })
  @ApiOkResponse({ type: EncounterDto })
  async updateCombatant(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
    @Param('combatantId') combatantId: string,
    @Body() body: unknown,
  ): Promise<EncounterDto> {
    return this.encountersService.updateCombatant(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
      requireUuid(combatantId, 'combatantId'),
      body,
    );
  }

  @Delete('combatants/:combatantId')
  @ApiOperation({ summary: 'Remove um combatente do encontro (GM)' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiParam({ name: 'combatantId', format: 'uuid' })
  @ApiOkResponse({ type: EncounterDto })
  async deleteCombatant(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
    @Param('combatantId') combatantId: string,
  ): Promise<EncounterDto> {
    return this.encountersService.deleteCombatant(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
      requireUuid(combatantId, 'combatantId'),
    );
  }

  @Post('roll-initiative')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rola iniciativa e ordena os combatentes (GM)' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiBody({ type: RollInitiativeDto, required: false })
  @ApiOkResponse({ type: EncounterDto })
  async rollInitiative(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
    @Body() body: unknown,
  ): Promise<EncounterDto> {
    return this.encountersService.rollInitiative(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
      body,
    );
  }

  @Post('turn')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Avança ou recua o turno ativo do encontro (GM)' })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiBody({ type: AdvanceEncounterTurnDto })
  @ApiOkResponse({ type: EncounterDto })
  async advanceTurn(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
    @Body() body: unknown,
  ): Promise<EncounterDto> {
    return this.encountersService.advanceTurn(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
      body,
    );
  }

  @Post('combatants/:combatantId/attack')
  @ApiOperation({
    summary:
      'Executa um ataque de monstro ou NPC ameaça via ordem-dice-engine (GM)',
  })
  @ApiParam({ name: 'campaignId', format: 'uuid' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiParam({ name: 'combatantId', format: 'uuid' })
  @ApiBody({ type: EncounterAttackRequestDto })
  @ApiCreatedResponse({ type: SessionFeedEntryDto })
  async attack(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('sessionId') sessionId: string,
    @Param('combatantId') combatantId: string,
    @Body() body: unknown,
  ): Promise<SessionFeedEntryDto> {
    return this.encountersService.attack(
      user.id,
      requireUuid(campaignId, 'campaignId'),
      requireUuid(sessionId, 'sessionId'),
      requireUuid(combatantId, 'combatantId'),
      body,
    );
  }
}
