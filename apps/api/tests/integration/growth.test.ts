import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock database module before any imports
vi.mock("../../src/config/database.js", () => ({
  pool: {
    query: vi.fn(),
  },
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

import {
  getStatementGrowth,
  getFinancialGrowth,
} from "../../src/services/growth.js";
import { pool } from "../../src/config/database.js";

const mockPool = pool as any;

// ---------------------------------------------------------------------------
// getStatementGrowth
// ---------------------------------------------------------------------------
describe("getStatementGrowth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries with annual fiscal periods (FY) and limit+1", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getStatementGrowth("AAPL", "income", "annual", 5);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("sf.fiscal_period = ANY"),
      ["AAPL", "income", ["FY"], 6],
    );
  });

  it("queries with quarterly fiscal periods and limit+1", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getStatementGrowth("MSFT", "balance", "quarter", 10);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["MSFT", "balance", ["Q1", "Q2", "Q3", "Q4"], 11],
    );
  });

  it("passes statement_type parameter to query", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getStatementGrowth("AAPL", "cashflow", "annual", 5);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("sf.statement_type = $2"),
      ["AAPL", "cashflow", ["FY"], 6],
    );
  });

  it("calculates growth from two consecutive rows", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { revenue: 400000, netIncome: 100000 },
        },
        {
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          data: { revenue: 350000, netIncome: 80000 },
        },
      ],
    });

    const result = await getStatementGrowth("AAPL", "income", "annual", 5);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      date: "2024-09-30",
      fiscalYear: 2024,
      period: "FY",
      // (400000 - 350000) / |350000| = 0.142857... => 0.1429
      revenue: 0.1429,
      // (100000 - 80000) / |80000| = 0.25
      netIncome: 0.25,
    });
  });

  it("calculates growth from three consecutive rows (two deltas)", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { revenue: 400000 },
        },
        {
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          data: { revenue: 350000 },
        },
        {
          period_end: "2022-09-30",
          fiscal_year: 2022,
          fiscal_period: "FY",
          data: { revenue: 300000 },
        },
      ],
    });

    const result = await getStatementGrowth("AAPL", "income", "annual", 5);
    expect(result).toHaveLength(2);
    expect(result[0].date).toBe("2024-09-30");
    expect(result[0].revenue).toBe(0.1429);
    expect(result[1].date).toBe("2023-09-30");
    // (350000 - 300000) / 300000 = 0.166666... => 0.1667
    expect(result[1].revenue).toBe(0.1667);
  });

  it("returns null growth when previous value is zero", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { revenue: 100000, otherIncome: 5000 },
        },
        {
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          data: { revenue: 80000, otherIncome: 0 },
        },
      ],
    });

    const result = await getStatementGrowth("AAPL", "income", "annual", 5);
    expect(result).toHaveLength(1);
    expect(result[0].revenue).toBe(0.25);
    expect(result[0].otherIncome).toBeNull();
  });

  it("returns null growth when field is non-numeric", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { revenue: 100000, description: "annual report" },
        },
        {
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          data: { revenue: 80000, description: "annual report" },
        },
      ],
    });

    const result = await getStatementGrowth("AAPL", "income", "annual", 5);
    expect(result).toHaveLength(1);
    expect(result[0].revenue).toBe(0.25);
    expect(result[0].description).toBeNull();
  });

  it("returns null when field exists in current but not in previous", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { revenue: 100000, newMetric: 5000 },
        },
        {
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          data: { revenue: 80000 },
        },
      ],
    });

    const result = await getStatementGrowth("AAPL", "income", "annual", 5);
    expect(result).toHaveLength(1);
    expect(result[0].revenue).toBe(0.25);
    expect(result[0].newMetric).toBeNull();
  });

  it("handles negative to positive growth correctly", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { netIncome: 50000 },
        },
        {
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          data: { netIncome: -25000 },
        },
      ],
    });

    const result = await getStatementGrowth("AAPL", "income", "annual", 5);
    expect(result).toHaveLength(1);
    // (50000 - (-25000)) / |(-25000)| = 75000 / 25000 = 3.0
    expect(result[0].netIncome).toBe(3);
  });

  it("returns empty array when fewer than 2 rows", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { revenue: 100000 },
        },
      ],
    });

    const result = await getStatementGrowth("AAPL", "income", "annual", 5);
    expect(result).toEqual([]);
  });

  it("returns empty array when no rows", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await getStatementGrowth("ZZZ", "income", "annual", 5);
    expect(result).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// getFinancialGrowth
// ---------------------------------------------------------------------------
describe("getFinancialGrowth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls getStatementGrowth for all three statement types", async () => {
    // Three queries -- one for each statement type (income, balance, cashflow)
    mockPool.query
      .mockResolvedValueOnce({ rows: [] }) // income
      .mockResolvedValueOnce({ rows: [] }) // balance
      .mockResolvedValueOnce({ rows: [] }); // cashflow

    await getFinancialGrowth("AAPL", "annual", 5);

    expect(mockPool.query).toHaveBeenCalledTimes(3);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["AAPL", "income", ["FY"], 6],
    );
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["AAPL", "balance", ["FY"], 6],
    );
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["AAPL", "cashflow", ["FY"], 6],
    );
  });

  it("merges growth from all three statement types by date", async () => {
    // income
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { revenue: 400000 },
        },
        {
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          data: { revenue: 350000 },
        },
      ],
    });
    // balance
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { totalAssets: 500000 },
        },
        {
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          data: { totalAssets: 450000 },
        },
      ],
    });
    // cashflow
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { operatingCashFlow: 120000 },
        },
        {
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          data: { operatingCashFlow: 100000 },
        },
      ],
    });

    const result = await getFinancialGrowth("AAPL", "annual", 5);
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe("2024-09-30");
    expect(result[0].fiscalYear).toBe(2024);
    expect(result[0].period).toBe("FY");
    // (400000 - 350000) / 350000 = 0.1429
    expect(result[0].revenue).toBe(0.1429);
    // (500000 - 450000) / 450000 = 0.1111
    expect(result[0].totalAssets).toBe(0.1111);
    // (120000 - 100000) / 100000 = 0.2
    expect(result[0].operatingCashFlow).toBe(0.2);
  });

  it("sorts merged results by date descending", async () => {
    // income with 3 rows -> 2 deltas
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { revenue: 400000 },
        },
        {
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          data: { revenue: 350000 },
        },
        {
          period_end: "2022-09-30",
          fiscal_year: 2022,
          fiscal_period: "FY",
          data: { revenue: 300000 },
        },
      ],
    });
    // balance - empty
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    // cashflow - empty
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const result = await getFinancialGrowth("AAPL", "annual", 5);
    expect(result).toHaveLength(2);
    expect(result[0].date).toBe("2024-09-30");
    expect(result[1].date).toBe("2023-09-30");
  });

  it("respects the limit parameter on merged results", async () => {
    // income with 4 rows -> 3 deltas, but limit=2
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          data: { revenue: 400000 },
        },
        {
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          data: { revenue: 350000 },
        },
        {
          period_end: "2022-09-30",
          fiscal_year: 2022,
          fiscal_period: "FY",
          data: { revenue: 300000 },
        },
      ],
    });
    // balance - empty
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    // cashflow - empty
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const result = await getFinancialGrowth("AAPL", "annual", 1);
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe("2024-09-30");
  });

  it("returns empty array when no data from any statement type", async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const result = await getFinancialGrowth("ZZZ", "annual", 5);
    expect(result).toEqual([]);
  });

  it("uses quarterly fiscal periods when period is quarter", async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    await getFinancialGrowth("AAPL", "quarter", 5);

    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["AAPL", "income", ["Q1", "Q2", "Q3", "Q4"], 6],
    );
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["AAPL", "balance", ["Q1", "Q2", "Q3", "Q4"], 6],
    );
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["AAPL", "cashflow", ["Q1", "Q2", "Q3", "Q4"], 6],
    );
  });
});
