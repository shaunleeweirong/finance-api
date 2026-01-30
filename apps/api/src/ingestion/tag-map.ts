/**
 * XBRL Tag Map — maps SEC EDGAR XBRL tags to standardized financial field names.
 *
 * Multiple XBRL tags may map to the same standardized field (e.g., several
 * revenue variants all map to "revenue"). The normalizer uses first-match-wins
 * semantics: once a field has a value for a given (period, statement) group,
 * subsequent facts for the same field are ignored.
 *
 * Organized by financial statement type: income, balance, cashflow.
 */

export interface TagMapping {
  field: string;
  statement: "income" | "balance" | "cashflow";
}

export const TAG_MAP: Record<string, TagMapping> = {
  // ═══════════════════════════════════════════════════════════════════════════
  // INCOME STATEMENT
  // ═══════════════════════════════════════════════════════════════════════════

  // --- Revenue ---
  "Revenues": { field: "revenue", statement: "income" },
  "RevenueFromContractWithCustomerExcludingAssessedTax": { field: "revenue", statement: "income" },
  "SalesRevenueNet": { field: "revenue", statement: "income" },
  "RevenueFromContractWithCustomerIncludingAssessedTax": { field: "revenue", statement: "income" },
  "SalesRevenueGoodsNet": { field: "revenue", statement: "income" },
  "SalesRevenueServicesNet": { field: "revenue", statement: "income" },

  // --- Cost of Revenue ---
  "CostOfGoodsAndServicesSold": { field: "costOfRevenue", statement: "income" },
  "CostOfRevenue": { field: "costOfRevenue", statement: "income" },
  "CostOfGoodsSold": { field: "costOfRevenue", statement: "income" },
  "CostOfServices": { field: "costOfRevenue", statement: "income" },

  // --- Gross Profit ---
  "GrossProfit": { field: "grossProfit", statement: "income" },

  // --- Operating Expenses ---
  "OperatingExpenses": { field: "operatingExpenses", statement: "income" },
  "CostsAndExpenses": { field: "costsAndExpenses", statement: "income" },
  "ResearchAndDevelopmentExpense": { field: "researchAndDevelopmentExpenses", statement: "income" },
  "SellingGeneralAndAdministrativeExpense": { field: "sellingGeneralAndAdministrativeExpenses", statement: "income" },
  "GeneralAndAdministrativeExpense": { field: "generalAndAdministrativeExpenses", statement: "income" },
  "SellingAndMarketingExpense": { field: "sellingAndMarketingExpenses", statement: "income" },
  "DepreciationAndAmortization": { field: "depreciationAndAmortization", statement: "income" },
  "DepreciationAmortizationAndAccretionNet": { field: "depreciationAndAmortization", statement: "income" },

  // --- Operating Income ---
  "OperatingIncomeLoss": { field: "operatingIncome", statement: "income" },

  // --- Interest & Other Non-Operating ---
  "InterestExpense": { field: "interestExpense", statement: "income" },
  "InterestExpenseDebt": { field: "interestExpense", statement: "income" },
  "InterestIncome": { field: "interestIncome", statement: "income" },
  "InterestIncomeExpenseNonoperatingNet": { field: "interestIncomeExpenseNet", statement: "income" },
  "InterestIncomeExpenseNet": { field: "interestIncomeExpenseNet", statement: "income" },
  "OtherNonoperatingIncomeExpense": { field: "otherNonOperatingIncomeExpense", statement: "income" },
  "NonoperatingIncomeExpense": { field: "totalOtherIncomeExpenseNet", statement: "income" },
  "OtherOperatingIncomeExpenseNet": { field: "otherOperatingIncomeExpense", statement: "income" },

  // --- Pre-tax Income ---
  "IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest": { field: "incomeBeforeTax", statement: "income" },
  "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments": { field: "incomeBeforeTax", statement: "income" },
  "IncomeLossFromContinuingOperationsBeforeIncomeTaxesDomestic": { field: "incomeBeforeTaxDomestic", statement: "income" },
  "IncomeLossFromContinuingOperationsBeforeIncomeTaxesForeign": { field: "incomeBeforeTaxForeign", statement: "income" },

  // --- Tax ---
  "IncomeTaxExpenseBenefit": { field: "incomeTaxExpense", statement: "income" },
  "CurrentIncomeTaxExpenseBenefit": { field: "currentIncomeTax", statement: "income" },

  // --- Net Income ---
  "NetIncomeLoss": { field: "netIncome", statement: "income" },
  "NetIncomeLossAttributableToNoncontrollingInterest": { field: "netIncomeNonControlling", statement: "income" },
  "ProfitLoss": { field: "consolidatedNetIncome", statement: "income" },
  "IncomeLossFromContinuingOperations": { field: "incomeFromContinuingOperations", statement: "income" },
  "IncomeLossFromDiscontinuedOperationsNetOfTax": { field: "incomeFromDiscontinuedOperations", statement: "income" },

  // --- Comprehensive Income ---
  "ComprehensiveIncomeNetOfTax": { field: "comprehensiveIncome", statement: "income" },

  // --- EPS ---
  "EarningsPerShareBasic": { field: "eps", statement: "income" },
  "EarningsPerShareDiluted": { field: "epsDiluted", statement: "income" },

  // --- Shares Outstanding ---
  "WeightedAverageNumberOfSharesOutstandingBasic": { field: "weightedAverageSharesOutstanding", statement: "income" },
  "WeightedAverageNumberOfDilutedSharesOutstanding": { field: "weightedAverageSharesOutstandingDiluted", statement: "income" },

  // ═══════════════════════════════════════════════════════════════════════════
  // BALANCE SHEET
  // ═══════════════════════════════════════════════════════════════════════════

  // --- Current Assets ---
  "CashAndCashEquivalentsAtCarryingValue": { field: "cashAndCashEquivalents", statement: "balance" },
  "Cash": { field: "cashAndCashEquivalents", statement: "balance" },
  "ShortTermInvestments": { field: "shortTermInvestments", statement: "balance" },
  "MarketableSecuritiesCurrent": { field: "shortTermInvestments", statement: "balance" },
  "CashCashEquivalentsAndShortTermInvestments": { field: "cashAndShortTermInvestments", statement: "balance" },
  "AccountsReceivableNetCurrent": { field: "netReceivables", statement: "balance" },
  "AccountsReceivableNet": { field: "netReceivables", statement: "balance" },
  "ReceivablesNetCurrent": { field: "netReceivables", statement: "balance" },
  "InventoryNet": { field: "inventory", statement: "balance" },
  "InventoryFinishedGoods": { field: "inventoryFinishedGoods", statement: "balance" },
  "InventoryRawMaterials": { field: "inventoryRawMaterials", statement: "balance" },
  "PrepaidExpenseAndOtherAssetsCurrent": { field: "prepaidExpenses", statement: "balance" },
  "OtherAssetsCurrent": { field: "otherCurrentAssets", statement: "balance" },
  "AssetsCurrent": { field: "totalCurrentAssets", statement: "balance" },

  // --- Non-Current Assets ---
  "PropertyPlantAndEquipmentNet": { field: "propertyPlantEquipmentNet", statement: "balance" },
  "PropertyPlantAndEquipmentGross": { field: "propertyPlantEquipmentGross", statement: "balance" },
  "AccumulatedDepreciationDepletionAndAmortizationPropertyPlantAndEquipment": { field: "accumulatedDepreciation", statement: "balance" },
  "Goodwill": { field: "goodwill", statement: "balance" },
  "IntangibleAssetsNetExcludingGoodwill": { field: "intangibleAssets", statement: "balance" },
  "GoodwillAndIntangibleAssetsNet": { field: "goodwillAndIntangibleAssets", statement: "balance" },
  "LongTermInvestments": { field: "longTermInvestments", statement: "balance" },
  "MarketableSecuritiesNoncurrent": { field: "longTermInvestments", statement: "balance" },
  "OtherAssetsNoncurrent": { field: "otherNonCurrentAssets", statement: "balance" },
  "AssetsNoncurrent": { field: "totalNonCurrentAssets", statement: "balance" },
  "Assets": { field: "totalAssets", statement: "balance" },

  // --- Current Liabilities ---
  "AccountsPayableCurrent": { field: "accountPayables", statement: "balance" },
  "AccountsPayableAndAccruedLiabilitiesCurrent": { field: "accountPayables", statement: "balance" },
  "ShortTermBorrowings": { field: "shortTermDebt", statement: "balance" },
  "DebtCurrent": { field: "shortTermDebt", statement: "balance" },
  "CommercialPaper": { field: "commercialPaper", statement: "balance" },
  "AccruedLiabilitiesCurrent": { field: "accruedLiabilities", statement: "balance" },
  "DeferredRevenueCurrent": { field: "deferredRevenue", statement: "balance" },
  "ContractWithCustomerLiabilityCurrent": { field: "deferredRevenue", statement: "balance" },
  "TaxesPayableCurrent": { field: "taxPayables", statement: "balance" },
  "OtherLiabilitiesCurrent": { field: "otherCurrentLiabilities", statement: "balance" },
  "LiabilitiesCurrent": { field: "totalCurrentLiabilities", statement: "balance" },

  // --- Non-Current Liabilities ---
  "LongTermDebtNoncurrent": { field: "longTermDebt", statement: "balance" },
  "LongTermDebt": { field: "longTermDebt", statement: "balance" },
  "LongTermLineOfCredit": { field: "longTermDebt", statement: "balance" },
  "DeferredRevenueNoncurrent": { field: "deferredRevenueNonCurrent", statement: "balance" },
  "ContractWithCustomerLiabilityNoncurrent": { field: "deferredRevenueNonCurrent", statement: "balance" },
  "DeferredIncomeTaxLiabilitiesNet": { field: "deferredTaxLiabilitiesNonCurrent", statement: "balance" },
  "OtherLiabilitiesNoncurrent": { field: "otherNonCurrentLiabilities", statement: "balance" },
  "LiabilitiesNoncurrent": { field: "totalNonCurrentLiabilities", statement: "balance" },
  "Liabilities": { field: "totalLiabilities", statement: "balance" },

  // --- Stockholders' Equity ---
  "CommonStockValue": { field: "commonStock", statement: "balance" },
  "CommonStockSharesOutstanding": { field: "commonStockSharesOutstanding", statement: "balance" },
  "CommonStockSharesAuthorized": { field: "commonStockSharesAuthorized", statement: "balance" },
  "PreferredStockValue": { field: "preferredStock", statement: "balance" },
  "AdditionalPaidInCapital": { field: "additionalPaidInCapital", statement: "balance" },
  "AdditionalPaidInCapitalCommonStock": { field: "additionalPaidInCapital", statement: "balance" },
  "RetainedEarningsAccumulatedDeficit": { field: "retainedEarnings", statement: "balance" },
  "AccumulatedOtherComprehensiveIncomeLossNetOfTax": { field: "accumulatedOtherComprehensiveIncome", statement: "balance" },
  "TreasuryStockValue": { field: "treasuryStock", statement: "balance" },
  "StockholdersEquity": { field: "totalStockholdersEquity", statement: "balance" },
  "MinorityInterest": { field: "minorityInterest", statement: "balance" },
  "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest": { field: "totalEquity", statement: "balance" },
  "LiabilitiesAndStockholdersEquity": { field: "totalLiabilitiesAndStockholdersEquity", statement: "balance" },

  // ═══════════════════════════════════════════════════════════════════════════
  // CASH FLOW STATEMENT
  // ═══════════════════════════════════════════════════════════════════════════

  // --- Operating Activities ---
  "NetCashProvidedByUsedInOperatingActivities": { field: "operatingCashFlow", statement: "cashflow" },
  "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations": { field: "operatingCashFlow", statement: "cashflow" },
  "DepreciationDepletionAndAmortization": { field: "depreciationAndAmortization", statement: "cashflow" },
  "DeferredIncomeTaxExpenseBenefit": { field: "deferredIncomeTax", statement: "cashflow" },
  "ShareBasedCompensation": { field: "stockBasedCompensation", statement: "cashflow" },
  "AllocatedShareBasedCompensationExpense": { field: "stockBasedCompensation", statement: "cashflow" },
  "OtherNoncashIncomeExpense": { field: "otherNonCashItems", statement: "cashflow" },
  "GainLossOnSaleOfPropertyPlantEquipment": { field: "gainLossOnSaleOfAssets", statement: "cashflow" },
  "GainLossOnInvestments": { field: "gainLossOnInvestments", statement: "cashflow" },
  "IncreaseDecreaseInAccountsReceivable": { field: "changeInAccountReceivables", statement: "cashflow" },
  "IncreaseDecreaseInInventories": { field: "changeInInventory", statement: "cashflow" },
  "IncreaseDecreaseInAccountsPayable": { field: "changeInAccountPayables", statement: "cashflow" },
  "IncreaseDecreaseInOtherOperatingLiabilities": { field: "changeInOtherOperatingLiabilities", statement: "cashflow" },
  "IncreaseDecreaseInOtherOperatingAssets": { field: "changeInOtherOperatingAssets", statement: "cashflow" },
  "IncreaseDecreaseInOperatingCapital": { field: "changeInWorkingCapital", statement: "cashflow" },
  "IncreaseDecreaseInAccruedLiabilities": { field: "changeInAccruedLiabilities", statement: "cashflow" },
  "IncreaseDecreaseInDeferredRevenue": { field: "changeInDeferredRevenue", statement: "cashflow" },
  "IncreaseDecreaseInPrepaidDeferredExpenseAndOtherAssets": { field: "changeInPrepaidExpenses", statement: "cashflow" },

  // --- Investing Activities ---
  "NetCashProvidedByUsedInInvestingActivities": { field: "investingCashFlow", statement: "cashflow" },
  "NetCashProvidedByUsedInInvestingActivitiesContinuingOperations": { field: "investingCashFlow", statement: "cashflow" },
  "PaymentsToAcquirePropertyPlantAndEquipment": { field: "capitalExpenditure", statement: "cashflow" },
  "PaymentsToAcquireBusinessesNetOfCashAcquired": { field: "acquisitionsNet", statement: "cashflow" },
  "PaymentsToAcquireInvestments": { field: "purchasesOfInvestments", statement: "cashflow" },
  "PaymentsToAcquireShortTermInvestments": { field: "purchasesOfInvestments", statement: "cashflow" },
  "ProceedsFromSaleAndMaturityOfMarketableSecurities": { field: "salesMaturitiesOfInvestments", statement: "cashflow" },
  "ProceedsFromSaleOfPropertyPlantAndEquipment": { field: "proceedsFromSaleOfAssets", statement: "cashflow" },
  "ProceedsFromMaturitiesPrepaymentsAndCallsOfAvailableForSaleSecurities": { field: "salesMaturitiesOfInvestments", statement: "cashflow" },
  "PaymentsToAcquireOtherInvestments": { field: "otherInvestingActivities", statement: "cashflow" },

  // --- Financing Activities ---
  "NetCashProvidedByUsedInFinancingActivities": { field: "financingCashFlow", statement: "cashflow" },
  "NetCashProvidedByUsedInFinancingActivitiesContinuingOperations": { field: "financingCashFlow", statement: "cashflow" },
  "ProceedsFromIssuanceOfLongTermDebt": { field: "debtIssuance", statement: "cashflow" },
  "ProceedsFromIssuanceOfCommonStock": { field: "commonStockIssued", statement: "cashflow" },
  "RepaymentsOfLongTermDebt": { field: "debtRepayment", statement: "cashflow" },
  "RepaymentsOfShortTermDebt": { field: "shortTermDebtRepayment", statement: "cashflow" },
  "PaymentsOfDividends": { field: "dividendsPaid", statement: "cashflow" },
  "PaymentsOfDividendsCommonStock": { field: "commonStockDividendsPaid", statement: "cashflow" },
  "PaymentsForRepurchaseOfCommonStock": { field: "commonStockRepurchased", statement: "cashflow" },
  "ProceedsFromStockOptionExercises": { field: "proceedsFromStockOptionExercises", statement: "cashflow" },
  "PaymentsRelatedToTaxWithholdingForShareBasedCompensation": { field: "taxWithholdingForShareBasedCompensation", statement: "cashflow" },
  "ProceedsFromRepaymentsOfShortTermDebt": { field: "netShortTermDebtActivity", statement: "cashflow" },

  // --- Net Change in Cash ---
  "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsPeriodIncreaseDecreaseIncludingExchangeRateEffect": { field: "netChangeInCash", statement: "cashflow" },
  "CashAndCashEquivalentsPeriodIncreaseDecrease": { field: "netChangeInCash", statement: "cashflow" },
  "EffectOfExchangeRateOnCashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents": { field: "effectOfExchangeRateChanges", statement: "cashflow" },
  "EffectOfExchangeRateOnCashAndCashEquivalents": { field: "effectOfExchangeRateChanges", statement: "cashflow" },

  // --- Beginning / Ending Cash ---
  "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsIncludingDisposalGroupAndDiscontinuedOperations": { field: "endingCashBalance", statement: "cashflow" },
};
