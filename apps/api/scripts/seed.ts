import { pool } from "../src/config/database.js";

// ---------------------------------------------------------------------------
// Seed script -- inserts sample companies and financial data for local
// development and testing so the API endpoints return data without running
// the full EDGAR ingestion pipeline.
//
// Usage:  tsx scripts/seed.ts
// ---------------------------------------------------------------------------

interface SeedCompany {
  cik: string;
  ticker: string;
  name: string;
  sic_code: string;
  sector: string;
  industry: string;
  exchange: string;
  fiscal_year_end: string;
}

const companies: SeedCompany[] = [
  {
    cik: "0000320193",
    ticker: "AAPL",
    name: "Apple Inc.",
    sic_code: "3571",
    sector: "Technology",
    industry: "Consumer Electronics",
    exchange: "NASDAQ",
    fiscal_year_end: "09-30",
  },
  {
    cik: "0000789019",
    ticker: "MSFT",
    name: "Microsoft Corporation",
    sic_code: "7372",
    sector: "Technology",
    industry: "Software - Infrastructure",
    exchange: "NASDAQ",
    fiscal_year_end: "06-30",
  },
  {
    cik: "0001652044",
    ticker: "GOOGL",
    name: "Alphabet Inc.",
    sic_code: "7372",
    sector: "Technology",
    industry: "Internet Content & Information",
    exchange: "NASDAQ",
    fiscal_year_end: "12-31",
  },
];

// Sample income-statement data (simplified, in millions for readability)
function incomeData(revenue: number, cogs: number, opex: number, netIncome: number) {
  return {
    revenue,
    cost_of_revenue: cogs,
    gross_profit: revenue - cogs,
    operating_expenses: opex,
    operating_income: revenue - cogs - opex,
    net_income: netIncome,
    eps_basic: null,
    eps_diluted: null,
  };
}

// Sample balance-sheet data
function balanceData(
  totalAssets: number,
  totalLiabilities: number,
  cash: number,
  totalDebt: number,
) {
  return {
    total_assets: totalAssets,
    total_liabilities: totalLiabilities,
    total_equity: totalAssets - totalLiabilities,
    cash_and_equivalents: cash,
    total_debt: totalDebt,
    current_assets: Math.round(totalAssets * 0.35),
    current_liabilities: Math.round(totalLiabilities * 0.4),
  };
}

// Sample cash-flow data
function cashflowData(operating: number, investing: number, financing: number) {
  return {
    operating_cash_flow: operating,
    investing_cash_flow: investing,
    financing_cash_flow: financing,
    free_cash_flow: operating + investing,
    capex: investing,
  };
}

// Financial statements per company, two annual periods each
const financials: Record<
  string,
  Array<{
    period_end: string;
    fiscal_year: number;
    fiscal_period: string;
    form_type: string;
    statements: Array<{
      statement_type: string;
      data: Record<string, unknown>;
    }>;
  }>
> = {
  AAPL: [
    {
      period_end: "2024-09-30",
      fiscal_year: 2024,
      fiscal_period: "FY",
      form_type: "10-K",
      statements: [
        { statement_type: "income", data: incomeData(391035000000, 210352000000, 56104000000, 93736000000) },
        { statement_type: "balance", data: balanceData(364980000000, 308030000000, 29943000000, 106629000000) },
        { statement_type: "cashflow", data: cashflowData(118254000000, -7166000000, -121983000000) },
      ],
    },
    {
      period_end: "2023-09-30",
      fiscal_year: 2023,
      fiscal_period: "FY",
      form_type: "10-K",
      statements: [
        { statement_type: "income", data: incomeData(383285000000, 214137000000, 54847000000, 96995000000) },
        { statement_type: "balance", data: balanceData(352583000000, 290437000000, 29965000000, 111088000000) },
        { statement_type: "cashflow", data: cashflowData(110543000000, -3705000000, -108488000000) },
      ],
    },
  ],
  MSFT: [
    {
      period_end: "2024-06-30",
      fiscal_year: 2024,
      fiscal_period: "FY",
      form_type: "10-K",
      statements: [
        { statement_type: "income", data: incomeData(245122000000, 74073000000, 62513000000, 88136000000) },
        { statement_type: "balance", data: balanceData(512163000000, 243686000000, 75432000000, 53953000000) },
        { statement_type: "cashflow", data: cashflowData(118548000000, -65023000000, -53774000000) },
      ],
    },
    {
      period_end: "2023-06-30",
      fiscal_year: 2023,
      fiscal_period: "FY",
      form_type: "10-K",
      statements: [
        { statement_type: "income", data: incomeData(211915000000, 65863000000, 55232000000, 72361000000) },
        { statement_type: "balance", data: balanceData(411976000000, 205753000000, 34704000000, 59965000000) },
        { statement_type: "cashflow", data: cashflowData(87582000000, -36342000000, -47455000000) },
      ],
    },
  ],
  GOOGL: [
    {
      period_end: "2024-12-31",
      fiscal_year: 2024,
      fiscal_period: "FY",
      form_type: "10-K",
      statements: [
        { statement_type: "income", data: incomeData(350018000000, 149083000000, 81424000000, 100681000000) },
        { statement_type: "balance", data: balanceData(432223000000, 119013000000, 95741000000, 13230000000) },
        { statement_type: "cashflow", data: cashflowData(112032000000, -50036000000, -60217000000) },
      ],
    },
    {
      period_end: "2023-12-31",
      fiscal_year: 2023,
      fiscal_period: "FY",
      form_type: "10-K",
      statements: [
        { statement_type: "income", data: incomeData(307394000000, 133332000000, 72582000000, 73795000000) },
        { statement_type: "balance", data: balanceData(402392000000, 109829000000, 110916000000, 13230000000) },
        { statement_type: "cashflow", data: cashflowData(101746000000, -32692000000, -63297000000) },
      ],
    },
  ],
};

async function seed() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    console.log("Seeding companies...");

    const companyIds: Record<string, number> = {};

    for (const c of companies) {
      const result = await client.query(
        `INSERT INTO companies (cik, ticker, name, sic_code, sector, industry, exchange, fiscal_year_end)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (cik) DO UPDATE SET
           ticker = EXCLUDED.ticker,
           name = EXCLUDED.name,
           sic_code = EXCLUDED.sic_code,
           sector = EXCLUDED.sector,
           industry = EXCLUDED.industry,
           exchange = EXCLUDED.exchange,
           fiscal_year_end = EXCLUDED.fiscal_year_end,
           updated_at = NOW()
         RETURNING id`,
        [c.cik, c.ticker, c.name, c.sic_code, c.sector, c.industry, c.exchange, c.fiscal_year_end],
      );
      companyIds[c.ticker] = result.rows[0].id;
      console.log(`  ${c.ticker} (id=${result.rows[0].id})`);
    }

    console.log("Seeding standardized financials...");

    for (const [ticker, periods] of Object.entries(financials)) {
      const companyId = companyIds[ticker];

      for (const period of periods) {
        for (const stmt of period.statements) {
          await client.query(
            `INSERT INTO standardized_financials
               (company_id, period_end, fiscal_year, fiscal_period, form_type, statement_type, data, filed_date)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $2)
             ON CONFLICT (company_id, period_end, fiscal_period, statement_type) DO UPDATE SET
               data = EXCLUDED.data,
               filed_date = EXCLUDED.filed_date`,
            [
              companyId,
              period.period_end,
              period.fiscal_year,
              period.fiscal_period,
              period.form_type,
              stmt.statement_type,
              JSON.stringify(stmt.data),
            ],
          );
        }

        console.log(`  ${ticker} ${period.fiscal_period} ${period.fiscal_year} -- ${period.statements.length} statements`);
      }
    }

    console.log("Seeding sample financial ratios...");

    for (const [ticker, periods] of Object.entries(financials)) {
      const companyId = companyIds[ticker];

      for (const period of periods) {
        const income = period.statements.find((s) => s.statement_type === "income")?.data as Record<string, number> | undefined;
        const balance = period.statements.find((s) => s.statement_type === "balance")?.data as Record<string, number> | undefined;

        if (!income || !balance) continue;

        const ratios: Record<string, number | null> = {
          gross_margin: income.revenue ? (income.revenue - income.cost_of_revenue) / income.revenue : null,
          operating_margin: income.revenue ? income.operating_income / income.revenue : null,
          net_margin: income.revenue ? income.net_income / income.revenue : null,
          roe: balance.total_equity ? income.net_income / balance.total_equity : null,
          roa: balance.total_assets ? income.net_income / balance.total_assets : null,
          current_ratio:
            balance.current_assets && balance.current_liabilities
              ? balance.current_assets / balance.current_liabilities
              : null,
          debt_to_equity:
            balance.total_equity ? balance.total_debt / balance.total_equity : null,
        };

        await client.query(
          `INSERT INTO financial_ratios (company_id, period_end, fiscal_period, is_ttm, data)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (company_id, period_end, fiscal_period, is_ttm) DO UPDATE SET data = EXCLUDED.data`,
          [companyId, period.period_end, period.fiscal_period, false, JSON.stringify(ratios)],
        );

        console.log(`  ${ticker} ${period.fiscal_period} ${period.fiscal_year} -- ratios`);
      }
    }

    await client.query("COMMIT");
    console.log("");
    console.log("Seed complete. Inserted:");
    console.log(`  ${companies.length} companies (AAPL, MSFT, GOOGL)`);
    console.log(`  ${Object.values(financials).flat().reduce((sum, p) => sum + p.statements.length, 0)} financial statements`);
    console.log(`  ${Object.values(financials).flat().length} ratio records`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

seed()
  .then(() => {
    console.log("Done.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(() => pool.end());
