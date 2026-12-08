-- CareerFit Worker storage. Apply with:
-- npx wrangler d1 migrations apply careerfit --remote

CREATE TABLE IF NOT EXISTS insights (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  department TEXT NOT NULL,
  tenure TEXT,
  role_band TEXT,
  ratings_json TEXT,
  comment TEXT NOT NULL,
  verified_domain TEXT,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS early_access (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  department TEXT
);

CREATE TABLE IF NOT EXISTS rate_limit (
  ip TEXT NOT NULL,
  route TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (ip, route)
);

CREATE INDEX IF NOT EXISTS insights_status ON insights (status, created_at);
