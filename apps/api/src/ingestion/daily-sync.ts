import { createHash } from "crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { execSync } from "child_process";
import { pool } from "../config/database.js";
import { redis } from "../config/redis.js";
import { parseCompanyFacts } from "./xbrl-parser.js";
import { deduplicateFacts } from "./deduplicator.js";
import { normalizeFacts } from "./normalizer.js";
import { calculateRatios } from "./metrics-calculator.js";
import { CikMapper } from "../utils/cik.js";

const SEC_BASE = "https://www.sec.gov";
const COMPANY_FACTS_ZIP = `${SEC_BASE}/Archives/edgar/daily-index/xbrl/companyfacts.zip`;
const COMPANY_TICKERS = `${SEC_BASE}/files/company_tickers.json`;

export interface SyncOptions {
  userAgent: string;
  dataDir?: string;
}

export interface SyncResult {
  totalFiles: number;
  changedFiles: number;
  processedFiles: number;
  errors: number;
  affectedTickers: string[];
}

export async function dailySync(options: SyncOptions): Promise<SyncResult> {
  const { userAgent } = options;
  const tmpDir = options.dataDir || join(import.meta.dirname, "../../tmp/edgar");
  const zipPath = join(tmpDir, "companyfacts.zip");
  const extractDir = join(tmpDir, "companyfacts");
  const hashesPath = join(tmpDir, "file-hashes.json");

  mkdirSync(tmpDir, { recursive: true });

  // ------------------------------------------------------------------
  // 1. Load previously-stored file hashes (first run will have none)
  // ------------------------------------------------------------------
  let existingHashes: Record<string, string> = {};
  try {
    existingHashes = JSON.parse(readFileSync(hashesPath, "utf-8"));
  } catch {
    // First run or missing file -- start fresh
  }

  // ------------------------------------------------------------------
  // 2. Download companyfacts.zip from SEC EDGAR
  // ------------------------------------------------------------------
  console.log("Downloading companyfacts.zip...");
  const zipResp = await fetch(COMPANY_FACTS_ZIP, {
    headers: { "User-Agent": userAgent },
  });
  if (!zipResp.ok) throw new Error(`Failed to download companyfacts.zip: ${zipResp.status}`);

  const zipBuffer = Buffer.from(await zipResp.arrayBuffer());
  writeFileSync(zipPath, zipBuffer);
  console.log(`Downloaded ${(zipBuffer.length / 1024 / 1024).toFixed(1)} MB.`);

  // ------------------------------------------------------------------
  // 3. Extract zip into temp directory
  // ------------------------------------------------------------------
  console.log("Extracting companyfacts.zip...");
  mkdirSync(extractDir, { recursive: true });
  execSync(`unzip -o -q "${zipPath}" -d "${extractDir}"`);

  // ------------------------------------------------------------------
  // 4. Download company tickers for CIK mapping
  // ------------------------------------------------------------------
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

  // ------------------------------------------------------------------
  // 5. Hash every JSON file and identify which ones changed
  // ------------------------------------------------------------------
  const files = readdirSync(extractDir)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const newHashes: Record<string, string> = {};
  const changedFiles: string[] = [];

  for (const file of files) {
    const content = readFileSync(join(extractDir, file));
    const hash = createHash("sha256").update(content).digest("hex");
    newHashes[file] = hash;
    if (existingHashes[file] !== hash) {
      changedFiles.push(file);
    }
  }

  console.log(`${changedFiles.length} of ${files.length} files changed.`);

  // ------------------------------------------------------------------
  // 6. Re-process only changed files
  // ------------------------------------------------------------------
  const affectedTickers: string[] = [];
  let processedFiles = 0;
  let errors = 0;

  for (const file of changedFiles) {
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
      if (ticker) affectedTickers.push(ticker);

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

      // ---- Clean slate for this company (changed data) ----
      await pool.query("DELETE FROM financial_facts WHERE company_id = $1", [companyId]);
      await pool.query("DELETE FROM standardized_financials WHERE company_id = $1", [companyId]);
      await pool.query("DELETE FROM financial_ratios WHERE company_id = $1", [companyId]);

      // ---- Re-insert financial_facts in batches ----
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
             VALUES ${placeholders.join(", ")}`,
            values,
          );
        }
      }

      // ---- Re-insert standardized financials ----
      for (const stmt of standardized) {
        await pool.query(
          `INSERT INTO standardized_financials (company_id, period_end, fiscal_year, fiscal_period, form_type, statement_type, data, filed_date)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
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

      // ---- Calculate and insert ratios for each period ----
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
           VALUES ($1, $2, $3, $4, $5)`,
          [companyId, ratios.periodEnd, ratios.fiscalPeriod, ratios.isTtm, JSON.stringify(ratios.data)],
        );
      }

      // ---- Invalidate Redis cache for affected ticker ----
      if (ticker) {
        const keys = await redis.keys(`cache:*${ticker}*`);
        if (keys.length > 0) {
          await redis.del(...keys);
        }
      }

      processedFiles++;
      if (processedFiles % 50 === 0) {
        console.log(`Synced ${processedFiles}/${changedFiles.length} changed files...`);
      }
    } catch (err) {
      errors++;
      console.error(`Error syncing ${file}:`, err);
    }
  }

  // ------------------------------------------------------------------
  // 7. Persist updated hashes for next run
  // ------------------------------------------------------------------
  writeFileSync(hashesPath, JSON.stringify(newHashes, null, 2));

  // ------------------------------------------------------------------
  // 8. Log summary
  // ------------------------------------------------------------------
  const result: SyncResult = {
    totalFiles: files.length,
    changedFiles: changedFiles.length,
    processedFiles,
    errors,
    affectedTickers,
  };

  console.log("\n--- Daily sync summary ---");
  console.log(`  Total files:      ${result.totalFiles}`);
  console.log(`  Changed files:    ${result.changedFiles}`);
  console.log(`  Processed:        ${result.processedFiles}`);
  console.log(`  Errors:           ${result.errors}`);
  console.log(`  Affected tickers: ${result.affectedTickers.join(", ") || "none"}`);

  return result;
}
