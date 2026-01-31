import type { FastifyInstance } from "fastify";
import {
  getUsageByDay,
  getUsageByEndpoint,
  getUsageSummary,
} from "../../services/usage.js";
import { verifyToken } from "../../services/auth.js";
import { success, error } from "../../utils/response.js";

async function requireJwt(request: any, reply: any) {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return reply.code(401).send(error("Authorization header required", 401));
  }
  try {
    request.jwtUser = verifyToken(authHeader.slice(7));
  } catch {
    return reply.code(401).send(error("Invalid or expired token", 401));
  }
}

export async function usageRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("onRequest", requireJwt);

  app.get("/usage", async (request) => {
    const userId = (request as any).jwtUser.userId;
    const { days = "30" } = request.query as { days?: string };
    const parsedDays = Math.max(1, Math.min(parseInt(days, 10) || 30, 365));

    const [byDay, byEndpoint] = await Promise.all([
      getUsageByDay(userId, parsedDays),
      getUsageByEndpoint(userId, parsedDays),
    ]);

    return success(
      [{ byDay, byEndpoint }],
      { total: 1, limit: 1, offset: 0 },
    );
  });

  app.get("/usage/summary", async (request) => {
    const userId = (request as any).jwtUser.userId;
    const summary = await getUsageSummary(userId);
    return success([summary], { total: 1, limit: 1, offset: 0 });
  });
}
