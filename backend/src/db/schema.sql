CREATE TABLE IF NOT EXISTS branches (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  region TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  segment TEXT NOT NULL CHECK (segment IN ('retail', 'SME')),
  branch_id INTEGER NOT NULL REFERENCES branches(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS onboarding_applications (
  id INTEGER PRIMARY KEY,
  customer_name TEXT NOT NULL,
  segment TEXT NOT NULL CHECK (segment IN ('retail', 'SME')),
  branch_id INTEGER NOT NULL REFERENCES branches(id),
  status TEXT NOT NULL CHECK (status IN ('approved', 'rejected', 'pending')),
  submitted_at TEXT NOT NULL,
  decided_at TEXT
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  amount REAL NOT NULL,
  transacted_at TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('branch', 'online', 'atm', 'mobile'))
);

CREATE INDEX IF NOT EXISTS idx_apps_submitted_at ON onboarding_applications(submitted_at);
CREATE INDEX IF NOT EXISTS idx_apps_branch ON onboarding_applications(branch_id);
CREATE INDEX IF NOT EXISTS idx_txn_customer ON transactions(customer_id);
