import type { FastifyInstance } from "fastify";
import { registerUser, loginUser, verifyToken, getUserById } from "../../services/auth.js";
import { success, error } from "../../utils/response.js";

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post("/register", async (request, reply) => {
    const { email, password } = request.body as { email?: string; password?: string };

    if (!email || !password) {
      return reply.code(400).send(error("Email and password are required", 400));
    }
    if (password.length < 8) {
      return reply.code(400).send(error("Password must be at least 8 characters", 400));
    }

    const result = await registerUser(email, password);
    if ("error" in result) {
      return reply.code(409).send(error(result.error as string, 409));
    }

    return reply.code(201).send(success([result], { total: 1, limit: 1, offset: 0 }));
  });

  app.post("/login", async (request, reply) => {
    const { email, password } = request.body as { email?: string; password?: string };

    if (!email || !password) {
      return reply.code(400).send(error("Email and password are required", 400));
    }

    const result = await loginUser(email, password);
    if ("error" in result) {
      return reply.code(401).send(error(result.error as string, 401));
    }

    return success([result], { total: 1, limit: 1, offset: 0 });
  });

  app.get("/me", async (request, reply) => {
    const authHeader = request.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return reply.code(401).send(error("Authorization header required", 401));
    }

    try {
      const payload = verifyToken(authHeader.slice(7));
      const user = await getUserById(payload.userId);
      if (!user) {
        return reply.code(404).send(error("User not found", 404));
      }
      return success([user], { total: 1, limit: 1, offset: 0 });
    } catch {
      return reply.code(401).send(error("Invalid or expired token", 401));
    }
  });
}
