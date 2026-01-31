import type { FastifyInstance } from "fastify";
import {
  createCheckoutSession,
  createPortalSession,
  handleWebhookEvent,
} from "../../services/billing.js";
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

export async function billingRoutes(app: FastifyInstance): Promise<void> {
  // JWT-protected billing endpoints
  app.register(async (protected_) => {
    protected_.addHook("onRequest", requireJwt);

    protected_.post("/billing/checkout", async (request, reply) => {
      const { plan, successUrl, cancelUrl } = request.body as {
        plan?: string;
        successUrl?: string;
        cancelUrl?: string;
      };

      if (!plan || !successUrl || !cancelUrl) {
        return reply
          .code(400)
          .send(error("plan, successUrl, and cancelUrl are required", 400));
      }

      const user = (request as any).jwtUser;

      try {
        const session = await createCheckoutSession(
          user.userId,
          user.email,
          plan,
          successUrl,
          cancelUrl,
        );
        return success([session], { total: 1, limit: 1, offset: 0 });
      } catch (err: any) {
        return reply.code(400).send(error(err.message, 400));
      }
    });

    protected_.post("/billing/portal", async (request, reply) => {
      const { returnUrl } = request.body as { returnUrl?: string };

      if (!returnUrl) {
        return reply.code(400).send(error("returnUrl is required", 400));
      }

      const user = (request as any).jwtUser;

      try {
        const session = await createPortalSession(user.userId, user.email, returnUrl);
        return success([session], { total: 1, limit: 1, offset: 0 });
      } catch (err: any) {
        return reply.code(400).send(error(err.message, 400));
      }
    });
  });

  // Stripe webhook — NO auth, uses Stripe signature verification
  // Needs raw body, not parsed JSON
  app.post(
    "/webhooks/stripe",
    { config: { rawBody: true } as any },
    async (request, reply) => {
      const signature = request.headers["stripe-signature"] as string;
      if (!signature) {
        return reply.code(400).send(error("Missing stripe-signature header", 400));
      }

      try {
        const rawBody =
          typeof request.body === "string"
            ? request.body
            : JSON.stringify(request.body);

        const result = await handleWebhookEvent(rawBody, signature);
        return result;
      } catch (err: any) {
        return reply.code(400).send(error(err.message, 400));
      }
    },
  );
}
