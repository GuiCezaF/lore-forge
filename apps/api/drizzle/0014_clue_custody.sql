CREATE TABLE "clue_grants" (
  "clue_id" uuid PRIMARY KEY NOT NULL REFERENCES "campaign_clues"("id") ON DELETE CASCADE,
  "character_id" uuid NOT NULL REFERENCES "characters"("id") ON DELETE RESTRICT,
  "granted_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "clue_grants_character_id_idx" ON "clue_grants" ("character_id");--> statement-breakpoint
CREATE TABLE "clue_custody_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "clue_id" uuid NOT NULL REFERENCES "campaign_clues"("id") ON DELETE CASCADE,
  "action" text NOT NULL,
  "actor_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "from_character_id" uuid REFERENCES "characters"("id") ON DELETE RESTRICT,
  "to_character_id" uuid REFERENCES "characters"("id") ON DELETE RESTRICT,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "clue_custody_events_action_check" CHECK ("action" IN ('deliver', 'transfer', 'reclaim'))
);--> statement-breakpoint
CREATE INDEX "clue_custody_events_clue_created_at_idx" ON "clue_custody_events" ("clue_id", "created_at");
