# Finance Data API — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a financial data API platform serving SEC EDGAR fundamentals to developers, with a Next.js dashboard, usage-based billing via Stripe, and price-disruptive free tier.

**Architecture:** Turborepo monorepo with a Fastify API backend (`apps/api`) and Next.js frontend (`apps/web`). PostgreSQL stores financial data and users. Redis handles caching and rate limiting. SEC EDGAR bulk downloads provide all financial data at zero cost.

**Tech Stack:** TypeScript, Fastify, Next.js 15, shadcn/ui v4, PostgreSQL, Redis, Stripe, pnpm, Turborepo, Docker Compose.

---

## Phase 1: Project Scaffolding & Infrastructure

### Task 1: Initialize monorepo

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `docker-compose.yml`

**Step 1: Initialize git and root package.json**

```bash
cd /Users/leeshaun/Desktop/Apps/finance-data-api
git init
pnpm init
```

**Step 2: Create pnpm-workspace.yaml**

```yaml
packages:
  - "apps/*"
```

**Step 3: Create turbo.json**

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**", ".next/**"] },
    "dev": { "cache": false, "persistent": true },
    "test": { "dependsOn": ["build"] },
    "lint": {}
  }
}
```

**Step 4: Create docker-compose.yml**

```yaml
version: "3.9"
services:
  postgres:
    image: postgres:16-alpine
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: finance
      POSTGRES_PASSWORD: finance_dev
      POSTGRES_DB: finance_data
    volumes:
      - pgdata:/var/lib/postgresql/data
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
volumes:
  pgdata:
```

**Step 5: Create .gitignore**

```
node_modules/
dist/
.next/
.env
.env.local
*.log
pgdata/
```

**Step 6: Create .env.example**

```env
DATABASE_URL=postgresql://finance:finance_dev@localhost:5432/finance_data
REDIS_URL=redis://localhost:6379
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
JWT_SECRET=change-me-in-production
SEC_USER_AGENT=YourCompany admin@yourcompany.com
PORT=3001
```

**Step 7: Commit**

```bash
git add -A
git commit -m "chore: initialize monorepo with turborepo, pnpm, docker-compose"
```

---

### Task 2: Scaffold Fastify API app

**Files:**
- Create: `apps/api/package.json`
- Create: `apps/api/tsconfig.json`
- Create: `apps/api/src/server.ts`
- Create: `apps/api/src/config/index.ts`
- Create: `apps/api/src/config/database.ts`
- Create: `apps/api/src/config/redis.ts`

**Step 1: Create apps/api directory and package.json**

```bash
mkdir -p apps/api/src/config
```

```json
{
  "name": "@finance-data/api",
  "version": "0.0.1",
  "private": true,
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "test": "vitest"
  },
  "dependencies": {
    "fastify": "^5.0.0",
    "@fastify/cors": "^10.0.0",
    "pg": "^8.13.0",
    "ioredis": "^5.4.0",
    "dotenv": "^16.4.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "typescript": "^5.6.0",
    "tsx": "^4.19.0",
    "vitest": "^2.1.0",
    "@types/node": "^22.0.0",
    "@types/pg": "^8.11.0"
  }
}
```

**Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist"]
}
```

**Step 3: Create src/config/index.ts**

```typescript
import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string(),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  PORT: z.coerce.number().default(3001),
  JWT_SECRET: z.string(),
  SEC_USER_AGENT: z.string(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
});

export const config = envSchema.parse(process.env);
```

**Step 4: Create src/config/database.ts**

```typescript
import pg from "pg";
import { config } from "./index.js";

export const pool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  max: 20,
});

pool.on("error", (err) => {
  console.error("Unexpected database error", err);
  process.exit(1);
});
```

**Step 5: Create src/config/redis.ts**

```typescript
import Redis from "ioredis";
import { config } from "./index.js";

export const redis = new Redis(config.REDIS_URL);

redis.on("error", (err) => {
  console.error("Redis connection error", err);
});
```

**Step 6: Create src/server.ts**

```typescript
import Fastify from "fastify";
import cors from "@fastify/cors";
import { config } from "./config/index.js";

const app = Fastify({ logger: true });

await app.register(cors, { origin: true });

app.get("/health", async () => ({ status: "ok" }));

try {
  await app.listen({ port: config.PORT, host: "0.0.0.0" });
  console.log(`Server running on port ${config.PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
```

**Step 7: Install dependencies and verify it starts**

```bash
cd apps/api && pnpm install
docker compose -f ../../docker-compose.yml up -d
cp ../../.env.example .env
pnpm dev
# Verify: curl http://localhost:3001/health → {"status":"ok"}
```

**Step 8: Commit**

```bash
git add apps/api
git commit -m "feat: scaffold fastify API with postgres, redis, config"
```

---

### Task 3: Database migrations

**Files:**
- Create: `apps/api/src/db/migrations/001_initial_schema.sql`
- Create: `apps/api/scripts/migrate.ts`

**Step 1: Create migration script runner**

```typescript
// apps/api/scripts/migrate.ts
import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import { pool } from "../src/config/database.js";

async function migrate() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) UNIQUE NOT NULL,
      applied_at TIMESTAMP DEFAULT NOW()
    )
  `);

  const applied = await pool.query("SELECT name FROM migrations");
  const appliedNames = new Set(applied.rows.map((r) => r.name));

  const dir = join(import.meta.dirname, "../src/db/migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    if (appliedNames.has(file)) continue;
    console.log(`Applying migration: ${file}`);
    const sql = readFileSync(join(dir, file), "utf-8");
    await pool.query(sql);
    await pool.query("INSERT INTO migrations (name) VALUES ($1)", [file]);
    console.log(`Applied: ${file}`);
  }

  console.log("All migrations applied.");
  await pool.end();
}

migrate().catch(console.error);
```

**Step 2: Create initial schema migration**

Write the full SQL migration file containing all tables from the design document: `companies`, `financial_facts`, `standardized_financials`, `financial_ratios`, `filings`, `insider_transactions`, `institutional_holdings`, `users`, `api_keys`, `api_usage`, plus all indexes.

**Step 3: Run the migration**

```bash
cd apps/api
npx tsx scripts/migrate.ts
# Expected: "Applied: 001_initial_schema.sql" then "All migrations applied."
```

**Step 4: Commit**

```bash
git add apps/api/src/db apps/api/scripts
git commit -m "feat: add database migrations with full schema"
```

---

### Task 4: Response envelope utility

**Files:**
- Create: `apps/api/src/utils/response.ts`
- Create: `apps/api/tests/unit/response.test.ts`

**Step 1: Write failing test**

```typescript
// apps/api/tests/unit/response.test.ts
import { describe, it, expect } from "vitest";
import { success, error } from "../../src/utils/response.js";

describe("response envelope", () => {
  it("wraps data in standard envelope", () => {
    const result = success([{ id: 1 }], { total: 1, limit: 10, offset: 0 });
    expect(result).toEqual({
      data: [{ id: 1 }],
      meta: { total: 1, limit: 10, offset: 0 },
    });
  });

  it("wraps error in standard envelope", () => {
    const result = error("Not found", 404);
    expect(result).toEqual({
      error: { message: "Not found", status: 404 },
    });
  });
});
```

**Step 2: Run test to verify it fails**

```bash
cd apps/api && pnpm vitest run tests/unit/response.test.ts
# Expected: FAIL
```

**Step 3: Implement**

```typescript
// apps/api/src/utils/response.ts
interface Meta {
  total: number;
  limit: number;
  offset: number;
}

export function success<T>(data: T[], meta: Meta) {
  return { data, meta };
}

export function error(message: string, status: number) {
  return { error: { message, status } };
}
```

**Step 4: Run test to verify it passes**

```bash
cd apps/api && pnpm vitest run tests/unit/response.test.ts
# Expected: PASS
```

**Step 5: Commit**

```bash
git add apps/api/src/utils/response.ts apps/api/tests/unit/response.test.ts
git commit -m "feat: add standard response envelope utility"
```

---

## Phase 2: Data Ingestion Pipeline

### Task 5: XBRL parser

**Files:**
- Create: `apps/api/src/ingestion/xbrl-parser.ts`
- Create: `apps/api/tests/unit/xbrl-parser.test.ts`
- Create: `apps/api/tests/fixtures/sample-company-facts.json`

**Step 1: Create a sample EDGAR JSON fixture**

Download a real example: `curl -H "User-Agent: YourCompany admin@co.com" https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json > apps/api/tests/fixtures/sample-company-facts.json`

**Step 2: Write failing test**

Test that the parser extracts (tag, value, period_end, fiscal_year, fiscal_period, form_type, accession_no, filed_date, frame, unit) tuples from the JSON structure.

**Step 3: Implement xbrl-parser.ts**

Parse the `facts.us-gaap` and `facts.dei` objects. For each tag, iterate through each unit's array of facts. Return flat array of parsed fact objects.

**Step 4: Run tests, verify pass**

**Step 5: Commit**

```bash
git commit -m "feat: add XBRL JSON parser for EDGAR company facts"
```

---

### Task 6: Deduplicator

**Files:**
- Create: `apps/api/src/ingestion/deduplicator.ts`
- Create: `apps/api/tests/unit/deduplicator.test.ts`

**Step 1: Write failing test**

Given multiple facts with the same (tag, unit, period_end), the deduplicator should keep only the one from the most recently filed form (latest `filed_date`).

**Step 2: Implement deduplicator.ts**

Group facts by (tag, unit, period_end), pick the one with the latest `filed_date`.

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add fact deduplication by most recent filing date"
```

---

### Task 7: Tag normalizer (core IP)

**Files:**
- Create: `apps/api/src/ingestion/tag-map.ts`
- Create: `apps/api/src/ingestion/normalizer.ts`
- Create: `apps/api/tests/unit/normalizer.test.ts`

**Step 1: Create tag-map.ts**

Map the most important ~100 XBRL tags to standardized names. Organized by statement type:

```typescript
export const TAG_MAP: Record<string, { field: string; statement: "income" | "balance" | "cashflow" }> = {
  // Income Statement
  "Revenues": { field: "revenue", statement: "income" },
  "RevenueFromContractWithCustomerExcludingAssessedTax": { field: "revenue", statement: "income" },
  "SalesRevenueNet": { field: "revenue", statement: "income" },
  "CostOfGoodsAndServicesSold": { field: "costOfRevenue", statement: "income" },
  "CostOfRevenue": { field: "costOfRevenue", statement: "income" },
  "GrossProfit": { field: "grossProfit", statement: "income" },
  "OperatingIncomeLoss": { field: "operatingIncome", statement: "income" },
  "NetIncomeLoss": { field: "netIncome", statement: "income" },
  "EarningsPerShareBasic": { field: "eps", statement: "income" },
  "EarningsPerShareDiluted": { field: "epsDiluted", statement: "income" },
  "ResearchAndDevelopmentExpense": { field: "researchAndDevelopmentExpenses", statement: "income" },
  // ... Balance Sheet, Cash Flow tags ...
};
```

**Step 2: Write failing test for normalizer**

Given an array of parsed facts and the tag map, the normalizer should group them by (period_end, fiscal_period, statement_type) and produce standardized_financials objects with a JSONB `data` field.

**Step 3: Implement normalizer.ts**

**Step 4: Run tests, verify pass**

**Step 5: Commit**

```bash
git commit -m "feat: add XBRL tag normalizer with initial tag map"
```

---

### Task 8: CIK-to-ticker mapper

**Files:**
- Create: `apps/api/src/utils/cik.ts`
- Create: `apps/api/tests/unit/cik.test.ts`

**Step 1: Write failing test**

Test that the mapper can look up a ticker given a CIK, and vice versa, using the SEC's company_tickers.json file.

**Step 2: Implement cik.ts**

Fetch `https://www.sec.gov/files/company_tickers.json` on startup, build bidirectional CIK ↔ ticker ↔ name lookup maps.

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add CIK-to-ticker bidirectional mapper"
```

---

### Task 9: Metrics calculator

**Files:**
- Create: `apps/api/src/ingestion/metrics-calculator.ts`
- Create: `apps/api/tests/unit/metrics-calculator.test.ts`

**Step 1: Write failing test**

Given standardized income/balance/cashflow data for a company, compute: grossMargin, operatingMargin, netMargin, currentRatio, debtToEquity, returnOnEquity, returnOnAssets. Also test TTM computation (sum of last 4 quarters).

**Step 2: Implement metrics-calculator.ts**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add financial metrics and ratio calculator"
```

---

### Task 10: Bulk loader script

**Files:**
- Create: `apps/api/src/ingestion/bulk-loader.ts`
- Create: `apps/api/scripts/ingest.ts`

**Step 1: Implement bulk-loader.ts**

1. Download `companyfacts.zip` from SEC EDGAR
2. Extract to temp directory
3. For each JSON file: parse → deduplicate → normalize → compute metrics
4. Batch insert into PostgreSQL (companies, financial_facts, standardized_financials, financial_ratios)
5. Download and process `submissions.zip` for filing history
6. Build CIK-to-ticker mapping and update companies table

**Step 2: Create scripts/ingest.ts CLI entrypoint**

```typescript
import { bulkLoad } from "../src/ingestion/bulk-loader.js";

console.log("Starting EDGAR bulk ingestion...");
await bulkLoad();
console.log("Ingestion complete.");
```

**Step 3: Run against real data (partial test with 100 companies)**

```bash
cd apps/api && npx tsx scripts/ingest.ts --limit 100
```

**Step 4: Commit**

```bash
git commit -m "feat: add EDGAR bulk loader ingestion pipeline"
```

---

### Task 11: Daily sync script

**Files:**
- Create: `apps/api/src/ingestion/daily-sync.ts`
- Create: `apps/api/scripts/sync.ts`

**Step 1: Implement daily-sync.ts**

1. Re-download `companyfacts.zip`
2. Compare checksums of individual JSON files against stored hashes
3. Only re-process changed files
4. Recompute metrics for affected companies
5. Invalidate Redis cache for affected tickers

**Step 2: Create scripts/sync.ts CLI entrypoint**

**Step 3: Commit**

```bash
git commit -m "feat: add nightly EDGAR sync with diff-based updates"
```

---

## Phase 3: API Endpoints

### Task 12: Authentication middleware

**Files:**
- Create: `apps/api/src/middleware/authenticate.ts`
- Create: `apps/api/tests/unit/authenticate.test.ts`

**Step 1: Write failing test**

Test: given a request with `?apikey=xxx`, the middleware SHA-256 hashes it, looks up in Redis (fallback to Postgres), attaches user info to request, rejects invalid keys with 401.

**Step 2: Implement authenticate.ts**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add API key authentication middleware"
```

---

### Task 13: Rate limiting middleware

**Files:**
- Create: `apps/api/src/middleware/rate-limit.ts`
- Create: `apps/api/tests/unit/rate-limit.test.ts`

**Step 1: Write failing test**

Test: per-second burst check and daily quota check using Redis counters. Returns 429 with Retry-After header when exceeded. Free tier hard blocks, paid tiers allow overage.

**Step 2: Implement rate-limit.ts**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add Redis-based rate limiting middleware"
```

---

### Task 14: Cache middleware

**Files:**
- Create: `apps/api/src/middleware/cache.ts`

**Step 1: Implement cache.ts**

Check Redis for cached response by URL + query params hash. If hit, return cached JSON. If miss, let handler run, cache response for 5 minutes. Financial data only changes nightly, so aggressive caching is safe.

**Step 2: Commit**

```bash
git commit -m "feat: add Redis response caching middleware"
```

---

### Task 15: Company info endpoints

**Files:**
- Create: `apps/api/src/services/company.ts`
- Create: `apps/api/src/routes/v1/profile.ts`
- Create: `apps/api/src/routes/v1/search.ts`
- Create: `apps/api/tests/integration/company.test.ts`

**Step 1: Write failing integration test**

Test `GET /v1/profile/AAPL` returns company profile. Test `GET /v1/search?query=apple` returns matching companies. Test `GET /v1/search-ticker?query=AA` returns ticker matches.

**Step 2: Implement service and routes**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add company profile and search endpoints"
```

---

### Task 16: Financial statement endpoints

**Files:**
- Create: `apps/api/src/services/financials.ts`
- Create: `apps/api/src/routes/v1/statements.ts`
- Create: `apps/api/src/routes/v1/statements-as-reported.ts`
- Create: `apps/api/src/utils/csv-formatter.ts`
- Create: `apps/api/tests/integration/statements.test.ts`

**Step 1: Write failing integration test**

Test `GET /v1/income-statement/AAPL?period=annual&limit=5` returns standardized income data. Test `?datatype=csv` returns CSV. Test as-reported variants.

**Step 2: Implement service, routes, and CSV formatter**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add financial statement endpoints (standardized + as-reported)"
```

---

### Task 17: Ratios, key metrics, and valuation endpoints

**Files:**
- Create: `apps/api/src/routes/v1/ratios.ts`
- Create: `apps/api/src/routes/v1/key-metrics.ts`
- Create: `apps/api/src/routes/v1/valuation.ts`
- Create: `apps/api/tests/integration/analysis.test.ts`

**Step 1: Write failing integration test**

Test `/v1/ratios/AAPL`, `/v1/ratios-ttm/AAPL`, `/v1/key-metrics/AAPL`, `/v1/key-metrics-ttm/AAPL`, `/v1/enterprise-values/AAPL`, `/v1/discounted-cash-flow/AAPL`.

**Step 2: Implement routes (query financial_ratios and standardized_financials tables)**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add ratios, key metrics, and valuation endpoints"
```

---

### Task 18: Growth endpoints

**Files:**
- Create: `apps/api/src/services/growth.ts`
- Create: `apps/api/src/routes/v1/growth.ts`
- Create: `apps/api/tests/integration/growth.test.ts`

**Step 1: Write failing integration test**

Test `/v1/income-statement-growth/AAPL`, `/v1/financial-growth/AAPL?period=quarter`.

**Step 2: Implement (compute YoY deltas from standardized_financials)**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add growth endpoints for all financial statements"
```

---

### Task 19: SEC filings, insider trading, holdings endpoints

**Files:**
- Create: `apps/api/src/routes/v1/filings.ts`
- Create: `apps/api/src/routes/v1/insider-trading.ts`
- Create: `apps/api/src/routes/v1/holdings.ts`
- Create: `apps/api/src/routes/v1/cik.ts`
- Create: `apps/api/src/routes/v1/constituents.ts`
- Create: `apps/api/tests/integration/filings.test.ts`

**Step 1: Write failing integration tests**

Test `/v1/sec-filings/AAPL`, `/v1/insider-trading?symbol=AAPL`, `/v1/institutional-holder/AAPL`, `/v1/cik-company/AAPL`, `/v1/sp500-constituent`.

**Step 2: Implement all routes**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add filings, insider trading, holdings, CIK, and constituent endpoints"
```

---

### Task 20: Stock screener endpoint

**Files:**
- Create: `apps/api/src/routes/v1/screener.ts`
- Create: `apps/api/tests/integration/screener.test.ts`

**Step 1: Write failing integration test**

Test `/v1/stock-screener?sector=Technology&limit=10` returns filtered companies.

**Step 2: Implement (dynamic SQL query builder with Zod-validated filters)**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add stock screener with dynamic filtering"
```

---

### Task 21: Register all routes on Fastify app

**Files:**
- Modify: `apps/api/src/server.ts`

**Step 1: Import and register all route modules under `/v1` prefix with auth, rate-limit, and cache middleware**

**Step 2: Verify all endpoints respond**

```bash
curl http://localhost:3001/v1/profile/AAPL?apikey=test
```

**Step 3: Commit**

```bash
git commit -m "feat: register all v1 routes with middleware chain"
```

---

## Phase 4: Auth & Billing

### Task 22: User registration and login

**Files:**
- Create: `apps/api/src/routes/auth/register.ts`
- Create: `apps/api/src/routes/auth/login.ts`
- Create: `apps/api/tests/integration/auth.test.ts`

**Step 1: Write failing test**

Test: POST `/auth/register` with email/password creates user, returns JWT. POST `/auth/login` with valid credentials returns JWT. Invalid credentials return 401.

**Step 2: Implement with bcrypt for password hashing, jsonwebtoken for JWTs**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add user registration and login with JWT"
```

---

### Task 23: API key management

**Files:**
- Create: `apps/api/src/routes/auth/api-keys.ts`
- Create: `apps/api/tests/integration/api-keys.test.ts`

**Step 1: Write failing test**

Test: POST `/auth/api-keys` (authenticated) generates a new key, returns it once. GET `/auth/api-keys` lists keys (prefix only). DELETE `/auth/api-keys/:id` revokes a key.

**Step 2: Implement with crypto.randomBytes for key generation, SHA-256 for storage**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add API key generation, listing, and revocation"
```

---

### Task 24: Usage tracking service

**Files:**
- Create: `apps/api/src/services/usage.ts`
- Create: `apps/api/tests/unit/usage.test.ts`

**Step 1: Write failing test**

Test: logging a request writes to api_usage table. Aggregating usage returns daily/weekly/monthly counts per endpoint.

**Step 2: Implement with async non-blocking writes (fire-and-forget insert)**

**Step 3: Run tests, verify pass**

**Step 4: Commit**

```bash
git commit -m "feat: add async usage tracking and aggregation service"
```

---

### Task 25: Stripe billing integration

**Files:**
- Create: `apps/api/src/services/billing.ts`
- Create: `apps/api/src/routes/auth/billing.ts`

**Step 1: Implement billing.ts**

- `createCustomer(userId, email)` → Stripe Customer
- `createSubscription(customerId, planId)` → Stripe Subscription
- `reportUsage(subscriptionItemId, quantity)` → Stripe Usage Record
- `handleWebhook(event)` → update user plan on subscription changes

**Step 2: Create billing routes**

- POST `/auth/billing/create-checkout` → creates Stripe Checkout Session
- POST `/auth/billing/webhook` → handles Stripe webhooks
- GET `/auth/billing/portal` → returns Stripe Customer Portal URL

**Step 3: Commit**

```bash
git commit -m "feat: add Stripe billing integration with webhooks"
```

---

## Phase 5: Frontend (Next.js + shadcn/ui)

### Task 26: Scaffold Next.js app with shadcn/ui

**Files:**
- Create: `apps/web/` (entire Next.js app scaffold)

**Step 1: Create Next.js app**

```bash
cd apps
npx create-next-app@latest web --typescript --tailwind --app --src-dir=false --import-alias="@/*"
```

**Step 2: Install shadcn/ui**

```bash
cd web
npx shadcn@latest init
```

**Step 3: Install all required shadcn components**

```bash
npx shadcn@latest add alert alert-dialog badge breadcrumb button card chart dialog dropdown-menu field form input label pagination progress select separator sidebar skeleton switch table tabs toggle tooltip sonner
```

**Step 4: Commit**

```bash
git commit -m "feat: scaffold Next.js app with shadcn/ui v4 components"
```

---

### Task 27: Auth pages (Login + Register)

**Files:**
- Create: `apps/web/app/(auth)/login/page.tsx`
- Create: `apps/web/app/(auth)/register/page.tsx`
- Create: `apps/web/components/login-form.tsx`
- Create: `apps/web/components/register-form.tsx`
- Create: `apps/web/lib/api.ts`

**Step 1: Build login page using shadcn/ui login-01 block pattern**

Card + Field + Input + Button components. Calls POST `/auth/login`, stores JWT.

**Step 2: Build register page**

Same pattern, calls POST `/auth/register`.

**Step 3: Create API client utility in lib/api.ts**

**Step 4: Commit**

```bash
git commit -m "feat: add login and register pages with shadcn/ui"
```

---

### Task 28: Dashboard layout with sidebar

**Files:**
- Create: `apps/web/app/(dashboard)/layout.tsx`
- Create: `apps/web/components/app-sidebar.tsx`

**Step 1: Build dashboard layout using shadcn/ui sidebar-01 block pattern**

SidebarProvider + Sidebar with nav items (Overview, API Keys, Usage, Billing, Docs, Settings) + SidebarInset with Breadcrumb header.

**Step 2: Commit**

```bash
git commit -m "feat: add dashboard layout with sidebar navigation"
```

---

### Task 29: Dashboard overview page

**Files:**
- Create: `apps/web/app/(dashboard)/overview/page.tsx`
- Create: `apps/web/components/usage-chart.tsx`
- Create: `apps/web/components/recent-calls-table.tsx`

**Step 1: Build overview page using shadcn/ui dashboard-01 block pattern**

3x Card stat row (requests today, remaining quota, current plan) + Chart (30-day usage) + Table (recent API calls).

**Step 2: Commit**

```bash
git commit -m "feat: add dashboard overview with stats, chart, and recent calls"
```

---

### Task 30: API keys management page

**Files:**
- Create: `apps/web/app/(dashboard)/api-keys/page.tsx`
- Create: `apps/web/components/api-key-table.tsx`
- Create: `apps/web/components/create-key-dialog.tsx`

**Step 1: Build API keys page**

Table of keys + "Create Key" Button → Dialog with name input → shows generated key once with copy button + Alert warning.

**Step 2: Commit**

```bash
git commit -m "feat: add API keys management page with create/revoke"
```

---

### Task 31: Usage analytics page

**Files:**
- Create: `apps/web/app/(dashboard)/usage/page.tsx`
- Create: `apps/web/components/quota-progress.tsx`

**Step 1: Build usage page**

Tabs (Daily/Weekly/Monthly) + Progress (quota bar) + Chart (requests over time) + Chart (top endpoints horizontal bar) + Table (endpoint breakdown with status codes).

**Step 2: Commit**

```bash
git commit -m "feat: add usage analytics page with charts and quota progress"
```

---

### Task 32: Billing page

**Files:**
- Create: `apps/web/app/(dashboard)/billing/page.tsx`
- Create: `apps/web/components/plan-cards.tsx`

**Step 1: Build billing page**

Current plan Card + 3x plan Cards (Free/Starter/Pro) with upgrade/downgrade buttons → redirects to Stripe Checkout. Invoice history Table.

**Step 2: Commit**

```bash
git commit -m "feat: add billing page with plan selection and invoice history"
```

---

### Task 33: Settings page

**Files:**
- Create: `apps/web/app/(dashboard)/settings/page.tsx`

**Step 1: Build settings page**

Profile section (name, email inputs) + Notifications section (Switch toggles) + Change Password section + Danger Zone (delete account with AlertDialog confirmation).

**Step 2: Commit**

```bash
git commit -m "feat: add settings page with profile, notifications, and account deletion"
```

---

### Task 34: Marketing homepage

**Files:**
- Create: `apps/web/app/page.tsx`

**Step 1: Build marketing homepage**

Hero section with code example + 3-column feature cards + Pricing tier cards + Testimonial. Links to /login, /register, /docs.

**Step 2: Commit**

```bash
git commit -m "feat: add marketing homepage with hero, features, and pricing"
```

---

## Phase 6: API Documentation

### Task 35: API docs pages

**Files:**
- Create: `apps/web/app/docs/[...slug]/page.tsx`
- Create: `apps/web/content/docs/` (MDX files for each endpoint group)

**Step 1: Set up MDX rendering for docs**

**Step 2: Write documentation pages for each endpoint group**

Getting Started, Authentication, Rate Limits, Income Statement, Balance Sheet, Cash Flow, Ratios, Key Metrics, Growth, Filings, Insider Trading, Holdings, Screener, CIK Mapping, Error Codes.

**Step 3: Commit**

```bash
git commit -m "feat: add API documentation site with MDX pages"
```

---

## Phase 7: Production Readiness

### Task 36: Dockerfile and deployment config

**Files:**
- Create: `apps/api/Dockerfile`
- Create: `apps/web/Dockerfile`

**Step 1: Create multi-stage Dockerfiles for both apps**

**Step 2: Commit**

```bash
git commit -m "feat: add production Dockerfiles for API and web"
```

---

### Task 37: Full EDGAR ingestion (production run)

**Step 1: Run full bulk ingestion against real EDGAR data**

```bash
cd apps/api && npx tsx scripts/ingest.ts
```

**Step 2: Verify data integrity**

Query random companies and compare output against SEC EDGAR directly.

**Step 3: Commit any fixes**

```bash
git commit -m "fix: data integrity corrections from full EDGAR ingestion"
```

---

### Task 38: End-to-end smoke test

**Step 1: Start full stack**

```bash
docker compose up -d
cd apps/api && pnpm dev &
cd apps/web && pnpm dev &
```

**Step 2: Walk through complete user journey**

1. Visit homepage
2. Register account
3. Generate API key
4. Call `/v1/income-statement/AAPL`
5. Check usage page shows the call
6. Verify rate limiting works

**Step 3: Fix any issues found**

**Step 4: Commit**

```bash
git commit -m "test: end-to-end smoke test passing for full user journey"
```
