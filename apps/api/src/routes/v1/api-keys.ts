import type { FastifyInstance } from "fastify";
import { createApiKey, listApiKeys, revokeApiKey } from "../../services/api-keys.js";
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

export async function apiKeyRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("onRequest", requireJwt);

  app.post("/api-keys", async (request, reply) => {
    const { name = "default" } = request.body as { name?: string };
    const userId = (request as any).jwtUser.userId;

    const result = await createApiKey(userId, name);

    return reply.code(201).send(
      success(
        [
          {
            id: result.id,
            key: result.key,
            keyPrefix: result.key_prefix,
            name: result.name,
            createdAt: result.created_at,
          },
        ],
        { total: 1, limit: 1, offset: 0 },
      ),
    );
  });

  app.get("/api-keys", async (request) => {
    const userId = (request as any).jwtUser.userId;
    const keys = await listApiKeys(userId);
    return success(keys, { total: keys.length, limit: keys.length, offset: 0 });
  });

  app.delete("/api-keys/:id", async (request, reply) => {
    const userId = (request as any).jwtUser.userId;
    const { id } = request.params as { id: string };
    const keyId = parseInt(id, 10);

    if (!Number.isFinite(keyId)) {
      return reply.code(400).send(error("Invalid key ID", 400));
    }

    const revoked = await revokeApiKey(userId, keyId);
    if (!revoked) {
      return reply.code(404).send(error("API key not found", 404));
    }

    return success([{ id: keyId, revoked: true }], { total: 1, limit: 1, offset: 0 });
  });
}
