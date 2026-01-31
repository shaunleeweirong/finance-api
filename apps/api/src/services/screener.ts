import { pool } from "../config/database.js";

export interface ScreenerFilters {
  sector?: string;
  industry?: string;
  exchange?: string;
  revenueMoreThan?: number;
  revenueLessThan?: number;
  netIncomeMoreThan?: number;
  netIncomeLessThan?: number;
  grossMarginMoreThan?: number;
  grossMarginLessThan?: number;
  debtToEquityMoreThan?: number;
  debtToEquityLessThan?: number;
  currentRatioMoreThan?: number;
  currentRatioLessThan?: number;
  returnOnEquityMoreThan?: number;
  returnOnEquityLessThan?: number;
  limit?: number;
  offset?: number;
}

export async function screenStocks(filters: ScreenerFilters) {
  const conditions: string[] = [];
  const params: any[] = [];
  let paramIndex = 1;

  // Company filters
  if (filters.sector) {
    conditions.push(`UPPER(c.sector) = UPPER($${paramIndex++})`);
    params.push(filters.sector);
  }
  if (filters.industry) {
    conditions.push(`UPPER(c.industry) = UPPER($${paramIndex++})`);
    params.push(filters.industry);
  }
  if (filters.exchange) {
    conditions.push(`UPPER(c.exchange) = UPPER($${paramIndex++})`);
    params.push(filters.exchange);
  }

  // Revenue filters (from latest income statement)
  if (filters.revenueMoreThan !== undefined) {
    conditions.push(`(sf.data->>'revenue')::numeric > $${paramIndex++}`);
    params.push(filters.revenueMoreThan);
  }
  if (filters.revenueLessThan !== undefined) {
    conditions.push(`(sf.data->>'revenue')::numeric < $${paramIndex++}`);
    params.push(filters.revenueLessThan);
  }
  if (filters.netIncomeMoreThan !== undefined) {
    conditions.push(`(sf.data->>'netIncome')::numeric > $${paramIndex++}`);
    params.push(filters.netIncomeMoreThan);
  }
  if (filters.netIncomeLessThan !== undefined) {
    conditions.push(`(sf.data->>'netIncome')::numeric < $${paramIndex++}`);
    params.push(filters.netIncomeLessThan);
  }

  // Ratio filters
  if (filters.grossMarginMoreThan !== undefined) {
    conditions.push(`(fr.data->>'grossMargin')::numeric > $${paramIndex++}`);
    params.push(filters.grossMarginMoreThan);
  }
  if (filters.grossMarginLessThan !== undefined) {
    conditions.push(`(fr.data->>'grossMargin')::numeric < $${paramIndex++}`);
    params.push(filters.grossMarginLessThan);
  }
  if (filters.debtToEquityMoreThan !== undefined) {
    conditions.push(`(fr.data->>'debtToEquity')::numeric > $${paramIndex++}`);
    params.push(filters.debtToEquityMoreThan);
  }
  if (filters.debtToEquityLessThan !== undefined) {
    conditions.push(`(fr.data->>'debtToEquity')::numeric < $${paramIndex++}`);
    params.push(filters.debtToEquityLessThan);
  }
  if (filters.currentRatioMoreThan !== undefined) {
    conditions.push(`(fr.data->>'currentRatio')::numeric > $${paramIndex++}`);
    params.push(filters.currentRatioMoreThan);
  }
  if (filters.currentRatioLessThan !== undefined) {
    conditions.push(`(fr.data->>'currentRatio')::numeric < $${paramIndex++}`);
    params.push(filters.currentRatioLessThan);
  }
  if (filters.returnOnEquityMoreThan !== undefined) {
    conditions.push(`(fr.data->>'returnOnEquity')::numeric > $${paramIndex++}`);
    params.push(filters.returnOnEquityMoreThan);
  }
  if (filters.returnOnEquityLessThan !== undefined) {
    conditions.push(`(fr.data->>'returnOnEquity')::numeric < $${paramIndex++}`);
    params.push(filters.returnOnEquityLessThan);
  }

  const whereClause = conditions.length > 0 ? `AND ${conditions.join(" AND ")}` : "";
  const limit = Math.max(1, Math.min(filters.limit || 50, 500));
  const offset = Math.max(0, filters.offset || 0);

  const result = await pool.query(
    `SELECT DISTINCT ON (c.id)
       c.ticker, c.name, c.sector, c.industry, c.exchange,
       (sf.data->>'revenue')::numeric AS revenue,
       (sf.data->>'netIncome')::numeric AS net_income,
       (fr.data->>'grossMargin')::numeric AS gross_margin,
       (fr.data->>'netMargin')::numeric AS net_margin,
       (fr.data->>'returnOnEquity')::numeric AS return_on_equity,
       (fr.data->>'currentRatio')::numeric AS current_ratio,
       (fr.data->>'debtToEquity')::numeric AS debt_to_equity
     FROM companies c
     LEFT JOIN LATERAL (
       SELECT sf2.data FROM standardized_financials sf2
       WHERE sf2.company_id = c.id AND sf2.statement_type = 'income' AND sf2.fiscal_period = 'FY'
       ORDER BY sf2.period_end DESC LIMIT 1
     ) sf ON true
     LEFT JOIN LATERAL (
       SELECT fr2.data FROM financial_ratios fr2
       WHERE fr2.company_id = c.id AND fr2.is_ttm = false AND fr2.fiscal_period = 'FY'
       ORDER BY fr2.period_end DESC LIMIT 1
     ) fr ON true
     WHERE c.ticker IS NOT NULL
       ${whereClause}
     ORDER BY c.id, c.name
     LIMIT $${paramIndex++}
     OFFSET $${paramIndex++}`,
    [...params, limit, offset],
  );

  return result.rows.map((r: any) => ({
    ticker: r.ticker,
    name: r.name,
    sector: r.sector,
    industry: r.industry,
    exchange: r.exchange,
    revenue: r.revenue ? parseFloat(r.revenue) : null,
    netIncome: r.net_income ? parseFloat(r.net_income) : null,
    grossMargin: r.gross_margin ? parseFloat(r.gross_margin) : null,
    netMargin: r.net_margin ? parseFloat(r.net_margin) : null,
    returnOnEquity: r.return_on_equity ? parseFloat(r.return_on_equity) : null,
    currentRatio: r.current_ratio ? parseFloat(r.current_ratio) : null,
    debtToEquity: r.debt_to_equity ? parseFloat(r.debt_to_equity) : null,
  }));
}
