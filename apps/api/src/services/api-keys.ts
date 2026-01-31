import crypto from "crypto";
import { createHash } from "crypto";
import { pool } from "../config/database.js";

function generateApiKey(): string {
  return "fda_" + crypto.randomBytes(32).toString("hex");
}

function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export async function createApiKey(userId: number, name: string) {
  const rawKey = generateApiKey();
  const keyHash = hashKey(rawKey);
  const keyPrefix = rawKey.slice(0, 8);

  const result = await pool.query(
    `INSERT INTO api_keys (user_id, key_hash, key_prefix, name)
     VALUES ($1, $2, $3, $4)
     RETURNING id, key_prefix, name, is_active, created_at`,
    [userId, keyHash, keyPrefix, name],
  );

  return {
    ...result.rows[0],
    key: rawKey, // Only returned once at creation time
  };
}

export async function listApiKeys(userId: number) {
  const result = await pool.query(
    `SELECT id, key_prefix, name, is_active, created_at, last_used_at
     FROM api_keys
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );

  return result.rows.map((r: any) => ({
    id: r.id,
    keyPrefix: r.key_prefix,
    name: r.name,
    isActive: r.is_active,
    createdAt: r.created_at,
    lastUsedAt: r.last_used_at,
  }));
}

export async function revokeApiKey(userId: number, keyId: number) {
  const result = await pool.query(
    `UPDATE api_keys SET is_active = false
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [keyId, userId],
  );

  return result.rows.length > 0;
}
