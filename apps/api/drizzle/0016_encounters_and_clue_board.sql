ALTER TABLE "campaign_clues" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
CREATE TABLE "session_encounters" (
	"session_id" uuid PRIMARY KEY NOT NULL REFERENCES "play_sessions"("id") ON DELETE CASCADE,
	"round" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"active_combatant_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_encounters_round_check" CHECK ("round" >= 1),
	CONSTRAINT "session_encounters_status_check" CHECK ("status" IN ('active', 'ended'))
);--> statement-breakpoint
CREATE TABLE "encounter_combatants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL REFERENCES "play_sessions"("id") ON DELETE CASCADE,
	"source_kind" text NOT NULL,
	"character_id" uuid REFERENCES "characters"("id") ON DELETE SET NULL,
	"monster_id" uuid REFERENCES "monsters"("id") ON DELETE SET NULL,
	"name" text NOT NULL,
	"label" text,
	"monster_snapshot" jsonb,
	"current_hp" integer NOT NULL,
	"max_hp" integer NOT NULL,
	"conditions" text DEFAULT '' NOT NULL,
	"initiative" integer,
	"initiative_agility" integer,
	"is_hp_visible_to_players" boolean DEFAULT false NOT NULL,
	"insertion_order" serial NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "encounter_combatants_source_kind_check" CHECK ("source_kind" IN ('pc', 'npc', 'monster-instance')),
	CONSTRAINT "encounter_combatants_monster_snapshot_check" CHECK (("source_kind" = 'monster-instance' AND "monster_snapshot" IS NOT NULL) OR ("source_kind" <> 'monster-instance' AND "monster_snapshot" IS NULL)),
	CONSTRAINT "encounter_combatants_character_source_check" CHECK (("source_kind" IN ('pc', 'npc') AND "character_id" IS NOT NULL) OR ("source_kind" = 'monster-instance' AND "character_id" IS NULL)),
	CONSTRAINT "encounter_combatants_hp_check" CHECK ("max_hp" >= 1 AND "current_hp" >= 0 AND "current_hp" <= "max_hp")
);--> statement-breakpoint
CREATE INDEX "encounter_combatants_session_id_idx" ON "encounter_combatants" ("session_id");--> statement-breakpoint
CREATE INDEX "encounter_combatants_character_id_idx" ON "encounter_combatants" ("character_id");--> statement-breakpoint
CREATE INDEX "encounter_combatants_monster_id_idx" ON "encounter_combatants" ("monster_id");--> statement-breakpoint
CREATE UNIQUE INDEX "encounter_combatants_session_character_unique" ON "encounter_combatants" ("session_id", "character_id") WHERE "character_id" IS NOT NULL;--> statement-breakpoint
CREATE TABLE "clue_board_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL REFERENCES "campaigns"("id") ON DELETE CASCADE,
	"clue_id" uuid NOT NULL REFERENCES "campaign_clues"("id") ON DELETE CASCADE,
	"published_by_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
	"published_by_role" text NOT NULL,
	"grant_character_id" uuid REFERENCES "characters"("id") ON DELETE CASCADE,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clue_board_entries_published_by_role_check" CHECK ("published_by_role" IN ('gm', 'player')),
	CONSTRAINT "clue_board_entries_player_grant_check" CHECK (("published_by_role" = 'gm') OR ("published_by_role" = 'player' AND "grant_character_id" IS NOT NULL))
);--> statement-breakpoint
CREATE UNIQUE INDEX "clue_board_entries_campaign_clue_unique" ON "clue_board_entries" ("campaign_id", "clue_id");--> statement-breakpoint
CREATE INDEX "clue_board_entries_clue_id_idx" ON "clue_board_entries" ("clue_id");
