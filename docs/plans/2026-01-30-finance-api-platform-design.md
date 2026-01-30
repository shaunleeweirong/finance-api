# Finance Data API Platform — Design Document

**Date:** 2026-01-30
**Status:** Draft

## Overview

A financial data API platform that serves SEC EDGAR fundamental data to fintech developers at disruptive pricing. Targets the B2D (Business-to-Developer) market with a product-led growth model.

## Key Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Target user | Fintech startups & developers | B2D model proven by Stripe/Plaid, $44.7B fintech funding H1 2025 |
| Differentiator | Price disruption | Zero data cost via free EDGAR data, undercut FMP/Alpha Vantage |
| Data source | SEC EDGAR bulk downloads | Free, legal, structured XBRL data for every US public company |
| Launch scope | Fundamentals only | EDGAR covers full financial statements, defer market data to later |
| Backend stack | Node.js + TypeScript + Fastify | API-first, fast, strong typing for financial data |
| Frontend stack | Next.js + shadcn/ui v4 + Tailwind CSS | Developer dashboard, docs site, marketing pages |
| Database | PostgreSQL + Redis | Postgres for structured financial data, Redis for caching + rate limiting |
| Monetization | API keys + usage-based billing | Free tier (500/day) + paid tiers via Stripe |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    DATA INGESTION LAYER                  │
│                                                         │
│  ┌─────────────┐    ┌──────────────┐    ┌────────────┐  │
│  │ Bulk Loader │    │ Daily Sync   │    │  XBRL      │  │
│  │ (one-time)  │    │ (nightly     │    │  Parser &  │  │
│  │             │    │  cron job)   │    │  Normalizer│  │
│  └──────┬──────┘    └──────┬───────┘    └─────┬──────┘  │
│         └──────────────────┴──────────────────┘         │
│                            │                            │
├────────────────────────────▼────────────────────────────┤
│                    STORAGE LAYER                        │
│                                                         │
│  ┌──────────────────┐       ┌─────────────────────┐     │
│  │   PostgreSQL     │       │      Redis          │     │
│  │                  │       │                     │     │
│  │  - Companies     │       │  - Response cache   │     │
│  │  - Financials    │       │  - Rate limiting    │     │
│  │  - Filings       │       │  - API key lookup   │     │
│  │  - Users/Keys    │       │  - Usage counters   │     │
│  └──────────────────┘       └─────────────────────┘     │
│                                                         │
├─────────────────────────────────────────────────────────┤
│                    API LAYER (Fastify)                   │
│                                                         │
│  ┌────────────┐ ┌──────────┐ ┌───────────┐ ┌────────┐  │
│  │ Auth       │ │ Rate     │ │ Request   │ │ Route  │  │
│  │ Middleware │ │ Limiter  │ │ Validator │ │ Handler│  │
│  └─────┬──────┘ └────┬─────┘ └─────┬─────┘ └───┬────┘  │
│        └──────────────┴─────────────┴───────────┘       │
│                            │                            │
├────────────────────────────▼────────────────────────────┤
│               FRONTEND (Next.js + shadcn/ui)            │
│                                                         │
│  Dashboard · API Docs · Marketing · Auth Pages          │
└─────────────────────────────────────────────────────────┘
```

Three layers: data ingestion (gets and processes EDGAR data), storage (Postgres + Redis), API (Fastify serving the endpoints), and a Next.js frontend for the developer-facing dashboard and marketing site.

---

## API Endpoints

### Company Info

```
GET /v1/profile/:ticker                    Company profile
GET /v1/search?query=&exchange=&limit=     Search by name
GET /v1/search-ticker?query=&limit=        Search by ticker
GET /v1/stock-screener?sector=&limit=      Screener
```

### Financial Statements (Standardized)

```
GET /v1/income-statement/:ticker?period=&limit=&datatype=
GET /v1/balance-sheet-statement/:ticker?period=&limit=&datatype=
GET /v1/cash-flow-statement/:ticker?period=&limit=&datatype=
```

### Financial Statements (As Reported)

```
GET /v1/income-statement-as-reported/:ticker?period=&limit=&datatype=
GET /v1/balance-sheet-statement-as-reported/:ticker?period=&limit=&datatype=
GET /v1/cash-flow-statement-as-reported/:ticker?period=&limit=&datatype=
GET /v1/financial-statement-full-as-reported/:ticker?period=
```

### Analysis

```
GET /v1/ratios/:ticker?period=&limit=
GET /v1/ratios-ttm/:ticker
GET /v1/key-metrics/:ticker?period=&limit=
GET /v1/key-metrics-ttm/:ticker
GET /v1/enterprise-values/:ticker?period=&limit=
GET /v1/discounted-cash-flow/:ticker
GET /v1/rating/:ticker
```

### Growth

```
GET /v1/income-statement-growth/:ticker?limit=
GET /v1/balance-sheet-statement-growth/:ticker?limit=
GET /v1/cash-flow-statement-growth/:ticker?limit=
GET /v1/financial-growth/:ticker?period=&limit=
```

### SEC Filings & Insider Trading

```
GET /v1/sec-filings/:ticker?type=&limit=
GET /v1/rss-feed?limit=
GET /v1/insider-trading?symbol=&limit=
```

### Institutional Holdings

```
GET /v1/institutional-holder/:ticker
GET /v1/mutual-fund-holder/:ticker
GET /v1/form-thirteen/:cik?date=
GET /v1/shares-float?symbol=
```

### CIK Mapping

```
GET /v1/cik-list
GET /v1/cik-search/:name
GET /v1/cik-company/:ticker
```

### Index Constituents

```
GET /v1/sp500-constituent
GET /v1/nasdaq-constituent
GET /v1/dowjones-constituent
```

### Design Principles

- Flat URL structure (`/v1/income-statement/AAPL`) matching industry convention.
- `period=quarter|annual` and `limit` as consistent query params across all endpoints.
- `datatype=json|csv` supported on all statement endpoints.
- Ticker-first in URLs, CIK mapping handled by separate endpoints.
- Consistent JSON response envelope: `{ "data": [...], "meta": { "total", "limit", "offset" } }`.
- Versioned with `/v1/` prefix.

---

## Data Ingestion Pipeline

### Initial Load (one-time)

1. Download `companyfacts.zip` (~1 GB, ~15,000 JSON files)
2. Download `submissions.zip` (filing history for every filer)
3. Parse and deduplicate — keep only the most recent filing for each (company, tag, period) tuple
4. Normalize XBRL tags to standardized schema via tag mapping table
5. Compute derived metrics (ratios, growth rates, TTM)
6. Build CIK-to-ticker mapping table
7. Load into PostgreSQL

### Daily Sync (nightly cron, ~3:30am ET)

1. Re-download `companyfacts.zip` (rebuilt at 3am ET)
2. Diff against existing data — only process changed files
3. Parse, deduplicate, normalize new/updated filings
4. Recompute derived metrics for affected companies
5. Invalidate Redis cache for affected tickers

### Real-time Updates (optional)

1. Poll SEC RSS feed every 60 seconds
2. When new filing detected, fetch that company's companyfacts JSON via API
3. Process and load incrementally

### Key Concerns

- **Tag normalization** — Companies use different XBRL tags for the same concept. A mapping table translates ~750 tags to standardized field names. This is the core IP.
- **Deduplication** — For each (CIK, tag, period), keep the fact from the most recently filed form using `accn` and `filed` date.
- **Fiscal year alignment** — Companies have different fiscal year ends. Use the `frame` field and handle edge cases.

---

## Database Schema

### Core Tables

```sql
companies
├── id              SERIAL PRIMARY KEY
├── cik             VARCHAR(10) UNIQUE NOT NULL
├── ticker          VARCHAR(10)
├── name            VARCHAR(255)
├── sic_code        VARCHAR(4)
├── sector          VARCHAR(100)
├── industry        VARCHAR(100)
├── exchange        VARCHAR(20)
├── fiscal_year_end VARCHAR(5)
├── created_at      TIMESTAMP
└── updated_at      TIMESTAMP

financial_facts  (raw XBRL as-reported data)
├── id              SERIAL PRIMARY KEY
├── company_id      FK → companies
├── taxonomy        VARCHAR(20)
├── tag             VARCHAR(255)
├── value           NUMERIC(20,4)
├── unit            VARCHAR(30)
├── period_start    DATE
├── period_end      DATE
├── fiscal_year     SMALLINT
├── fiscal_period   VARCHAR(4)
├── form_type       VARCHAR(10)
├── accession_no    VARCHAR(25)
├── filed_date      DATE
├── frame           VARCHAR(20)
└── UNIQUE(company_id, tag, unit, period_end, accession_no)

standardized_financials  (normalized, comparable across companies)
├── id              SERIAL PRIMARY KEY
├── company_id      FK → companies
├── period_end      DATE
├── fiscal_year     SMALLINT
├── fiscal_period   VARCHAR(4)
├── form_type       VARCHAR(10)
├── statement_type  VARCHAR(20)       -- income, balance, cashflow
├── data            JSONB
├── filed_date      DATE
└── UNIQUE(company_id, period_end, fiscal_period, statement_type)

financial_ratios
├── id              SERIAL PRIMARY KEY
├── company_id      FK → companies
├── period_end      DATE
├── fiscal_period   VARCHAR(4)
├── is_ttm          BOOLEAN DEFAULT false
├── data            JSONB
└── UNIQUE(company_id, period_end, fiscal_period, is_ttm)

filings
├── id              SERIAL PRIMARY KEY
├── company_id      FK → companies
├── accession_no    VARCHAR(25) UNIQUE
├── form_type       VARCHAR(10)
├── filed_date      DATE
├── accepted_date   TIMESTAMP
├── document_url    TEXT
└── period_of_report DATE

insider_transactions
├── id              SERIAL PRIMARY KEY
├── company_id      FK → companies
├── owner_name      VARCHAR(255)
├── owner_cik       VARCHAR(10)
├── transaction_date DATE
├── transaction_type VARCHAR(10)
├── shares          NUMERIC(15,2)
├── price_per_share NUMERIC(10,4)
├── total_value     NUMERIC(20,4)
└── form_type       VARCHAR(5)

institutional_holdings
├── id              SERIAL PRIMARY KEY
├── company_id      FK → companies
├── holder_name     VARCHAR(255)
├── holder_cik      VARCHAR(10)
├── shares          BIGINT
├── value           NUMERIC(20,2)
├── report_date     DATE
├── filed_date      DATE
└── UNIQUE(company_id, holder_cik, report_date)
```

### Auth & Billing Tables

```sql
users
├── id              SERIAL PRIMARY KEY
├── email           VARCHAR(255) UNIQUE
├── password_hash   VARCHAR(255)
├── plan            VARCHAR(20)
├── stripe_customer_id VARCHAR(50)
├── created_at      TIMESTAMP
└── updated_at      TIMESTAMP

api_keys
├── id              SERIAL PRIMARY KEY
├── user_id         FK → users
├── key_hash        VARCHAR(64) UNIQUE
├── key_prefix      VARCHAR(8)
├── name            VARCHAR(100)
├── is_active       BOOLEAN DEFAULT true
├── created_at      TIMESTAMP
└── last_used_at    TIMESTAMP

api_usage
├── id              SERIAL PRIMARY KEY
├── api_key_id      FK → api_keys
├── endpoint        VARCHAR(100)
├── timestamp       TIMESTAMP
├── response_time   INTEGER
└── status_code     SMALLINT
```

### Key Design Decisions

- **JSONB for financial data** — Flexible storage for varying statement fields, queryable in Postgres.
- **Two-layer financial data** — `financial_facts` (raw XBRL) and `standardized_financials` (normalized). Serves both "as reported" and "standardized" endpoints.
- **API keys stored as SHA-256 hashes** — Never store raw keys.
- **Separate usage table** — Redis for real-time rate limiting, PostgreSQL table for billing aggregation.

### Key Indexes

```
financial_facts:           (company_id, tag, period_end)
standardized_financials:   (company_id, statement_type, period_end)
financial_ratios:          (company_id, period_end)
api_keys:                  (key_hash)
api_usage:                 (api_key_id, timestamp)
```

---

## Authentication, Rate Limiting & Billing

### Request Lifecycle

1. Extract API key from `?apikey=` query param or `X-API-Key` header
2. SHA-256 hash the key, lookup in Redis cache (miss → query Postgres → cache 5 min)
3. Rate limit check via Redis (per-second burst + daily quota)
4. Route handler → query Postgres / Redis response cache → return response
5. Async: log usage to `api_usage` table
6. Nightly: aggregate usage → report to Stripe for billing

### Pricing Tiers

| | Free | Starter | Pro | Enterprise |
|---|---|---|---|---|
| Price | $0 | $9/mo | $29/mo | Custom |
| Daily requests | 500 | 5,000 | 50,000 | Unlimited |
| Rate limit | 5/sec | 30/sec | 100/sec | Custom |
| Endpoints | All standard | All standard | All + bulk | All + bulk + priority |
| Data format | JSON | JSON + CSV | JSON + CSV | JSON + CSV |

### Redis Structures for Rate Limiting

```
ratelimit:{keyHash}:second:{timestamp}  → Counter, TTL 2s (burst)
ratelimit:{keyHash}:daily:{date}        → Counter, TTL 25h (quota)
apikey:{keyHash}                        → Hash { userId, plan, limits }
```

### Overage Handling

- **Free tier**: Hard block at quota. Return 429 with upgrade message.
- **Paid tiers**: Soft limit. Allow overage, bill at $1 per 1,000 additional requests.

### Stripe Integration

- User signup → create Stripe Customer
- Plan upgrade → create Stripe Subscription (base + metered overage)
- Nightly job → aggregate usage → report to Stripe Usage Records API
- Downgrade/cancel → Stripe webhook → update plan → adjust Redis rate limits

---

## Frontend — Developer Dashboard (Next.js + shadcn/ui v4)

The platform needs a developer-facing frontend for authentication, API key management, usage monitoring, and plan upgrades. Built with **Next.js App Router** and **shadcn/ui v4** components.

### Frontend Stack

- **Next.js 15** (App Router)
- **shadcn/ui v4** — component library
- **Tailwind CSS v4** — styling
- **Lucide React** — icons
- **Recharts** (via shadcn/ui `chart` component) — usage graphs

### Pages & Layouts

#### Layout: Dashboard Shell
Based on **shadcn/ui `sidebar-01` block** pattern.

```
┌──────────────────────────────────────────────────────┐
│ SidebarProvider                                       │
│ ┌──────────┬─────────────────────────────────────┐    │
│ │ Sidebar  │ SidebarInset                        │    │
│ │          │ ┌─────────────────────────────────┐  │    │
│ │ Logo     │ │ Header (Breadcrumb + Trigger)  │  │    │
│ │          │ ├─────────────────────────────────┤  │    │
│ │ Nav:     │ │                                 │  │    │
│ │ Overview │ │  Page Content                   │  │    │
│ │ API Keys │ │                                 │  │    │
│ │ Usage    │ │                                 │  │    │
│ │ Billing  │ │                                 │  │    │
│ │ Docs     │ │                                 │  │    │
│ │ Settings │ │                                 │  │    │
│ │          │ │                                 │  │    │
│ └──────────┴─┴─────────────────────────────────┘  │    │
└──────────────────────────────────────────────────────┘
```

**shadcn/ui components used:**
- `Sidebar`, `SidebarContent`, `SidebarGroup`, `SidebarGroupLabel`, `SidebarHeader`, `SidebarMenu`, `SidebarMenuButton`, `SidebarMenuItem`, `SidebarRail`, `SidebarInset`, `SidebarProvider`, `SidebarTrigger`
- `Breadcrumb`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbList`, `BreadcrumbPage`, `BreadcrumbSeparator`
- `Separator`
- `DropdownMenu` (for user account menu)

#### Page: Login / Register
Based on **shadcn/ui `login-01` block** pattern.

```
┌──────────────────────────────────┐
│     Card                         │
│     ┌──────────────────────┐     │
│     │ CardHeader           │     │
│     │  "Login to your      │     │
│     │   account"           │     │
│     ├──────────────────────┤     │
│     │ CardContent          │     │
│     │                      │     │
│     │ Field: Email         │     │
│     │ [Input]              │     │
│     │                      │     │
│     │ Field: Password      │     │
│     │ [Input]              │     │
│     │                      │     │
│     │ [Button: Login]      │     │
│     │ [Button: Google]     │     │
│     │                      │     │
│     │ "Don't have an       │     │
│     │  account? Sign up"   │     │
│     └──────────────────────┘     │
└──────────────────────────────────┘
```

**shadcn/ui components used:**
- `Card`, `CardContent`, `CardDescription`, `CardHeader`, `CardTitle`
- `Field`, `FieldDescription`, `FieldGroup`, `FieldLabel`
- `Input`
- `Button`

#### Page: Dashboard Overview
Based on **shadcn/ui `dashboard-01` block** pattern.

```
┌─────────────────────────────────────────────┐
│  3x Card row (key stats)                    │
│  ┌───────────┐ ┌───────────┐ ┌───────────┐  │
│  │ Requests  │ │ Remaining │ │ Plan      │  │
│  │ Today     │ │ Quota     │ │ Status    │  │
│  │ 1,247     │ │ 3,753     │ │ Starter   │  │
│  └───────────┘ └───────────┘ └───────────┘  │
│                                              │
│  ┌──────────────────────────────────────┐    │
│  │ Chart: API Usage (last 30 days)     │    │
│  │ (area chart via shadcn chart)       │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ┌──────────────────────────────────────┐    │
│  │ Table: Recent API Calls             │    │
│  │ Endpoint | Status | Time | Latency  │    │
│  └──────────────────────────────────────┘    │
└─────────────────────────────────────────────┘
```

**shadcn/ui components used:**
- `Card`, `CardContent`, `CardHeader`, `CardTitle`, `CardDescription`
- `Chart` (wraps Recharts — area chart for usage over time)
- `Table` (recent API call log)
- `Badge` (status indicators: active, rate limited, error)

#### Page: API Keys Management

```
┌─────────────────────────────────────────────┐
│  Header: "API Keys"   [Button: Create Key]  │
│                                              │
│  ┌──────────────────────────────────────┐    │
│  │ Table                               │    │
│  │ Name | Key Prefix | Created | Status│    │
│  │──────────────────────────────────────│    │
│  │ prod  | fda_8x... | Jan 15  | Active│    │
│  │ dev   | fda_3k... | Jan 10  | Active│    │
│  └──────────────────────────────────────┘    │
│                                              │
│  Dialog (on "Create Key"):                   │
│  ┌────────────────────────────┐              │
│  │ DialogHeader: "New API Key"│              │
│  │ Field: Key Name            │              │
│  │ [Input]                    │              │
│  │ [Button: Generate]         │              │
│  │                            │              │
│  │ Alert: "Copy your key now. │              │
│  │ It won't be shown again."  │              │
│  │ [code block with key]      │              │
│  └────────────────────────────┘              │
└─────────────────────────────────────────────┘
```

**shadcn/ui components used:**
- `Table` (keys list)
- `Button` (create, revoke)
- `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`
- `Field`, `FieldLabel`, `Input`
- `Alert` (copy warning)
- `Badge` (active/revoked status)
- `DropdownMenu` (per-key actions: copy prefix, revoke)

#### Page: Usage & Analytics

```
┌─────────────────────────────────────────────┐
│  Tabs: [Daily | Weekly | Monthly]           │
│                                              │
│  ┌──────────────────────────────────────┐    │
│  │ Chart: Requests over time (bar)     │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ┌──────────────────────────────────────┐    │
│  │ Chart: Top endpoints (horizontal    │    │
│  │ bar chart)                          │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ┌──────────────────────────────────────┐    │
│  │ Table: Endpoint breakdown           │    │
│  │ Endpoint | Calls | Avg Latency      │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  ┌──────────────────────────────────────┐    │
│  │ Progress: Daily quota used          │    │
│  │ ████████████░░░░░░  1,247 / 5,000   │    │
│  └──────────────────────────────────────┘    │
└─────────────────────────────────────────────┘
```

**shadcn/ui components used:**
- `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`
- `Chart` (bar chart for requests, horizontal bar for endpoints)
- `Table` (endpoint breakdown)
- `Progress` (quota bar)
- `Card` (section wrappers)

#### Page: Billing & Plan

```
┌─────────────────────────────────────────────┐
│  Current Plan: Card                         │
│  ┌──────────────────────────────────────┐    │
│  │ "Starter Plan — $9/mo"              │    │
│  │ Next billing: Feb 15, 2026          │    │
│  │ [Button: Manage in Stripe]          │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  Upgrade Options: 3x Card row               │
│  ┌───────────┐ ┌───────────┐ ┌───────────┐  │
│  │ Free      │ │ Starter   │ │ Pro       │  │
│  │ $0/mo     │ │ $9/mo ✓   │ │ $29/mo    │  │
│  │ 500/day   │ │ 5,000/day │ │ 50,000/day│  │
│  │ [Current] │ │ [Current] │ │ [Upgrade] │  │
│  └───────────┘ └───────────┘ └───────────┘  │
│                                              │
│  Invoices: Table                             │
│  ┌──────────────────────────────────────┐    │
│  │ Date | Amount | Status | PDF         │    │
│  └──────────────────────────────────────┘    │
└─────────────────────────────────────────────┘
```

**shadcn/ui components used:**
- `Card`, `CardContent`, `CardHeader`, `CardTitle`, `CardDescription`, `CardFooter`
- `Button` (upgrade, manage subscription)
- `Badge` (current plan indicator)
- `Table` (invoice history)
- `Separator`

#### Page: Settings

**shadcn/ui components used:**
- `Field`, `FieldLabel`, `FieldDescription`, `FieldGroup`
- `Input` (email, name)
- `Button` (save, delete account)
- `Switch` (email notifications toggle)
- `Alert`, `AlertDialog` (delete account confirmation)
- `Separator`

### Full shadcn/ui Component Inventory

Components to install via `npx shadcn@latest add`:

```
accordion        alert          alert-dialog    badge
breadcrumb       button         card            chart
dialog           dropdown-menu  field           form
input            label          pagination      progress
select           separator      sidebar         skeleton
switch           table          tabs            toggle
tooltip          sonner
```

### Frontend File Structure

```
apps/web/                          # Next.js app
├── app/
│   ├── layout.tsx                 # Root layout
│   ├── page.tsx                   # Marketing homepage
│   ├── (auth)/
│   │   ├── login/page.tsx         # Login (login-01 block)
│   │   └── register/page.tsx      # Register (signup block)
│   ├── (dashboard)/
│   │   ├── layout.tsx             # Sidebar shell (sidebar-01 block)
│   │   ├── overview/page.tsx      # Dashboard overview (dashboard-01 block)
│   │   ├── api-keys/page.tsx      # API key management
│   │   ├── usage/page.tsx         # Usage analytics
│   │   ├── billing/page.tsx       # Plan & billing
│   │   └── settings/page.tsx      # Account settings
│   └── docs/
│       └── [...slug]/page.tsx     # API documentation (MDX)
├── components/
│   ├── app-sidebar.tsx            # Dashboard sidebar navigation
│   ├── usage-chart.tsx            # Recharts usage graph
│   ├── api-key-table.tsx          # API keys table
│   ├── plan-cards.tsx             # Pricing tier cards
│   ├── quota-progress.tsx         # Daily quota progress bar
│   └── recent-calls-table.tsx     # Recent API calls log
├── lib/
│   ├── api.ts                     # API client for backend
│   └── utils.ts                   # shadcn/ui utility (cn function)
└── ui/                            # shadcn/ui generated components
    ├── button.tsx
    ├── card.tsx
    ├── chart.tsx
    ├── sidebar.tsx
    ├── table.tsx
    ├── ... (all installed components)
    └──
```

---

## Project Structure (Full Monorepo)

```
finance-data-api/
├── apps/
│   ├── api/                           # Fastify backend
│   │   ├── src/
│   │   │   ├── server.ts
│   │   │   ├── config/
│   │   │   │   ├── index.ts
│   │   │   │   ├── database.ts
│   │   │   │   └── redis.ts
│   │   │   ├── routes/
│   │   │   │   ├── v1/
│   │   │   │   │   ├── profile.ts
│   │   │   │   │   ├── search.ts
│   │   │   │   │   ├── screener.ts
│   │   │   │   │   ├── statements.ts
│   │   │   │   │   ├── statements-as-reported.ts
│   │   │   │   │   ├── ratios.ts
│   │   │   │   │   ├── key-metrics.ts
│   │   │   │   │   ├── growth.ts
│   │   │   │   │   ├── valuation.ts
│   │   │   │   │   ├── filings.ts
│   │   │   │   │   ├── insider-trading.ts
│   │   │   │   │   ├── holdings.ts
│   │   │   │   │   ├── cik.ts
│   │   │   │   │   └── constituents.ts
│   │   │   │   └── auth/
│   │   │   │       ├── register.ts
│   │   │   │       ├── login.ts
│   │   │   │       └── api-keys.ts
│   │   │   ├── middleware/
│   │   │   │   ├── authenticate.ts
│   │   │   │   ├── rate-limit.ts
│   │   │   │   ├── validate.ts
│   │   │   │   └── cache.ts
│   │   │   ├── services/
│   │   │   │   ├── company.ts
│   │   │   │   ├── financials.ts
│   │   │   │   ├── ratios.ts
│   │   │   │   ├── growth.ts
│   │   │   │   ├── filings.ts
│   │   │   │   ├── insider.ts
│   │   │   │   ├── holdings.ts
│   │   │   │   ├── billing.ts
│   │   │   │   └── usage.ts
│   │   │   ├── ingestion/
│   │   │   │   ├── bulk-loader.ts
│   │   │   │   ├── daily-sync.ts
│   │   │   │   ├── rss-poller.ts
│   │   │   │   ├── xbrl-parser.ts
│   │   │   │   ├── normalizer.ts
│   │   │   │   ├── deduplicator.ts
│   │   │   │   ├── metrics-calculator.ts
│   │   │   │   └── tag-map.ts
│   │   │   ├── db/
│   │   │   │   ├── migrations/
│   │   │   │   └── queries/
│   │   │   └── utils/
│   │   │       ├── cik.ts
│   │   │       ├── fiscal-calendar.ts
│   │   │       ├── csv-formatter.ts
│   │   │       └── response.ts
│   │   ├── scripts/
│   │   │   ├── ingest.ts
│   │   │   ├── sync.ts
│   │   │   └── seed-tag-map.ts
│   │   ├── tests/
│   │   │   ├── unit/
│   │   │   ├── integration/
│   │   │   └── fixtures/
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── web/                           # Next.js frontend
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx
│       │   ├── (auth)/
│       │   │   ├── login/page.tsx
│       │   │   └── register/page.tsx
│       │   ├── (dashboard)/
│       │   │   ├── layout.tsx
│       │   │   ├── overview/page.tsx
│       │   │   ├── api-keys/page.tsx
│       │   │   ├── usage/page.tsx
│       │   │   ├── billing/page.tsx
│       │   │   └── settings/page.tsx
│       │   └── docs/
│       │       └── [...slug]/page.tsx
│       ├── components/
│       │   ├── app-sidebar.tsx
│       │   ├── usage-chart.tsx
│       │   ├── api-key-table.tsx
│       │   ├── plan-cards.tsx
│       │   ├── quota-progress.tsx
│       │   └── recent-calls-table.tsx
│       ├── lib/
│       │   ├── api.ts
│       │   └── utils.ts
│       ├── ui/                        # shadcn/ui components
│       ├── package.json
│       ├── next.config.ts
│       ├── tailwind.config.ts
│       ├── components.json            # shadcn/ui config
│       └── tsconfig.json
│
├── docs/
│   └── plans/
├── .env.example
├── .gitignore
├── docker-compose.yml                 # Postgres + Redis for local dev
├── package.json                       # Workspace root
├── pnpm-workspace.yaml
└── turbo.json                         # Turborepo config
```

### Key Structural Decisions

- **Monorepo with Turborepo + pnpm** — Shared TypeScript types between API and frontend. Single `docker compose up` for local dev.
- **`apps/api/`** — Fastify backend. Routes handle HTTP concerns, services contain business logic. Routes never touch the database directly.
- **`apps/web/`** — Next.js frontend with shadcn/ui. Dashboard uses sidebar-01 block pattern as the shell layout.
- **`apps/api/src/ingestion/`** — Data pipeline fully decoupled from the API server. Runs as CLI scripts or cron jobs.
- **`apps/api/src/ingestion/tag-map.ts`** — Maps ~750 XBRL tags to standardized field names. Core IP of the product.

---

## Data Sources

### SEC EDGAR (launch)

- **companyfacts.zip** — All XBRL financial data for every public company (~1 GB, ~15,000 JSON files)
- **submissions.zip** — Full filing history for every filer
- **Company Facts API** — `data.sec.gov/api/xbrl/companyfacts/CIK{number}.json`
- **Frames API** — One metric across all companies for a period
- **Rate limit**: 10 req/sec, bulk ZIPs have no rate limit
- **No API key required**, must set User-Agent header
- **Updated nightly** at 3am ET (bulk) and real-time (API)

### Future Data Sources (post-launch)

- **FRED API** — Economic/macro data (free)
- **CoinGecko API** — Crypto prices (free)
- **Stock prices** — Requires licensed feed or unofficial source
- **News/sentiment** — Requires licensed source
