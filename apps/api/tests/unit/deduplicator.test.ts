import { describe, it, expect } from "vitest";
import { deduplicateFacts } from "../../src/ingestion/deduplicator.js";
import type { ParsedFact } from "../../src/ingestion/xbrl-parser.js";

function makeFact(overrides: Partial<ParsedFact> = {}): ParsedFact {
  return {
    taxonomy: "us-gaap",
    tag: "Revenues",
    value: 100000,
    unit: "USD",
    periodStart: "2023-01-01",
    periodEnd: "2023-12-31",
    fiscalYear: 2023,
    fiscalPeriod: "FY",
    formType: "10-K",
    accessionNo: "0000000000-24-000001",
    filedDate: "2024-01-15",
    frame: "CY2023",
    ...overrides,
  };
}

describe("deduplicateFacts", () => {
  it("keeps only the most recently filed fact when duplicates share (tag, unit, periodEnd)", () => {
    const older = makeFact({
      filedDate: "2024-01-10",
      value: 90000,
      accessionNo: "0000000000-24-000001",
    });
    const newer = makeFact({
      filedDate: "2024-02-15",
      value: 100000,
      accessionNo: "0000000000-24-000002",
    });

    const result = deduplicateFacts([older, newer]);

    expect(result).toHaveLength(1);
    expect(result[0].filedDate).toBe("2024-02-15");
    expect(result[0].value).toBe(100000);
  });

  it("keeps all facts when they have different (tag, unit, periodEnd) combos", () => {
    const revenue = makeFact({ tag: "Revenues", unit: "USD", periodEnd: "2023-12-31" });
    const netIncome = makeFact({ tag: "NetIncomeLoss", unit: "USD", periodEnd: "2023-12-31" });
    const revenueQ3 = makeFact({ tag: "Revenues", unit: "USD", periodEnd: "2023-09-30" });
    const shares = makeFact({ tag: "Revenues", unit: "shares", periodEnd: "2023-12-31" });

    const result = deduplicateFacts([revenue, netIncome, revenueQ3, shares]);

    expect(result).toHaveLength(4);
  });

  it("returns a single fact unchanged", () => {
    const fact = makeFact();

    const result = deduplicateFacts([fact]);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(fact);
  });

  it("returns empty array for empty input", () => {
    const result = deduplicateFacts([]);

    expect(result).toEqual([]);
  });

  it("keeps only one fact when duplicates have the same filed date (last one wins)", () => {
    const first = makeFact({
      filedDate: "2024-01-15",
      value: 90000,
      accessionNo: "0000000000-24-000001",
    });
    const second = makeFact({
      filedDate: "2024-01-15",
      value: 100000,
      accessionNo: "0000000000-24-000002",
    });

    const result = deduplicateFacts([first, second]);

    expect(result).toHaveLength(1);
    // When filed dates are equal, the later element in the array wins
    expect(result[0].value).toBe(100000);
    expect(result[0].accessionNo).toBe("0000000000-24-000002");
  });

  it("correctly deduplicates when the older filing appears after the newer one in the array", () => {
    const newer = makeFact({
      filedDate: "2024-03-01",
      value: 200000,
    });
    const older = makeFact({
      filedDate: "2024-01-01",
      value: 100000,
    });

    // newer appears first in array, older appears second
    const result = deduplicateFacts([newer, older]);

    expect(result).toHaveLength(1);
    expect(result[0].filedDate).toBe("2024-03-01");
    expect(result[0].value).toBe(200000);
  });

  it("handles multiple groups of duplicates simultaneously", () => {
    const revenueOld = makeFact({ tag: "Revenues", filedDate: "2024-01-01", value: 100 });
    const revenueNew = makeFact({ tag: "Revenues", filedDate: "2024-06-01", value: 200 });
    const incomeOld = makeFact({ tag: "NetIncomeLoss", filedDate: "2024-01-01", value: 50 });
    const incomeNew = makeFact({ tag: "NetIncomeLoss", filedDate: "2024-06-01", value: 75 });

    const result = deduplicateFacts([revenueOld, revenueNew, incomeOld, incomeNew]);

    expect(result).toHaveLength(2);
    const revenues = result.find((f) => f.tag === "Revenues");
    const income = result.find((f) => f.tag === "NetIncomeLoss");
    expect(revenues!.value).toBe(200);
    expect(income!.value).toBe(75);
  });
});
