import type { FastifyRequest, FastifyReply } from "fastify";
import { redis } from "../config/redis.js";

const PLAN_LIMITS: Record<string, { perSecond: number; dailyQuota: number }> = {
  free: { perSecond: 5, dailyQuota: 500 },
  starter: { perSecond: 30, dailyQuota: 5000 },
  pro: { perSecond: 100, dailyQuota: 50000 },
  enterprise: { perSecond: 500, dailyQuota: 1000000 },
};

export function getPlanLimits(plan: string) {
  return PLAN_LIMITS[plan] || PLAN_LIMITS.free;
}

export async function rateLimit(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const user = request.user;
  if (!user) return; // No auth = no rate limit (should not happen if auth middleware ran)

  const limits = getPlanLimits(user.plan);
  const keyPrefix = `ratelimit:${user.keyId}`;

  // Check per-second burst
  const now = Math.floor(Date.now() / 1000);
  const secondKey = `${keyPrefix}:second:${now}`;
  const secondCount = await redis.incr(secondKey);
  if (secondCount === 1) await redis.expire(secondKey, 2);

  if (secondCount > limits.perSecond) {
    reply
      .code(429)
      .header("Retry-After", "1")
      .header("X-RateLimit-Limit", limits.perSecond)
      .header("X-RateLimit-Remaining", 0)
      .send({
        error: {
          message: "Rate limit exceeded. Too many requests per second.",
          status: 429,
        },
      });
    return;
  }

  // Check daily quota
  const today = new Date().toISOString().slice(0, 10);
  const dailyKey = `${keyPrefix}:daily:${today}`;
  const dailyCount = await redis.incr(dailyKey);
  if (dailyCount === 1) await redis.expire(dailyKey, 90000); // 25 hours

  const remaining = Math.max(0, limits.dailyQuota - dailyCount);

  // Set rate limit headers
  reply
    .header("X-RateLimit-Limit", limits.dailyQuota)
    .header("X-RateLimit-Remaining", remaining)
    .header("X-RateLimit-Reset", today + "T00:00:00Z");

  if (dailyCount > limits.dailyQuota) {
    if (user.plan === "free") {
      // Hard block for free tier
      reply.code(429).send({
        error: {
          message:
            "Daily API quota exceeded. Upgrade your plan for higher limits.",
          status: 429,
        },
      });
      return;
    }
    // Paid tiers: soft limit, allow overage (billed separately)
  }
}
