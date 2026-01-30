import { pool } from "../config/database.js";

export type StatementType = "income" | "balance" | "cashflow";

export async function getStandardizedStatements(
  ticker: string,
  statementType: StatementType,
  period: "annual" | "quarter",
  limit: number,
) {
  const fiscalPeriods =
    period === "annual" ? ["FY"] : ["Q1", "Q2", "Q3", "Q4"];

  const result = await pool.query(
    `SELECT sf.period_end, sf.fiscal_year, sf.fiscal_period, sf.form_type, sf.data, sf.filed_date
     FROM standardized_financials sf
     JOIN companies c ON c.id = sf.company_id
     WHERE UPPER(c.ticker) = UPPER($1)
       AND sf.statement_type = $2
       AND sf.fiscal_period = ANY($3)
     ORDER BY sf.period_end DESC
     LIMIT $4`,
    [ticker, statementType, fiscalPeriods, limit],
  );

  return result.rows.map((r: any) => ({
    date: r.period_end,
    fiscalYear: r.fiscal_year,
    period: r.fiscal_period,
    formType: r.form_type,
    filedDate: r.filed_date,
    ...r.data,
  }));
}

export async function getAsReportedStatements(
  ticker: string,
  statementType: StatementType | null,
  period: "annual" | "quarter",
  limit: number,
) {
  const formTypes = period === "annual" ? ["10-K"] : ["10-Q"];

  const result = await pool.query(
    `SELECT ff.tag, ff.value, ff.unit, ff.period_start, ff.period_end,
            ff.fiscal_year, ff.fiscal_period, ff.form_type, ff.filed_date, ff.accession_no
     FROM financial_facts ff
     JOIN companies c ON c.id = ff.company_id
     WHERE UPPER(c.ticker) = UPPER($1)
       AND ff.form_type = ANY($2)
     ORDER BY ff.period_end DESC, ff.tag ASC
     LIMIT $3`,
    [ticker, formTypes, limit * 100], // Allow enough facts per period
  );

  // Group by period
  const byPeriod = new Map<string, any[]>();
  for (const row of result.rows) {
    const key = `${row.period_end}|${row.fiscal_period}`;
    if (!byPeriod.has(key)) byPeriod.set(key, []);
    byPeriod.get(key)!.push(row);
  }

  return Array.from(byPeriod.entries())
    .slice(0, limit)
    .map(([, facts]) => {
      const data: Record<string, any> = {};
      for (const f of facts) {
        data[f.tag] = f.value;
      }
      return {
        date: facts[0].period_end,
        fiscalYear: facts[0].fiscal_year,
        period: facts[0].fiscal_period,
        formType: facts[0].form_type,
        filedDate: facts[0].filed_date,
        ...data,
      };
    });
}

export async function getFullAsReported(
  ticker: string,
  period: "annual" | "quarter",
  limit: number,
) {
  // Returns all facts grouped by period -- all statement types combined
  return getAsReportedStatements(ticker, null, period, limit);
}
