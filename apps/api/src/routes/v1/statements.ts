import type { FastifyInstance } from "fastify";
import {
  getStandardizedStatements,
  type StatementType,
} from "../../services/financials.js";
import { success } from "../../utils/response.js";
import { toCsv } from "../../utils/csv-formatter.js";

const STATEMENT_MAP: Record<string, StatementType> = {
  "income-statement": "income",
  "balance-sheet-statement": "balance",
  "cash-flow-statement": "cashflow",
};

export async function statementRoutes(app: FastifyInstance): Promise<void> {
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

      const parsedLimit = parseInt(limit, 10);
      const parsedPeriod = period === "quarter" ? "quarter" : "annual";

      const data = await getStandardizedStatements(
        ticker,
        type,
        parsedPeriod,
        parsedLimit,
      );

      if (datatype === "csv") {
        return reply.type("text/csv").send(toCsv(data));
      }

      return success(data, { total: data.length, limit: parsedLimit, offset: 0 });
    });
  }
}
