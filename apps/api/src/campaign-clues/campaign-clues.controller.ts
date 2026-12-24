import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiConflictResponse,
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotModifiedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { CampaignClueImageUpload } from './campaign-clue-image-upload';
import {
  ImageCampaignClueDetailDto,
  ImageCampaignClueSummaryDto,
  SaveImageCampaignClueMultipartDto,
  SaveTextCampaignClueDto,
  TextCampaignClueDetailDto,
  TextCampaignClueSummaryDto,
  UpdateImageCampaignClueMultipartDto,
  DeliverClueCustodyDto,
  TransferClueCustodyDto,
  ReclaimClueCustodyDto,
  ClueCustodyDto,
  ClueCustodyEventDto,
  type CampaignClueDetailDto,
  type ClueCustodyCommandDto,
} from './campaign-clues.dto';
import { CampaignCluesService } from './campaign-clues.service';
import { ClueCustodyService } from './clue-custody.service';
import { sendPrivateClueImage } from './clue-image-http';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

@Controller('campaigns/:campaignId/clues')
@ApiTags('campaign-clues')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@ApiExtraModels(
  SaveTextCampaignClueDto,
  SaveImageCampaignClueMultipartDto,
  UpdateImageCampaignClueMultipartDto,
  TextCampaignClueSummaryDto,
  ImageCampaignClueSummaryDto,
  TextCampaignClueDetailDto,
  ImageCampaignClueDetailDto,
)
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiBadRequestResponse({ description: 'Invalid identifier or clue payload' })
@ApiForbiddenResponse({ description: 'Only the campaign GM can manage clues' })
@ApiNotFoundResponse({ description: 'Campaign or clue not found' })
export class CampaignCluesController {
  constructor(
    private readonly campaignCluesService: CampaignCluesService,
    private readonly clueCustodyService: ClueCustodyService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lists campaign clue summaries for the GM' })
  @ApiOkResponse({
    schema: {
      type: 'array',
      items: {
        oneOf: [
          { $ref: getSchemaPath(TextCampaignClueSummaryDto) },
          { $ref: getSchemaPath(ImageCampaignClueSummaryDto) },
        ],
        discriminator: { propertyName: 'kind' },
      },
    },
  })
  list(@CurrentUser() user: AuthUser, @Param('campaignId') campaignId: string) {
    this.validateUuid(campaignId);
    return this.campaignCluesService.list(user.id, campaignId);
  }

  @Post()
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES } }),
  )
  @ApiOperation({ summary: 'Creates a Text Clue or Image Clue' })
  @ApiBody({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(SaveTextCampaignClueDto) },
        { $ref: getSchemaPath(SaveImageCampaignClueMultipartDto) },
      ],
      discriminator: { propertyName: 'kind' },
    },
  })
  @ApiCreatedResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(TextCampaignClueDetailDto) },
        { $ref: getSchemaPath(ImageCampaignClueDetailDto) },
      ],
      discriminator: { propertyName: 'kind' },
    },
  })
  @ApiPayloadTooLargeResponse({ description: 'Image exceeds 10 MiB' })
  create(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Headers('content-type') contentType: string | undefined,
    @Body() body: unknown,
    @UploadedFile() file?: CampaignClueImageUpload,
  ) {
    this.validateUuid(campaignId);
    this.validateContentType(body, contentType);
    return this.campaignCluesService.create(user.id, campaignId, body, file);
  }

  @Get(':clueId')
  @ApiOperation({ summary: 'Gets a campaign clue with private GM fields' })
  @ApiOkResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(TextCampaignClueDetailDto) },
        { $ref: getSchemaPath(ImageCampaignClueDetailDto) },
      ],
      discriminator: { propertyName: 'kind' },
    },
  })
  get(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('clueId') clueId: string,
  ) {
    this.validateUuid(campaignId);
    this.validateUuid(clueId);
    return this.campaignCluesService.get(user.id, campaignId, clueId);
  }

  @Put(':clueId/custody')
  @ApiOperation({ summary: 'Delivers, transfers, or reclaims a Text Clue' })
  @ApiBody({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(DeliverClueCustodyDto) },
        { $ref: getSchemaPath(TransferClueCustodyDto) },
        { $ref: getSchemaPath(ReclaimClueCustodyDto) },
      ],
      discriminator: { propertyName: 'action' },
    },
  })
  @ApiOkResponse({ type: ClueCustodyDto })
  @ApiConflictResponse({
    description: 'The expected current holder is stale or invalid',
  })
  changeCustody(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('clueId') clueId: string,
    @Body() body: ClueCustodyCommandDto,
  ) {
    this.validateUuid(campaignId);
    this.validateUuid(clueId);
    return this.clueCustodyService.change(user.id, campaignId, clueId, body);
  }

  @Get(':clueId/custody-events')
  @ApiOperation({ summary: 'Lists the GM-only clue custody audit timeline' })
  @ApiOkResponse({ type: ClueCustodyEventDto, isArray: true })
  listCustodyEvents(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('clueId') clueId: string,
  ) {
    this.validateUuid(campaignId);
    this.validateUuid(clueId);
    return this.clueCustodyService.listEvents(user.id, campaignId, clueId);
  }

  @Put(':clueId')
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES } }),
  )
  @ApiOperation({ summary: 'Atomically replaces a Text Clue or Image Clue' })
  @ApiBody({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(SaveTextCampaignClueDto) },
        { $ref: getSchemaPath(UpdateImageCampaignClueMultipartDto) },
      ],
      discriminator: { propertyName: 'kind' },
    },
  })
  @ApiOkResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(TextCampaignClueDetailDto) },
        { $ref: getSchemaPath(ImageCampaignClueDetailDto) },
      ],
      discriminator: { propertyName: 'kind' },
    },
  })
  @ApiPayloadTooLargeResponse({ description: 'Image exceeds 10 MiB' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('clueId') clueId: string,
    @Headers('content-type') contentType: string | undefined,
    @Body() body: unknown,
    @UploadedFile() file?: CampaignClueImageUpload,
  ) {
    this.validateUuid(campaignId);
    this.validateUuid(clueId);
    this.validateContentType(body, contentType);
    return this.campaignCluesService.update(
      user.id,
      campaignId,
      clueId,
      body,
      file,
    );
  }

  @Get(':clueId/image')
  @ApiOperation({ summary: 'Downloads an Image Clue after GM authorization' })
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
  async downloadImage(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('clueId') clueId: string,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    this.validateUuid(campaignId);
    this.validateUuid(clueId);
    const image = await this.campaignCluesService.getImage(
      user.id,
      campaignId,
      clueId,
      ifNoneMatch,
    );
    sendPrivateClueImage(response, image);
  }

  @Post(':clueId/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Archives a Campaign Clue without an active Clue Grant',
  })
  @ApiOkResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(TextCampaignClueDetailDto) },
        { $ref: getSchemaPath(ImageCampaignClueDetailDto) },
      ],
      discriminator: { propertyName: 'kind' },
    },
  })
  @ApiConflictResponse({
    description: 'The clue still has a Clue Grant',
  })
  archive(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('clueId') clueId: string,
  ): Promise<CampaignClueDetailDto> {
    this.validateUuid(campaignId);
    this.validateUuid(clueId);
    return this.campaignCluesService.archive(user.id, campaignId, clueId);
  }

  @Post(':clueId/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restores an Archived Campaign Clue' })
  @ApiOkResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(TextCampaignClueDetailDto) },
        { $ref: getSchemaPath(ImageCampaignClueDetailDto) },
      ],
      discriminator: { propertyName: 'kind' },
    },
  })
  @ApiConflictResponse({ description: 'The clue is not archived' })
  restore(
    @CurrentUser() user: AuthUser,
    @Param('campaignId') campaignId: string,
    @Param('clueId') clueId: string,
  ): Promise<CampaignClueDetailDto> {
    this.validateUuid(campaignId);
    this.validateUuid(clueId);
    return this.campaignCluesService.restore(user.id, campaignId, clueId);
  }

  private validateUuid(value: string): void {
    if (!UUID_PATTERN.test(value)) {
      throw new BadRequestException('Invalid UUID');
    }
  }

  private validateContentType(
    body: unknown,
    contentType: string | undefined,
  ): void {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return;
    const kind = (body as Record<string, unknown>).kind;
    const normalizedContentType = contentType?.toLowerCase() ?? '';
    if (
      kind === 'text' &&
      !normalizedContentType.startsWith('application/json')
    ) {
      throw new BadRequestException('Text Clues require application/json');
    }
    if (
      kind === 'image' &&
      !normalizedContentType.startsWith('multipart/form-data')
    ) {
      throw new BadRequestException('Image Clues require multipart/form-data');
    }
  }
}
