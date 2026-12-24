import type { R2ObjectStorage } from './r2-object-storage';

export class InMemoryR2ObjectStorage implements R2ObjectStorage {
  private readonly objects = new Map<string, Buffer>();

  uploadObject(options: {
    body: Buffer;
    contentType: string;
    key: string;
  }): Promise<void> {
    this.objects.set(options.key, Buffer.from(options.body));
    return Promise.resolve();
  }

  downloadObject(key: string): Promise<Buffer> {
    const body = this.objects.get(key);
    if (!body) return Promise.reject(new Error('R2 test object not found'));
    return Promise.resolve(Buffer.from(body));
  }

  deleteObject(key: string): Promise<void> {
    this.objects.delete(key);
    return Promise.resolve();
  }
}
