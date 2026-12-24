CREATE TABLE "play_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL REFERENCES "campaigns"("id") ON DELETE CASCADE,
	"title" text,
	"status" text DEFAULT 'active' NOT NULL,
	"started_by_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
	"ended_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "play_sessions_status_check" CHECK ("status" IN ('active', 'ended'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "play_sessions_active_campaign_unique" ON "play_sessions" ("campaign_id") WHERE "status" = 'active';--> statement-breakpoint
CREATE INDEX "play_sessions_campaign_started_at_idx" ON "play_sessions" ("campaign_id", "started_at");--> statement-breakpoint
CREATE TABLE "session_feed_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL REFERENCES "play_sessions"("id") ON DELETE CASCADE,
	"campaign_id" uuid NOT NULL REFERENCES "campaigns"("id") ON DELETE CASCADE,
	"sequence" serial NOT NULL,
	"author_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
	"character_id" uuid REFERENCES "characters"("id") ON DELETE SET NULL,
	"kind" text NOT NULL,
	"visibility" text DEFAULT 'table' NOT NULL,
	"message" text,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_feed_entries_kind_check" CHECK ("kind" IN ('chat', 'dice-roll', 'clue-event', 'combat-event')),
	CONSTRAINT "session_feed_entries_visibility_check" CHECK ("visibility" IN ('table', 'gm-only'))
);
--> statement-breakpoint
CREATE INDEX "session_feed_entries_session_sequence_idx" ON "session_feed_entries" ("session_id", "sequence");--> statement-breakpoint
CREATE INDEX "session_feed_entries_session_visibility_sequence_idx" ON "session_feed_entries" ("session_id", "visibility", "sequence");
