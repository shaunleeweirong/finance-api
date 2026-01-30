import type { FastifyInstance } from "fastify";
import { searchCompanies, searchByTicker } from "../../services/company.js";
import { success } from "../../utils/response.js";

export async function searchRoutes(app: FastifyInstance): Promise<void> {
  app.get("/search", async (request) => {
    const { query, limit } = request.query as {
      query?: string;
      limit?: string;
    };
    if (!query) return success([], { total: 0, limit: 10, offset: 0 });
    const results = await searchCompanies(query, limit ? parseInt(limit) : 10);
    return success(results, {
      total: results.length,
      limit: results.length,
      offset: 0,
    });
  });

  app.get("/search-ticker", async (request) => {
    const { query, limit } = request.query as {
      query?: string;
      limit?: string;
    };
    if (!query) return success([], { total: 0, limit: 10, offset: 0 });
    const results = await searchByTicker(query, limit ? parseInt(limit) : 10);
    return success(results, {
      total: results.length,
      limit: results.length,
      offset: 0,
    });
  });
}
