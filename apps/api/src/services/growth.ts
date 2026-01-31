import { pool } from "../config/database.js";

export type GrowthStatementType = "income" | "balance" | "cashflow";

export async function getStatementGrowth(
  ticker: string,
  statementType: GrowthStatementType,
  period: "annual" | "quarter",
  limit: number,
) {
  const fiscalPeriods = period === "annual" ? ["FY"] : ["Q1", "Q2", "Q3", "Q4"];

  // Fetch limit+1 rows so we can compute limit growth deltas
  const result = await pool.query(
    `SELECT sf.period_end, sf.fiscal_year, sf.fiscal_period, sf.data
     FROM standardized_financials sf
     JOIN companies c ON c.id = sf.company_id
     WHERE UPPER(c.ticker) = UPPER($1)
       AND sf.statement_type = $2
       AND sf.fiscal_period = ANY($3)
     ORDER BY sf.period_end DESC
     LIMIT $4`,
    [ticker, statementType, fiscalPeriods, limit + 1],
  );

  if (result.rows.length < 2) return [];

  const rows = result.rows;
  const growthRows = [];

  for (let i = 0; i < rows.length - 1; i++) {
    const current = rows[i];
    const previous = rows[i + 1];
    const growth: Record<string, number | null> = {};

    for (const key of Object.keys(current.data)) {
      const cur = current.data[key];
      const prev = previous.data[key];
      if (typeof cur === "number" && typeof prev === "number" && prev !== 0) {
        growth[key] = Math.round(((cur - prev) / Math.abs(prev)) * 10000) / 10000;
      } else {
        growth[key] = null;
      }
    }

    growthRows.push({
      date: current.period_end,
      fiscalYear: current.fiscal_year,
      period: current.fiscal_period,
      ...growth,
    });
  }

  return growthRows;
}

export async function getFinancialGrowth(
  ticker: string,
  period: "annual" | "quarter",
  limit: number,
) {
  // Combine growth from all three statement types
  const [income, balance, cashflow] = await Promise.all([
    getStatementGrowth(ticker, "income", period, limit),
    getStatementGrowth(ticker, "balance", period, limit),
    getStatementGrowth(ticker, "cashflow", period, limit),
  ]);

  // Merge by date
  const byDate = new Map<string, Record<string, any>>();
  for (const row of [...income, ...balance, ...cashflow]) {
    const key = `${row.date}|${row.period}`;
    if (!byDate.has(key)) {
      byDate.set(key, { date: row.date, fiscalYear: row.fiscalYear, period: row.period });
    }
    const { date, fiscalYear, period: p, ...fields } = row;
    Object.assign(byDate.get(key)!, fields);
  }

  return Array.from(byDate.values())
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, limit);
}
