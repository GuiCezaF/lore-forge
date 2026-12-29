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
  CloneItemDto,
  CreateItemDto,
  ItemResponseDto,
  UpdateItemDto,
} from './item-input.dto';
import { ItemsService, type ItemDto } from './items.service';

@Controller('items')
@ApiTags('items')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Authentication required' })
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Get()
  @ApiOperation({ summary: 'Lista itens acessíveis' })
  @ApiOkResponse({ type: ItemResponseDto, isArray: true })
  list(@CurrentUser() user: AuthUser): Promise<ItemDto[]> {
    return this.itemsService.listMyItems(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Cria um item' })
  @ApiCreatedResponse({ type: ItemResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid item payload' })
  @ApiForbiddenResponse({
    description: 'Cannot create system or non-owned campaign items',
  })
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateItemDto,
  ): Promise<ItemDto> {
    return this.itemsService.createItem(user.id, body);
  }

  @Get(':itemId')
  @ApiOperation({ summary: 'Detalha um item' })
  @ApiOkResponse({ type: ItemResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid itemId UUID' })
  @ApiNotFoundResponse({ description: 'Item not found' })
  get(
    @CurrentUser() user: AuthUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ): Promise<ItemDto> {
    return this.itemsService.getItem(user.id, itemId);
  }

  @Patch(':itemId')
  @ApiOperation({ summary: 'Atualiza um item' })
  @ApiOkResponse({ type: ItemResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid itemId or payload' })
  @ApiForbiddenResponse({
    description: 'System, locked, or unowned items cannot be edited',
  })
  @ApiNotFoundResponse({ description: 'Item not found' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() body: UpdateItemDto,
  ): Promise<ItemDto> {
    return this.itemsService.updateItem(user.id, itemId, body);
  }

  @Delete(':itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Exclui um item' })
  @ApiNoContentResponse({ description: 'Item removido' })
  @ApiBadRequestResponse({ description: 'Invalid itemId UUID' })
  @ApiForbiddenResponse({
    description: 'System, locked, or unowned items cannot be deleted',
  })
  @ApiNotFoundResponse({ description: 'Item not found' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ): Promise<void> {
    await this.itemsService.deleteItem(user.id, itemId);
  }

  @Post(':itemId/clone')
  @ApiOperation({ summary: 'Clona um item' })
  @ApiCreatedResponse({ type: ItemResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid itemId or clone payload' })
  @ApiForbiddenResponse({
    description: 'Cannot clone to system or non-owned campaign scope',
  })
  @ApiNotFoundResponse({ description: 'Item not found' })
  clone(
    @CurrentUser() user: AuthUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() body: CloneItemDto,
  ): Promise<ItemDto> {
    return this.itemsService.cloneItem(user.id, itemId, body);
  }
}
