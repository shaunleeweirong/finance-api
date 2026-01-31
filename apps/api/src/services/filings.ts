import { pool } from "../config/database.js";

export async function getSecFilings(
  ticker: string,
  formType: string | null,
  limit: number,
) {
  const params: any[] = [ticker, limit];
  let formFilter = "";
  if (formType) {
    formFilter = "AND f.form_type = $3";
    params.push(formType);
  }

  const result = await pool.query(
    `SELECT f.accession_no, f.form_type, f.filed_date, f.accepted_date,
            f.document_url, f.period_of_report
     FROM filings f
     JOIN companies c ON c.id = f.company_id
     WHERE UPPER(c.ticker) = UPPER($1)
       ${formFilter}
     ORDER BY f.filed_date DESC
     LIMIT $2`,
    params,
  );

  return result.rows.map((r: any) => ({
    accessionNo: r.accession_no,
    formType: r.form_type,
    filedDate: r.filed_date,
    acceptedDate: r.accepted_date,
    documentUrl: r.document_url,
    periodOfReport: r.period_of_report,
  }));
}

export async function getInsiderTrading(
  ticker: string,
  limit: number,
) {
  const result = await pool.query(
    `SELECT it.owner_name, it.owner_cik, it.transaction_date,
            it.transaction_type, it.shares, it.price_per_share,
            it.total_value, it.form_type
     FROM insider_transactions it
     JOIN companies c ON c.id = it.company_id
     WHERE UPPER(c.ticker) = UPPER($1)
     ORDER BY it.transaction_date DESC
     LIMIT $2`,
    [ticker, limit],
  );

  return result.rows.map((r: any) => ({
    ownerName: r.owner_name,
    ownerCik: r.owner_cik,
    transactionDate: r.transaction_date,
    transactionType: r.transaction_type,
    shares: parseFloat(r.shares),
    pricePerShare: parseFloat(r.price_per_share),
    totalValue: parseFloat(r.total_value),
    formType: r.form_type,
  }));
}

export async function getInstitutionalHolders(
  ticker: string,
  limit: number,
) {
  const result = await pool.query(
    `SELECT ih.holder_name, ih.holder_cik, ih.shares, ih.value,
            ih.report_date, ih.filed_date
     FROM institutional_holdings ih
     JOIN companies c ON c.id = ih.company_id
     WHERE UPPER(c.ticker) = UPPER($1)
     ORDER BY ih.report_date DESC, ih.value DESC
     LIMIT $2`,
    [ticker, limit],
  );

  return result.rows.map((r: any) => ({
    holderName: r.holder_name,
    holderCik: r.holder_cik,
    shares: parseInt(r.shares, 10),
    value: parseFloat(r.value),
    reportDate: r.report_date,
    filedDate: r.filed_date,
  }));
}
