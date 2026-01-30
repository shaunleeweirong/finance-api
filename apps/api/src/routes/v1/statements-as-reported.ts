import type { FastifyInstance } from "fastify";
import {
  getAsReportedStatements,
  getFullAsReported,
  type StatementType,
} from "../../services/financials.js";
import { success } from "../../utils/response.js";
import { toCsv } from "../../utils/csv-formatter.js";

const AS_REPORTED_MAP: Record<string, StatementType> = {
  "income-statement-as-reported": "income",
  "balance-sheet-statement-as-reported": "balance",
  "cash-flow-statement-as-reported": "cashflow",
};

export async function statementsAsReportedRoutes(
  app: FastifyInstance,
): Promise<void> {
  // Per-statement as-reported routes
  for (const [path, type] of Object.entries(AS_REPORTED_MAP)) {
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

      const parsedLimit = parseInt(limit, 10);
      const parsedPeriod = period === "quarter" ? "quarter" : "annual";

      const data = await getAsReportedStatements(
        ticker,
        type,
        parsedPeriod,
        parsedLimit,
      );

      if (datatype === "csv") {
        return reply.type("text/csv").send(toCsv(data));
      }

      return success(data, {
        total: data.length,
        limit: parsedLimit,
        offset: 0,
      });
    });
  }

  // Full as-reported route (all statement types combined)
  app.get(
    "/financial-statement-full-as-reported/:ticker",
    async (request, reply) => {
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

      const parsedLimit = parseInt(limit, 10);
      const parsedPeriod = period === "quarter" ? "quarter" : "annual";

      const data = await getFullAsReported(ticker, parsedPeriod, parsedLimit);

      if (datatype === "csv") {
        return reply.type("text/csv").send(toCsv(data));
      }

      return success(data, {
        total: data.length,
        limit: parsedLimit,
        offset: 0,
      });
    },
  );
}
