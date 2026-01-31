import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";

const BASE_URL = "https://api.financedataapi.com/v1";

export default function DocsPage() {
  return (
    <article>
      {/* Page title */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          API Documentation
        </h1>
        <p className="text-lg text-muted-foreground">
          Complete reference for the Finance Data API. Access financial
          statements, ratios, SEC filings, and more.
        </p>
      </div>

      <Separator className="my-8" />

      {/* Table of Contents */}
      <nav className="rounded-lg border bg-muted/40 p-6">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Table of Contents
        </h2>
        <ol className="list-inside list-decimal space-y-1.5 text-sm">
          <li>
            <a href="#introduction" className="text-primary hover:underline">
              Introduction
            </a>
          </li>
          <li>
            <a href="#authentication" className="text-primary hover:underline">
              Authentication
            </a>
          </li>
          <li>
            <a href="#rate-limiting" className="text-primary hover:underline">
              Rate Limiting
            </a>
          </li>
          <li>
            <a href="#response-format" className="text-primary hover:underline">
              Response Format
            </a>
          </li>
          <li>
            <a href="#endpoints" className="text-primary hover:underline">
              Endpoints Reference
            </a>
            <ol className="ml-5 mt-1.5 list-inside list-disc space-y-1 text-muted-foreground">
              <li>
                <a href="#company-info" className="hover:text-foreground">
                  Company Info
                </a>
              </li>
              <li>
                <a href="#financial-statements" className="hover:text-foreground">
                  Financial Statements
                </a>
              </li>
              <li>
                <a href="#as-reported" className="hover:text-foreground">
                  As-Reported Statements
                </a>
              </li>
              <li>
                <a href="#ratios-metrics" className="hover:text-foreground">
                  Ratios &amp; Metrics
                </a>
              </li>
              <li>
                <a href="#valuation" className="hover:text-foreground">
                  Valuation
                </a>
              </li>
              <li>
                <a href="#growth" className="hover:text-foreground">
                  Growth Analytics
                </a>
              </li>
              <li>
                <a href="#filings" className="hover:text-foreground">
                  Filings &amp; Ownership
                </a>
              </li>
              <li>
                <a href="#screener" className="hover:text-foreground">
                  Stock Screener
                </a>
              </li>
            </ol>
          </li>
        </ol>
      </nav>

      {/* ------------------------------------------------------------------ */}
      {/* 1. Introduction                                                     */}
      {/* ------------------------------------------------------------------ */}
      <section id="introduction" className="mt-16 scroll-mt-20">
        <h2 className="text-2xl font-bold tracking-tight">Introduction</h2>
        <p className="mt-4 leading-7 text-muted-foreground">
          The Finance Data API provides programmatic access to comprehensive
          financial data for publicly traded companies. Retrieve company
          profiles, income statements, balance sheets, cash flow statements,
          financial ratios, SEC filings, insider trading data, and more.
        </p>
        <p className="mt-3 leading-7 text-muted-foreground">
          All API requests are made to the following base URL:
        </p>
        <div className="mt-4 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
          {BASE_URL}
        </div>
        <p className="mt-4 leading-7 text-muted-foreground">
          All responses are returned as JSON by default. You can also request
          CSV output by adding{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm">
            datatype=csv
          </code>{" "}
          as a query parameter.
        </p>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* 2. Authentication                                                   */}
      {/* ------------------------------------------------------------------ */}
      <section id="authentication" className="mt-16 scroll-mt-20">
        <h2 className="text-2xl font-bold tracking-tight">Authentication</h2>
        <p className="mt-4 leading-7 text-muted-foreground">
          All data endpoints require an API key. Pass your key in the{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm">
            X-API-Key
          </code>{" "}
          request header. You can create and manage API keys from your{" "}
          <Link href="/dashboard" className="text-primary hover:underline">
            dashboard
          </Link>
          .
        </p>

        <h3 className="mt-8 text-lg font-semibold">Example Request</h3>
        <div className="mt-3 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
          <pre>{`curl -X GET "${BASE_URL}/profile/AAPL" \\
  -H "X-API-Key: your_api_key_here"`}</pre>
        </div>

        <h3 className="mt-8 text-lg font-semibold">
          Authentication Errors
        </h3>
        <p className="mt-3 leading-7 text-muted-foreground">
          If the API key is missing or invalid, the API returns a{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm">
            401 Unauthorized
          </code>{" "}
          response:
        </p>
        <div className="mt-3 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
          <pre>{`{
  "success": false,
  "error": "Invalid or missing API key"
}`}</pre>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* 3. Rate Limiting                                                    */}
      {/* ------------------------------------------------------------------ */}
      <section id="rate-limiting" className="mt-16 scroll-mt-20">
        <h2 className="text-2xl font-bold tracking-tight">Rate Limiting</h2>
        <p className="mt-4 leading-7 text-muted-foreground">
          API requests are rate-limited based on your subscription plan. The
          following table shows the limits for each plan:
        </p>

        <div className="mt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead>Requests / Second</TableHead>
                <TableHead>Requests / Day</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Free</TableCell>
                <TableCell>2</TableCell>
                <TableCell>100</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Starter</TableCell>
                <TableCell>5</TableCell>
                <TableCell>1,000</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Pro</TableCell>
                <TableCell>10</TableCell>
                <TableCell>10,000</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Enterprise</TableCell>
                <TableCell>30</TableCell>
                <TableCell>Unlimited</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        <h3 className="mt-8 text-lg font-semibold">Rate Limit Headers</h3>
        <p className="mt-3 leading-7 text-muted-foreground">
          Every API response includes headers indicating your current rate
          limit status:
        </p>
        <div className="mt-4 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
          <pre>{`X-RateLimit-Limit: 100
X-RateLimit-Remaining: 97`}</pre>
        </div>
        <p className="mt-4 leading-7 text-muted-foreground">
          When you exceed the rate limit, the API returns a{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm">
            429 Too Many Requests
          </code>{" "}
          response.
        </p>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* 4. Response Format                                                  */}
      {/* ------------------------------------------------------------------ */}
      <section id="response-format" className="mt-16 scroll-mt-20">
        <h2 className="text-2xl font-bold tracking-tight">Response Format</h2>

        <h3 className="mt-6 text-lg font-semibold">Success Response</h3>
        <p className="mt-3 leading-7 text-muted-foreground">
          All successful responses follow a consistent structure:
        </p>
        <div className="mt-3 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
          <pre>{`{
  "success": true,
  "data": [ ... ],
  "meta": {
    "ticker": "AAPL",
    "period": "annual",
    "count": 5
  }
}`}</pre>
        </div>

        <h3 className="mt-8 text-lg font-semibold">Error Response</h3>
        <p className="mt-3 leading-7 text-muted-foreground">
          When an error occurs, the API returns the following format:
        </p>
        <div className="mt-3 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
          <pre>{`{
  "success": false,
  "error": "Company not found for ticker: INVALID"
}`}</pre>
        </div>

        <h3 className="mt-8 text-lg font-semibold">CSV Output</h3>
        <p className="mt-3 leading-7 text-muted-foreground">
          Add{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm">
            datatype=csv
          </code>{" "}
          to any request to receive the response as comma-separated values
          instead of JSON:
        </p>
        <div className="mt-3 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
          <pre>{`curl "${BASE_URL}/income-statement/AAPL?period=annual&limit=5&datatype=csv" \\
  -H "X-API-Key: your_api_key_here"`}</pre>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* 5. Endpoints Reference                                              */}
      {/* ------------------------------------------------------------------ */}
      <section id="endpoints" className="mt-16 scroll-mt-20">
        <h2 className="text-2xl font-bold tracking-tight">
          Endpoints Reference
        </h2>
        <p className="mt-4 leading-7 text-muted-foreground">
          All data endpoints are under{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm">
            /v1
          </code>{" "}
          and require an API key via the{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm">
            X-API-Key
          </code>{" "}
          header.
        </p>

        {/* ---- Company Info ---- */}
        <div id="company-info" className="mt-12 scroll-mt-20">
          <h3 className="text-xl font-semibold">Company Info</h3>
          <Separator className="my-4" />

          {/* Profile */}
          <EndpointBlock
            method="GET"
            path="/v1/profile/:ticker"
            description="Returns a detailed company profile including market cap, sector, industry, description, CEO, and more."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol (e.g. AAPL)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "symbol": "AAPL",
      "companyName": "Apple Inc.",
      "currency": "USD",
      "exchange": "NASDAQ",
      "industry": "Consumer Electronics",
      "sector": "Technology",
      "marketCap": 3200000000000,
      "price": 198.11,
      "ceo": "Tim Cook",
      "description": "Apple Inc. designs, manufactures, and markets smartphones...",
      "fullTimeEmployees": 164000,
      "ipoDate": "1980-12-12"
    }
  ]
}`}
          />

          {/* Search */}
          <EndpointBlock
            method="GET"
            path="/v1/search?query=...&limit=10"
            description="Search for companies by name or ticker symbol."
            params={[
              {
                name: "query",
                location: "query",
                required: true,
                description: "Search term (company name or ticker)",
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Max results to return (default: 10)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "symbol": "AAPL",
      "name": "Apple Inc.",
      "currency": "USD",
      "exchangeShortName": "NASDAQ"
    },
    {
      "symbol": "APLE",
      "name": "Apple Hospitality REIT Inc.",
      "currency": "USD",
      "exchangeShortName": "NYSE"
    }
  ]
}`}
          />
        </div>

        {/* ---- Financial Statements ---- */}
        <div id="financial-statements" className="mt-12 scroll-mt-20">
          <h3 className="text-xl font-semibold">Financial Statements</h3>
          <Separator className="my-4" />

          <EndpointBlock
            method="GET"
            path="/v1/income-statement/:ticker"
            description="Returns income statement data including revenue, gross profit, operating income, net income, and EPS."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "period": "FY",
      "revenue": 391035000000,
      "grossProfit": 180683000000,
      "operatingIncome": 123216000000,
      "netIncome": 93736000000,
      "eps": 6.11,
      "epsdiluted": 6.08
    }
  ],
  "meta": { "ticker": "AAPL", "period": "annual", "count": 1 }
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/balance-sheet-statement/:ticker"
            description="Returns balance sheet data including total assets, liabilities, equity, cash, and debt."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "totalAssets": 364980000000,
      "totalLiabilities": 308030000000,
      "totalStockholdersEquity": 56950000000,
      "cashAndCashEquivalents": 29943000000,
      "totalDebt": 106629000000
    }
  ],
  "meta": { "ticker": "AAPL", "period": "annual", "count": 1 }
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/cash-flow-statement/:ticker"
            description="Returns cash flow statement data including operating, investing, and financing cash flows."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "operatingCashFlow": 118254000000,
      "capitalExpenditure": -9959000000,
      "freeCashFlow": 108295000000,
      "dividendsPaid": -15234000000
    }
  ],
  "meta": { "ticker": "AAPL", "period": "annual", "count": 1 }
}`}
          />
        </div>

        {/* ---- As-Reported Statements ---- */}
        <div id="as-reported" className="mt-12 scroll-mt-20">
          <h3 className="text-xl font-semibold">As-Reported Statements</h3>
          <Separator className="my-4" />
          <p className="mb-6 leading-7 text-muted-foreground">
            As-reported statements return financial data exactly as filed with
            the SEC, before any standardization. These endpoints share the same
            query parameters as the standardized statements above.
          </p>

          <EndpointBlock
            method="GET"
            path="/v1/income-statement-as-reported/:ticker"
            description="Income statement data as originally reported in SEC filings."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "period": "FY",
      "netSales": 391035000000,
      "costOfSales": 210352000000,
      "grossMargin": 180683000000,
      "operatingIncome": 123216000000
    }
  ]
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/balance-sheet-statement-as-reported/:ticker"
            description="Balance sheet data as originally reported in SEC filings."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "cashAndCashEquivalents": 29943000000,
      "marketableSecurities": 67150000000,
      "totalAssets": 364980000000
    }
  ]
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/cash-flow-statement-as-reported/:ticker"
            description="Cash flow statement data as originally reported in SEC filings."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "cashGeneratedByOperatingActivities": 118254000000,
      "paymentsForAcquisitionOfPropertyPlantAndEquipment": -9959000000
    }
  ]
}`}
          />
        </div>

        {/* ---- Ratios & Metrics ---- */}
        <div id="ratios-metrics" className="mt-12 scroll-mt-20">
          <h3 className="text-xl font-semibold">Ratios &amp; Metrics</h3>
          <Separator className="my-4" />

          <EndpointBlock
            method="GET"
            path="/v1/ratios/:ticker"
            description="Financial ratios including profitability, liquidity, leverage, and efficiency ratios."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "grossProfitMargin": 0.4623,
      "operatingProfitMargin": 0.3152,
      "netProfitMargin": 0.2397,
      "returnOnEquity": 1.6462,
      "currentRatio": 0.8673,
      "debtEquityRatio": 1.872,
      "priceEarningsRatio": 32.51
    }
  ],
  "meta": { "ticker": "AAPL", "period": "annual", "count": 1 }
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/ratios-ttm/:ticker"
            description="Trailing twelve months (TTM) financial ratios."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "symbol": "AAPL",
      "grossProfitMarginTTM": 0.4623,
      "netProfitMarginTTM": 0.2397,
      "returnOnEquityTTM": 1.6462,
      "priceEarningsRatioTTM": 32.51,
      "dividendYieldTTM": 0.0048
    }
  ]
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/key-metrics/:ticker"
            description="Key financial metrics including revenue per share, book value, and market cap."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "revenuePerShare": 25.49,
      "netIncomePerShare": 6.11,
      "bookValuePerShare": 3.71,
      "marketCap": 3200000000000,
      "enterpriseValue": 3280000000000,
      "peRatio": 32.51,
      "freeCashFlowPerShare": 7.06
    }
  ],
  "meta": { "ticker": "AAPL", "period": "annual", "count": 1 }
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/key-metrics-ttm/:ticker"
            description="Trailing twelve months (TTM) key financial metrics."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "symbol": "AAPL",
      "revenuePerShareTTM": 25.49,
      "netIncomePerShareTTM": 6.11,
      "marketCapTTM": 3200000000000,
      "peRatioTTM": 32.51,
      "freeCashFlowPerShareTTM": 7.06
    }
  ]
}`}
          />
        </div>

        {/* ---- Valuation ---- */}
        <div id="valuation" className="mt-12 scroll-mt-20">
          <h3 className="text-xl font-semibold">Valuation</h3>
          <Separator className="my-4" />

          <EndpointBlock
            method="GET"
            path="/v1/enterprise-values/:ticker"
            description="Enterprise value components including market cap, debt, and cash."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "marketCapitalization": 3200000000000,
      "enterpriseValue": 3280000000000,
      "numberOfShares": 15340000000,
      "stockPrice": 198.11
    }
  ],
  "meta": { "ticker": "AAPL", "period": "annual", "count": 1 }
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/discounted-cash-flow/:ticker"
            description="Discounted cash flow (DCF) intrinsic value analysis."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "symbol": "AAPL",
      "date": "2024-09-28",
      "dcf": 183.46,
      "stockPrice": 198.11
    }
  ]
}`}
          />
        </div>

        {/* ---- Growth ---- */}
        <div id="growth" className="mt-12 scroll-mt-20">
          <h3 className="text-xl font-semibold">Growth Analytics</h3>
          <Separator className="my-4" />

          <EndpointBlock
            method="GET"
            path="/v1/income-statement-growth/:ticker"
            description="Year-over-year growth rates for income statement line items."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "growthRevenue": 0.0209,
      "growthGrossProfit": 0.0558,
      "growthNetIncome": 0.0787,
      "growthEPS": 0.0994
    }
  ],
  "meta": { "ticker": "AAPL", "period": "annual", "count": 1 }
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/balance-sheet-statement-growth/:ticker"
            description="Year-over-year growth rates for balance sheet line items."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "growthTotalAssets": 0.0041,
      "growthTotalLiabilities": -0.0272,
      "growthTotalStockholdersEquity": 0.1421
    }
  ]
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/cash-flow-statement-growth/:ticker"
            description="Year-over-year growth rates for cash flow statement line items."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "growthOperatingCashFlow": 0.0739,
      "growthFreeCashFlow": 0.0803,
      "growthCapitalExpenditure": -0.0215
    }
  ]
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/financial-growth/:ticker"
            description="Combined financial growth metrics across all statements."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "period",
                location: "query",
                required: false,
                description: '"annual" or "quarter" (default: annual)',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of periods to return (default: 5)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "date": "2024-09-28",
      "symbol": "AAPL",
      "revenueGrowth": 0.0209,
      "netIncomeGrowth": 0.0787,
      "epsgrowth": 0.0994,
      "freeCashFlowGrowth": 0.0803,
      "bookValueperShareGrowth": 0.1563,
      "debtGrowth": -0.0384
    }
  ],
  "meta": { "ticker": "AAPL", "period": "annual", "count": 1 }
}`}
          />
        </div>

        {/* ---- Filings & Ownership ---- */}
        <div id="filings" className="mt-12 scroll-mt-20">
          <h3 className="text-xl font-semibold">
            Filings &amp; Ownership
          </h3>
          <Separator className="my-4" />

          <EndpointBlock
            method="GET"
            path="/v1/sec-filings/:ticker"
            description="SEC EDGAR filings including 10-K, 10-Q, 8-K, and other filing types."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "type",
                location: "query",
                required: false,
                description: 'Filing type filter (e.g. "10-K", "10-Q", "8-K")',
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of filings to return (default: 40)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "symbol": "AAPL",
      "type": "10-K",
      "fillingDate": "2024-11-01",
      "acceptedDate": "2024-11-01 06:01:14",
      "cik": "0000320193",
      "link": "https://www.sec.gov/Archives/edgar/data/320193/...",
      "finalLink": "https://www.sec.gov/Archives/edgar/data/320193/..."
    }
  ]
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/insider-trading/:ticker"
            description="Insider trading transactions including buys, sells, and option exercises."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of transactions to return (default: 40)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "symbol": "AAPL",
      "transactionDate": "2024-10-01",
      "reportingName": "Tim Cook",
      "transactionType": "S-Sale",
      "securitiesOwned": 3280557,
      "securitiesTransacted": 223986,
      "price": 226.21
    }
  ]
}`}
          />

          <EndpointBlock
            method="GET"
            path="/v1/institutional-holder/:ticker"
            description="Institutional holders and their positions."
            params={[
              {
                name: "ticker",
                location: "path",
                required: true,
                description: "Stock ticker symbol",
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Number of holders to return (default: 40)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "holder": "Vanguard Group Inc.",
      "shares": 1302000000,
      "dateReported": "2024-09-30",
      "change": 12500000,
      "weightPercent": 3.42
    }
  ]
}`}
          />
        </div>

        {/* ---- Stock Screener ---- */}
        <div id="screener" className="mt-12 scroll-mt-20">
          <h3 className="text-xl font-semibold">Stock Screener</h3>
          <Separator className="my-4" />

          <EndpointBlock
            method="GET"
            path="/v1/stock-screener"
            description="Screen stocks by market cap, sector, industry, beta, price, volume, and more. Combine multiple filters to narrow results."
            params={[
              {
                name: "marketCapMin",
                location: "query",
                required: false,
                description: "Minimum market cap (e.g. 1000000000)",
              },
              {
                name: "marketCapMax",
                location: "query",
                required: false,
                description: "Maximum market cap",
              },
              {
                name: "sector",
                location: "query",
                required: false,
                description: 'Sector filter (e.g. "Technology")',
              },
              {
                name: "industry",
                location: "query",
                required: false,
                description: 'Industry filter (e.g. "Consumer Electronics")',
              },
              {
                name: "betaMin",
                location: "query",
                required: false,
                description: "Minimum beta value",
              },
              {
                name: "betaMax",
                location: "query",
                required: false,
                description: "Maximum beta value",
              },
              {
                name: "priceMin",
                location: "query",
                required: false,
                description: "Minimum stock price",
              },
              {
                name: "priceMax",
                location: "query",
                required: false,
                description: "Maximum stock price",
              },
              {
                name: "volumeMin",
                location: "query",
                required: false,
                description: "Minimum average volume",
              },
              {
                name: "limit",
                location: "query",
                required: false,
                description: "Max results to return (default: 50)",
              },
            ]}
            example={`{
  "success": true,
  "data": [
    {
      "symbol": "AAPL",
      "companyName": "Apple Inc.",
      "marketCap": 3200000000000,
      "sector": "Technology",
      "industry": "Consumer Electronics",
      "price": 198.11,
      "beta": 1.24,
      "volume": 54230000
    },
    {
      "symbol": "MSFT",
      "companyName": "Microsoft Corporation",
      "marketCap": 3100000000000,
      "sector": "Technology",
      "industry": "Software - Infrastructure",
      "price": 420.55,
      "beta": 0.89,
      "volume": 22100000
    }
  ]
}`}
          />

          <h4 className="mt-6 text-sm font-semibold">Example Request</h4>
          <div className="mt-2 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
            <pre>{`curl "${BASE_URL}/stock-screener?sector=Technology&marketCapMin=1000000000&limit=10" \\
  -H "X-API-Key: your_api_key_here"`}</pre>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Bottom CTA                                                          */}
      {/* ------------------------------------------------------------------ */}
      <Separator className="my-16" />

      <div className="text-center">
        <h2 className="text-xl font-bold">Ready to get started?</h2>
        <p className="mt-2 text-muted-foreground">
          Create a free account and get your API key in seconds.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/register"
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Create Free Account
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center justify-center rounded-md border bg-background px-6 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/* Helper Components                                                          */
/* -------------------------------------------------------------------------- */

function EndpointBlock({
  method,
  path,
  description,
  params,
  example,
}: {
  method: string;
  path: string;
  description: string;
  params: {
    name: string;
    location: string;
    required: boolean;
    description: string;
  }[];
  example: string;
}) {
  return (
    <div className="mt-8 rounded-lg border p-6">
      {/* Method + Path */}
      <div className="flex items-center gap-3">
        <Badge
          variant="secondary"
          className="font-mono text-xs font-semibold uppercase"
        >
          {method}
        </Badge>
        <code className="font-mono text-sm">{path}</code>
      </div>

      {/* Description */}
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {description}
      </p>

      {/* Parameters Table */}
      {params.length > 0 && (
        <div className="mt-5">
          <h4 className="mb-2 text-sm font-semibold">Parameters</h4>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[140px]">Name</TableHead>
                <TableHead className="w-[80px]">In</TableHead>
                <TableHead className="w-[80px]">Required</TableHead>
                <TableHead>Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {params.map((param) => (
                <TableRow key={param.name}>
                  <TableCell>
                    <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
                      {param.name}
                    </code>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {param.location}
                  </TableCell>
                  <TableCell>
                    {param.required ? (
                      <Badge variant="default" className="text-[10px]">
                        Required
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Optional
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {param.description}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Example Response */}
      <div className="mt-5">
        <h4 className="mb-2 text-sm font-semibold">Example Response</h4>
        <div className="overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
          <pre>{example}</pre>
        </div>
      </div>
    </div>
  );
}
