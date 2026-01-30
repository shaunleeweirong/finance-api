import { describe, it, expect } from "vitest";
import { CikMapper } from "../../src/utils/cik.js";
import type { CompanyIdentifier } from "../../src/utils/cik.js";

const SAMPLE_DATA = {
  "0": { cik_str: 320193, ticker: "AAPL", title: "Apple Inc" },
  "1": { cik_str: 789019, ticker: "MSFT", title: "MICROSOFT CORP" },
  "2": { cik_str: 1018724, ticker: "AMZN", title: "AMAZON COM INC" },
  "3": { cik_str: 1326801, ticker: "META", title: "Meta Platforms Inc" },
  "4": { cik_str: 1652044, ticker: "GOOGL", title: "Alphabet Inc" },
};

describe("CikMapper", () => {
  it("constructor builds maps from sample data", () => {
    const mapper = new CikMapper(SAMPLE_DATA);
    expect(mapper.size).toBe(5);
  });

  it("lookupByCik works with zero-padded CIK", () => {
    const mapper = new CikMapper(SAMPLE_DATA);
    const result = mapper.lookupByCik("0000320193");
    expect(result).toEqual({
      cik: "0000320193",
      ticker: "AAPL",
      name: "Apple Inc",
    });
  });

  it("lookupByCik works with unpadded CIK", () => {
    const mapper = new CikMapper(SAMPLE_DATA);
    const result = mapper.lookupByCik("320193");
    expect(result).toEqual({
      cik: "0000320193",
      ticker: "AAPL",
      name: "Apple Inc",
    });
  });

  it("lookupByTicker works case-insensitively", () => {
    const mapper = new CikMapper(SAMPLE_DATA);

    const upper = mapper.lookupByTicker("MSFT");
    const lower = mapper.lookupByTicker("msft");
    const mixed = mapper.lookupByTicker("Msft");

    const expected: CompanyIdentifier = {
      cik: "0000789019",
      ticker: "MSFT",
      name: "MICROSOFT CORP",
    };

    expect(upper).toEqual(expected);
    expect(lower).toEqual(expected);
    expect(mixed).toEqual(expected);
  });

  it("lookupByTicker returns undefined for unknown ticker", () => {
    const mapper = new CikMapper(SAMPLE_DATA);
    expect(mapper.lookupByTicker("ZZZZZ")).toBeUndefined();
  });

  it("lookupByCik returns undefined for unknown CIK", () => {
    const mapper = new CikMapper(SAMPLE_DATA);
    expect(mapper.lookupByCik("9999999999")).toBeUndefined();
  });

  it("searchByName finds partial matches case-insensitively", () => {
    const mapper = new CikMapper(SAMPLE_DATA);

    const results = mapper.searchByName("apple");
    expect(results).toHaveLength(1);
    expect(results[0]!.ticker).toBe("AAPL");

    const incResults = mapper.searchByName("INC");
    expect(incResults.length).toBeGreaterThanOrEqual(3);
  });

  it("searchByName returns empty array for no matches", () => {
    const mapper = new CikMapper(SAMPLE_DATA);
    const results = mapper.searchByName("nonexistent company xyz");
    expect(results).toEqual([]);
  });

  it("size property returns correct count", () => {
    const mapper = new CikMapper(SAMPLE_DATA);
    expect(mapper.size).toBe(5);

    const small = new CikMapper({
      "0": { cik_str: 320193, ticker: "AAPL", title: "Apple Inc" },
    });
    expect(small.size).toBe(1);
  });

  it("handles empty data", () => {
    const mapper = new CikMapper({});
    expect(mapper.size).toBe(0);
    expect(mapper.lookupByCik("0000320193")).toBeUndefined();
    expect(mapper.lookupByTicker("AAPL")).toBeUndefined();
    expect(mapper.searchByName("apple")).toEqual([]);
  });
});
