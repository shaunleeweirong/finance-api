export interface CompanyIdentifier {
  cik: string; // Zero-padded to 10 chars
  ticker: string;
  name: string;
}

export class CikMapper {
  private byCik = new Map<string, CompanyIdentifier>();
  private byTicker = new Map<string, CompanyIdentifier>();

  constructor(
    tickersData: Record<
      string,
      { cik_str: number; ticker: string; title: string }
    >,
  ) {
    for (const entry of Object.values(tickersData)) {
      const company: CompanyIdentifier = {
        cik: String(entry.cik_str).padStart(10, "0"),
        ticker: entry.ticker.toUpperCase(),
        name: entry.title,
      };
      this.byCik.set(company.cik, company);
      this.byTicker.set(company.ticker, company);
    }
  }

  lookupByCik(cik: string): CompanyIdentifier | undefined {
    const padded = cik.padStart(10, "0");
    return this.byCik.get(padded);
  }

  lookupByTicker(ticker: string): CompanyIdentifier | undefined {
    return this.byTicker.get(ticker.toUpperCase());
  }

  searchByName(query: string): CompanyIdentifier[] {
    const lower = query.toLowerCase();
    const results: CompanyIdentifier[] = [];
    for (const company of this.byCik.values()) {
      if (company.name.toLowerCase().includes(lower)) {
        results.push(company);
      }
    }
    return results;
  }

  get size(): number {
    return this.byCik.size;
  }
}
