ALTER TABLE "rule_options" ADD COLUMN "data" jsonb DEFAULT '{}'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "prestige_points" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "characters" ADD CONSTRAINT "characters_prestige_points_check" CHECK ("prestige_points" >= 0 AND "prestige_points" <= 9999);
--> statement-breakpoint
ALTER TABLE "character_edit_drafts" ADD COLUMN "prestige_points" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "character_edit_drafts" ADD CONSTRAINT "character_edit_drafts_prestige_points_check" CHECK ("prestige_points" >= 0 AND "prestige_points" <= 9999);
--> statement-breakpoint
ALTER TABLE "character_inventory" ADD COLUMN "category" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "character_inventory" ADD CONSTRAINT "character_inventory_category_check" CHECK ("category" >= 0 AND "category" <= 4);
--> statement-breakpoint
UPDATE "character_inventory" AS ci
SET "category" = (i."data"->>'category')::integer
FROM "items" AS i
WHERE ci."item_id" = i."id"
  AND (i."data"->>'category') ~ '^[0-4]$';
--> statement-breakpoint
UPDATE "characters" SET "origin" = 'artista' WHERE "origin" = 'ludico';
--> statement-breakpoint
UPDATE "character_edit_drafts" SET "origin" = 'artista' WHERE "origin" = 'ludico';
--> statement-breakpoint
DELETE FROM "rule_origins"
WHERE "ruleset_version" = 'op-rpg-1.3' AND "slug" = 'ludico';
--> statement-breakpoint
INSERT INTO "rule_origins" ("ruleset_version", "slug", "name") VALUES
  ('op-rpg-1.3', 'investigador', 'Investigador'),
  ('op-rpg-1.3', 'lutador', 'Lutador')
ON CONFLICT ("ruleset_version", "slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "rule_origin_skill_grants" ("origin_id", "skill_slug")
SELECT o.id, v.skill_slug
FROM "rule_origins" o
JOIN (VALUES
  ('investigador', 'investigacao'),
  ('investigador', 'percepcao'),
  ('lutador', 'luta'),
  ('lutador', 'reflexos')
) AS v(origin_slug, skill_slug) ON v.origin_slug = o.slug
WHERE o.ruleset_version = 'op-rpg-1.3'
ON CONFLICT ("origin_id", "skill_slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "rule_paths" ("class_id", "slug", "name", "min_nex")
SELECT c.id, v.slug, v.name, 10
FROM "rule_classes" c
JOIN (VALUES
  ('combatente', 'operacoes-especiais', 'Operações Especiais'),
  ('combatente', 'tropa-de-choque', 'Tropa de Choque'),
  ('ocultista', 'intuitivo', 'Intuitivo')
) AS v(class_slug, slug, name) ON v.class_slug = c.slug
WHERE c.ruleset_version = 'op-rpg-1.3'
ON CONFLICT ("class_id", "slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "rule_options" ("ruleset_version", "kind", "slug", "name", "min_nex", "max_rank", "required_class_slug") VALUES
  ('op-rpg-1.3', 'power', 'aprender-ritual', 'Aprender Ritual', 5, 5, NULL),
  ('op-rpg-1.3', 'power', 'transcender', 'Transcender', 15, 6, NULL)
ON CONFLICT ("ruleset_version", "kind", "slug") DO NOTHING;
--> statement-breakpoint
UPDATE "rule_options"
SET "required_class_slug" = NULL
WHERE "ruleset_version" = 'op-rpg-1.3' AND "kind" = 'ritual';
--> statement-breakpoint
UPDATE "rule_options"
SET "min_nex" = 55
WHERE "ruleset_version" = 'op-rpg-1.3' AND "kind" = 'ritual' AND "min_nex" = 50;
--> statement-breakpoint
UPDATE "rule_options"
SET "min_nex" = 85
WHERE "ruleset_version" = 'op-rpg-1.3' AND "kind" = 'ritual' AND "min_nex" = 75;
