import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../src/config/database.js", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("../../src/config/redis.js", () => ({
  redis: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue("OK"),
    keys: vi.fn().mockResolvedValue([]),
    del: vi.fn().mockResolvedValue(0),
    on: vi.fn(),
  },
}));

vi.mock("../../src/config/index.js", () => ({
  config: { JWT_SECRET: "test-secret-key-for-testing" },
}));

import {
  logUsage,
  getUsageByDay,
  getUsageByEndpoint,
  getUsageSummary,
} from "../../src/services/usage.js";
import { pool } from "../../src/config/database.js";

const mockPool = pool as any;

describe("usage service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("logUsage", () => {
    it("inserts a usage record with correct params", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      await logUsage(5, "/v1/profile/AAPL", 42, 200);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO api_usage"),
        [5, "/v1/profile/AAPL", 42, 200],
      );
    });

    it("swallows query errors without throwing", async () => {
      mockPool.query.mockRejectedValueOnce(new Error("DB down"));

      // Should not throw
      await logUsage(1, "/v1/search", 100, 500);
    });
  });

  describe("getUsageByDay", () => {
    it("returns mapped rows with correct params", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [
          { date: "2025-01-15", requests: 120, avg_response_time: 45 },
          { date: "2025-01-14", requests: 98, avg_response_time: 52 },
        ],
      });

      const result = await getUsageByDay(1, 7);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("DATE(au.timestamp) AS date"),
        [1, 7],
      );
      expect(result).toEqual([
        { date: "2025-01-15", requests: 120, avgResponseTime: 45 },
        { date: "2025-01-14", requests: 98, avgResponseTime: 52 },
      ]);
    });

    it("uses default 30 days when not specified", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      await getUsageByDay(1);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.any(String),
        [1, 30],
      );
    });

    it("returns empty array when no data", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      const result = await getUsageByDay(1, 7);

      expect(result).toEqual([]);
    });
  });

  describe("getUsageByEndpoint", () => {
    it("returns mapped rows with correct params", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [
          { endpoint: "/v1/profile/AAPL", requests: 200, avg_response_time: 35 },
          { endpoint: "/v1/search", requests: 150, avg_response_time: 28 },
        ],
      });

      const result = await getUsageByEndpoint(2, 14);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("au.endpoint"),
        [2, 14],
      );
      expect(result).toEqual([
        { endpoint: "/v1/profile/AAPL", requests: 200, avgResponseTime: 35 },
        { endpoint: "/v1/search", requests: 150, avgResponseTime: 28 },
      ]);
    });

    it("uses default 30 days when not specified", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      await getUsageByEndpoint(2);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.any(String),
        [2, 30],
      );
    });

    it("returns empty array when no data", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      const result = await getUsageByEndpoint(2, 14);

      expect(result).toEqual([]);
    });
  });

  describe("getUsageSummary", () => {
    it("returns mapped summary with correct params", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [
          {
            total_requests: 5000,
            requests_today: 120,
            requests_30d: 3500,
            avg_response_time: 40,
            active_keys: 3,
          },
        ],
      });

      const result = await getUsageSummary(1);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("COUNT(*)::integer AS total_requests"),
        [1],
      );
      expect(result).toEqual({
        totalRequests: 5000,
        requestsToday: 120,
        requests30d: 3500,
        avgResponseTime: 40,
        activeKeys: 3,
      });
    });

    it("returns zeros when no usage data exists", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [
          {
            total_requests: 0,
            requests_today: 0,
            requests_30d: 0,
            avg_response_time: null,
            active_keys: 0,
          },
        ],
      });

      const result = await getUsageSummary(99);

      expect(result).toEqual({
        totalRequests: 0,
        requestsToday: 0,
        requests30d: 0,
        avgResponseTime: 0,
        activeKeys: 0,
      });
    });
  });
});
