import type { FastifyInstance } from "fastify";
import { screenStocks, type ScreenerFilters } from "../../services/screener.js";
import { success } from "../../utils/response.js";
import { toCsv } from "../../utils/csv-formatter.js";

function parseOptionalNumber(val: string | undefined): number | undefined {
  if (val === undefined) return undefined;
  const n = parseFloat(val);
  return Number.isFinite(n) ? n : undefined;
}

export async function screenerRoutes(app: FastifyInstance): Promise<void> {
  app.get("/stock-screener", async (request, reply) => {
    const q = request.query as Record<string, string | undefined>;

    const filters: ScreenerFilters = {
      sector: q.sector,
      industry: q.industry,
      exchange: q.exchange,
      revenueMoreThan: parseOptionalNumber(q.revenueMoreThan),
      revenueLessThan: parseOptionalNumber(q.revenueLessThan),
      netIncomeMoreThan: parseOptionalNumber(q.netIncomeMoreThan),
      netIncomeLessThan: parseOptionalNumber(q.netIncomeLessThan),
      grossMarginMoreThan: parseOptionalNumber(q.grossMarginMoreThan),
      grossMarginLessThan: parseOptionalNumber(q.grossMarginLessThan),
      debtToEquityMoreThan: parseOptionalNumber(q.debtToEquityMoreThan),
      debtToEquityLessThan: parseOptionalNumber(q.debtToEquityLessThan),
      currentRatioMoreThan: parseOptionalNumber(q.currentRatioMoreThan),
      currentRatioLessThan: parseOptionalNumber(q.currentRatioLessThan),
      returnOnEquityMoreThan: parseOptionalNumber(q.returnOnEquityMoreThan),
      returnOnEquityLessThan: parseOptionalNumber(q.returnOnEquityLessThan),
      limit: parseOptionalNumber(q.limit),
      offset: parseOptionalNumber(q.offset),
    };

    const data = await screenStocks(filters);

    if (q.datatype === "csv") {
      return reply.type("text/csv").send(toCsv(data));
    }
    return success(data, {
      total: data.length,
      limit: Math.max(1, Math.min(filters.limit || 50, 500)),
      offset: Math.max(0, filters.offset || 0),
    });
  });
}
