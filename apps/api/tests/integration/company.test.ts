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
  getCompanyByTicker,
  searchCompanies,
  searchByTicker,
} from "../../src/services/company.js";
import { pool } from "../../src/config/database.js";

const mockPool = pool as any;

describe("company service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("getCompanyByTicker returns company when found", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          cik: "0000320193",
          ticker: "AAPL",
          name: "Apple Inc",
          sic_code: "3571",
          sector: "Technology",
          industry: "Consumer Electronics",
          exchange: "NASDAQ",
          fiscal_year_end: "0930",
        },
      ],
    });
    const result = await getCompanyByTicker("AAPL");
    expect(result).not.toBeNull();
    expect(result!.ticker).toBe("AAPL");
    expect(result!.name).toBe("Apple Inc");
    expect(result!.sicCode).toBe("3571");
    expect(result!.sector).toBe("Technology");
    expect(result!.industry).toBe("Consumer Electronics");
    expect(result!.exchange).toBe("NASDAQ");
    expect(result!.fiscalYearEnd).toBe("0930");
  });

  it("getCompanyByTicker returns null when not found", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await getCompanyByTicker("INVALID");
    expect(result).toBeNull();
  });

  it("searchCompanies returns matching companies", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          cik: "0000320193",
          ticker: "AAPL",
          name: "Apple Inc",
          sic_code: null,
          sector: null,
          industry: null,
          exchange: null,
          fiscal_year_end: null,
        },
      ],
    });
    const results = await searchCompanies("apple");
    expect(results).toHaveLength(1);
    expect(results[0].name).toBe("Apple Inc");
  });

  it("searchCompanies passes query with wildcards", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await searchCompanies("apple", 5);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("LOWER(name) LIKE LOWER"),
      ["%apple%", 5],
    );
  });

  it("searchByTicker returns matching companies", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          cik: "0000320193",
          ticker: "AAPL",
          name: "Apple Inc",
          sic_code: null,
          sector: null,
          industry: null,
          exchange: null,
          fiscal_year_end: null,
        },
      ],
    });
    const results = await searchByTicker("AA");
    expect(results).toHaveLength(1);
    expect(results[0].ticker).toBe("AAPL");
  });

  it("searchByTicker passes query with prefix wildcard", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await searchByTicker("AA", 5);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("UPPER(ticker) LIKE UPPER"),
      ["AA%", 5],
    );
  });
});
