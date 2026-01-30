import type { FastifyRequest, FastifyReply } from "fastify";
import { redis } from "../config/redis.js";

const DEFAULT_TTL = 300; // 5 minutes

function buildCacheKey(request: FastifyRequest): string {
  return `cache:${request.url}`;
}

export async function cacheResponse(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  // Only cache GET requests
  if (request.method !== "GET") return;

  const cacheKey = buildCacheKey(request);
  const cached = await redis.get(cacheKey);

  if (cached) {
    reply.header("X-Cache", "HIT");
    reply.type("application/json").send(cached);
    return;
  }

  // Store the original send function to intercept the response
  const originalSend = reply.send.bind(reply);

  reply.send = function (payload: any): typeof reply {
    // Only cache successful responses
    if (reply.statusCode >= 200 && reply.statusCode < 300) {
      const serialized =
        typeof payload === "string" ? payload : JSON.stringify(payload);
      redis.set(cacheKey, serialized, "EX", DEFAULT_TTL).catch(() => {});
    }
    reply.header("X-Cache", "MISS");
    return originalSend(payload);
  } as any;
}
