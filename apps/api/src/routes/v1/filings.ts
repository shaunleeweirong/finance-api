import type { FastifyInstance } from "fastify";
import {
  getSecFilings,
  getInsiderTrading,
  getInstitutionalHolders,
} from "../../services/filings.js";
import { success } from "../../utils/response.js";
import { toCsv } from "../../utils/csv-formatter.js";

function parseLimit(raw: string): number {
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) return 40;
  return Math.min(n, 500);
}

export async function filingRoutes(app: FastifyInstance): Promise<void> {
  app.get("/sec-filings/:ticker", async (request, reply) => {
    const { ticker } = request.params as { ticker: string };
    const {
      type: formType,
      limit = "40",
      datatype = "json",
    } = request.query as {
      type?: string;
      limit?: string;
      datatype?: string;
    };

    const parsedLimit = parseLimit(limit);
    const data = await getSecFilings(ticker, formType || null, parsedLimit);

    if (datatype === "csv") {
      return reply.type("text/csv").send(toCsv(data));
    }
    return success(data, { total: data.length, limit: parsedLimit, offset: 0 });
  });

  app.get("/insider-trading/:ticker", async (request, reply) => {
    const { ticker } = request.params as { ticker: string };
    const {
      limit = "100",
      datatype = "json",
    } = request.query as {
      limit?: string;
      datatype?: string;
    };

    const parsedLimit = parseLimit(limit);
    const data = await getInsiderTrading(ticker, parsedLimit);

    if (datatype === "csv") {
      return reply.type("text/csv").send(toCsv(data));
    }
    return success(data, { total: data.length, limit: parsedLimit, offset: 0 });
  });

  app.get("/institutional-holder/:ticker", async (request, reply) => {
    const { ticker } = request.params as { ticker: string };
    const {
      limit = "50",
      datatype = "json",
    } = request.query as {
      limit?: string;
      datatype?: string;
    };

    const parsedLimit = parseLimit(limit);
    const data = await getInstitutionalHolders(ticker, parsedLimit);

    if (datatype === "csv") {
      return reply.type("text/csv").send(toCsv(data));
    }
    return success(data, { total: data.length, limit: parsedLimit, offset: 0 });
  });
}
