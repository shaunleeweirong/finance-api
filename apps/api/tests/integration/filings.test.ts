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
  getSecFilings,
  getInsiderTrading,
  getInstitutionalHolders,
} from "../../src/services/filings.js";
import { pool } from "../../src/config/database.js";

const mockPool = pool as any;

// ---------------------------------------------------------------------------
// getSecFilings
// ---------------------------------------------------------------------------
describe("getSecFilings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries with correct params and no form type filter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getSecFilings("AAPL", null, 40);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("UPPER(c.ticker) = UPPER($1)"),
      ["AAPL", 40],
    );
  });

  it("does not include form_type filter when formType is null", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getSecFilings("AAPL", null, 40);
    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).not.toContain("f.form_type = $3");
  });

  it("includes form_type filter when formType is provided", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getSecFilings("AAPL", "10-K", 40);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("f.form_type = $3"),
      ["AAPL", 40, "10-K"],
    );
  });

  it("passes 10-Q as the third param when filtering quarterly filings", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getSecFilings("MSFT", "10-Q", 20);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.any(String),
      ["MSFT", 20, "10-Q"],
    );
  });

  it("maps rows to camelCase output", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          accession_no: "0000320193-24-000081",
          form_type: "10-K",
          filed_date: "2024-11-01",
          accepted_date: "2024-11-01T16:07:33.000Z",
          document_url: "https://sec.gov/doc/1",
          period_of_report: "2024-09-28",
        },
        {
          accession_no: "0000320193-24-000050",
          form_type: "10-Q",
          filed_date: "2024-08-02",
          accepted_date: "2024-08-02T18:01:44.000Z",
          document_url: "https://sec.gov/doc/2",
          period_of_report: "2024-06-29",
        },
      ],
    });

    const result = await getSecFilings("AAPL", null, 40);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      accessionNo: "0000320193-24-000081",
      formType: "10-K",
      filedDate: "2024-11-01",
      acceptedDate: "2024-11-01T16:07:33.000Z",
      documentUrl: "https://sec.gov/doc/1",
      periodOfReport: "2024-09-28",
    });
    expect(result[1]).toEqual({
      accessionNo: "0000320193-24-000050",
      formType: "10-Q",
      filedDate: "2024-08-02",
      acceptedDate: "2024-08-02T18:01:44.000Z",
      documentUrl: "https://sec.gov/doc/2",
      periodOfReport: "2024-06-29",
    });
  });

  it("returns empty array when no rows", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await getSecFilings("ZZZ", null, 40);
    expect(result).toEqual([]);
  });

  it("orders by filed_date DESC", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getSecFilings("AAPL", null, 10);
    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("ORDER BY f.filed_date DESC");
  });
});

// ---------------------------------------------------------------------------
// getInsiderTrading
// ---------------------------------------------------------------------------
describe("getInsiderTrading", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries with correct SQL params", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getInsiderTrading("AAPL", 100);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("UPPER(c.ticker) = UPPER($1)"),
      ["AAPL", 100],
    );
  });

  it("queries the insider_transactions table", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getInsiderTrading("AAPL", 100);
    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("insider_transactions");
  });

  it("orders by transaction_date DESC", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getInsiderTrading("AAPL", 100);
    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("ORDER BY it.transaction_date DESC");
  });

  it("maps rows to camelCase with parseFloat for numeric fields", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          owner_name: "Tim Cook",
          owner_cik: "0001214156",
          transaction_date: "2024-10-01",
          transaction_type: "S",
          shares: "50000.00",
          price_per_share: "226.7500",
          total_value: "11337500.0000",
          form_type: "4",
        },
        {
          owner_name: "Luca Maestri",
          owner_cik: "0001513362",
          transaction_date: "2024-09-15",
          transaction_type: "S",
          shares: "20000.00",
          price_per_share: "218.5000",
          total_value: "4370000.0000",
          form_type: "4",
        },
      ],
    });

    const result = await getInsiderTrading("AAPL", 100);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      ownerName: "Tim Cook",
      ownerCik: "0001214156",
      transactionDate: "2024-10-01",
      transactionType: "S",
      shares: 50000,
      pricePerShare: 226.75,
      totalValue: 11337500,
      formType: "4",
    });
    expect(result[1]).toEqual({
      ownerName: "Luca Maestri",
      ownerCik: "0001513362",
      transactionDate: "2024-09-15",
      transactionType: "S",
      shares: 20000,
      pricePerShare: 218.5,
      totalValue: 4370000,
      formType: "4",
    });
  });

  it("returns numeric types for shares, pricePerShare, and totalValue", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          owner_name: "John Doe",
          owner_cik: "0001234567",
          transaction_date: "2024-06-01",
          transaction_type: "P",
          shares: "1000.00",
          price_per_share: "150.2500",
          total_value: "150250.0000",
          form_type: "4",
        },
      ],
    });

    const result = await getInsiderTrading("AAPL", 10);
    expect(typeof result[0].shares).toBe("number");
    expect(typeof result[0].pricePerShare).toBe("number");
    expect(typeof result[0].totalValue).toBe("number");
  });

  it("returns empty array when no rows", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await getInsiderTrading("ZZZ", 100);
    expect(result).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// getInstitutionalHolders
// ---------------------------------------------------------------------------
describe("getInstitutionalHolders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries with correct SQL params", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getInstitutionalHolders("AAPL", 50);
    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("UPPER(c.ticker) = UPPER($1)"),
      ["AAPL", 50],
    );
  });

  it("queries the institutional_holdings table", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getInstitutionalHolders("AAPL", 50);
    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("institutional_holdings");
  });

  it("orders by report_date DESC then value DESC", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    await getInstitutionalHolders("AAPL", 50);
    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("ORDER BY ih.report_date DESC, ih.value DESC");
  });

  it("maps rows to camelCase with correct type conversions", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          holder_name: "Vanguard Group Inc",
          holder_cik: "0000102909",
          shares: "1300000000",
          value: "292500000000.00",
          report_date: "2024-09-30",
          filed_date: "2024-11-14",
        },
        {
          holder_name: "BlackRock Inc",
          holder_cik: "0001364742",
          shares: "1050000000",
          value: "236250000000.00",
          report_date: "2024-09-30",
          filed_date: "2024-11-12",
        },
      ],
    });

    const result = await getInstitutionalHolders("AAPL", 50);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      holderName: "Vanguard Group Inc",
      holderCik: "0000102909",
      shares: 1300000000,
      value: 292500000000,
      reportDate: "2024-09-30",
      filedDate: "2024-11-14",
    });
    expect(result[1]).toEqual({
      holderName: "BlackRock Inc",
      holderCik: "0001364742",
      shares: 1050000000,
      value: 236250000000,
      reportDate: "2024-09-30",
      filedDate: "2024-11-12",
    });
  });

  it("returns integer for shares and float for value", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          holder_name: "State Street Corp",
          holder_cik: "0000093751",
          shares: "600000000",
          value: "135000000000.50",
          report_date: "2024-09-30",
          filed_date: "2024-11-10",
        },
      ],
    });

    const result = await getInstitutionalHolders("AAPL", 10);
    expect(typeof result[0].shares).toBe("number");
    expect(Number.isInteger(result[0].shares)).toBe(true);
    expect(typeof result[0].value).toBe("number");
  });

  it("returns empty array when no rows", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result = await getInstitutionalHolders("ZZZ", 50);
    expect(result).toEqual([]);
  });
});
