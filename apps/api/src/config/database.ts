import pg from "pg";
import { config } from "./index.js";

export const pool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  max: 20,
});

pool.on("error", (err) => {
  console.error("Unexpected database error", err);
  process.exit(1);
});
