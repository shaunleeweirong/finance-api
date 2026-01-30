import { dailySync } from "../src/ingestion/daily-sync.js";
import { config } from "../src/config/index.js";

console.log("Starting EDGAR daily sync...");

try {
  const result = await dailySync({ userAgent: config.SEC_USER_AGENT });
  console.log("Sync complete:");
  console.log(`  Total files: ${result.totalFiles}`);
  console.log(`  Changed: ${result.changedFiles}`);
  console.log(`  Processed: ${result.processedFiles}`);
  console.log(`  Errors: ${result.errors}`);
  console.log(`  Affected tickers: ${result.affectedTickers.join(", ") || "none"}`);
  process.exit(0);
} catch (err) {
  console.error("Sync failed:", err);
  process.exit(1);
}
