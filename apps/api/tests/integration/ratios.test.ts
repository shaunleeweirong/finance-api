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
  getRatios,
  getRatiosTtm,
  getKeyMetrics,
  getKeyMetricsTtm,
  getEnterpriseValues,
  getDiscountedCashFlow,
} from "../../src/services/ratios.js";
import { pool } from "../../src/config/database.js";

const mockPool = pool as any;

// ---------------------------------------------------------------------------
// getRatios
// ---------------------------------------------------------------------------
describe("getRatios", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries with annual fiscal periods (FY)", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getRatios("AAPL", "annual", 5);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("fr.fiscal_period = ANY"),
      ["AAPL", ["FY"], 5],
    );
  });

  it("queries with quarterly fiscal periods", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getRatios("MSFT", "quarter", 10);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["MSFT", ["Q1", "Q2", "Q3", "Q4"], 10],
    );
  });

  it("filters is_ttm = false", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getRatios("AAPL", "annual", 5);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("fr.is_ttm = false"),
      expect.any(Array),
    );
  });

  it("maps rows and picks only ratio fields", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_period: "FY",
          data: {
            grossMargin: 0.46,
            operatingMargin: 0.31,
            netMargin: 0.24,
            returnOnEquity: 1.56,
            returnOnAssets: 0.29,
            currentRatio: 0.99,
            debtToEquity: 4.37,
            debtToAssets: 0.82,
            operatingCashFlowRatio: 0.29,
            // These should NOT be included in ratios output
            revenuePerShare: 25.01,
            freeCashFlow: 111443000000,
          },
        },
      ],
    });

    const result = await getRatios("AAPL", "annual", 1);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      date: "2024-09-30",
      period: "FY",
      grossMargin: 0.46,
      operatingMargin: 0.31,
      netMargin: 0.24,
      returnOnEquity: 1.56,
      returnOnAssets: 0.29,
      currentRatio: 0.99,
      debtToEquity: 4.37,
      debtToAssets: 0.82,
      operatingCashFlowRatio: 0.29,
    });
    // Key metric fields should be excluded
    expect(result[0]).not.toHaveProperty("revenuePerShare");
    expect(result[0]).not.toHaveProperty("freeCashFlow");
  });

  it("returns empty array when no rows", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await getRatios("ZZZ", "annual", 5);
    expect(result).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// getRatiosTtm
// ---------------------------------------------------------------------------
describe("getRatiosTtm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries with is_ttm = true", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getRatiosTtm("AAPL");
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("fr.is_ttm = true"),
      ["AAPL"],
    );
  });

  it("sets period to TTM in output", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_period: "Q4",
          data: { grossMargin: 0.46, netMargin: 0.24 },
        },
      ],
    });

    const result = await getRatiosTtm("AAPL");
    expect(result).toHaveLength(1);
    expect(result[0].period).toBe("TTM");
    expect(result[0].grossMargin).toBe(0.46);
  });

  it("returns empty array when no TTM data", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await getRatiosTtm("ZZZ");
    expect(result).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// getKeyMetrics
// ---------------------------------------------------------------------------
describe("getKeyMetrics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries with annual fiscal periods", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getKeyMetrics("AAPL", "annual", 5);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["AAPL", ["FY"], 5],
    );
  });

  it("picks only key metric fields", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_period: "FY",
          data: {
            revenuePerShare: 25.01,
            bookValuePerShare: 4.38,
            freeCashFlow: 111443000000,
            freeCashFlowPerShare: 7.13,
            // These should NOT be included
            grossMargin: 0.46,
            netMargin: 0.24,
          },
        },
      ],
    });

    const result = await getKeyMetrics("AAPL", "annual", 1);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      date: "2024-09-30",
      period: "FY",
      revenuePerShare: 25.01,
      bookValuePerShare: 4.38,
      freeCashFlow: 111443000000,
      freeCashFlowPerShare: 7.13,
    });
    expect(result[0]).not.toHaveProperty("grossMargin");
    expect(result[0]).not.toHaveProperty("netMargin");
  });

  it("returns empty array when no rows", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await getKeyMetrics("ZZZ", "annual", 5);
    expect(result).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// getKeyMetricsTtm
// ---------------------------------------------------------------------------
describe("getKeyMetricsTtm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries with is_ttm = true and returns TTM period", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_period: "Q4",
          data: {
            freeCashFlow: 111443000000,
            freeCashFlowPerShare: 7.13,
          },
        },
      ],
    });

    const result = await getKeyMetricsTtm("AAPL");
    expect(result).toHaveLength(1);
    expect(result[0].period).toBe("TTM");
    expect(result[0].freeCashFlow).toBe(111443000000);
  });
});

// ---------------------------------------------------------------------------
// getEnterpriseValues
// ---------------------------------------------------------------------------
describe("getEnterpriseValues", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries balance and income data", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getEnterpriseValues("AAPL", "annual", 5);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("statement_type = 'balance'"),
      ["AAPL", ["FY"], 5],
    );
  });

  it("computes totalDebt and returns enterprise value components", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          balance_data: {
            shortTermDebt: 10000000000,
            longTermDebt: 95000000000,
            cashAndCashEquivalents: 30000000000,
            totalStockholdersEquity: 62000000000,
          },
          income_data: {
            weightedAverageSharesOutstanding: 15600000000,
          },
        },
      ],
    });

    const result = await getEnterpriseValues("AAPL", "annual", 1);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      date: "2024-09-30",
      fiscalYear: 2024,
      period: "FY",
      numberOfShares: 15600000000,
      totalDebt: 105000000000,
      cashAndEquivalents: 30000000000,
      totalStockholdersEquity: 62000000000,
    });
  });

  it("handles missing balance fields gracefully", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          balance_data: {},
          income_data: null,
        },
      ],
    });

    const result = await getEnterpriseValues("AAPL", "annual", 1);
    expect(result[0].totalDebt).toBe(0);
    expect(result[0].cashAndEquivalents).toBe(0);
    expect(result[0].numberOfShares).toBeNull();
    expect(result[0].totalStockholdersEquity).toBeNull();
  });

  it("returns empty array when no rows", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await getEnterpriseValues("ZZZ", "annual", 5);
    expect(result).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// getDiscountedCashFlow
// ---------------------------------------------------------------------------
describe("getDiscountedCashFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries ratios and shares in parallel", async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [] }) // ratios query
      .mockResolvedValueOnce({ rows: [] }); // shares query
    await getDiscountedCashFlow("AAPL");
    expect(mockPool.query).toHaveBeenCalledTimes(2);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("fiscal_period = 'FY'"),
      ["AAPL"],
    );
  });

  it("returns empty array with fewer than 2 periods", async () => {
    mockPool.query
      .mockResolvedValueOnce({
        rows: [{ period_end: "2024-09-30", data: { freeCashFlow: 100000 } }],
      })
      .mockResolvedValueOnce({ rows: [{ shares: "15600000000" }] });

    const result = await getDiscountedCashFlow("AAPL");
    expect(result).toEqual([]);
  });

  it("computes DCF with per-share value from multiple periods", async () => {
    mockPool.query
      .mockResolvedValueOnce({
        rows: [
          { period_end: "2024-09-30", data: { freeCashFlow: 110000 } },
          { period_end: "2023-09-30", data: { freeCashFlow: 100000 } },
          { period_end: "2022-09-30", data: { freeCashFlow: 90000 } },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ shares: "1000" }] });

    const result = await getDiscountedCashFlow("AAPL");
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe("2024-09-30");
    expect(result[0].latestFcf).toBe(110000);
    expect(result[0].dcf).toBeTypeOf("number");
    expect(result[0].dcfPerShare).toBeTypeOf("number");
    expect(result[0].numberOfShares).toBe(1000);
    expect(result[0].avgFcfGrowthRate).toBeTypeOf("number");
    expect(result[0].discountRate).toBe(0.1);
    expect(result[0].terminalGrowthRate).toBe(0.03);
    expect(result[0].projectionYears).toBe(5);
  });

  it("returns null dcfPerShare when shares not available", async () => {
    mockPool.query
      .mockResolvedValueOnce({
        rows: [
          { period_end: "2024-09-30", data: { freeCashFlow: 110000 } },
          { period_end: "2023-09-30", data: { freeCashFlow: 100000 } },
        ],
      })
      .mockResolvedValueOnce({ rows: [] });

    const result = await getDiscountedCashFlow("AAPL");
    expect(result).toHaveLength(1);
    expect(result[0].dcfPerShare).toBeNull();
    expect(result[0].numberOfShares).toBeNull();
  });

  it("returns empty array when all FCF values are null", async () => {
    mockPool.query
      .mockResolvedValueOnce({
        rows: [
          { period_end: "2024-09-30", data: { freeCashFlow: null } },
          { period_end: "2023-09-30", data: { freeCashFlow: null } },
        ],
      })
      .mockResolvedValueOnce({ rows: [] });

    const result = await getDiscountedCashFlow("AAPL");
    expect(result).toEqual([]);
  });
});
