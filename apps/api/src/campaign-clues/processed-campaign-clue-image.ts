export interface ProcessedCampaignClueImage {
  body: Buffer;
  contentHash: string;
  height: number;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
  width: number;
}
