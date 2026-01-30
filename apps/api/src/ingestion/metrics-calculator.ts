import type { StandardizedFinancial } from "./normalizer.js";

export interface FinancialRatios {
  periodEnd: string;
  fiscalPeriod: string;
  isTtm: boolean;
  data: Record<string, number | null>;
}

export function calculateRatios(
  income: Record<string, number>,
  balance: Record<string, number>,
  cashflow: Record<string, number>,
  periodEnd: string,
  fiscalPeriod: string,
  isTtm: boolean = false,
): FinancialRatios {
  const safeDiv = (a: number | undefined, b: number | undefined): number | null => {
    if (a === undefined || b === undefined || b === 0) return null;
    return a / b;
  };

  const freeCashFlow =
    cashflow.operatingCashFlow !== undefined && cashflow.capitalExpenditure !== undefined
      ? cashflow.operatingCashFlow - cashflow.capitalExpenditure
      : null;

  return {
    periodEnd,
    fiscalPeriod,
    isTtm,
    data: {
      // Profitability
      grossMargin: safeDiv(income.grossProfit, income.revenue),
      operatingMargin: safeDiv(income.operatingIncome, income.revenue),
      netMargin: safeDiv(income.netIncome, income.revenue),
      returnOnEquity: safeDiv(income.netIncome, balance.totalStockholdersEquity),
      returnOnAssets: safeDiv(income.netIncome, balance.totalAssets),

      // Liquidity
      currentRatio: safeDiv(balance.totalCurrentAssets, balance.totalCurrentLiabilities),

      // Leverage
      debtToEquity: safeDiv(balance.totalLiabilities, balance.totalStockholdersEquity),
      debtToAssets: safeDiv(balance.totalLiabilities, balance.totalAssets),

      // Cash Flow
      freeCashFlow,
      freeCashFlowPerShare:
        freeCashFlow !== null && income.weightedAverageSharesOutstanding
          ? freeCashFlow / income.weightedAverageSharesOutstanding
          : null,
      operatingCashFlowRatio: safeDiv(cashflow.operatingCashFlow, income.revenue),

      // Per-Share
      revenuePerShare: safeDiv(income.revenue, income.weightedAverageSharesOutstanding),
      bookValuePerShare: safeDiv(
        balance.totalStockholdersEquity,
        income.weightedAverageSharesOutstanding,
      ),
    },
  };
}

export function calculateTtm(quarterlyStatements: StandardizedFinancial[]): {
  income: Record<string, number>;
  cashflow: Record<string, number>;
  balance: Record<string, number>;
} {
  const income: Record<string, number> = {};
  const cashflow: Record<string, number> = {};
  let balance: Record<string, number> = {};

  const sorted = [...quarterlyStatements].sort((a, b) =>
    a.periodEnd.localeCompare(b.periodEnd),
  );

  for (const stmt of sorted) {
    if (stmt.statementType === "income") {
      for (const [key, val] of Object.entries(stmt.data)) {
        income[key] = (income[key] || 0) + val;
      }
    } else if (stmt.statementType === "cashflow") {
      for (const [key, val] of Object.entries(stmt.data)) {
        cashflow[key] = (cashflow[key] || 0) + val;
      }
    } else if (stmt.statementType === "balance") {
      balance = { ...stmt.data }; // Latest snapshot wins (sorted ascending)
    }
  }

  return { income, cashflow, balance };
}
