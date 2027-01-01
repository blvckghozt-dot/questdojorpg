-- QuestDojo RPG (D1)
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  token_hash TEXT UNIQUE,          -- device key for players who are not signed in
  account_id TEXT UNIQUE,          -- Math a Day account (account.mathaday.app), when linked
  nick TEXT NOT NULL, race TEXT NOT NULL, element TEXT NOT NULL,
  exp INTEGER NOT NULL DEFAULT 0,
  kills TEXT NOT NULL DEFAULT '{}', -- {monsterId: weekKey}
  week TEXT NOT NULL, w_clears INTEGER NOT NULL DEFAULT 0, w_wins INTEGER NOT NULL DEFAULT 0, w_battles INTEGER NOT NULL DEFAULT 0,
  p_week TEXT, p_clears INTEGER NOT NULL DEFAULT 0, p_wins INTEGER NOT NULL DEFAULT 0, -- totals of the finished previous week (p_week = its key)
  t_clears INTEGER NOT NULL DEFAULT 0, t_wins INTEGER NOT NULL DEFAULT 0, t_battles INTEGER NOT NULL DEFAULT 0,
  energy_n INTEGER NOT NULL DEFAULT 10, energy_at INTEGER NOT NULL,
  s_day TEXT, s_exp INTEGER NOT NULL DEFAULT 0, -- EXP from speed training on that Thai day
  created INTEGER NOT NULL, updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS players_week_clears ON players (week, w_clears DESC, updated);
CREATE INDEX IF NOT EXISTS players_week_wins ON players (week, w_wins DESC, updated);
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL, monster TEXT NOT NULL, seed INTEGER NOT NULL,
  started INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS runs_player ON runs (player_id, started);
-- speed training (js/dojo-speed.js)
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
