-- AgroCalc Gold & Silver Module (IBJA Official Benchmark Storage & Audit Trail)

CREATE TABLE IF NOT EXISTS bullion_rates (
  id SERIAL PRIMARY KEY,
  metal TEXT NOT NULL CHECK (metal IN ('gold', 'silver')),
  purity TEXT NOT NULL CHECK (purity IN ('999', '995', '916', '750', '585')),
  rate NUMERIC(12, 2) NOT NULL CHECK (rate > 0),
  unit TEXT NOT NULL CHECK (unit IN ('10g', '1kg')),
  session TEXT NOT NULL CHECK (session IN ('AM', 'PM')),
  rate_date DATE NOT NULL,
  published_at TIMESTAMPTZ NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source TEXT NOT NULL DEFAULT 'IBJA Official API',
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (metal, purity, session, rate_date)
);

CREATE INDEX IF NOT EXISTS idx_bullion_lookup
  ON bullion_rates (metal, purity, session, rate_date DESC);

CREATE TABLE IF NOT EXISTS bullion_fetch_logs (
  id SERIAL PRIMARY KEY,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('scheduled', 'manual', 'on_demand')),
  ok BOOLEAN NOT NULL,
  status_code INTEGER,
  records_upserted INTEGER NOT NULL DEFAULT 0,
  is_holiday_or_weekend BOOLEAN NOT NULL DEFAULT FALSE,
  message TEXT NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bullion_audit_log (
  id SERIAL PRIMARY KEY,
  bullion_rate_id INTEGER REFERENCES bullion_rates(id) ON DELETE SET NULL,
  metal TEXT NOT NULL,
  purity TEXT NOT NULL,
  session TEXT NOT NULL,
  rate_date DATE NOT NULL,
  old_rate NUMERIC(12, 2),
  new_rate NUMERIC(12, 2) NOT NULL,
  reason TEXT NOT NULL,
  corrected_by TEXT NOT NULL,
  corrected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
