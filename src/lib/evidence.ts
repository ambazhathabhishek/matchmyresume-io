import type { SourceUnit } from "./analysis-schema.ts";

// Stable offsets into the original input: evidence is never an arbitrary model substring.
export function sourceUnits(text: string, prefix: "j" | "r"): SourceUnit[] {
  const units: SourceUnit[] = [];
  for (const line of text.matchAll(/[^\r\n]+/g)) {
    // Split only at sentence punctuation followed by whitespace, never inside .NET or versions.
    for (const sentence of line[0].matchAll(/[\s\S]+?(?:[.!?](?=\s+[\p{Lu}\p{N}]|\s*$)|$)/gu)) {
      const raw = sentence[0];
      const start = line.index! + sentence.index! + raw.length - raw.trimStart().length;
      const value = raw.trim();
      if (value)
        units.push({
          id: `${prefix}${units.length + 1}`,
          text: value,
          start,
          end: start + value.length,
        });
    }
  }
  return units;
}
export function contextFor(units: SourceUnit[], id: string) {
  const index = units.findIndex((unit) => unit.id === id);
  return index < 0
    ? ""
    : units
        .slice(Math.max(0, index - 2), index + 2)
        .map((unit) => unit.text)
        .join("\n");
}
export function containsTerm(source: string, term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}_+#&-])${escaped}(?![\\p{L}\\p{N}_+#&-])`, "iu").test(source);
}
// Conservative ambiguity flags supplement, rather than replace, contextual model review.
export function ambiguousEvidence(context: string, keyword: string) {
  const normalized = context.replace(/\bnot only\b/gi, "");
  if (
    /\b(no|not|never|without|lack\w*|limited|basic|exposure|familiar|learn\w*|aspir\w*|seeking|hoping|willing|interested|pursuing|studying|pending|planned)\b/i.test(
      normalized,
    )
  )
    return true;
  if (/^[CR]$/i.test(keyword)) {
    const technical =
      /\b(programm\w*|language|coding|software|statistics|statistical|analytics|data|develop\w*)\b/i;
    if (!technical.test(context) || !containsTerm(context, keyword)) return true;
  }
  return false;
}
