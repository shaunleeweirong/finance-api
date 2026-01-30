import { createHash } from "crypto";
import type { FastifyRequest, FastifyReply } from "fastify";
import { pool } from "../config/database.js";
import { redis } from "../config/redis.js";

export interface AuthenticatedUser {
  userId: number;
  plan: string;
  keyId: number;
}

declare module "fastify" {
  interface FastifyRequest {
    user?: AuthenticatedUser;
  }
}

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const apiKey = (request.query as any)?.apikey || request.headers["x-api-key"];

  if (!apiKey || typeof apiKey !== "string") {
    reply.code(401).send({
      error: {
        message:
          "API key is required. Pass ?apikey=YOUR_KEY or X-API-Key header.",
        status: 401,
      },
    });
    return;
  }

  const keyHash = hashApiKey(apiKey);

  // Check Redis cache first
  const cached = await redis.get(`apikey:${keyHash}`);
  if (cached) {
    request.user = JSON.parse(cached);
    return;
  }

  // Fallback to PostgreSQL
  const result = await pool.query(
    `SELECT ak.id as key_id, ak.user_id, u.plan
     FROM api_keys ak
     JOIN users u ON u.id = ak.user_id
     WHERE ak.key_hash = $1 AND ak.is_active = true`,
    [keyHash],
  );

  if (result.rows.length === 0) {
    reply
      .code(401)
      .send({ error: { message: "Invalid or revoked API key.", status: 401 } });
    return;
  }

  const row = result.rows[0];
  const user: AuthenticatedUser = {
    userId: row.user_id,
    plan: row.plan,
    keyId: row.key_id,
  };

  // Cache in Redis for 5 minutes
  await redis.set(`apikey:${keyHash}`, JSON.stringify(user), "EX", 300);

  // Update last_used_at (fire-and-forget)
  pool
    .query("UPDATE api_keys SET last_used_at = NOW() WHERE id = $1", [
      user.keyId,
    ])
    .catch(() => {});

  request.user = user;
}
