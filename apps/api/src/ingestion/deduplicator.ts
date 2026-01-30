import type { ParsedFact } from "./xbrl-parser.js";

export function deduplicateFacts(facts: ParsedFact[]): ParsedFact[] {
  const map = new Map<string, ParsedFact>();

  for (const fact of facts) {
    const key = `${fact.tag}|${fact.unit}|${fact.periodEnd}`;
    const existing = map.get(key);
    if (!existing || fact.filedDate >= existing.filedDate) {
      map.set(key, fact);
    }
  }

  return Array.from(map.values());
}
