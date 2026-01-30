-- 001_initial_schema.sql
-- Full initial schema for finance-data-api

-- ============================================================
-- 1. companies
-- ============================================================
CREATE TABLE companies (
  id SERIAL PRIMARY KEY,
  cik VARCHAR(10) UNIQUE NOT NULL,
  ticker VARCHAR(10),
  name VARCHAR(255),
  sic_code VARCHAR(4),
  sector VARCHAR(100),
  industry VARCHAR(100),
  exchange VARCHAR(20),
  fiscal_year_end VARCHAR(5),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- 2. financial_facts
-- ============================================================
CREATE TABLE financial_facts (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  taxonomy VARCHAR(20),
  tag VARCHAR(255),
  value NUMERIC(20,4),
  unit VARCHAR(30),
  period_start DATE,
  period_end DATE,
  fiscal_year SMALLINT,
  fiscal_period VARCHAR(4),
  form_type VARCHAR(10),
  accession_no VARCHAR(25),
  filed_date DATE,
  frame VARCHAR(20),
  UNIQUE(company_id, tag, unit, period_end, accession_no)
);

-- ============================================================
-- 3. standardized_financials
-- ============================================================
CREATE TABLE standardized_financials (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  period_end DATE,
  fiscal_year SMALLINT,
  fiscal_period VARCHAR(4),
  form_type VARCHAR(10),
  statement_type VARCHAR(20),
  data JSONB,
  filed_date DATE,
  UNIQUE(company_id, period_end, fiscal_period, statement_type)
);

-- ============================================================
-- 4. financial_ratios
-- ============================================================
CREATE TABLE financial_ratios (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  period_end DATE,
  fiscal_period VARCHAR(4),
  is_ttm BOOLEAN DEFAULT false,
  data JSONB,
  UNIQUE(company_id, period_end, fiscal_period, is_ttm)
);

-- ============================================================
-- 5. filings
-- ============================================================
CREATE TABLE filings (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  accession_no VARCHAR(25) UNIQUE,
  form_type VARCHAR(10),
  filed_date DATE,
  accepted_date TIMESTAMP,
  document_url TEXT,
  period_of_report DATE
);

-- ============================================================
-- 6. insider_transactions
-- ============================================================
CREATE TABLE insider_transactions (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  owner_name VARCHAR(255),
  owner_cik VARCHAR(10),
  transaction_date DATE,
  transaction_type VARCHAR(10),
  shares NUMERIC(15,2),
  price_per_share NUMERIC(10,4),
  total_value NUMERIC(20,4),
  form_type VARCHAR(5)
);

-- ============================================================
-- 7. institutional_holdings
-- ============================================================
CREATE TABLE institutional_holdings (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  holder_name VARCHAR(255),
  holder_cik VARCHAR(10),
  shares BIGINT,
  value NUMERIC(20,2),
  report_date DATE,
  filed_date DATE,
  UNIQUE(company_id, holder_cik, report_date)
);

-- ============================================================
-- 8. users
-- ============================================================
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  plan VARCHAR(20) DEFAULT 'free',
  stripe_customer_id VARCHAR(50),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- 9. api_keys
-- ============================================================
CREATE TABLE api_keys (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  key_hash VARCHAR(64) UNIQUE NOT NULL,
  key_prefix VARCHAR(8),
  name VARCHAR(100),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  last_used_at TIMESTAMP
);

-- ============================================================
-- 10. api_usage
-- ============================================================
CREATE TABLE api_usage (
  id SERIAL PRIMARY KEY,
  api_key_id INTEGER NOT NULL REFERENCES api_keys(id),
  endpoint VARCHAR(100),
  timestamp TIMESTAMP DEFAULT NOW(),
  response_time INTEGER,
  status_code SMALLINT
);

-- ============================================================
-- Indexes
-- ============================================================
CREATE INDEX idx_financial_facts_company_tag_period ON financial_facts(company_id, tag, period_end);
CREATE INDEX idx_standardized_financials_company_stmt_period ON standardized_financials(company_id, statement_type, period_end);
CREATE INDEX idx_financial_ratios_company_period ON financial_ratios(company_id, period_end);
CREATE INDEX idx_api_keys_key_hash ON api_keys(key_hash);
CREATE INDEX idx_api_usage_key_timestamp ON api_usage(api_key_id, timestamp);

