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
  getStandardizedStatements,
  getAsReportedStatements,
  getFullAsReported,
} from "../../src/services/financials.js";
import { toCsv } from "../../src/utils/csv-formatter.js";
import { pool } from "../../src/config/database.js";

const mockPool = pool as any;

// ---------------------------------------------------------------------------
// CSV Formatter
// ---------------------------------------------------------------------------
describe("toCsv", () => {
  it("returns empty string for empty array", () => {
    expect(toCsv([])).toBe("");
  });

  it("formats simple data to CSV", () => {
    const data = [
      { date: "2024-12-31", revenue: 100000 },
      { date: "2023-12-31", revenue: 90000 },
    ];
    const csv = toCsv(data);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("date,revenue");
    expect(lines[1]).toBe("2024-12-31,100000");
    expect(lines[2]).toBe("2023-12-31,90000");
  });

  it("handles null and undefined values", () => {
    const data = [{ a: null, b: undefined, c: "ok" }];
    const csv = toCsv(data);
    const lines = csv.split("\n");
    expect(lines[1]).toBe(",,ok");
  });

  it("escapes values with commas", () => {
    const data = [{ name: "Apple, Inc.", value: 42 }];
    const csv = toCsv(data);
    expect(csv).toContain('"Apple, Inc."');
  });

  it("escapes values with quotes", () => {
    const data = [{ name: 'Said "hello"', value: 1 }];
    const csv = toCsv(data);
    expect(csv).toContain('"Said ""hello"""');
  });

  it("escapes values with newlines", () => {
    const data = [{ note: "line1\nline2", value: 1 }];
    const csv = toCsv(data);
    expect(csv).toContain('"line1\nline2"');
  });
});

// ---------------------------------------------------------------------------
// Standardized Statements Service
// ---------------------------------------------------------------------------
describe("getStandardizedStatements", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries with annual fiscal periods (FY)", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getStandardizedStatements("AAPL", "income", "annual", 5);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("sf.fiscal_period = ANY"),
      ["AAPL", "income", ["FY"], 5],
    );
  });

  it("queries with quarterly fiscal periods", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getStandardizedStatements("MSFT", "balance", "quarter", 10);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["MSFT", "balance", ["Q1", "Q2", "Q3", "Q4"], 10],
    );
  });

  it("maps rows to expected shape", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          form_type: "10-K",
          filed_date: "2024-11-01",
          data: { revenue: 391035000000, netIncome: 93736000000 },
        },
      ],
    });
    const result = await getStandardizedStatements("AAPL", "income", "annual", 1);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      date: "2024-09-30",
      fiscalYear: 2024,
      period: "FY",
      formType: "10-K",
      filedDate: "2024-11-01",
      revenue: 391035000000,
      netIncome: 93736000000,
    });
  });

  it("returns empty array when no rows", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await getStandardizedStatements("ZZZ", "cashflow", "annual", 5);
    expect(result).toEqual([]);
  });

  it("queries with correct statement type for each variant", async () => {
    for (const stmtType of ["income", "balance", "cashflow"] as const) {
      mockPool.query.mockResolvedValueOnce({ rows: [] });
      await getStandardizedStatements("AAPL", stmtType, "annual", 5);
      expect(mockPool.query).toHaveBeenLastCalledWith(
        expect.any(String),
        ["AAPL", stmtType, ["FY"], 5],
      );
    }
  });
});

// ---------------------------------------------------------------------------
// As-Reported Statements Service
// ---------------------------------------------------------------------------
describe("getAsReportedStatements", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries with 10-K form type for annual", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getAsReportedStatements("AAPL", "income", "annual", 5);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["AAPL", ["10-K"], 500],
    );
  });

  it("queries with 10-Q form type for quarter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getAsReportedStatements("AAPL", "income", "quarter", 3);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["AAPL", ["10-Q"], 300],
    );
  });

  it("groups facts by period and maps to expected shape", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          tag: "Revenue",
          value: 391035000000,
          unit: "USD",
          period_start: "2023-10-01",
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          form_type: "10-K",
          filed_date: "2024-11-01",
          accession_no: "0000320193-24-000123",
        },
        {
          tag: "NetIncome",
          value: 93736000000,
          unit: "USD",
          period_start: "2023-10-01",
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          form_type: "10-K",
          filed_date: "2024-11-01",
          accession_no: "0000320193-24-000123",
        },
      ],
    });

    const result = await getAsReportedStatements("AAPL", "income", "annual", 5);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      date: "2024-09-30",
      fiscalYear: 2024,
      period: "FY",
      formType: "10-K",
      filedDate: "2024-11-01",
      Revenue: 391035000000,
      NetIncome: 93736000000,
    });
  });

  it("groups multiple periods correctly", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          tag: "Revenue",
          value: 391035000000,
          unit: "USD",
          period_start: "2023-10-01",
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          form_type: "10-K",
          filed_date: "2024-11-01",
          accession_no: "acc-1",
        },
        {
          tag: "Revenue",
          value: 383285000000,
          unit: "USD",
          period_start: "2022-10-01",
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          form_type: "10-K",
          filed_date: "2023-11-01",
          accession_no: "acc-2",
        },
      ],
    });

    const result = await getAsReportedStatements("AAPL", "income", "annual", 2);
    expect(result).toHaveLength(2);
    expect(result[0].fiscalYear).toBe(2024);
    expect(result[1].fiscalYear).toBe(2023);
  });

  it("respects limit on period count", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          tag: "Revenue",
          value: 1,
          unit: "USD",
          period_start: "2023-10-01",
          period_end: "2024-09-30",
          fiscal_year: 2024,
          fiscal_period: "FY",
          form_type: "10-K",
          filed_date: "2024-11-01",
          accession_no: "acc-1",
        },
        {
          tag: "Revenue",
          value: 2,
          unit: "USD",
          period_start: "2022-10-01",
          period_end: "2023-09-30",
          fiscal_year: 2023,
          fiscal_period: "FY",
          form_type: "10-K",
          filed_date: "2023-11-01",
          accession_no: "acc-2",
        },
        {
          tag: "Revenue",
          value: 3,
          unit: "USD",
          period_start: "2021-10-01",
          period_end: "2022-09-30",
          fiscal_year: 2022,
          fiscal_period: "FY",
          form_type: "10-K",
          filed_date: "2022-11-01",
          accession_no: "acc-3",
        },
      ],
    });

    const result = await getAsReportedStatements("AAPL", "income", "annual", 2);
    expect(result).toHaveLength(2);
  });

  it("returns empty array when no rows", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await getAsReportedStatements("ZZZ", "income", "annual", 5);
    expect(result).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Full As-Reported (delegates to getAsReportedStatements)
// ---------------------------------------------------------------------------
describe("getFullAsReported", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("delegates to getAsReportedStatements with null statement type", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getFullAsReported("AAPL", "annual", 5);
    expect(mockPool.query).toHaveBeenCalledTimes(1);
    // Verify it was called (delegates through getAsReportedStatements)
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["AAPL", ["10-K"], 500],
    );
  });
});
