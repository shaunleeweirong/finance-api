import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { execSync } from "child_process";
import { pool } from "../config/database.js";
import { parseCompanyFacts } from "./xbrl-parser.js";
import { deduplicateFacts } from "./deduplicator.js";
import { normalizeFacts } from "./normalizer.js";
import { calculateRatios } from "./metrics-calculator.js";
import { CikMapper } from "../utils/cik.js";

const SEC_BASE = "https://www.sec.gov";
const COMPANY_FACTS_ZIP = `${SEC_BASE}/Archives/edgar/daily-index/xbrl/companyfacts.zip`;
const COMPANY_TICKERS = `${SEC_BASE}/files/company_tickers.json`;

interface BulkLoadOptions {
  limit?: number;
  dataDir?: string;
  userAgent: string;
}

export async function bulkLoad(options: BulkLoadOptions): Promise<void> {
  const { limit, userAgent } = options;
  const tmpDir = options.dataDir || join(import.meta.dirname, "../../tmp/edgar");
  const zipPath = join(tmpDir, "companyfacts.zip");
  const extractDir = join(tmpDir, "companyfacts");

  mkdirSync(tmpDir, { recursive: true });

  // Step 1: Download company_tickers.json
  console.log("Downloading company tickers...");
  const tickersResp = await fetch(COMPANY_TICKERS, {
    headers: { "User-Agent": userAgent },
  });
  if (!tickersResp.ok) throw new Error(`Failed to download tickers: ${tickersResp.status}`);
  const tickersData = await tickersResp.json();
  const cikMapper = new CikMapper(
    tickersData as Record<string, { cik_str: number; ticker: string; title: string }>,
  );
  console.log(`Loaded ${cikMapper.size} company tickers.`);

  // Step 2: Download companyfacts.zip
  console.log("Downloading companyfacts.zip (this may take a while)...");
  const zipResp = await fetch(COMPANY_FACTS_ZIP, {
    headers: { "User-Agent": userAgent },
  });
  if (!zipResp.ok) throw new Error(`Failed to download companyfacts.zip: ${zipResp.status}`);

  const zipBuffer = Buffer.from(await zipResp.arrayBuffer());
  writeFileSync(zipPath, zipBuffer);
  console.log(`Downloaded ${(zipBuffer.length / 1024 / 1024).toFixed(1)} MB.`);

  // Step 3: Extract zip
  console.log("Extracting companyfacts.zip...");
  mkdirSync(extractDir, { recursive: true });
  execSync(`unzip -o -q "${zipPath}" -d "${extractDir}"`);

  // Step 4: Process each JSON file
  const files = readdirSync(extractDir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  const toProcess = limit ? files.slice(0, limit) : files;
  console.log(`Processing ${toProcess.length} of ${files.length} company files...`);

  let processed = 0;
  let errors = 0;

  for (const file of toProcess) {
    try {
      const filePath = join(extractDir, file);
      const raw = JSON.parse(readFileSync(filePath, "utf-8"));

      // Extract CIK from filename (e.g., "CIK0000320193.json")
      const cikMatch = file.match(/CIK(\d+)\.json/i);
      if (!cikMatch) continue;
      const cik = cikMatch[1].padStart(10, "0");

      // Look up company info
      const companyInfo = cikMapper.lookupByCik(cik);
      const ticker = companyInfo?.ticker || null;
      const companyName = raw.entityName || companyInfo?.name || null;

      // Upsert company
      const companyResult = await pool.query(
        `INSERT INTO companies (cik, ticker, name)
         VALUES ($1, $2, $3)
         ON CONFLICT (cik) DO UPDATE SET
           ticker = COALESCE(EXCLUDED.ticker, companies.ticker),
           name = COALESCE(EXCLUDED.name, companies.name),
           updated_at = NOW()
         RETURNING id`,
        [cik, ticker, companyName],
      );
      const companyId = companyResult.rows[0].id;

      // Parse, deduplicate, normalize
      const parsedFacts = parseCompanyFacts(raw);
      const dedupedFacts = deduplicateFacts(parsedFacts);
      const standardized = normalizeFacts(dedupedFacts);

      // Batch insert financial_facts (13 columns per row)
      if (dedupedFacts.length > 0) {
        const BATCH_SIZE = 500;
        for (let i = 0; i < dedupedFacts.length; i += BATCH_SIZE) {
          const batch = dedupedFacts.slice(i, i + BATCH_SIZE);
          const values: unknown[] = [];
          const placeholders: string[] = [];

          batch.forEach((fact, idx) => {
            const offset = idx * 13;
            placeholders.push(
              `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9}, $${offset + 10}, $${offset + 11}, $${offset + 12}, $${offset + 13})`,
            );
            values.push(
              companyId,
              fact.taxonomy,
              fact.tag,
              fact.value,
              fact.unit,
              fact.periodStart,
              fact.periodEnd,
              fact.fiscalYear,
              fact.fiscalPeriod,
              fact.formType,
              fact.accessionNo,
              fact.filedDate,
              fact.frame,
            );
          });

          await pool.query(
            `INSERT INTO financial_facts (company_id, taxonomy, tag, value, unit, period_start, period_end, fiscal_year, fiscal_period, form_type, accession_no, filed_date, frame)
             VALUES ${placeholders.join(", ")}
             ON CONFLICT (company_id, tag, unit, period_end, accession_no) DO NOTHING`,
            values,
          );
        }
      }

      // Insert standardized_financials
      for (const stmt of standardized) {
        await pool.query(
          `INSERT INTO standardized_financials (company_id, period_end, fiscal_year, fiscal_period, form_type, statement_type, data, filed_date)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (company_id, period_end, fiscal_period, statement_type) DO UPDATE SET
             data = EXCLUDED.data,
             filed_date = EXCLUDED.filed_date,
             form_type = EXCLUDED.form_type`,
          [
            companyId,
            stmt.periodEnd,
            stmt.fiscalYear,
            stmt.fiscalPeriod,
            stmt.formType,
            stmt.statementType,
            JSON.stringify(stmt.data),
            stmt.filedDate,
          ],
        );
      }

      // Calculate and insert ratios for each period
      const periods = new Map<
        string,
        {
          income?: Record<string, number>;
          balance?: Record<string, number>;
          cashflow?: Record<string, number>;
          periodEnd: string;
          fiscalPeriod: string;
        }
      >();

      for (const stmt of standardized) {
        const key = `${stmt.periodEnd}|${stmt.fiscalPeriod}`;
        if (!periods.has(key)) {
          periods.set(key, { periodEnd: stmt.periodEnd, fiscalPeriod: stmt.fiscalPeriod });
        }
        const period = periods.get(key)!;
        period[stmt.statementType] = stmt.data;
      }

      for (const period of periods.values()) {
        const ratios = calculateRatios(
          period.income || {},
          period.balance || {},
          period.cashflow || {},
          period.periodEnd,
          period.fiscalPeriod,
          false,
        );

        await pool.query(
          `INSERT INTO financial_ratios (company_id, period_end, fiscal_period, is_ttm, data)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (company_id, period_end, fiscal_period, is_ttm) DO UPDATE SET data = EXCLUDED.data`,
          [companyId, ratios.periodEnd, ratios.fiscalPeriod, ratios.isTtm, JSON.stringify(ratios.data)],
        );
      }

      processed++;
      if (processed % 100 === 0) {
        console.log(`Processed ${processed}/${toProcess.length} companies...`);
      }
    } catch (err) {
      errors++;
      console.error(`Error processing ${file}:`, err);
    }
  }

  console.log(`Bulk load complete. Processed: ${processed}, Errors: ${errors}`);
}
