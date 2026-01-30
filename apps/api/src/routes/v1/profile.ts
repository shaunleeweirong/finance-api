import type { FastifyInstance } from "fastify";
import { getCompanyByTicker } from "../../services/company.js";
import { success, error } from "../../utils/response.js";

export async function profileRoutes(app: FastifyInstance): Promise<void> {
  app.get("/profile/:ticker", async (request, reply) => {
    const { ticker } = request.params as { ticker: string };
    const company = await getCompanyByTicker(ticker);
    if (!company) {
      return reply.code(404).send(error("Company not found", 404));
    }
    return success([company], { total: 1, limit: 1, offset: 0 });
  });
}
