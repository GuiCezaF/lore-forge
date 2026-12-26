import { BadRequestException } from '@nestjs/common';
import { MediaService } from './media.service';

const PNG_BODY = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
]);
const JPEG_BODY = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00]);
const WEBP_BODY = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.alloc(4),
  Buffer.from('WEBP'),
  Buffer.alloc(4),
]);

function createMediaService() {
  const returning = jest.fn().mockResolvedValue([
    {
      id: 'asset-1',
      fileName: 'image.png',
      mimeType: 'image/png',
      sizeBytes: PNG_BODY.length,
    },
  ]);
  const values = jest.fn().mockReturnValue({ returning });
  const insert = jest.fn().mockReturnValue({ values });
  const uploadObject = jest.fn().mockResolvedValue(undefined);
  const service = new MediaService(
    { insert } as never,
    { uploadObject } as never,
  );
  return { service, uploadObject };
}

describe('MediaService', () => {
  it.each([
    ['image/png', PNG_BODY],
    ['image/jpeg', JPEG_BODY],
    ['image/webp', WEBP_BODY],
  ])('accepts a valid %s signature', async (mimeType, body) => {
    const { service, uploadObject } = createMediaService();

    const asset = await service.uploadImage({
      userId: 'user-1',
      fileName: 'image.bin',
      mimeType,
      sizeBytes: body.length,
      body,
    });

    expect(asset.id).toBe('asset-1');
    expect(uploadObject).toHaveBeenCalledWith(
      expect.objectContaining({ contentType: mimeType }),
    );
  });

  it('rejects a MIME type whose signature does not match', async () => {
    const { service, uploadObject } = createMediaService();

    await expect(
      service.uploadImage({
        userId: 'user-1',
        fileName: 'image.png',
        mimeType: 'image/jpeg',
        sizeBytes: PNG_BODY.length,
        body: PNG_BODY,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(uploadObject).not.toHaveBeenCalled();
  });

  it.each([
    'image/gif',
    'image/svg+xml',
    'constructor',
    '__proto__',
    'toString',
    'hasOwnProperty',
  ])('rejects invalid MIME or prototype key %s', async (mimeType) => {
    const { service, uploadObject } = createMediaService();

    await expect(
      service.uploadImage({
        userId: 'user-1',
        fileName: 'image.bin',
        mimeType,
        sizeBytes: PNG_BODY.length,
        body: PNG_BODY,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(uploadObject).not.toHaveBeenCalled();
  });
});
