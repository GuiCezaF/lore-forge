import { Injectable } from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getEnvironment } from '../config/environment';
import type { R2ObjectStorage } from './r2-object-storage';

@Injectable()
export class CloudflareR2ObjectStorage implements R2ObjectStorage {
  private readonly bucket: string;
  private readonly client: S3Client;

  constructor() {
    const environment = getEnvironment();
    this.bucket = environment.R2_BUCKET;
    this.client = new S3Client({
      region: environment.R2_REGION,
      endpoint: environment.R2_ENDPOINT,
      credentials: {
        accessKeyId: environment.R2_ACCESS_KEY_ID,
        secretAccessKey: environment.R2_SECRET_ACCESS_KEY,
      },
    });
  }

  async uploadObject(options: {
    body: Buffer;
    contentType: string;
    key: string;
  }): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: options.key,
        Body: options.body,
        ContentType: options.contentType,
      }),
    );
  }

  async downloadObject(key: string): Promise<Buffer> {
    const result = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    if (!result.Body) throw new Error('R2 object body is unavailable');
    return Buffer.from(await result.Body.transformToByteArray());
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }
}
