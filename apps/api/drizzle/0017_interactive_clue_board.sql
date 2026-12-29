ALTER TABLE "clue_board_entries" ADD COLUMN "position_x" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "clue_board_entries" ADD COLUMN "position_y" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "clue_board_entries" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "clue_board_entries" ADD CONSTRAINT "clue_board_entries_position_x_check" CHECK ("position_x" >= -5000 AND "position_x" <= 5000);--> statement-breakpoint
ALTER TABLE "clue_board_entries" ADD CONSTRAINT "clue_board_entries_position_y_check" CHECK ("position_y" >= -5000 AND "position_y" <= 5000);--> statement-breakpoint
CREATE TABLE "clue_board_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL REFERENCES "campaigns"("id") ON DELETE CASCADE,
	"author_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"author_role" text NOT NULL,
	"text" text NOT NULL,
	"paper_color" text NOT NULL,
	"text_color" text NOT NULL,
	"position_x" integer DEFAULT 0 NOT NULL,
	"position_y" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clue_board_notes_author_role_check" CHECK ("author_role" IN ('gm', 'player')),
	CONSTRAINT "clue_board_notes_text_length_check" CHECK (char_length("text") >= 1 AND char_length("text") <= 300),
	CONSTRAINT "clue_board_notes_paper_color_check" CHECK ("paper_color" ~ '^#[0-9a-f]{6}$'),
	CONSTRAINT "clue_board_notes_text_color_check" CHECK ("text_color" ~ '^#[0-9a-f]{6}$'),
	CONSTRAINT "clue_board_notes_position_x_check" CHECK ("position_x" >= -5000 AND "position_x" <= 5000),
	CONSTRAINT "clue_board_notes_position_y_check" CHECK ("position_y" >= -5000 AND "position_y" <= 5000)
);--> statement-breakpoint
CREATE INDEX "clue_board_notes_campaign_id_idx" ON "clue_board_notes" ("campaign_id");--> statement-breakpoint
CREATE TABLE "clue_board_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL REFERENCES "campaigns"("id") ON DELETE CASCADE,
	"source_kind" text NOT NULL,
	"source_clue_entry_id" uuid REFERENCES "clue_board_entries"("id") ON DELETE CASCADE,
	"source_note_id" uuid REFERENCES "clue_board_notes"("id") ON DELETE CASCADE,
	"target_kind" text NOT NULL,
	"target_clue_entry_id" uuid REFERENCES "clue_board_entries"("id") ON DELETE CASCADE,
	"target_note_id" uuid REFERENCES "clue_board_notes"("id") ON DELETE CASCADE,
	"pair_key" text NOT NULL,
	"label" text,
	"thread_color" text NOT NULL,
	"label_text_color" text NOT NULL,
	"created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clue_board_connections_source_kind_check" CHECK ("source_kind" IN ('clue', 'note')),
	CONSTRAINT "clue_board_connections_target_kind_check" CHECK ("target_kind" IN ('clue', 'note')),
	CONSTRAINT "clue_board_connections_source_ref_check" CHECK (("source_kind" = 'clue' AND "source_clue_entry_id" IS NOT NULL AND "source_note_id" IS NULL) OR ("source_kind" = 'note' AND "source_note_id" IS NOT NULL AND "source_clue_entry_id" IS NULL)),
	CONSTRAINT "clue_board_connections_target_ref_check" CHECK (("target_kind" = 'clue' AND "target_clue_entry_id" IS NOT NULL AND "target_note_id" IS NULL) OR ("target_kind" = 'note' AND "target_note_id" IS NOT NULL AND "target_clue_entry_id" IS NULL)),
	CONSTRAINT "clue_board_connections_no_self_loop_check" CHECK (NOT ("source_kind" = "target_kind" AND COALESCE("source_clue_entry_id", "source_note_id") = COALESCE("target_clue_entry_id", "target_note_id"))),
	CONSTRAINT "clue_board_connections_label_length_check" CHECK ("label" IS NULL OR (char_length("label") >= 1 AND char_length("label") <= 60)),
	CONSTRAINT "clue_board_connections_thread_color_check" CHECK ("thread_color" ~ '^#[0-9a-f]{6}$'),
	CONSTRAINT "clue_board_connections_label_text_color_check" CHECK ("label_text_color" ~ '^#[0-9a-f]{6}$')
);--> statement-breakpoint
CREATE UNIQUE INDEX "clue_board_connections_campaign_pair_unique" ON "clue_board_connections" ("campaign_id", "pair_key");--> statement-breakpoint
CREATE INDEX "clue_board_connections_campaign_id_idx" ON "clue_board_connections" ("campaign_id");--> statement-breakpoint
CREATE INDEX "clue_board_connections_source_clue_entry_idx" ON "clue_board_connections" ("source_clue_entry_id");--> statement-breakpoint
CREATE INDEX "clue_board_connections_target_clue_entry_idx" ON "clue_board_connections" ("target_clue_entry_id");--> statement-breakpoint
CREATE INDEX "clue_board_connections_source_note_idx" ON "clue_board_connections" ("source_note_id");--> statement-breakpoint
CREATE INDEX "clue_board_connections_target_note_idx" ON "clue_board_connections" ("target_note_id");
