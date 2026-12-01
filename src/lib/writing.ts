import type { Review, SourceUnit } from "./analysis-schema.ts";
import { containsTerm } from "./evidence.ts";
// Neutral connective wording only. New factual nouns, skills, titles and achievements
// must come from the cited source, even when a model reviewer mistakenly approves.
const NEUTRAL = new Set(
  `i my me we our the a an your you this that these those it its am is are was were be been have has had to of in on at and or with from by as for through into during while which who whose will would can could may might also both each about approximately up least no not never without limited basic familiar exposure experience background aligns align relevant relevance role opportunity focus needs team thank considering application`.split(
    /\s+/,
  ),
);
export const EQUIVALENTS = [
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
    "worked",
    "work",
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
  [
    "analyse",
    "analysed",
    "analysing",
    "analyze",
    "analyzed",
    "analyzing",
    "analysis",
    "examine",
    "examined",
    "examining",
    "evaluate",
    "evaluated",
  ],
  ["manage", "managed", "managing", "coordinate", "coordinated", "coordinating"],
  ["create", "created", "creating", "craft", "crafted"],
  ["identify", "identified", "identifying", "uncover", "uncovered", "find", "found"],
  ["insight", "insights", "finding", "findings"],
  ["build", "built", "develop", "developed", "create", "created", "craft", "crafted"],
];
const OWNERSHIP =
  /\b(led|lead|owned|own|spearheaded|drove|drive|managed|directed|architected|founded)\b/gi;
const QUALIFIERS =
  /\b(no|not|never|without|limited|basic|exposure|familiar|approximately|about|up to|at least|learn\w*|seeking|aspiring|willing|interested|pursuing|studying|pending|planned|senior|junior|intern|temporary|contract)\b/gi;
function numbers(text: string) {
  const digits = [...text.matchAll(/\b\d[\d,.]*(?:\s*%|\+)?/g)].map((m) => m[0].replace(/\s/g, ""));
  const words = (
    text.match(
      /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million)\b/gi,
    ) ?? []
  ).map((word) => `word:${word.toLowerCase()}`);
  const units = [
    ...text.matchAll(
      /\b(\d[\d,.]*)\s*(years?|months?|weeks?|days?|hours?|projects?|campaigns?|customers?|clients?|engineers?|employees?|people|users?)\b/gi,
    ),
  ].map((match) => `${match[1]}:${match[2].toLowerCase().replace(/s$/, "")}`);
  return [...digits, ...words, ...units];
}
function tokens(text: string, pattern: RegExp) {
  return [...text.matchAll(pattern)].map((m) => m[0].toLowerCase());
}
export function writingRisk(
  suggested: string,
  source: string,
  _job: string,
  options: { reviewed?: boolean; allowOmissions?: boolean } = {},
) {
  const originalNumbers = numbers(source),
    proposedNumbers = numbers(suggested);
  if (
    proposedNumbers.some((number) => !originalNumbers.includes(number)) ||
    (!options.allowOmissions && originalNumbers.some((number) => !proposedNumbers.includes(number)))
  )
    return "New, removed or changed metrics";
  if (
    tokens(suggested, OWNERSHIP).some(
      (verb) =>
        !containsTerm(source, verb) &&
        !EQUIVALENTS.find((group) => group.includes(verb))?.some((original) =>
          containsTerm(source, original),
        ),
    )
  )
    return "Stronger ownership";
  if (
    /\b(helped|assisted|supported|contributed)\b/i.test(source) &&
    !/\b(helped|assisted|supported|contributed)\b/i.test(suggested)
  )
    return "Changed support-level ownership";
  if (tokens(source, QUALIFIERS).some((word) => !containsTerm(suggested, word)))
    return "Changed qualification or negation";
  if (!options.allowOmissions) {
    const sourceNames =
      source.match(/\b(?:[A-Z][a-z]+(?:[A-Z][a-z]+)+|[A-Z]{2,}[A-Za-z0-9+#]*)\b/g) ?? [];
    if (sourceNames.some((name) => !containsTerm(suggested, name))) return "Removed named fact";
  }
  if (options.reviewed) {
    const motivation =
      suggested.match(/\b(passionate|excited|always wanted|dream|admire|inspired|lifelong)\b/gi) ??
      [];
    if (motivation.some((word) => !containsTerm(source, word)))
      return "Unsupported personal motivation";
    // Semantic review permits ordinary paraphrasing, never new named entities,
    // credentials, titles, skills, achievement claims or stronger responsibility.
    const protectedClaims =
      suggested.match(
        /\b(?:certif\w*|degree|bachelor\w*|master(?:s)?|phd|mba|senior|principal|chief|engineer|analyst|director|manager|independently|expert\w*|fluent|launched|awarded|won|patented|revenue|profit|efficiency|retention|increased|reduced|doubled|tripled|optimi[sz]ed|streamlined|boosted|achieved)\b/gi,
      ) ?? [];
    if (protectedClaims.some((word) => !containsTerm(source, word)))
      return "Unsupported qualification or achievement";
    const named =
      suggested.match(/\b(?:[A-Z][a-z]+(?:[A-Z][a-z]+)+|[A-Z]{2,}[A-Za-z0-9+#]*|[A-Z][a-z]+)\b/g) ??
      [];
    const sentenceStarts = new Set(
      (suggested.match(/(?:^|[.!?]\s+)[A-Z][a-z]+/g) ?? []).map((value) =>
        value.replace(/^[^A-Z]*/, ""),
      ),
    );
    for (const name of named) {
      if (containsTerm(source, name) || NEUTRAL.has(name.toLowerCase())) continue;
      const equivalent = EQUIVALENTS.find((group) => group.includes(name.toLowerCase()));
      if (equivalent?.some((word) => containsTerm(source, word))) continue;
      if (name === "CRM" && /\b(Salesforce|LeadSquared|HubSpot)\b/i.test(source)) continue;
      if (
        sentenceStarts.has(name) &&
        [
          "previously",
          "review",
          "overall",
          "although",
          "however",
          "therefore",
          "customer",
          "client",
          "stakeholder",
          "experience",
          "background",
          "transferable",
          "communication",
          "reporting",
          "coordination",
          "collaborated",
          "partnered",
          "liaised",
          "relevant",
          "demonstrates",
          "shows",
          "supports",
          "additionally",
          "delivered",
          "implemented",
          "organized",
          "maintained",
          "prepared",
          "designed",
          "demonstrated",
          "automated",
          "segmented",
        ].includes(name.toLowerCase())
      )
        continue;
      return "Unsupported named entity";
    }
    if (/\b(?:at|for)\s+(?:the company\s+)?([a-z][a-z0-9-]*)/i.test(suggested)) {
      const employer = /\bat\s+([a-z][a-z0-9-]*)/i.exec(suggested)?.[1];
      if (employer && !NEUTRAL.has(employer.toLowerCase()) && !containsTerm(source, employer))
        return "Unsupported employer";
    }
    // Job-only terminology is not evidence of a candidate fact. Permit conservative
    // synonyms and generic CRM wording supported by named source systems.
    for (const word of suggested.match(/[\p{L}][\p{L}\p{N}+#.-]*/gu) ?? []) {
      const token = word.replace(/[.-]+$/, "");
      if (
        !containsTerm(_job, token) ||
        containsTerm(source, token) ||
        NEUTRAL.has(token.toLowerCase())
      )
        continue;
      if (
        EQUIVALENTS.find((group) => group.includes(token.toLowerCase()))?.some((original) =>
          containsTerm(source, original),
        )
      )
        continue;
      if (/^crm$/i.test(token) && /\b(salesforce|leadsquared|hubspot)\b/i.test(source)) continue;
      // Broader wording is safe only with an independently approved source-grounded
      // semantic claim; concrete technical/credential additions are still blocked.
      if (/^[A-Z]|[+#]/.test(token) || /kubernetes|python|rust|certif|degree|expert/i.test(token))
        return "Unsupported job-only qualification";
    }
    return null;
  }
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

// Deterministic alternative from the original source, never a repair of invented AI facts.
export function conservativeRewrite(source: string) {
  let result = source.trim();
  const replacements: [RegExp, string][] = [
    [/^Helped with\s+/i, "Supported "],
    [/^Assisted with\s+/i, "Supported "],
    [/^Worked on\s+/i, "Contributed to "],
    [/^Used\s+/i, "Utilized "],
    [/^Built\s+/i, "Developed "],
    [/^Created\s+/i, "Developed "],
    [/^Analy[sz]ed\s+/i, "Examined "],
    [/\bin order to\b/gi, "to"],
  ];
  for (const [pattern, replacement] of replacements) result = result.replace(pattern, replacement);
  return result !== source && !writingRisk(result, source, "") ? result : null;
}
