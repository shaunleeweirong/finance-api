import { bulkLoad } from "../src/ingestion/bulk-loader.js";
import { config } from "../src/config/index.js";

const limitArg = process.argv.find((a) => a.startsWith("--limit"));
const limit = limitArg
  ? parseInt(limitArg.includes("=") ? limitArg.split("=")[1] : process.argv[process.argv.indexOf(limitArg) + 1])
  : undefined;

console.log("Starting EDGAR bulk ingestion...");
if (limit) console.log(`Limiting to ${limit} companies.`);

try {
  await bulkLoad({ limit, userAgent: config.SEC_USER_AGENT });
  console.log("Ingestion complete.");
  process.exit(0);
} catch (err) {
  console.error("Ingestion failed:", err);
  process.exit(1);
}
