import { describe, it, expect } from "vitest";
import { parseCompanyFacts } from "../../src/ingestion/xbrl-parser.js";
import fixture from "../fixtures/sample-company-facts.json";

describe("parseCompanyFacts", () => {
  const facts = parseCompanyFacts(fixture);

  it("parses the correct total number of facts", () => {
    // 1 dei fact + 2 Revenues facts + 1 NetIncomeLoss fact = 4
    expect(facts).toHaveLength(4);
  });

  it("parses dei taxonomy facts correctly", () => {
    const deiFacts = facts.filter((f) => f.taxonomy === "dei");
    expect(deiFacts).toHaveLength(1);

    const shares = deiFacts[0];
    expect(shares.taxonomy).toBe("dei");
    expect(shares.tag).toBe("EntityCommonStockSharesOutstanding");
    expect(shares.value).toBe(15550061000);
    expect(shares.unit).toBe("shares");
    expect(shares.periodStart).toBeNull();
    expect(shares.periodEnd).toBe("2023-09-30");
    expect(shares.fiscalYear).toBe(2023);
    expect(shares.fiscalPeriod).toBe("FY");
    expect(shares.formType).toBe("10-K");
    expect(shares.accessionNo).toBe("0000320193-23-000106");
    expect(shares.filedDate).toBe("2023-11-03");
    expect(shares.frame).toBe("CY2023Q3I");
  });

  it("parses us-gaap taxonomy facts correctly", () => {
    const gaapFacts = facts.filter((f) => f.taxonomy === "us-gaap");
    expect(gaapFacts).toHaveLength(3);
  });

  it("parses Revenues annual fact with start date and frame", () => {
    const revenueAnnual = facts.find(
      (f) => f.tag === "Revenues" && f.fiscalPeriod === "FY"
    );
    expect(revenueAnnual).toBeDefined();
    expect(revenueAnnual!.taxonomy).toBe("us-gaap");
    expect(revenueAnnual!.value).toBe(383285000000);
    expect(revenueAnnual!.unit).toBe("USD");
    expect(revenueAnnual!.periodStart).toBe("2022-10-02");
    expect(revenueAnnual!.periodEnd).toBe("2023-09-30");
    expect(revenueAnnual!.fiscalYear).toBe(2023);
    expect(revenueAnnual!.formType).toBe("10-K");
    expect(revenueAnnual!.frame).toBe("CY2023");
  });

  it("parses Revenues quarterly fact", () => {
    const revenueQ3 = facts.find(
      (f) => f.tag === "Revenues" && f.fiscalPeriod === "Q3"
    );
    expect(revenueQ3).toBeDefined();
    expect(revenueQ3!.value).toBe(89498000000);
    expect(revenueQ3!.periodStart).toBe("2023-07-02");
    expect(revenueQ3!.periodEnd).toBe("2023-09-30");
    expect(revenueQ3!.formType).toBe("10-Q");
    expect(revenueQ3!.frame).toBe("CY2023Q3");
  });

  it("handles null frame when frame is missing", () => {
    const netIncome = facts.find((f) => f.tag === "NetIncomeLoss");
    expect(netIncome).toBeDefined();
    expect(netIncome!.frame).toBeNull();
  });

  it("handles null periodStart when start is missing", () => {
    const shares = facts.find(
      (f) => f.tag === "EntityCommonStockSharesOutstanding"
    );
    expect(shares).toBeDefined();
    expect(shares!.periodStart).toBeNull();
  });

  it("returns empty array for empty facts object", () => {
    const result = parseCompanyFacts({ facts: {} });
    expect(result).toEqual([]);
  });
});
