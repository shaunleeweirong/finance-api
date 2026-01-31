import type { FastifyInstance } from "fastify";
import {
  getStatementGrowth,
  getFinancialGrowth,
  type GrowthStatementType,
} from "../../services/growth.js";
import { success } from "../../utils/response.js";
import { toCsv } from "../../utils/csv-formatter.js";

function parseLimit(raw: string): number {
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) return 5;
  return Math.min(n, 100);
}

const STATEMENT_MAP: Record<string, GrowthStatementType> = {
  "income-statement-growth": "income",
  "balance-sheet-statement-growth": "balance",
  "cash-flow-statement-growth": "cashflow",
};

export async function growthRoutes(app: FastifyInstance): Promise<void> {
  for (const [path, type] of Object.entries(STATEMENT_MAP)) {
    app.get(`/${path}/:ticker`, async (request, reply) => {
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
      const data = await getStatementGrowth(ticker, type, parsedPeriod, parsedLimit);

      if (datatype === "csv") {
        return reply.type("text/csv").send(toCsv(data));
      }
      return success(data, { total: data.length, limit: parsedLimit, offset: 0 });
    });
  }

  app.get("/financial-growth/:ticker", async (request, reply) => {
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
    const data = await getFinancialGrowth(ticker, parsedPeriod, parsedLimit);

    if (datatype === "csv") {
      return reply.type("text/csv").send(toCsv(data));
    }
    return success(data, { total: data.length, limit: parsedLimit, offset: 0 });
  });
}
