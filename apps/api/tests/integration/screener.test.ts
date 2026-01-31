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

import { screenStocks } from "../../src/services/screener.js";
import { pool } from "../../src/config/database.js";

const mockPool = pool as any;

// ---------------------------------------------------------------------------
// screenStocks – no filters (defaults)
// ---------------------------------------------------------------------------
describe("screenStocks – no filters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("applies default limit of 50 and offset of 0", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({});
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      [50, 0],
    );
  });

  it("includes DISTINCT ON and LEFT JOIN LATERAL in query", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({});
    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("DISTINCT ON (c.id)");
    expect(sql).toContain("LEFT JOIN LATERAL");
    expect(sql).toContain("standardized_financials");
    expect(sql).toContain("financial_ratios");
  });

  it("uses custom limit and offset when provided", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ limit: 10, offset: 20 });
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      [10, 20],
    );
  });

  it("clamps limit to max 500", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ limit: 1000 });
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      [500, 0],
    );
  });

  it("clamps limit to min 1", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ limit: -5 });
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      [1, 0],
    );
  });

  it("clamps offset to min 0", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ offset: -10 });
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      [50, 0],
    );
  });
});

// ---------------------------------------------------------------------------
// screenStocks – sector filter
// ---------------------------------------------------------------------------
describe("screenStocks – sector filter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("adds UPPER(c.sector) condition with parameterized value", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ sector: "Technology" });
    const sql = mockPool.query.mock.calls[0][0];
    const params = mockPool.query.mock.calls[0][1];
    expect(sql).toContain("UPPER(c.sector) = UPPER($1)");
    expect(params[0]).toBe("Technology");
    // limit and offset are the last two params
    expect(params[1]).toBe(50);
    expect(params[2]).toBe(0);
  });

  it("adds industry and exchange filters with correct param indices", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ sector: "Technology", industry: "Software", exchange: "NASDAQ" });
    const sql = mockPool.query.mock.calls[0][0];
    const params = mockPool.query.mock.calls[0][1];
    expect(sql).toContain("UPPER(c.sector) = UPPER($1)");
    expect(sql).toContain("UPPER(c.industry) = UPPER($2)");
    expect(sql).toContain("UPPER(c.exchange) = UPPER($3)");
    expect(params[0]).toBe("Technology");
    expect(params[1]).toBe("Software");
    expect(params[2]).toBe("NASDAQ");
    expect(params[3]).toBe(50);
    expect(params[4]).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// screenStocks – numeric filters
// ---------------------------------------------------------------------------
describe("screenStocks – numeric filters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("adds revenueMoreThan filter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ revenueMoreThan: 1000000000 });
    const sql = mockPool.query.mock.calls[0][0];
    const params = mockPool.query.mock.calls[0][1];
    expect(sql).toContain("(sf.data->>'revenue')::numeric > $1");
    expect(params[0]).toBe(1000000000);
  });

  it("adds revenueLessThan filter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ revenueLessThan: 5000000000 });
    const sql = mockPool.query.mock.calls[0][0];
    const params = mockPool.query.mock.calls[0][1];
    expect(sql).toContain("(sf.data->>'revenue')::numeric < $1");
    expect(params[0]).toBe(5000000000);
  });

  it("adds netIncomeMoreThan filter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ netIncomeMoreThan: 500000000 });
    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("(sf.data->>'netIncome')::numeric > $1");
  });

  it("adds grossMarginMoreThan filter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ grossMarginMoreThan: 0.4 });
    const sql = mockPool.query.mock.calls[0][0];
    const params = mockPool.query.mock.calls[0][1];
    expect(sql).toContain("(fr.data->>'grossMargin')::numeric > $1");
    expect(params[0]).toBe(0.4);
  });

  it("adds debtToEquityLessThan filter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ debtToEquityLessThan: 1.5 });
    const sql = mockPool.query.mock.calls[0][0];
    const params = mockPool.query.mock.calls[0][1];
    expect(sql).toContain("(fr.data->>'debtToEquity')::numeric < $1");
    expect(params[0]).toBe(1.5);
  });

  it("adds currentRatioMoreThan filter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ currentRatioMoreThan: 1.0 });
    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("(fr.data->>'currentRatio')::numeric > $1");
  });

  it("adds returnOnEquityMoreThan filter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ returnOnEquityMoreThan: 0.15 });
    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("(fr.data->>'returnOnEquity')::numeric > $1");
  });

  it("adds returnOnEquityLessThan filter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({ returnOnEquityLessThan: 0.5 });
    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("(fr.data->>'returnOnEquity')::numeric < $1");
  });
});

// ---------------------------------------------------------------------------
// screenStocks – combined filters
// ---------------------------------------------------------------------------
describe("screenStocks – combined filters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("combines sector, revenue, and ratio filters with correct param indices", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({
      sector: "Healthcare",
      revenueMoreThan: 1000000000,
      grossMarginMoreThan: 0.5,
      currentRatioMoreThan: 1.5,
      limit: 25,
      offset: 10,
    });

    const sql = mockPool.query.mock.calls[0][0];
    const params = mockPool.query.mock.calls[0][1];

    expect(sql).toContain("UPPER(c.sector) = UPPER($1)");
    expect(sql).toContain("(sf.data->>'revenue')::numeric > $2");
    expect(sql).toContain("(fr.data->>'grossMargin')::numeric > $3");
    expect(sql).toContain("(fr.data->>'currentRatio')::numeric > $4");

    expect(params[0]).toBe("Healthcare");
    expect(params[1]).toBe(1000000000);
    expect(params[2]).toBe(0.5);
    expect(params[3]).toBe(1.5);
    expect(params[4]).toBe(25); // limit
    expect(params[5]).toBe(10); // offset
  });

  it("combines revenue range filters (moreThan + lessThan)", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({
      revenueMoreThan: 100000000,
      revenueLessThan: 5000000000,
    });

    const sql = mockPool.query.mock.calls[0][0];
    const params = mockPool.query.mock.calls[0][1];

    expect(sql).toContain("(sf.data->>'revenue')::numeric > $1");
    expect(sql).toContain("(sf.data->>'revenue')::numeric < $2");
    expect(params[0]).toBe(100000000);
    expect(params[1]).toBe(5000000000);
  });

  it("handles all company filters together", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await screenStocks({
      sector: "Technology",
      industry: "Software",
      exchange: "NYSE",
    });

    const params = mockPool.query.mock.calls[0][1];
    expect(params).toEqual(["Technology", "Software", "NYSE", 50, 0]);
  });
});

// ---------------------------------------------------------------------------
// screenStocks – row mapping
// ---------------------------------------------------------------------------
describe("screenStocks – row mapping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps rows to camelCase with parseFloat for numeric fields", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          ticker: "AAPL",
          name: "Apple Inc.",
          sector: "Technology",
          industry: "Consumer Electronics",
          exchange: "NASDAQ",
          revenue: "394328000000",
          net_income: "96995000000",
          gross_margin: "0.4618",
          net_margin: "0.2460",
          return_on_equity: "1.5603",
          current_ratio: "0.9879",
          debt_to_equity: "4.3724",
        },
      ],
    });

    const result = await screenStocks({});
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      ticker: "AAPL",
      name: "Apple Inc.",
      sector: "Technology",
      industry: "Consumer Electronics",
      exchange: "NASDAQ",
      revenue: 394328000000,
      netIncome: 96995000000,
      grossMargin: 0.4618,
      netMargin: 0.2460,
      returnOnEquity: 1.5603,
      currentRatio: 0.9879,
      debtToEquity: 4.3724,
    });
  });

  it("maps multiple rows correctly", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          ticker: "AAPL",
          name: "Apple Inc.",
          sector: "Technology",
          industry: "Consumer Electronics",
          exchange: "NASDAQ",
          revenue: "394328000000",
          net_income: "96995000000",
          gross_margin: "0.46",
          net_margin: "0.24",
          return_on_equity: "1.56",
          current_ratio: "0.99",
          debt_to_equity: "4.37",
        },
        {
          ticker: "MSFT",
          name: "Microsoft Corporation",
          sector: "Technology",
          industry: "Software",
          exchange: "NASDAQ",
          revenue: "245122000000",
          net_income: "88136000000",
          gross_margin: "0.69",
          net_margin: "0.36",
          return_on_equity: "0.38",
          current_ratio: "1.24",
          debt_to_equity: "0.36",
        },
      ],
    });

    const result = await screenStocks({});
    expect(result).toHaveLength(2);
    expect(result[0].ticker).toBe("AAPL");
    expect(result[1].ticker).toBe("MSFT");
    expect(result[1].revenue).toBe(245122000000);
    expect(result[1].grossMargin).toBe(0.69);
  });

  it("returns null for missing numeric fields", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          ticker: "NEWCO",
          name: "New Company Inc.",
          sector: null,
          industry: null,
          exchange: "NYSE",
          revenue: null,
          net_income: null,
          gross_margin: null,
          net_margin: null,
          return_on_equity: null,
          current_ratio: null,
          debt_to_equity: null,
        },
      ],
    });

    const result = await screenStocks({});
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      ticker: "NEWCO",
      name: "New Company Inc.",
      sector: null,
      industry: null,
      exchange: "NYSE",
      revenue: null,
      netIncome: null,
      grossMargin: null,
      netMargin: null,
      returnOnEquity: null,
      currentRatio: null,
      debtToEquity: null,
    });
  });
});

// ---------------------------------------------------------------------------
// screenStocks – empty results
// ---------------------------------------------------------------------------
describe("screenStocks – empty results", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty array when no rows match", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await screenStocks({ sector: "NonExistentSector" });
    expect(result).toEqual([]);
  });

  it("returns empty array with no filters and empty database", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await screenStocks({});
    expect(result).toEqual([]);
  });

  it("returns empty array with multiple strict filters", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await screenStocks({
      sector: "Technology",
      revenueMoreThan: 999999999999,
      grossMarginMoreThan: 0.99,
      returnOnEquityMoreThan: 5.0,
    });
    expect(result).toEqual([]);
  });
});
