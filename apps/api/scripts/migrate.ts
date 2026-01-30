import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import { pool } from "../src/config/database.js";

async function migrate() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMP DEFAULT NOW()
      )
    `);

    const applied = await pool.query("SELECT name FROM migrations");
    const appliedNames = new Set(applied.rows.map((r) => r.name));

    const dir = join(import.meta.dirname, "../src/db/migrations");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

    for (const file of files) {
      if (appliedNames.has(file)) continue;
      console.log(`Applying migration: ${file}`);
      const sql = readFileSync(join(dir, file), "utf-8");
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query("INSERT INTO migrations (name) VALUES ($1)", [file]);
        await client.query("COMMIT");
        console.log(`Applied: ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    }

    console.log("All migrations applied.");
  } finally {
    await pool.end();
  }
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
