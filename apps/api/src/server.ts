import Fastify from "fastify";
import cors from "@fastify/cors";
import { config } from "./config/index.js";

// Middleware
import { authenticate } from "./middleware/authenticate.js";
import { rateLimit } from "./middleware/rate-limit.js";
import { cacheResponse } from "./middleware/cache.js";

// Data route modules
import { profileRoutes } from "./routes/v1/profile.js";
import { searchRoutes } from "./routes/v1/search.js";
import { statementRoutes } from "./routes/v1/statements.js";
import { statementsAsReportedRoutes } from "./routes/v1/statements-as-reported.js";
import { ratioRoutes } from "./routes/v1/ratios.js";
import { growthRoutes } from "./routes/v1/growth.js";
import { filingRoutes } from "./routes/v1/filings.js";
import { screenerRoutes } from "./routes/v1/screener.js";

// Auth & billing route modules
import { authRoutes } from "./routes/v1/auth.js";
import { apiKeyRoutes } from "./routes/v1/api-keys.js";
import { usageRoutes } from "./routes/v1/usage.js";
import { billingRoutes } from "./routes/v1/billing.js";

const app = Fastify({ logger: true });

await app.register(cors, { origin: true });

// Health check (no auth required)
app.get("/health", async () => ({ status: "ok" }));

// Auth routes — no API key auth (uses JWT or public)
await app.register(
  async (auth) => {
    await auth.register(authRoutes);
    await auth.register(apiKeyRoutes);
    await auth.register(usageRoutes);
    await auth.register(billingRoutes);
  },
  { prefix: "/v1/auth" },
);

// API v1 data routes — API key authenticated, rate-limited, cached
await app.register(
  async (v1) => {
    // Middleware chain: authenticate → rate limit → cache
    v1.addHook("onRequest", authenticate);
    v1.addHook("onRequest", rateLimit);
    v1.addHook("onRequest", cacheResponse);

    // Company info
    await v1.register(profileRoutes);
    await v1.register(searchRoutes);

    // Financial statements
    await v1.register(statementRoutes);
    await v1.register(statementsAsReportedRoutes);

    // Ratios & metrics
    await v1.register(ratioRoutes);
    await v1.register(growthRoutes);

    // Filings & ownership
    await v1.register(filingRoutes);

    // Screener
    await v1.register(screenerRoutes);
  },
  { prefix: "/v1" },
);

try {
  await app.listen({ port: config.PORT, host: "0.0.0.0" });
  console.log(`Server running on port ${config.PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

export { app };
