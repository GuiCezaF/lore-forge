import type { Response } from 'express';
import type { CampaignClueImageAssetsService } from './campaign-clue-image-assets.service';

export const PRIVATE_IMAGE_CACHE_CONTROL = 'private, no-cache';
export const PRIVATE_IMAGE_VARY = 'Cookie, Authorization';

export interface PrivateClueImageResponse {
  body: Buffer | null;
  etag: string;
  mimeType: string;
  sizeBytes: number;
}

export function matchesEntityTag(
  headerValue: string | undefined,
  etag: string,
): boolean {
  if (!headerValue) {
    return false;
  }
  return headerValue.split(',').some((candidate) => {
    const normalized = candidate.trim();
    return normalized === '*' || normalized.replace(/^W\//, '') === etag;
  });
}

export async function resolvePrivateClueImage(
  imageAssetsService: CampaignClueImageAssetsService,
  imageAssetId: string,
  ifNoneMatch?: string,
): Promise<PrivateClueImageResponse> {
  const asset = await imageAssetsService.get(imageAssetId);
  const etag = `"${asset.contentHash}"`;
  if (matchesEntityTag(ifNoneMatch, etag)) {
    return {
      body: null,
      etag,
      mimeType: asset.mimeType,
      sizeBytes: asset.sizeBytes,
    };
  }
  return {
    body: await imageAssetsService.download(imageAssetId),
    etag,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
  };
}

export function sendPrivateClueImage(
  response: Response,
  image: PrivateClueImageResponse,
): void {
  response.setHeader('Cache-Control', PRIVATE_IMAGE_CACHE_CONTROL);
  response.setHeader('Vary', PRIVATE_IMAGE_VARY);
  response.setHeader('ETag', image.etag);
  if (!image.body) {
    response.status(304).end();
    return;
  }
  response.setHeader('Content-Type', image.mimeType);
  response.setHeader('Content-Length', image.body.length);
  response.send(image.body);
}
