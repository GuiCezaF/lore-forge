ALTER TABLE "media_assets" ADD COLUMN "content_hash" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "width" integer;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "height" integer;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "storage_state" text DEFAULT 'uploaded' NOT NULL;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "storage_error" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "cleanup_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_storage_state_check" CHECK ("storage_state" IN ('pending-upload', 'uploaded', 'cleanup-pending', 'deleted'));--> statement-breakpoint
ALTER TABLE "campaign_clues" DROP CONSTRAINT "campaign_clues_kind_check";--> statement-breakpoint
ALTER TABLE "campaign_clues" DROP CONSTRAINT "campaign_clues_style_check";--> statement-breakpoint
ALTER TABLE "campaign_clues" ALTER COLUMN "content" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_clues" ALTER COLUMN "style" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_clues" ALTER COLUMN "style" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "campaign_clues" ADD COLUMN "image_asset_id" uuid;--> statement-breakpoint
ALTER TABLE "campaign_clues" ADD COLUMN "alt_text" text;--> statement-breakpoint
ALTER TABLE "campaign_clues" ADD COLUMN "transcription" text;--> statement-breakpoint
ALTER TABLE "campaign_clues" ADD CONSTRAINT "campaign_clues_image_asset_id_media_assets_id_fk" FOREIGN KEY ("image_asset_id") REFERENCES "public"."media_assets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_clues" ADD CONSTRAINT "campaign_clues_kind_check" CHECK ("kind" IN ('text', 'image'));--> statement-breakpoint
ALTER TABLE "campaign_clues" ADD CONSTRAINT "campaign_clues_style_check" CHECK ("style" IS NULL OR "style" IN ('plain-document', 'handwritten-letter', 'typewritten-report', 'newspaper-clipping', 'confidential-dossier'));--> statement-breakpoint
ALTER TABLE "campaign_clues" ADD CONSTRAINT "campaign_clues_content_kind_check" CHECK (
  (
    "kind" = 'text'
    AND "content" IS NOT NULL
    AND "style" IS NOT NULL
    AND "image_asset_id" IS NULL
    AND "alt_text" IS NULL
    AND "transcription" IS NULL
  )
  OR
  (
    "kind" = 'image'
    AND "content" IS NULL
    AND "style" IS NULL
    AND "image_asset_id" IS NOT NULL
    AND length(btrim("alt_text")) BETWEEN 1 AND 2000
  )
);--> statement-breakpoint
CREATE INDEX "campaign_clues_image_asset_id_idx" ON "campaign_clues" ("image_asset_id");
