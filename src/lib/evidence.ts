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

// Candidate evaluation content, rather than benefits/process/company boilerplate.
export function requirementLike(text: string) {
  return (
    /\b(required|must|candidate|qualifications?|proficien\w*|degree|certif\w*|ability|years? of experience|experience is preferred|knowledge is preferred|preferred qualifications|preferred skills|experience (?:with|in|using)|you (?:will|have|should)|preferred:)\b/i.test(
      text,
    ) ||
    /^(?:[-•*\d.)\s]+)?(?:manage|build|develop|maintain|analy[sz]e|create|collaborate|design|use|optimi[sz]e|lead|communicate|support|deliver|implement)\b/i.test(
      text,
    )
  );
}
export function clearlyContextual(text: string) {
  if (/^(?:role|job title|position)\s*:/i.test(text) && !requirementLike(text)) return true;
  if (
    /^(?:requirements|qualifications|responsibilities|preferred|skills|benefits|about (?:us|the company)|how to apply)\s*:?$/i.test(
      text,
    )
  )
    return true;
  if (requirementLike(text)) return false;
  return /\b(we (?:are|offer|provide)|our (?:company|mission|culture|office|hiring|interview)|salary|compensation|benefits|health insurance|paid (?:leave|time off)|hiring process|interview process|apply (?:by|at)|send (?:your )?(?:resume|application)|office (?:is|in|location)|equal opportunity|reasonable accommodations)\b/i.test(
    text,
  );
}
const TOPICS = [
  {
    target: /\b(crm|customer relationship management)\b/i,
    evidence: /\b(crm|salesforce|leadsquared|hubspot|customer relationship management)\b/i,
  },
  {
    target: /\b(customer (?:data )?(?:analysis|analytics|insights)|data analysis)\b/i,
    evidence:
      /\b(analy[sz]\w*|insights|analytics)\b[\s\S]*\b(customer|interaction|data)\b|\b(customer|interaction|data)\b[\s\S]*\b(analy[sz]\w*|insights|analytics)\b/i,
  },
  {
    target: /\b(email marketing|email campaigns?)\b/i,
    evidence:
      /\b(email|e-mail)\b[\s\S]*\b(campaign|segment|automat)\w*\b|\b(campaign|segment|automat)\w*\b[\s\S]*\b(email|e-mail)\b/i,
  },
  { target: /\b(dashboard\w*)\b/i, evidence: /\bdashboard\w*\b/i },
  {
    target: /\b(collaborat\w*|cross[- ]team|cross[- ]functional|teamwork)\b/i,
    evidence:
      /\b(collaborat\w*|partnered|team coordination|cross[- ]team|cross[- ]functional|worked with (?:other |product |sales |marketing )?teams?)\b/i,
  },
];
export function semanticRelation(keyword: string, jobQuote: string, source: string) {
  const topic = TOPICS.find((item) => item.target.test(keyword));
  if (!topic) return null;
  if (!topic.evidence.test(source)) return "unrelated";
  if (
    /\b(optimi[sz]\w*|expert\w*|advanced)\b/i.test(jobQuote) &&
    !/\b(optimi[sz]\w*|improv\w*|enhanc\w*|expert\w*|advanced)\b/i.test(source)
  )
    return "partial";
  return "equivalent";
}
// Only attach a preceding qualification header, not arbitrary neighbouring claims.
export function qualificationContext(units: SourceUnit[], id: string) {
  const index = units.findIndex((unit) => unit.id === id);
  if (index < 0) return "";
  const header = units
    .slice(Math.max(0, index - 3), index)
    .reverse()
    .find(
      (unit) =>
        /\b(following|listed below|these (?:skills|tools))\b/i.test(unit.text) &&
        ambiguousEvidence(unit.text, ""),
    );
  return header ? `${header.text}\n${units[index].text}` : units[index].text;
}
export function matchAmbiguous(units: SourceUnit[], ids: string[], keyword: string) {
  return ids.some((id) => {
    const context = qualificationContext(units, id);
    const clauses = context.split(/;|\bbut\b|\balthough\b/i);
    const relevant = clauses.filter(
      (clause) =>
        containsTerm(clause, keyword) || semanticRelation(keyword, "", clause) === "equivalent",
    );
    return (
      ambiguousEvidence(
        relevant.length ? relevant.join("\n") : context,
        /^[CR]$/i.test(keyword) ? keyword : "",
      ) ||
      (context !== units.find((unit) => unit.id === id)?.text && ambiguousEvidence(context, ""))
    );
  });
}
export function requirementCategory(
  keyword: string,
  proposed: keyof typeof import("./analysis-schema.ts").CATEGORIES,
) {
  if (
    /\b(degree|bachelor|master|phd|certification|communication|collaborat\w*|cross[- ]team|cross[- ]functional|presentation)\b/i.test(
      keyword,
    )
  )
    return "education" as const;
  if (
    /\b(financial services|banking|healthcare|insurance|e-commerce|ecommerce|retail industry|saas industry)\b/i.test(
      keyword,
    )
  )
    return "domain" as const;
  if (
    /\b(salesforce|leadsquared|hubspot|crm|excel|tableau|power bi|google analytics|dashboards?|aws|azure)\b/i.test(
      keyword,
    )
  )
    return "tools" as const;
  if (
    /\b(years?|experience|management|strategy|campaign management|email campaigns?|leadership)\b/i.test(
      keyword,
    )
  )
    return "experience" as const;
  return proposed;
}

export function credentialSupported(keyword: string, source: string) {
  if (!/\b(certif\w*|degree|bachelor\w*|master\w*|phd|mba|licen[cs]\w*)\b/i.test(keyword))
    return true;
  if (!/\b(certif\w*|degree|bachelor\w*|master\w*|phd|mba|licen[cs]\w*)\b/i.test(source))
    return false;
  if (/certif/i.test(keyword) && !/certif/i.test(source)) return false;
  if (/licen[cs]/i.test(keyword) && !/licen[cs]/i.test(source)) return false;
  const terms = keyword.match(/[\p{L}]+/gu) ?? [];
  const anchors = terms.filter(
    (term) =>
      !/^(?:a|an|in|of|or|and|the|relevant|preferred|required|degree|certif\w*|bachelor\w*|master\w*|phd|mba|licen[cs]\w*)$/i.test(
        term,
      ),
  );
  return anchors.every((term) => containsTerm(source, term));
}
