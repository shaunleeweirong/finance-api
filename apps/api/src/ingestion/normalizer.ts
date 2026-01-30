import type { ParsedFact } from "./xbrl-parser.js";
import { TAG_MAP } from "./tag-map.js";

export interface StandardizedFinancial {
  periodEnd: string;
  fiscalYear: number;
  fiscalPeriod: string;
  formType: string;
  statementType: "income" | "balance" | "cashflow";
  data: Record<string, number>;
  filedDate: string;
}

/**
 * Converts an array of parsed XBRL facts into standardized financial objects,
 * grouped by (periodEnd, fiscalPeriod, statementType).
 *
 * Key behaviors:
 * - Only facts whose XBRL tag appears in TAG_MAP are included.
 * - First-match-wins: if multiple XBRL tags map to the same standardized field
 *   within a group, only the first encountered value is kept.
 * - The most recent filedDate within each group is surfaced.
 */
export function normalizeFacts(facts: ParsedFact[]): StandardizedFinancial[] {
  const groups = new Map<
    string,
    { meta: Omit<StandardizedFinancial, "data">; data: Record<string, number> }
  >();

  for (const fact of facts) {
    const mapping = TAG_MAP[fact.tag];
    if (!mapping) continue; // Skip unmapped tags

    const key = `${fact.periodEnd}|${fact.fiscalPeriod}|${mapping.statement}`;

    if (!groups.has(key)) {
      groups.set(key, {
        meta: {
          periodEnd: fact.periodEnd,
          fiscalYear: fact.fiscalYear,
          fiscalPeriod: fact.fiscalPeriod,
          formType: fact.formType,
          statementType: mapping.statement,
          filedDate: fact.filedDate,
        },
        data: {},
      });
    }

    const group = groups.get(key)!;

    // First fact for a field wins — do not overwrite
    if (!(mapping.field in group.data)) {
      group.data[mapping.field] = fact.value;
    }

    // Keep the most recent filedDate within the group
    if (fact.filedDate > group.meta.filedDate) {
      group.meta.filedDate = fact.filedDate;
    }
  }

  return Array.from(groups.values()).map(({ meta, data }) => ({
    ...meta,
    data,
  }));
}
