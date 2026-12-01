-- P7 / R-023: PlayStation bet metadata + countdown + game form templates

ALTER TABLE "bets" ADD COLUMN IF NOT EXISTS "ps_mode" TEXT;
ALTER TABLE "bets" ADD COLUMN IF NOT EXISTS "console_type" TEXT;
ALTER TABLE "bets" ADD COLUMN IF NOT EXISTS "game_title" TEXT;
ALTER TABLE "bets" ADD COLUMN IF NOT EXISTS "game_edition" TEXT;
ALTER TABLE "bets" ADD COLUMN IF NOT EXISTS "creator_team" TEXT;
ALTER TABLE "bets" ADD COLUMN IF NOT EXISTS "creator_ea_id" TEXT;
ALTER TABLE "bets" ADD COLUMN IF NOT EXISTS "opponent_team" TEXT;
ALTER TABLE "bets" ADD COLUMN IF NOT EXISTS "opponent_ea_id" TEXT;
ALTER TABLE "bets" ADD COLUMN IF NOT EXISTS "match_duration_minutes" INTEGER NOT NULL DEFAULT 6;
ALTER TABLE "bets" ADD COLUMN IF NOT EXISTS "accepted_at" TIMESTAMP(3);
ALTER TABLE "bets" ADD COLUMN IF NOT EXISTS "score_deadline_at" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "gaming_game_forms" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "console_type" TEXT NOT NULL,
    "game_title" TEXT NOT NULL,
    "game_edition" TEXT,
    "play_modes" TEXT[] DEFAULT ARRAY['ONLINE', 'LOCAL']::TEXT[],
    "requires_ea_id" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "gaming_game_forms_pkey" PRIMARY KEY ("id")
);

INSERT INTO "gaming_game_forms" ("id", "console_type", "game_title", "game_edition", "play_modes", "requires_ea_id", "is_active", "sort_order", "updated_at")
VALUES
  ('ggf_ps5_fc26', 'PlayStation 5', 'EA SPORTS FC', '26', ARRAY['ONLINE', 'LOCAL']::TEXT[], true, true, 1, CURRENT_TIMESTAMP),
  ('ggf_ps5_fc25', 'PlayStation 5', 'EA SPORTS FC', '25', ARRAY['ONLINE', 'LOCAL']::TEXT[], true, true, 2, CURRENT_TIMESTAMP),
  ('ggf_ps4_fc26', 'PlayStation 4', 'EA SPORTS FC', '26', ARRAY['ONLINE', 'LOCAL']::TEXT[], true, true, 3, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
