import { pool } from "../config/database.js";

const RATIO_FIELDS = [
  "grossMargin",
  "operatingMargin",
  "netMargin",
  "returnOnEquity",
  "returnOnAssets",
  "currentRatio",
  "debtToEquity",
  "debtToAssets",
  "operatingCashFlowRatio",
];

const KEY_METRIC_FIELDS = [
  "revenuePerShare",
  "bookValuePerShare",
  "freeCashFlow",
  "freeCashFlowPerShare",
];

function pickFields(data: Record<string, any>, fields: string[]) {
  const out: Record<string, any> = {};
  for (const f of fields) {
    if (f in data) out[f] = data[f];
  }
  return out;
}

export async function getRatios(
  ticker: string,
  period: "annual" | "quarter",
  limit: number,
) {
  const fiscalPeriods =
    period === "annual" ? ["FY"] : ["Q1", "Q2", "Q3", "Q4"];

  const result = await pool.query(
    `SELECT fr.period_end, fr.fiscal_period, fr.data
     FROM financial_ratios fr
     JOIN companies c ON c.id = fr.company_id
     WHERE UPPER(c.ticker) = UPPER($1)
       AND fr.is_ttm = false
       AND fr.fiscal_period = ANY($2)
     ORDER BY fr.period_end DESC
     LIMIT $3`,
    [ticker, fiscalPeriods, limit],
  );

  return result.rows.map((r: any) => ({
    date: r.period_end,
    period: r.fiscal_period,
    ...pickFields(r.data, RATIO_FIELDS),
  }));
}

export async function getRatiosTtm(ticker: string) {
  const result = await pool.query(
    `SELECT fr.period_end, fr.fiscal_period, fr.data
     FROM financial_ratios fr
     JOIN companies c ON c.id = fr.company_id
     WHERE UPPER(c.ticker) = UPPER($1)
       AND fr.is_ttm = true
     ORDER BY fr.period_end DESC
     LIMIT 1`,
    [ticker],
  );

  return result.rows.map((r: any) => ({
    date: r.period_end,
    period: "TTM",
    ...pickFields(r.data, RATIO_FIELDS),
  }));
}

export async function getKeyMetrics(
  ticker: string,
  period: "annual" | "quarter",
  limit: number,
) {
  const fiscalPeriods =
    period === "annual" ? ["FY"] : ["Q1", "Q2", "Q3", "Q4"];

  const result = await pool.query(
    `SELECT fr.period_end, fr.fiscal_period, fr.data
     FROM financial_ratios fr
     JOIN companies c ON c.id = fr.company_id
     WHERE UPPER(c.ticker) = UPPER($1)
       AND fr.is_ttm = false
       AND fr.fiscal_period = ANY($2)
     ORDER BY fr.period_end DESC
     LIMIT $3`,
    [ticker, fiscalPeriods, limit],
  );

  return result.rows.map((r: any) => ({
    date: r.period_end,
    period: r.fiscal_period,
    ...pickFields(r.data, KEY_METRIC_FIELDS),
  }));
}

export async function getKeyMetricsTtm(ticker: string) {
  const result = await pool.query(
    `SELECT fr.period_end, fr.fiscal_period, fr.data
     FROM financial_ratios fr
     JOIN companies c ON c.id = fr.company_id
     WHERE UPPER(c.ticker) = UPPER($1)
       AND fr.is_ttm = true
     ORDER BY fr.period_end DESC
     LIMIT 1`,
    [ticker],
  );

  return result.rows.map((r: any) => ({
    date: r.period_end,
    period: "TTM",
    ...pickFields(r.data, KEY_METRIC_FIELDS),
  }));
}

export async function getEnterpriseValues(
  ticker: string,
  period: "annual" | "quarter",
  limit: number,
) {
  const fiscalPeriods =
    period === "annual" ? ["FY"] : ["Q1", "Q2", "Q3", "Q4"];

  // Enterprise value components come from balance sheet + income statement
  const result = await pool.query(
    `SELECT
       b.period_end,
       b.fiscal_year,
       b.fiscal_period,
       b.data AS balance_data,
       i.data AS income_data
     FROM standardized_financials b
     JOIN companies c ON c.id = b.company_id
     LEFT JOIN standardized_financials i
       ON i.company_id = b.company_id
       AND i.period_end = b.period_end
       AND i.fiscal_period = b.fiscal_period
       AND i.statement_type = 'income'
     WHERE UPPER(c.ticker) = UPPER($1)
       AND b.statement_type = 'balance'
       AND b.fiscal_period = ANY($2)
     ORDER BY b.period_end DESC
     LIMIT $3`,
    [ticker, fiscalPeriods, limit],
  );

  return result.rows.map((r: any) => {
    const bal = r.balance_data || {};
    const inc = r.income_data || {};
    const totalDebt = (bal.shortTermDebt || 0) + (bal.longTermDebt || 0);
    const cashAndEquivalents = bal.cashAndCashEquivalents || 0;
    const shares = inc.weightedAverageSharesOutstanding || null;

    return {
      date: r.period_end,
      fiscalYear: r.fiscal_year,
      period: r.fiscal_period,
      numberOfShares: shares,
      totalDebt,
      cashAndEquivalents,
      totalStockholdersEquity: bal.totalStockholdersEquity || null,
    };
  });
}

export async function getDiscountedCashFlow(ticker: string) {
  // Simple DCF: uses latest annual FCF growth rate projected forward
  // Also fetches shares outstanding for per-share DCF
  const [ratioResult, sharesResult] = await Promise.all([
    pool.query(
      `SELECT fr.period_end, fr.data
       FROM financial_ratios fr
       JOIN companies c ON c.id = fr.company_id
       WHERE UPPER(c.ticker) = UPPER($1)
         AND fr.is_ttm = false
         AND fr.fiscal_period = 'FY'
       ORDER BY fr.period_end DESC
       LIMIT 5`,
      [ticker],
    ),
    pool.query(
      `SELECT sf.data->>'weightedAverageSharesOutstanding' AS shares
       FROM standardized_financials sf
       JOIN companies c ON c.id = sf.company_id
       WHERE UPPER(c.ticker) = UPPER($1)
         AND sf.statement_type = 'income'
         AND sf.fiscal_period = 'FY'
       ORDER BY sf.period_end DESC
       LIMIT 1`,
      [ticker],
    ),
  ]);

  if (ratioResult.rows.length < 2) {
    return [];
  }

  const rows = ratioResult.rows.map((r: any) => ({
    date: r.period_end,
    fcf: r.data?.freeCashFlow as number | null,
  }));

  // Calculate average FCF growth rate from available data
  const fcfValues = rows
    .filter((r) => r.fcf !== null && r.fcf !== undefined)
    .reverse(); // oldest first

  if (fcfValues.length < 2) return [];

  let totalGrowth = 0;
  let growthCount = 0;
  for (let i = 1; i < fcfValues.length; i++) {
    if (fcfValues[i - 1].fcf! !== 0) {
      totalGrowth +=
        (fcfValues[i].fcf! - fcfValues[i - 1].fcf!) / Math.abs(fcfValues[i - 1].fcf!);
      growthCount++;
    }
  }

  // Cap growth rate at 50% to prevent extreme projections
  const rawGrowthRate = growthCount > 0 ? totalGrowth / growthCount : 0;
  const avgGrowthRate = Math.max(-0.5, Math.min(rawGrowthRate, 0.5));
  const latestFcf = fcfValues[fcfValues.length - 1].fcf!;
  const discountRate = 0.1; // 10% WACC default
  const terminalGrowthRate = 0.03; // 3% perpetuity growth
  const projectionYears = 5;

  // Guard: terminal value formula requires discountRate > terminalGrowthRate
  if (discountRate <= terminalGrowthRate) {
    return [];
  }

  let dcfValue = 0;
  for (let y = 1; y <= projectionYears; y++) {
    const projectedFcf = latestFcf * Math.pow(1 + avgGrowthRate, y);
    dcfValue += projectedFcf / Math.pow(1 + discountRate, y);
  }

  // Terminal value
  const terminalFcf =
    latestFcf * Math.pow(1 + avgGrowthRate, projectionYears + 1);
  const terminalValue = terminalFcf / (discountRate - terminalGrowthRate);
  dcfValue += terminalValue / Math.pow(1 + discountRate, projectionYears);

  const shares = sharesResult.rows[0]?.shares
    ? parseFloat(sharesResult.rows[0].shares)
    : null;

  return [
    {
      date: rows[0].date,
      dcf: Math.round(dcfValue),
      dcfPerShare: shares ? Math.round((dcfValue / shares) * 100) / 100 : null,
      latestFcf,
      numberOfShares: shares,
      avgFcfGrowthRate: Math.round(avgGrowthRate * 10000) / 10000,
      discountRate,
      terminalGrowthRate,
      projectionYears,
    },
  ];
}
