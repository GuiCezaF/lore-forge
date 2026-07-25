export interface R2ObjectStorage {
  deleteObject(key: string): Promise<void>;
  downloadObject(key: string): Promise<Buffer>;
  uploadObject(options: {
    body: Buffer;
    contentType: string;
    key: string;
  }): Promise<void>;
}
