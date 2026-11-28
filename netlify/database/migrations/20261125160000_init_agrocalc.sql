-- AgroCalc 2.0 Initial PostgreSQL Schema for Netlify Database (@netlify/database)
-- Applied automatically by Netlify during production & deploy-preview builds.

CREATE TABLE IF NOT EXISTS api_cache (
  cache_key TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  payload JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS farmer_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  village TEXT,
  mandal TEXT,
  district TEXT,
  state TEXT DEFAULT 'Telangana',
  category TEXT DEFAULT 'small',
  land_acres NUMERIC(10, 2) DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS farm_records (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES farmer_profiles(id) ON DELETE CASCADE,
  farm_name TEXT NOT NULL,
  crop TEXT,
  season TEXT,
  area_acres NUMERIC(10, 2) DEFAULT 0,
  soil_type TEXT,
  irrigation_type TEXT,
  sowing_date DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS farm_transactions (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  farm_id TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  tx_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS farm_logs (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  farm_id TEXT,
  log_type TEXT NOT NULL CHECK (log_type IN ('irrigation', 'fertilizer', 'crop')),
  summary TEXT NOT NULL,
  log_date DATE NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crop_calendar_tasks (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  farm_id TEXT,
  crop TEXT,
  task_title TEXT NOT NULL,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done')),
  reminder_days INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_news (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  tag TEXT NOT NULL,
  content TEXT NOT NULL,
  video_url TEXT,
  official_url TEXT,
  published_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_content_items (
  id TEXT PRIMARY KEY,
  item_type TEXT NOT NULL CHECK (item_type IN ('calculator', 'crop', 'scheme', 'source')),
  title TEXT NOT NULL,
  payload JSONB NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_feedback (
  id SERIAL PRIMARY KEY,
  name TEXT,
  village TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_health_logs (
  id SERIAL PRIMARY KEY,
  endpoint TEXT NOT NULL,
  provider TEXT NOT NULL,
  status_code INTEGER,
  ok BOOLEAN NOT NULL,
  latency_ms INTEGER,
  message TEXT,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_farm_tx_profile ON farm_transactions(profile_id, tx_date DESC);
CREATE INDEX IF NOT EXISTS idx_farm_logs_profile ON farm_logs(profile_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_calendar_profile ON crop_calendar_tasks(profile_id, due_date ASC);
CREATE INDEX IF NOT EXISTS idx_api_cache_exp ON api_cache(expires_at);
