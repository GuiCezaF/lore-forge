import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import sharp, { type FormatEnum } from 'sharp';
import type { ProcessedCampaignClueImage } from './processed-campaign-clue-image';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;
const SUPPORTED_FORMATS = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
} as const;

type SupportedFormat = keyof typeof SUPPORTED_FORMATS;

@Injectable()
export class CampaignClueImageProcessor {
  async process(options: {
    body: Buffer;
    mimeType: string;
  }): Promise<ProcessedCampaignClueImage> {
    if (options.body.length > MAX_IMAGE_BYTES) {
      throwInvalidImage();
    }

    try {
      const source = sharp(options.body, {
        animated: true,
        failOn: 'error',
        limitInputPixels: MAX_IMAGE_PIXELS,
      });
      const metadata = await source.metadata();
      const format = this.getSupportedFormat(metadata.format);
      const mimeType = SUPPORTED_FORMATS[format];
      const pageCount = metadata.pages ?? 1;
      const pixelCount = (metadata.width ?? 0) * (metadata.height ?? 0);

      if (
        mimeType !== options.mimeType ||
        pageCount !== 1 ||
        pixelCount < 1 ||
        pixelCount > MAX_IMAGE_PIXELS
      ) {
        throwInvalidImage();
      }

      const normalized = this.encode(source.rotate(), format);
      const { data, info } = await normalized.toBuffer({
        resolveWithObject: true,
      });

      return {
        body: data,
        contentHash: createHash('sha256').update(data).digest('hex'),
        height: info.height,
        mimeType,
        sizeBytes: data.length,
        width: info.width,
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throwInvalidImage();
    }
  }

  private encode(source: sharp.Sharp, format: SupportedFormat): sharp.Sharp {
    const encoders: Record<SupportedFormat, () => sharp.Sharp> = {
      jpeg: () => source.jpeg({ progressive: true, quality: 90 }),
      png: () => source.png({ compressionLevel: 9, palette: false }),
      webp: () => source.webp({ effort: 4, quality: 90 }),
    };
    return encoders[format]();
  }

  private getSupportedFormat(
    format: keyof FormatEnum | undefined,
  ): SupportedFormat {
    if (format && format in SUPPORTED_FORMATS) {
      return format as SupportedFormat;
    }
    throwInvalidImage();
  }
}

function throwInvalidImage(): never {
  throw new BadRequestException(
    'Only non-animated JPEG, PNG, and WebP images up to 10 MiB and 40 megapixels are allowed',
  );
}
