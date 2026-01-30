import { pool } from "../config/database.js";

export interface CompanyProfile {
  id: number;
  cik: string;
  ticker: string | null;
  name: string | null;
  sicCode: string | null;
  sector: string | null;
  industry: string | null;
  exchange: string | null;
  fiscalYearEnd: string | null;
}

export async function getCompanyByTicker(
  ticker: string,
): Promise<CompanyProfile | null> {
  const result = await pool.query(
    `SELECT id, cik, ticker, name, sic_code, sector, industry, exchange, fiscal_year_end
     FROM companies WHERE UPPER(ticker) = UPPER($1)`,
    [ticker],
  );
  if (result.rows.length === 0) return null;
  return mapRow(result.rows[0]);
}

export async function searchCompanies(
  query: string,
  limit: number = 10,
): Promise<CompanyProfile[]> {
  const result = await pool.query(
    `SELECT id, cik, ticker, name, sic_code, sector, industry, exchange, fiscal_year_end
     FROM companies WHERE LOWER(name) LIKE LOWER($1) LIMIT $2`,
    [`%${query}%`, limit],
  );
  return result.rows.map(mapRow);
}

export async function searchByTicker(
  query: string,
  limit: number = 10,
): Promise<CompanyProfile[]> {
  const result = await pool.query(
    `SELECT id, cik, ticker, name, sic_code, sector, industry, exchange, fiscal_year_end
     FROM companies WHERE UPPER(ticker) LIKE UPPER($1) LIMIT $2`,
    [`${query}%`, limit],
  );
  return result.rows.map(mapRow);
}

function mapRow(r: any): CompanyProfile {
  return {
    id: r.id,
    cik: r.cik,
    ticker: r.ticker,
    name: r.name,
    sicCode: r.sic_code,
    sector: r.sector,
    industry: r.industry,
    exchange: r.exchange,
    fiscalYearEnd: r.fiscal_year_end,
  };
}
