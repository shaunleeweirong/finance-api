import { pool } from "../config/database.js";

export async function logUsage(
  apiKeyId: number,
  endpoint: string,
  responseTime: number,
  statusCode: number,
): Promise<void> {
  // Fire-and-forget — don't block the response
  pool
    .query(
      `INSERT INTO api_usage (api_key_id, endpoint, response_time, status_code)
       VALUES ($1, $2, $3, $4)`,
      [apiKeyId, endpoint, responseTime, statusCode],
    )
    .catch(() => {}); // Swallow errors to avoid impacting API responses
}

export async function getUsageByDay(userId: number, days: number = 30) {
  const result = await pool.query(
    `SELECT
       DATE(au.timestamp) AS date,
       COUNT(*)::integer AS requests,
       AVG(au.response_time)::integer AS avg_response_time
     FROM api_usage au
     JOIN api_keys ak ON ak.id = au.api_key_id
     WHERE ak.user_id = $1
       AND au.timestamp >= NOW() - INTERVAL '1 day' * $2
     GROUP BY DATE(au.timestamp)
     ORDER BY date DESC`,
    [userId, days],
  );

  return result.rows.map((r: any) => ({
    date: r.date,
    requests: r.requests,
    avgResponseTime: r.avg_response_time,
  }));
}

export async function getUsageByEndpoint(userId: number, days: number = 30) {
  const result = await pool.query(
    `SELECT
       au.endpoint,
       COUNT(*)::integer AS requests,
       AVG(au.response_time)::integer AS avg_response_time
     FROM api_usage au
     JOIN api_keys ak ON ak.id = au.api_key_id
     WHERE ak.user_id = $1
       AND au.timestamp >= NOW() - INTERVAL '1 day' * $2
     GROUP BY au.endpoint
     ORDER BY requests DESC`,
    [userId, days],
  );

  return result.rows.map((r: any) => ({
    endpoint: r.endpoint,
    requests: r.requests,
    avgResponseTime: r.avg_response_time,
  }));
}

export async function getUsageSummary(userId: number) {
  const result = await pool.query(
    `SELECT
       COUNT(*)::integer AS total_requests,
       COUNT(*) FILTER (WHERE au.timestamp >= NOW() - INTERVAL '1 day')::integer AS requests_today,
       COUNT(*) FILTER (WHERE au.timestamp >= NOW() - INTERVAL '30 days')::integer AS requests_30d,
       AVG(au.response_time)::integer AS avg_response_time,
       COUNT(DISTINCT au.api_key_id)::integer AS active_keys
     FROM api_usage au
     JOIN api_keys ak ON ak.id = au.api_key_id
     WHERE ak.user_id = $1`,
    [userId],
  );

  const r = result.rows[0];
  return {
    totalRequests: r.total_requests || 0,
    requestsToday: r.requests_today || 0,
    requests30d: r.requests_30d || 0,
    avgResponseTime: r.avg_response_time || 0,
    activeKeys: r.active_keys || 0,
  };
}
