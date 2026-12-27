-- D1 schema for the live beatthelot Worker (database beatthelot-db, binding DB).
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New','Sourcing','Negotiating','Deal Sent','Closed')),
  vehicle TEXT NOT NULL,
  condition TEXT NOT NULL,
  budget TEXT NOT NULL,
  zip TEXT NOT NULL,
  local_quote TEXT,
  timeline TEXT NOT NULL,
  payment TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  notes TEXT,
  admin_notes TEXT
);

CREATE INDEX IF NOT EXISTS leads_created_at_idx ON leads (created_at DESC);
CREATE INDEX IF NOT EXISTS leads_status_idx ON leads (status);
