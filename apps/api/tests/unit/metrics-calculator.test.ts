import { describe, it, expect } from "vitest";
import {
  calculateRatios,
  calculateTtm,
  type FinancialRatios,
} from "../../src/ingestion/metrics-calculator.js";
import type { StandardizedFinancial } from "../../src/ingestion/normalizer.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeIncome(overrides: Record<string, number> = {}): Record<string, number> {
  return {
    revenue: 383_285_000_000,
    costOfRevenue: 214_137_000_000,
    grossProfit: 169_148_000_000,
    operatingIncome: 114_301_000_000,
    netIncome: 96_995_000_000,
    weightedAverageSharesOutstanding: 15_744_231_000,
    ...overrides,
  };
}

function makeBalance(overrides: Record<string, number> = {}): Record<string, number> {
  return {
    totalAssets: 352_583_000_000,
    totalCurrentAssets: 143_566_000_000,
    totalCurrentLiabilities: 145_308_000_000,
    totalLiabilities: 290_437_000_000,
    totalStockholdersEquity: 62_146_000_000,
    ...overrides,
  };
}

function makeCashflow(overrides: Record<string, number> = {}): Record<string, number> {
  return {
    operatingCashFlow: 110_543_000_000,
    capitalExpenditure: 10_959_000_000, // stored as positive per task spec
    ...overrides,
  };
}

function makeStmt(
  overrides: Partial<StandardizedFinancial> = {},
): StandardizedFinancial {
  return {
    periodEnd: "2023-09-30",
    fiscalYear: 2023,
    fiscalPeriod: "Q4",
    formType: "10-Q",
    statementType: "income",
    data: {},
    filedDate: "2023-11-03",
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// calculateRatios
// ---------------------------------------------------------------------------

describe("calculateRatios", () => {
  it("computes correct profitability ratios with complete data", () => {
    const income = makeIncome();
    const balance = makeBalance();
    const cashflow = makeCashflow();

    const result = calculateRatios(income, balance, cashflow, "2023-09-30", "FY");

    expect(result.periodEnd).toBe("2023-09-30");
    expect(result.fiscalPeriod).toBe("FY");
    expect(result.isTtm).toBe(false);

    const d = result.data;

    // Profitability
    expect(d.grossMargin).toBeCloseTo(169_148_000_000 / 383_285_000_000, 10);
    expect(d.operatingMargin).toBeCloseTo(114_301_000_000 / 383_285_000_000, 10);
    expect(d.netMargin).toBeCloseTo(96_995_000_000 / 383_285_000_000, 10);
    expect(d.returnOnEquity).toBeCloseTo(96_995_000_000 / 62_146_000_000, 10);
    expect(d.returnOnAssets).toBeCloseTo(96_995_000_000 / 352_583_000_000, 10);
  });

  it("computes correct liquidity ratios", () => {
    const result = calculateRatios(
      makeIncome(),
      makeBalance(),
      makeCashflow(),
      "2023-09-30",
      "FY",
    );

    expect(result.data.currentRatio).toBeCloseTo(
      143_566_000_000 / 145_308_000_000,
      10,
    );
  });

  it("computes correct leverage ratios", () => {
    const result = calculateRatios(
      makeIncome(),
      makeBalance(),
      makeCashflow(),
      "2023-09-30",
      "FY",
    );

    expect(result.data.debtToEquity).toBeCloseTo(
      290_437_000_000 / 62_146_000_000,
      10,
    );
    expect(result.data.debtToAssets).toBeCloseTo(
      290_437_000_000 / 352_583_000_000,
      10,
    );
  });

  it("computes correct freeCashFlow (operatingCashFlow - capitalExpenditure)", () => {
    const result = calculateRatios(
      makeIncome(),
      makeBalance(),
      makeCashflow(),
      "2023-09-30",
      "FY",
    );

    // 110_543_000_000 - 10_959_000_000 = 99_584_000_000
    expect(result.data.freeCashFlow).toBe(
      110_543_000_000 - 10_959_000_000,
    );
  });

  it("computes correct freeCashFlowPerShare", () => {
    const result = calculateRatios(
      makeIncome(),
      makeBalance(),
      makeCashflow(),
      "2023-09-30",
      "FY",
    );

    const expectedFcf = 110_543_000_000 - 10_959_000_000;
    expect(result.data.freeCashFlowPerShare).toBeCloseTo(
      expectedFcf / 15_744_231_000,
      10,
    );
  });

  it("computes correct operatingCashFlowRatio", () => {
    const result = calculateRatios(
      makeIncome(),
      makeBalance(),
      makeCashflow(),
      "2023-09-30",
      "FY",
    );

    expect(result.data.operatingCashFlowRatio).toBeCloseTo(
      110_543_000_000 / 383_285_000_000,
      10,
    );
  });

  it("computes correct per-share metrics", () => {
    const result = calculateRatios(
      makeIncome(),
      makeBalance(),
      makeCashflow(),
      "2023-09-30",
      "FY",
    );

    expect(result.data.revenuePerShare).toBeCloseTo(
      383_285_000_000 / 15_744_231_000,
      10,
    );
    expect(result.data.bookValuePerShare).toBeCloseTo(
      62_146_000_000 / 15_744_231_000,
      10,
    );
  });

  it("returns null for missing fields", () => {
    const result = calculateRatios({}, {}, {}, "2023-09-30", "FY");

    expect(result.data.grossMargin).toBeNull();
    expect(result.data.operatingMargin).toBeNull();
    expect(result.data.netMargin).toBeNull();
    expect(result.data.returnOnEquity).toBeNull();
    expect(result.data.returnOnAssets).toBeNull();
    expect(result.data.currentRatio).toBeNull();
    expect(result.data.debtToEquity).toBeNull();
    expect(result.data.debtToAssets).toBeNull();
    expect(result.data.freeCashFlow).toBeNull();
    expect(result.data.freeCashFlowPerShare).toBeNull();
    expect(result.data.operatingCashFlowRatio).toBeNull();
    expect(result.data.revenuePerShare).toBeNull();
    expect(result.data.bookValuePerShare).toBeNull();
  });

  it("returns null for zero denominators", () => {
    const income = makeIncome({ revenue: 0, weightedAverageSharesOutstanding: 0 });
    const balance = makeBalance({
      totalStockholdersEquity: 0,
      totalAssets: 0,
      totalCurrentLiabilities: 0,
    });

    const result = calculateRatios(income, balance, makeCashflow(), "2023-09-30", "FY");

    expect(result.data.grossMargin).toBeNull();
    expect(result.data.operatingMargin).toBeNull();
    expect(result.data.netMargin).toBeNull();
    expect(result.data.returnOnEquity).toBeNull();
    expect(result.data.returnOnAssets).toBeNull();
    expect(result.data.currentRatio).toBeNull();
    expect(result.data.debtToEquity).toBeNull();
    expect(result.data.debtToAssets).toBeNull();
    expect(result.data.revenuePerShare).toBeNull();
    expect(result.data.bookValuePerShare).toBeNull();
    expect(result.data.freeCashFlowPerShare).toBeNull();
  });

  it("sets isTtm when specified", () => {
    const result = calculateRatios(
      makeIncome(),
      makeBalance(),
      makeCashflow(),
      "2023-09-30",
      "TTM",
      true,
    );

    expect(result.isTtm).toBe(true);
    expect(result.fiscalPeriod).toBe("TTM");
  });

  it("defaults isTtm to false", () => {
    const result = calculateRatios(
      makeIncome(),
      makeBalance(),
      makeCashflow(),
      "2023-09-30",
      "FY",
    );

    expect(result.isTtm).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// calculateTtm
// ---------------------------------------------------------------------------

describe("calculateTtm", () => {
  it("sums 4 quarters of income statement data", () => {
    const quarters: StandardizedFinancial[] = [
      makeStmt({
        periodEnd: "2023-03-31",
        fiscalPeriod: "Q1",
        statementType: "income",
        data: { revenue: 90_000, netIncome: 20_000, weightedAverageSharesOutstanding: 1000 },
      }),
      makeStmt({
        periodEnd: "2023-06-30",
        fiscalPeriod: "Q2",
        statementType: "income",
        data: { revenue: 95_000, netIncome: 22_000, weightedAverageSharesOutstanding: 1000 },
      }),
      makeStmt({
        periodEnd: "2023-09-30",
        fiscalPeriod: "Q3",
        statementType: "income",
        data: { revenue: 100_000, netIncome: 25_000, weightedAverageSharesOutstanding: 1000 },
      }),
      makeStmt({
        periodEnd: "2023-12-31",
        fiscalPeriod: "Q4",
        statementType: "income",
        data: { revenue: 110_000, netIncome: 28_000, weightedAverageSharesOutstanding: 1000 },
      }),
    ];

    const { income } = calculateTtm(quarters);

    expect(income.revenue).toBe(90_000 + 95_000 + 100_000 + 110_000);
    expect(income.netIncome).toBe(20_000 + 22_000 + 25_000 + 28_000);
    expect(income.weightedAverageSharesOutstanding).toBe(4000);
  });

  it("sums 4 quarters of cash flow data", () => {
    const quarters: StandardizedFinancial[] = [
      makeStmt({
        periodEnd: "2023-03-31",
        fiscalPeriod: "Q1",
        statementType: "cashflow",
        data: { operatingCashFlow: 25_000, capitalExpenditure: 5_000 },
      }),
      makeStmt({
        periodEnd: "2023-06-30",
        fiscalPeriod: "Q2",
        statementType: "cashflow",
        data: { operatingCashFlow: 27_000, capitalExpenditure: 6_000 },
      }),
      makeStmt({
        periodEnd: "2023-09-30",
        fiscalPeriod: "Q3",
        statementType: "cashflow",
        data: { operatingCashFlow: 30_000, capitalExpenditure: 7_000 },
      }),
      makeStmt({
        periodEnd: "2023-12-31",
        fiscalPeriod: "Q4",
        statementType: "cashflow",
        data: { operatingCashFlow: 32_000, capitalExpenditure: 8_000 },
      }),
    ];

    const { cashflow } = calculateTtm(quarters);

    expect(cashflow.operatingCashFlow).toBe(25_000 + 27_000 + 30_000 + 32_000);
    expect(cashflow.capitalExpenditure).toBe(5_000 + 6_000 + 7_000 + 8_000);
  });

  it("uses the latest balance sheet snapshot", () => {
    const quarters: StandardizedFinancial[] = [
      makeStmt({
        periodEnd: "2023-03-31",
        fiscalPeriod: "Q1",
        statementType: "balance",
        data: { totalAssets: 300_000, totalStockholdersEquity: 80_000 },
      }),
      makeStmt({
        periodEnd: "2023-06-30",
        fiscalPeriod: "Q2",
        statementType: "balance",
        data: { totalAssets: 310_000, totalStockholdersEquity: 82_000 },
      }),
      makeStmt({
        periodEnd: "2023-09-30",
        fiscalPeriod: "Q3",
        statementType: "balance",
        data: { totalAssets: 320_000, totalStockholdersEquity: 85_000 },
      }),
      makeStmt({
        periodEnd: "2023-12-31",
        fiscalPeriod: "Q4",
        statementType: "balance",
        data: { totalAssets: 350_000, totalStockholdersEquity: 90_000 },
      }),
    ];

    const { balance } = calculateTtm(quarters);

    // Should be the latest quarter (Q4) snapshot, not a sum
    expect(balance.totalAssets).toBe(350_000);
    expect(balance.totalStockholdersEquity).toBe(90_000);
  });

  it("handles mixed statement types across quarters", () => {
    const quarters: StandardizedFinancial[] = [
      // Q1
      makeStmt({
        periodEnd: "2023-03-31",
        fiscalPeriod: "Q1",
        statementType: "income",
        data: { revenue: 90_000 },
      }),
      makeStmt({
        periodEnd: "2023-03-31",
        fiscalPeriod: "Q1",
        statementType: "balance",
        data: { totalAssets: 300_000 },
      }),
      makeStmt({
        periodEnd: "2023-03-31",
        fiscalPeriod: "Q1",
        statementType: "cashflow",
        data: { operatingCashFlow: 25_000 },
      }),
      // Q2
      makeStmt({
        periodEnd: "2023-06-30",
        fiscalPeriod: "Q2",
        statementType: "income",
        data: { revenue: 95_000 },
      }),
      makeStmt({
        periodEnd: "2023-06-30",
        fiscalPeriod: "Q2",
        statementType: "balance",
        data: { totalAssets: 310_000 },
      }),
      makeStmt({
        periodEnd: "2023-06-30",
        fiscalPeriod: "Q2",
        statementType: "cashflow",
        data: { operatingCashFlow: 27_000 },
      }),
      // Q3
      makeStmt({
        periodEnd: "2023-09-30",
        fiscalPeriod: "Q3",
        statementType: "income",
        data: { revenue: 100_000 },
      }),
      makeStmt({
        periodEnd: "2023-09-30",
        fiscalPeriod: "Q3",
        statementType: "balance",
        data: { totalAssets: 320_000 },
      }),
      makeStmt({
        periodEnd: "2023-09-30",
        fiscalPeriod: "Q3",
        statementType: "cashflow",
        data: { operatingCashFlow: 30_000 },
      }),
      // Q4
      makeStmt({
        periodEnd: "2023-12-31",
        fiscalPeriod: "Q4",
        statementType: "income",
        data: { revenue: 110_000 },
      }),
      makeStmt({
        periodEnd: "2023-12-31",
        fiscalPeriod: "Q4",
        statementType: "balance",
        data: { totalAssets: 350_000 },
      }),
      makeStmt({
        periodEnd: "2023-12-31",
        fiscalPeriod: "Q4",
        statementType: "cashflow",
        data: { operatingCashFlow: 32_000 },
      }),
    ];

    const { income, balance, cashflow } = calculateTtm(quarters);

    expect(income.revenue).toBe(90_000 + 95_000 + 100_000 + 110_000);
    expect(balance.totalAssets).toBe(350_000); // latest snapshot
    expect(cashflow.operatingCashFlow).toBe(25_000 + 27_000 + 30_000 + 32_000);
  });

  it("handles partial quarters (fewer than 4)", () => {
    const quarters: StandardizedFinancial[] = [
      makeStmt({
        periodEnd: "2023-06-30",
        fiscalPeriod: "Q2",
        statementType: "income",
        data: { revenue: 95_000, netIncome: 22_000 },
      }),
      makeStmt({
        periodEnd: "2023-09-30",
        fiscalPeriod: "Q3",
        statementType: "income",
        data: { revenue: 100_000, netIncome: 25_000 },
      }),
    ];

    const { income } = calculateTtm(quarters);

    // Should sum whatever quarters are provided
    expect(income.revenue).toBe(95_000 + 100_000);
    expect(income.netIncome).toBe(22_000 + 25_000);
  });

  it("handles empty input", () => {
    const { income, balance, cashflow } = calculateTtm([]);

    expect(income).toEqual({});
    expect(balance).toEqual({});
    expect(cashflow).toEqual({});
  });

  it("sorts by periodEnd so latest balance sheet wins regardless of input order", () => {
    const quarters: StandardizedFinancial[] = [
      // Provide Q4 first, Q1 last (out of order)
      makeStmt({
        periodEnd: "2023-12-31",
        fiscalPeriod: "Q4",
        statementType: "balance",
        data: { totalAssets: 350_000 },
      }),
      makeStmt({
        periodEnd: "2023-03-31",
        fiscalPeriod: "Q1",
        statementType: "balance",
        data: { totalAssets: 300_000 },
      }),
      makeStmt({
        periodEnd: "2023-09-30",
        fiscalPeriod: "Q3",
        statementType: "balance",
        data: { totalAssets: 320_000 },
      }),
      makeStmt({
        periodEnd: "2023-06-30",
        fiscalPeriod: "Q2",
        statementType: "balance",
        data: { totalAssets: 310_000 },
      }),
    ];

    const { balance } = calculateTtm(quarters);

    // Should be the latest (Q4) regardless of input order
    expect(balance.totalAssets).toBe(350_000);
  });
});
