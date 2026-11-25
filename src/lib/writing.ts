import type { Review, SourceUnit } from "./analysis-schema.ts";
import { containsTerm } from "./evidence.ts";
// Neutral connective wording only. New factual nouns, skills, titles and achievements
// must come from the cited source, even when a model reviewer mistakenly approves.
const NEUTRAL = new Set(
  `i my me we our the a an your you this that these those it its am is are was were be been have has had to of in on at and or with from by as for through into during while which who whose will would can could may might also both each about approximately up least no not never without limited basic familiar exposure experience background aligns align relevant relevance role opportunity focus needs team thank considering application`.split(
    /\s+/,
  ),
);
const EQUIVALENTS = [
  [
    "help",
    "helped",
    "helping",
    "assist",
    "assisted",
    "assisting",
    "support",
    "supported",
    "supporting",
    "contribute",
    "contributed",
    "contributing",
  ],
  ["use", "used", "using", "utilize", "utilized", "utilizing", "utilise", "utilised"],
  ["test", "tested", "testing"],
  ["perform", "performed", "performing", "conduct", "conducted", "conducting"],
  ["improve", "improved", "improving", "enhance", "enhanced", "enhancing"],
  [
    "create",
    "created",
    "creating",
    "build",
    "built",
    "building",
    "develop",
    "developed",
    "developing",
  ],
  ["analyse", "analysed", "analysing", "analyze", "analyzed", "analyzing", "analysis"],
];
const OWNERSHIP =
  /\b(led|lead|owned|own|spearheaded|drove|drive|managed|directed|architected|founded)\b/gi;
const QUALIFIERS =
  /\b(no|not|never|without|limited|basic|exposure|familiar|approximately|about|up to|at least|learn\w*|seeking|aspiring|willing|interested|pursuing|studying|pending|planned)\b/gi;
function numbers(text: string) {
  return [...text.matchAll(/\b\d[\d,.]*(?:\s*%|\+)?/g)].map((m) => m[0].replace(/\s/g, ""));
}
function tokens(text: string, pattern: RegExp) {
  return [...text.matchAll(pattern)].map((m) => m[0].toLowerCase());
}
export function writingRisk(suggested: string, source: string, _job: string) {
  const originalNumbers = numbers(source),
    proposedNumbers = numbers(suggested);
  if (
    proposedNumbers.some((number) => !originalNumbers.includes(number)) ||
    originalNumbers.some((number) => !proposedNumbers.includes(number))
  )
    return "New, removed or changed metrics";
  if (tokens(suggested, OWNERSHIP).some((verb) => !containsTerm(source, verb)))
    return "Stronger ownership";
  if (
    /\b(helped|assisted|supported|contributed)\b/i.test(source) &&
    !/\b(helped|assisted|supported|contributed)\b/i.test(suggested)
  )
    return "Changed support-level ownership";
  if (tokens(source, QUALIFIERS).some((word) => !containsTerm(suggested, word)))
    return "Changed qualification or negation";
  const words = suggested.match(/[\p{L}][\p{L}\p{N}+#.-]*/gu) ?? [];
  for (const word of words) {
    const normalized = word.replace(/[.-]+$/, "").toLowerCase();
    const equivalent = EQUIVALENTS.find((group) => group.includes(normalized));
    if (
      !NEUTRAL.has(normalized) &&
      !containsTerm(source, word.replace(/[.-]+$/, "")) &&
      !equivalent?.some((original) => containsTerm(source, original))
    )
      return "Unsupported factual wording";
  }
  return null;
}
export function approvedWriting(review: Review["bullets"], index: number) {
  const verdicts = review.filter((row) => row.index === index);
  return (
    verdicts.length === 1 &&
    verdicts.every(
      (row) =>
        row.supported &&
        row.preservesPolarity &&
        row.preservesOwnership &&
        row.preservesQualifications,
    )
  );
}
export function resolveSources(ids: string[], units: SourceUnit[]) {
  if (!ids.length || new Set(ids).size !== ids.length) return null;
  const selected = ids.map((id) => units.find((unit) => unit.id === id));
  return selected.every((unit) => unit !== undefined) ? (selected as SourceUnit[]) : null;
}
