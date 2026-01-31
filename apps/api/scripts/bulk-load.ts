import { bulkLoad } from "../src/ingestion/bulk-loader.js";
import { config } from "../src/config/index.js";
import { pool } from "../src/config/database.js";

// ---------------------------------------------------------------------------
// CLI argument parsing
//
// Usage:
//   tsx scripts/bulk-load.ts                     # full load, no limit
//   tsx scripts/bulk-load.ts --full              # explicit full load
//   tsx scripts/bulk-load.ts --limit 100         # limit to 100 companies
//   tsx scripts/bulk-load.ts --limit=100         # same, alternate syntax
// ---------------------------------------------------------------------------
function parseArgs(): { limit?: number } {
  const args = process.argv.slice(2);

  // --full flag means no limit (same as default)
  if (args.includes("--full")) {
    return {};
  }

  const limitIdx = args.findIndex((a) => a === "--limit" || a.startsWith("--limit="));
  if (limitIdx !== -1) {
    const arg = args[limitIdx];
    const value = arg.includes("=") ? arg.split("=")[1] : args[limitIdx + 1];
    const parsed = parseInt(value, 10);
    if (isNaN(parsed) || parsed <= 0) {
      console.error("Error: --limit must be a positive integer.");
      process.exit(1);
    }
    return { limit: parsed };
  }

  return {};
}

const { limit } = parseArgs();

console.log("=== EDGAR Bulk Load ===");
console.log(`Mode:  ${limit ? `limited (${limit} companies)` : "full"}`);
console.log(`Time:  ${new Date().toISOString()}`);
console.log("");

const startTime = Date.now();

try {
  await bulkLoad({ limit, userAgent: config.SEC_USER_AGENT });

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log("");
  console.log(`Bulk load finished in ${elapsed}s.`);
  process.exit(0);
} catch (err) {
  console.error("Bulk load failed:", err);
  process.exit(1);
} finally {
  await pool.end();
}
