import { serviceRelation } from "./requirement-groups.ts";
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
  if (/^(?:we (?:value|believe|celebrate)|our (?:values|culture))\b/i.test(text)) return true;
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
// Positive competency aliases are deliberately directional. An unmatched alias
// stays unknown: it is not proof that the candidate lacks the competency.
const COMPETENCIES = [
  {
    target:
      /\b(team management|team leadership|managed a team|led a (?:cross[- ]functional )?team)\b/i,
    equivalent:
      /\b(?:led|lead|leading|managed?|managing|supervised?|supervising|directed)\s+(?:(?:a|an|the|our|cross[- ]functional|cross[- ]team|multidisciplinary|sales|operations|engineering|project|marketing|small|large|\d+)\s+){0,4}teams?\b/i,
    adjacent: /\b(?:support\w*|assist\w*)\b[^.!?]*\bteam (?:managers?|leaders?|leadership)\b/i,
  },
  {
    target: /\b(customer acquisition|new client growth)\b/i,
    equivalent:
      /\b(new (?:client|customer) growth|(?:won|winning|acquired|acquiring|onboarded)\s+(?:new\s+)?(?:clients?|customers?|accounts?))\b/i,
    adjacent: /\b(?:generated|qualified|researched)\s+(?:sales\s+)?(?:leads|prospects)\b/i,
  },
  {
    target: /\b(financial reporting|management reporting)\b/i,
    equivalent: /\b(?:financial|management) report(?:ing|s)?\b/i,
    financial: true,
  },
  {
    target: /\bstakeholder management\b/i,
    equivalent:
      /\b(?:work(?:ed|ing)? with|engag\w* with|liais\w* with|partner\w* with|manag\w*)\s+(?:(?:senior|business|executive|key|external|internal)\s+)*stakeholders?\b/i,
    adjacent:
      /\b(?:prepared|scheduled|distributed)\b[^.!?]*\bstakeholder (?:updates|meetings|reports)\b/i,
  },
  {
    target: /\bproject delivery\b/i,
    equivalent:
      /\b(?:coordinat\w*|manag\w*|led)\s+(?:[\w-]+\s+){0,2}projects?\s+(?:through|to)\s+completion\b|\b(?:delivered|completed)\s+(?:[\w-]+\s+){0,2}projects?\b/i,
    adjacent:
      /\b(?:track\w*\s+(?:project\s+)?milestones|schedul\w*\s+(?:project\s+)?tasks|support\w*\s+project\s+coordinat\w*)\b/i,
  },
];
function years(text: string) {
  const names = [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
  ];
  const match =
    /\b(\d+(?:\.\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten)\+?\s+years?\b/i.exec(
      text,
    );
  return match
    ? /^\d/.test(match[1])
      ? Number(match[1])
      : names.indexOf(match[1].toLowerCase())
    : null;
}
export function semanticRelation(keyword: string, jobQuote: string, source: string) {
  const service = serviceRelation(keyword, jobQuote, source);
  const topic = TOPICS.find((item) => item.target.test(keyword));
  const competency = COMPETENCIES.find((item) => item.target.test(keyword));
  if (!topic && !competency && !service) return null;
  if (service === "partial" || service === "transferable" || service === "unrelated")
    return service;
  if (!service && topic && !topic.evidence.test(source)) return "unrelated";
  if (!service && competency && !competency.equivalent.test(source))
    return competency.adjacent?.test(source) ? "transferable" : null;
  if (
    competency?.financial &&
    /\bfinancial reporting\b/i.test(keyword) &&
    !/\b(financial|budgets?|variances?|accounts?|ledger|revenue|profit|costs?)\b/i.test(source)
  )
    return "partial";
  // Shared subject matter is not proof of extra scope, seniority or duration.
  const requiredYears = years(jobQuote),
    sourceYears = years(source);
  if (
    (requiredYears !== null && (sourceYears === null || sourceYears < requiredYears)) ||
    (/\b(optimi[sz]\w*|expert\w*|advanced)\b/i.test(jobQuote) &&
      !/\b(optimi[sz]\w*|improv\w*|enhanc\w*|expert\w*|advanced)\b/i.test(source)) ||
    (/\b(strategy|strategic)\b/i.test(jobQuote) && !/\b(strategy|strategic)\b/i.test(source)) ||
    (!!service &&
      /\b(financial|budgets?)\b/i.test(jobQuote) &&
      !/\b(financial|budgets?|variances?|accounts?|ledger|revenue|profit|costs?)\b/i.test(
        source,
      )) ||
    (!!service &&
      /\b(complex|technical|escalated|senior|executive)\b/i.test(jobQuote) &&
      !/\b(complex|technical|escalated|senior|executive)\b/i.test(source))
  )
    return "partial";
  if (
    /\b(cross[- ]functional|across teams|cross[- ]team)\b/i.test(jobQuote) &&
    !/\b(cross[- ]functional|cross[- ]team|across teams)\b|\b(sales|product|engineering|marketing|finance|operations)\b[^.!?]*\b(and|with)\b[^.!?]*\b(sales|product|engineering|marketing|finance|operations)\b/i.test(
      source,
    )
  )
    return topic ? "transferable" : "partial";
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
