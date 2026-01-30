export interface ParsedFact {
  taxonomy: string;
  tag: string;
  value: number;
  unit: string;
  periodStart: string | null;
  periodEnd: string;
  fiscalYear: number;
  fiscalPeriod: string;
  formType: string;
  accessionNo: string;
  filedDate: string;
  frame: string | null;
}

export function parseCompanyFacts(json: any): ParsedFact[] {
  const facts: ParsedFact[] = [];
  const taxonomies = json.facts;

  for (const [taxonomy, tags] of Object.entries(taxonomies)) {
    for (const [tag, tagData] of Object.entries(tags as any)) {
      const units = (tagData as any).units;
      for (const [unit, entries] of Object.entries(units)) {
        for (const entry of entries as any[]) {
          facts.push({
            taxonomy,
            tag,
            value: entry.val,
            unit,
            periodStart: entry.start || null,
            periodEnd: entry.end,
            fiscalYear: entry.fy,
            fiscalPeriod: entry.fp,
            formType: entry.form,
            accessionNo: entry.accn,
            filedDate: entry.filed,
            frame: entry.frame || null,
          });
        }
      }
    }
  }

  return facts;
}
