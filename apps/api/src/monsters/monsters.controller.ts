import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  CloneMonsterDto,
  CreateMonsterDto,
  MonsterResponseDto,
  UpdateMonsterDto,
} from './monsters.dto';
import { MonstersService } from './monsters.service';

@Controller('monsters')
@ApiTags('monsters')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Authentication required' })
export class MonstersController {
  constructor(private readonly monstersService: MonstersService) {}

  @Get()
  @ApiOperation({ summary: 'Lista monstros acessíveis' })
  @ApiOkResponse({ type: MonsterResponseDto, isArray: true })
  list(@CurrentUser() user: AuthUser): Promise<MonsterResponseDto[]> {
    return this.monstersService.listMyMonsters(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Cria um monstro' })
  @ApiCreatedResponse({ type: MonsterResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid monster payload' })
  @ApiForbiddenResponse({
    description: 'Cannot create system or non-owned campaign monsters',
  })
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateMonsterDto,
  ): Promise<MonsterResponseDto> {
    return this.monstersService.createMonster(user.id, body);
  }

  @Get(':monsterId')
  @ApiOperation({ summary: 'Detalha um monstro' })
  @ApiOkResponse({ type: MonsterResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid monsterId UUID' })
  @ApiNotFoundResponse({ description: 'Monster not found' })
  get(
    @CurrentUser() user: AuthUser,
    @Param('monsterId', ParseUUIDPipe) monsterId: string,
  ): Promise<MonsterResponseDto> {
    return this.monstersService.getMonster(user.id, monsterId);
  }

  @Patch(':monsterId')
  @ApiOperation({ summary: 'Atualiza um monstro' })
  @ApiOkResponse({ type: MonsterResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid monsterId or payload' })
  @ApiForbiddenResponse({
    description: 'System, locked, or unowned monsters cannot be edited',
  })
  @ApiNotFoundResponse({ description: 'Monster not found' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('monsterId', ParseUUIDPipe) monsterId: string,
    @Body() body: UpdateMonsterDto,
  ): Promise<MonsterResponseDto> {
    return this.monstersService.updateMonster(user.id, monsterId, body);
  }

  @Delete(':monsterId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Exclui um monstro' })
  @ApiNoContentResponse({ description: 'Monstro removido' })
  @ApiBadRequestResponse({ description: 'Invalid monsterId UUID' })
  @ApiForbiddenResponse({
    description: 'System, locked, or unowned monsters cannot be deleted',
  })
  @ApiNotFoundResponse({ description: 'Monster not found' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('monsterId', ParseUUIDPipe) monsterId: string,
  ): Promise<void> {
    await this.monstersService.deleteMonster(user.id, monsterId);
  }

  @Post(':monsterId/clone')
  @ApiOperation({ summary: 'Clona um monstro' })
  @ApiCreatedResponse({ type: MonsterResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid monsterId or clone payload' })
  @ApiForbiddenResponse({
    description: 'Cannot clone to system or non-owned campaign scope',
  })
  @ApiNotFoundResponse({ description: 'Monster not found' })
  clone(
    @CurrentUser() user: AuthUser,
    @Param('monsterId', ParseUUIDPipe) monsterId: string,
    @Body() body: CloneMonsterDto,
  ): Promise<MonsterResponseDto> {
    return this.monstersService.cloneMonster(user.id, monsterId, body);
  }
}
