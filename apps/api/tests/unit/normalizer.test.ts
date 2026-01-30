import { describe, it, expect } from "vitest";
import { normalizeFacts } from "../../src/ingestion/normalizer.js";
import { TAG_MAP } from "../../src/ingestion/tag-map.js";
import type { ParsedFact } from "../../src/ingestion/xbrl-parser.js";

function makeFact(overrides: Partial<ParsedFact> = {}): ParsedFact {
  return {
    taxonomy: "us-gaap",
    tag: "Revenues",
    value: 383285000000,
    unit: "USD",
    periodStart: "2022-10-02",
    periodEnd: "2023-09-30",
    fiscalYear: 2023,
    fiscalPeriod: "FY",
    formType: "10-K",
    accessionNo: "0000320193-23-000106",
    filedDate: "2023-11-03",
    frame: "CY2023",
    ...overrides,
  };
}

describe("TAG_MAP", () => {
  it("contains at least 80 tag mappings", () => {
    const tagCount = Object.keys(TAG_MAP).length;
    expect(tagCount).toBeGreaterThanOrEqual(80);
  });

  it("has entries for all three statement types", () => {
    const statements = new Set(Object.values(TAG_MAP).map((m) => m.statement));
    expect(statements).toContain("income");
    expect(statements).toContain("balance");
    expect(statements).toContain("cashflow");
  });

  it("every entry has a non-empty field and a valid statement type", () => {
    for (const [tag, mapping] of Object.entries(TAG_MAP)) {
      expect(mapping.field, `tag "${tag}" should have a field`).toBeTruthy();
      expect(
        ["income", "balance", "cashflow"],
        `tag "${tag}" should have a valid statement`,
      ).toContain(mapping.statement);
    }
  });
});

describe("normalizeFacts", () => {
  it("returns empty array for empty input", () => {
    const result = normalizeFacts([]);
    expect(result).toEqual([]);
  });

  it("skips facts with unmapped tags", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "SomeObscureXBRLTag" }),
      makeFact({ tag: "AnotherUnknownTag" }),
    ];
    const result = normalizeFacts(facts);
    expect(result).toEqual([]);
  });

  it("normalizes a single income statement fact", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "Revenues", value: 383285000000 }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].statementType).toBe("income");
    expect(result[0].periodEnd).toBe("2023-09-30");
    expect(result[0].fiscalYear).toBe(2023);
    expect(result[0].fiscalPeriod).toBe("FY");
    expect(result[0].formType).toBe("10-K");
    expect(result[0].filedDate).toBe("2023-11-03");
    expect(result[0].data.revenue).toBe(383285000000);
  });

  it("normalizes a single balance sheet fact", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "Assets", value: 352583000000 }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].statementType).toBe("balance");
    expect(result[0].data.totalAssets).toBe(352583000000);
  });

  it("normalizes a single cash flow fact", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "NetCashProvidedByUsedInOperatingActivities", value: 110543000000 }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].statementType).toBe("cashflow");
    expect(result[0].data.operatingCashFlow).toBe(110543000000);
  });

  it("groups multiple facts for the same (periodEnd, fiscalPeriod, statementType)", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "Revenues", value: 383285000000 }),
      makeFact({ tag: "CostOfGoodsAndServicesSold", value: 214137000000 }),
      makeFact({ tag: "GrossProfit", value: 169148000000 }),
      makeFact({ tag: "NetIncomeLoss", value: 96995000000 }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].statementType).toBe("income");
    expect(result[0].data.revenue).toBe(383285000000);
    expect(result[0].data.costOfRevenue).toBe(214137000000);
    expect(result[0].data.grossProfit).toBe(169148000000);
    expect(result[0].data.netIncome).toBe(96995000000);
  });

  it("separates facts into different groups by statement type", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "Revenues", value: 383285000000 }),
      makeFact({ tag: "Assets", value: 352583000000 }),
      makeFact({ tag: "NetCashProvidedByUsedInOperatingActivities", value: 110543000000 }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(3);

    const income = result.find((r) => r.statementType === "income");
    const balance = result.find((r) => r.statementType === "balance");
    const cashflow = result.find((r) => r.statementType === "cashflow");

    expect(income).toBeDefined();
    expect(income!.data.revenue).toBe(383285000000);

    expect(balance).toBeDefined();
    expect(balance!.data.totalAssets).toBe(352583000000);

    expect(cashflow).toBeDefined();
    expect(cashflow!.data.operatingCashFlow).toBe(110543000000);
  });

  it("separates facts into different groups by period", () => {
    const facts: ParsedFact[] = [
      makeFact({
        tag: "Revenues",
        value: 383285000000,
        periodEnd: "2023-09-30",
        fiscalYear: 2023,
        fiscalPeriod: "FY",
      }),
      makeFact({
        tag: "Revenues",
        value: 89498000000,
        periodEnd: "2023-09-30",
        fiscalYear: 2023,
        fiscalPeriod: "Q4",
      }),
      makeFact({
        tag: "Revenues",
        value: 394328000000,
        periodEnd: "2024-09-28",
        fiscalYear: 2024,
        fiscalPeriod: "FY",
      }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(3);

    const fy2023 = result.find((r) => r.fiscalPeriod === "FY" && r.fiscalYear === 2023);
    const q42023 = result.find((r) => r.fiscalPeriod === "Q4");
    const fy2024 = result.find((r) => r.fiscalPeriod === "FY" && r.fiscalYear === 2024);

    expect(fy2023!.data.revenue).toBe(383285000000);
    expect(q42023!.data.revenue).toBe(89498000000);
    expect(fy2024!.data.revenue).toBe(394328000000);
  });

  it("first fact for a field wins (no overwrite)", () => {
    // Both tags map to the "revenue" field — only the first value should be kept
    const facts: ParsedFact[] = [
      makeFact({ tag: "Revenues", value: 383285000000 }),
      makeFact({ tag: "RevenueFromContractWithCustomerExcludingAssessedTax", value: 999999999 }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].data.revenue).toBe(383285000000);
  });

  it("keeps the most recent filedDate within a group", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "Revenues", value: 383285000000, filedDate: "2023-11-03" }),
      makeFact({ tag: "NetIncomeLoss", value: 96995000000, filedDate: "2024-01-15" }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].filedDate).toBe("2024-01-15");
  });

  it("handles a mix of mapped and unmapped tags", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "Revenues", value: 383285000000 }),
      makeFact({ tag: "SomeUnknownTag", value: 12345 }),
      makeFact({ tag: "NetIncomeLoss", value: 96995000000 }),
      makeFact({ tag: "AnotherUnknownTag", value: 67890 }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(Object.keys(result[0].data)).toHaveLength(2);
    expect(result[0].data.revenue).toBe(383285000000);
    expect(result[0].data.netIncome).toBe(96995000000);
  });

  it("correctly maps EPS fields (per-share units)", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "EarningsPerShareBasic", value: 6.13, unit: "USD/shares" }),
      makeFact({ tag: "EarningsPerShareDiluted", value: 6.08, unit: "USD/shares" }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].data.eps).toBe(6.13);
    expect(result[0].data.epsDiluted).toBe(6.08);
  });

  it("correctly maps share count fields", () => {
    const facts: ParsedFact[] = [
      makeFact({
        tag: "WeightedAverageNumberOfSharesOutstandingBasic",
        value: 15744231000,
        unit: "shares",
      }),
      makeFact({
        tag: "WeightedAverageNumberOfDilutedSharesOutstanding",
        value: 15812547000,
        unit: "shares",
      }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].data.weightedAverageSharesOutstanding).toBe(15744231000);
    expect(result[0].data.weightedAverageSharesOutstandingDiluted).toBe(15812547000);
  });

  it("produces a comprehensive income statement from multiple tags", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "Revenues", value: 383285000000 }),
      makeFact({ tag: "CostOfGoodsAndServicesSold", value: 214137000000 }),
      makeFact({ tag: "GrossProfit", value: 169148000000 }),
      makeFact({ tag: "ResearchAndDevelopmentExpense", value: 29915000000 }),
      makeFact({ tag: "SellingGeneralAndAdministrativeExpense", value: 24932000000 }),
      makeFact({ tag: "OperatingIncomeLoss", value: 114301000000 }),
      makeFact({ tag: "InterestExpense", value: 3933000000 }),
      makeFact({ tag: "IncomeTaxExpenseBenefit", value: 16741000000 }),
      makeFact({ tag: "NetIncomeLoss", value: 96995000000 }),
      makeFact({ tag: "EarningsPerShareBasic", value: 6.13, unit: "USD/shares" }),
      makeFact({ tag: "EarningsPerShareDiluted", value: 6.08, unit: "USD/shares" }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    const data = result[0].data;
    expect(data.revenue).toBe(383285000000);
    expect(data.costOfRevenue).toBe(214137000000);
    expect(data.grossProfit).toBe(169148000000);
    expect(data.researchAndDevelopmentExpenses).toBe(29915000000);
    expect(data.sellingGeneralAndAdministrativeExpenses).toBe(24932000000);
    expect(data.operatingIncome).toBe(114301000000);
    expect(data.interestExpense).toBe(3933000000);
    expect(data.incomeTaxExpense).toBe(16741000000);
    expect(data.netIncome).toBe(96995000000);
    expect(data.eps).toBe(6.13);
    expect(data.epsDiluted).toBe(6.08);
  });

  it("produces a comprehensive balance sheet from multiple tags", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "CashAndCashEquivalentsAtCarryingValue", value: 29965000000 }),
      makeFact({ tag: "AccountsReceivableNetCurrent", value: 60932000000 }),
      makeFact({ tag: "InventoryNet", value: 6331000000 }),
      makeFact({ tag: "AssetsCurrent", value: 143566000000 }),
      makeFact({ tag: "PropertyPlantAndEquipmentNet", value: 43715000000 }),
      makeFact({ tag: "Goodwill", value: 0 }),
      makeFact({ tag: "Assets", value: 352583000000 }),
      makeFact({ tag: "AccountsPayableCurrent", value: 62611000000 }),
      makeFact({ tag: "LiabilitiesCurrent", value: 145308000000 }),
      makeFact({ tag: "LongTermDebtNoncurrent", value: 95281000000 }),
      makeFact({ tag: "Liabilities", value: 290437000000 }),
      makeFact({ tag: "RetainedEarningsAccumulatedDeficit", value: -214000000 }),
      makeFact({ tag: "StockholdersEquity", value: 62146000000 }),
      makeFact({ tag: "LiabilitiesAndStockholdersEquity", value: 352583000000 }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].statementType).toBe("balance");
    const data = result[0].data;
    expect(data.cashAndCashEquivalents).toBe(29965000000);
    expect(data.netReceivables).toBe(60932000000);
    expect(data.inventory).toBe(6331000000);
    expect(data.totalCurrentAssets).toBe(143566000000);
    expect(data.propertyPlantEquipmentNet).toBe(43715000000);
    expect(data.goodwill).toBe(0);
    expect(data.totalAssets).toBe(352583000000);
    expect(data.accountPayables).toBe(62611000000);
    expect(data.totalCurrentLiabilities).toBe(145308000000);
    expect(data.longTermDebt).toBe(95281000000);
    expect(data.totalLiabilities).toBe(290437000000);
    expect(data.retainedEarnings).toBe(-214000000);
    expect(data.totalStockholdersEquity).toBe(62146000000);
    expect(data.totalLiabilitiesAndStockholdersEquity).toBe(352583000000);
  });

  it("produces a comprehensive cash flow statement from multiple tags", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "NetCashProvidedByUsedInOperatingActivities", value: 110543000000 }),
      makeFact({ tag: "DepreciationDepletionAndAmortization", value: 11519000000 }),
      makeFact({ tag: "ShareBasedCompensation", value: 10833000000 }),
      makeFact({ tag: "PaymentsToAcquirePropertyPlantAndEquipment", value: -10959000000 }),
      makeFact({ tag: "NetCashProvidedByUsedInInvestingActivities", value: -7077000000 }),
      makeFact({ tag: "PaymentsForRepurchaseOfCommonStock", value: -77550000000 }),
      makeFact({ tag: "PaymentsOfDividendsCommonStock", value: -15025000000 }),
      makeFact({ tag: "NetCashProvidedByUsedInFinancingActivities", value: -108488000000 }),
      makeFact({
        tag: "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsPeriodIncreaseDecreaseIncludingExchangeRateEffect",
        value: -3022000000,
      }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].statementType).toBe("cashflow");
    const data = result[0].data;
    expect(data.operatingCashFlow).toBe(110543000000);
    expect(data.depreciationAndAmortization).toBe(11519000000);
    expect(data.stockBasedCompensation).toBe(10833000000);
    expect(data.capitalExpenditure).toBe(-10959000000);
    expect(data.investingCashFlow).toBe(-7077000000);
    expect(data.commonStockRepurchased).toBe(-77550000000);
    expect(data.commonStockDividendsPaid).toBe(-15025000000);
    expect(data.financingCashFlow).toBe(-108488000000);
    expect(data.netChangeInCash).toBe(-3022000000);
  });

  it("handles zero values correctly", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "Goodwill", value: 0 }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].data.goodwill).toBe(0);
  });

  it("handles negative values correctly", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "RetainedEarningsAccumulatedDeficit", value: -214000000 }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].data.retainedEarnings).toBe(-214000000);
  });

  it("preserves formType from the first fact in a group", () => {
    const facts: ParsedFact[] = [
      makeFact({ tag: "Revenues", value: 383285000000, formType: "10-K" }),
      makeFact({ tag: "NetIncomeLoss", value: 96995000000, formType: "10-K/A" }),
    ];

    const result = normalizeFacts(facts);

    expect(result).toHaveLength(1);
    expect(result[0].formType).toBe("10-K");
  });
});
