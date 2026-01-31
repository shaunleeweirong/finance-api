import type { FastifyInstance } from "fastify";
import {
  getRatios,
  getRatiosTtm,
  getKeyMetrics,
  getKeyMetricsTtm,
  getEnterpriseValues,
  getDiscountedCashFlow,
} from "../../services/ratios.js";
import { success } from "../../utils/response.js";
import { toCsv } from "../../utils/csv-formatter.js";

function parseLimit(raw: string): number {
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) return 5;
  return Math.min(n, 100);
}

export async function ratioRoutes(app: FastifyInstance): Promise<void> {
  // ---- Financial Ratios (periodic) ----
  app.get("/ratios/:ticker", async (request, reply) => {
    const { ticker } = request.params as { ticker: string };
    const {
      period = "annual",
      limit = "5",
      datatype = "json",
    } = request.query as {
      period?: string;
      limit?: string;
      datatype?: string;
    };

    const parsedLimit = parseLimit(limit);
    const parsedPeriod = period === "quarter" ? "quarter" : "annual";
    const data = await getRatios(ticker, parsedPeriod, parsedLimit);

    if (datatype === "csv") {
      return reply.type("text/csv").send(toCsv(data));
    }
    return success(data, { total: data.length, limit: parsedLimit, offset: 0 });
  });

  // ---- Financial Ratios (TTM) ----
  app.get("/ratios-ttm/:ticker", async (request, reply) => {
    const { ticker } = request.params as { ticker: string };
    const { datatype = "json" } = request.query as { datatype?: string };

    const data = await getRatiosTtm(ticker);

    if (datatype === "csv") {
      return reply.type("text/csv").send(toCsv(data));
    }
    return success(data, { total: data.length, limit: 1, offset: 0 });
  });

  // ---- Key Metrics (periodic) ----
  app.get("/key-metrics/:ticker", async (request, reply) => {
    const { ticker } = request.params as { ticker: string };
    const {
      period = "annual",
      limit = "5",
      datatype = "json",
    } = request.query as {
      period?: string;
      limit?: string;
      datatype?: string;
    };

    const parsedLimit = parseLimit(limit);
    const parsedPeriod = period === "quarter" ? "quarter" : "annual";
    const data = await getKeyMetrics(ticker, parsedPeriod, parsedLimit);

    if (datatype === "csv") {
      return reply.type("text/csv").send(toCsv(data));
    }
    return success(data, { total: data.length, limit: parsedLimit, offset: 0 });
  });

  // ---- Key Metrics (TTM) ----
  app.get("/key-metrics-ttm/:ticker", async (request, reply) => {
    const { ticker } = request.params as { ticker: string };
    const { datatype = "json" } = request.query as { datatype?: string };

    const data = await getKeyMetricsTtm(ticker);

    if (datatype === "csv") {
      return reply.type("text/csv").send(toCsv(data));
    }
    return success(data, { total: data.length, limit: 1, offset: 0 });
  });

  // ---- Enterprise Values ----
  app.get("/enterprise-values/:ticker", async (request, reply) => {
    const { ticker } = request.params as { ticker: string };
    const {
      period = "annual",
      limit = "5",
      datatype = "json",
    } = request.query as {
      period?: string;
      limit?: string;
      datatype?: string;
    };

    const parsedLimit = parseLimit(limit);
    const parsedPeriod = period === "quarter" ? "quarter" : "annual";
    const data = await getEnterpriseValues(ticker, parsedPeriod, parsedLimit);

    if (datatype === "csv") {
      return reply.type("text/csv").send(toCsv(data));
    }
    return success(data, { total: data.length, limit: parsedLimit, offset: 0 });
  });

  // ---- Discounted Cash Flow ----
  app.get("/discounted-cash-flow/:ticker", async (request, reply) => {
    const { ticker } = request.params as { ticker: string };
    const { datatype = "json" } = request.query as { datatype?: string };

    const data = await getDiscountedCashFlow(ticker);

    if (datatype === "csv") {
      return reply.type("text/csv").send(toCsv(data));
    }
    return success(data, { total: data.length, limit: 1, offset: 0 });
  });
}
