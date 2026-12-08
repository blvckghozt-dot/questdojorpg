-- Run once on the live D1 BEFORE deploying the worker that saves p_* (additive, safe for the old worker):
--   npx wrangler d1 execute questdojo --remote --file migrations/001-last-week.sql
ALTER TABLE players ADD COLUMN p_week TEXT;
ALTER TABLE players ADD COLUMN p_clears INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN p_wins INTEGER NOT NULL DEFAULT 0;
