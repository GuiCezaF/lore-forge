import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { CampaignClueImageProcessor } from './campaign-clue-image-processor';

describe('CampaignClueImageProcessor', () => {
  const processor = new CampaignClueImageProcessor();

  it.each([
    ['jpeg', 'image/jpeg'],
    ['png', 'image/png'],
    ['webp', 'image/webp'],
  ] as const)('normalizes real %s images', async (format, mimeType) => {
    const input = await sharp({
      create: {
        width: 12,
        height: 8,
        channels: 3,
        background: '#7f1d1d',
      },
    })
      .toFormat(format)
      .toBuffer();

    const result = await processor.process({ body: input, mimeType });

    expect(result.mimeType).toBe(mimeType);
    expect(result.width).toBe(12);
    expect(result.height).toBe(8);
    expect(result.sizeBytes).toBe(result.body.length);
    expect(result.contentHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('rejects a valid image declared with a false MIME type', async () => {
    const input = await sharp({
      create: {
        width: 4,
        height: 4,
        channels: 3,
        background: '#000000',
      },
    })
      .png()
      .toBuffer();

    await expect(
      processor.process({ body: input, mimeType: 'image/jpeg' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([
    [
      'SVG',
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
      'image/svg+xml',
    ],
    ['truncated image', Buffer.from([0xff, 0xd8, 0xff]), 'image/jpeg'],
  ])('rejects %s input', async (_name, body, mimeType) => {
    await expect(processor.process({ body, mimeType })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects animated WebP input', async () => {
    const animatedGif = Buffer.from(
      '47494638396101000100800000000000ffffff21f904000a0000002c000000000100010000020244010021f904000a0000002c00000000010001000002024c01003b',
      'hex',
    );
    const animated = await sharp(animatedGif, { animated: true })
      .webp()
      .toBuffer();

    await expect(
      processor.process({ body: animated, mimeType: 'image/webp' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects input larger than 10 MiB before decoding it', async () => {
    await expect(
      processor.process({
        body: Buffer.alloc(10 * 1024 * 1024 + 1),
        mimeType: 'image/png',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects images larger than 40 megapixels', async () => {
    const input = await sharp({
      create: {
        width: 8_001,
        height: 5_000,
        channels: 3,
        background: '#000000',
      },
    })
      .png()
      .toBuffer();

    await expect(
      processor.process({ body: input, mimeType: 'image/png' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('corrects orientation and strips input metadata', async () => {
    const input = await sharp({
      create: {
        width: 10,
        height: 20,
        channels: 3,
        background: '#7f1d1d',
      },
    })
      .jpeg()
      .withMetadata({ orientation: 6, exif: { IFD0: { Artist: 'LoreForge' } } })
      .toBuffer();

    const result = await processor.process({
      body: input,
      mimeType: 'image/jpeg',
    });
    const metadata = await sharp(result.body).metadata();

    expect([result.width, result.height]).toEqual([20, 10]);
    expect(metadata.orientation).toBeUndefined();
    expect(metadata.exif).toBeUndefined();
    expect(result.body.includes(Buffer.from('LoreForge'))).toBe(false);
  });
});
