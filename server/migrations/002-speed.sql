-- Speed training: EXP earned today (daily cap), runs handed out, and best results per board and week. Safe before the new code goes live.
ALTER TABLE players ADD COLUMN s_day TEXT;
ALTER TABLE players ADD COLUMN s_exp INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS speed_runs (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL, board TEXT NOT NULL, seed INTEGER NOT NULL,
  started INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS speed_runs_player ON speed_runs (player_id, started);
CREATE TABLE IF NOT EXISTS speed_best (
  board TEXT NOT NULL, period TEXT NOT NULL,   -- 'all' or a week key
  player_id TEXT NOT NULL, points INTEGER NOT NULL, ms INTEGER NOT NULL, ok INTEGER NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (board, period, player_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS speed_best_rank ON speed_best (board, period, points DESC, ms, at);
CREATE INDEX IF NOT EXISTS speed_best_player ON speed_best (player_id, period);
