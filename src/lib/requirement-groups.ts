import type { Criterion } from "./analysis-schema.ts";

// Only well-defined responsibilities can share a scoring denominator. Explicit
// qualifications, channels, seniority and ownership keep their own requirements.
export function serviceCapability(keyword: string, context: string) {
  if (
    /\b(?:(?:customer|client) (?:inquir\w*|enquir\w*|quer\w*|questions?)|client support|first point of contact)\b/i.test(
      keyword,
    )
  )
    return /\bfirst point of contact\b/i.test(keyword) ? "first-contact" : "inquiries";
  if (/\b(?:referred )?(?:customer|client) (?:issues?|problems?|cases?)\b/i.test(keyword))
    return /\b(assist\w*|support\w*|help\w*)\b/i.test(context)
      ? "issue-assistance"
      : "issue-resolution";
  if (
    !/\b(analysis|analytics|insights)\b/i.test(keyword) &&
    /\b(?:crm (?:records?|data)|(?:customer|client)(?: account)? (?:information|records?|data))\b/i.test(
      keyword,
    )
  )
    return "account-records";
  if (/\b(management reports?|performance reporting)\b/i.test(keyword))
    return /\bperformance\b/i.test(context) ? "performance-reporting" : "management-reporting";
  if (
    /\b(customer relationships?|client relationships?|stakeholder management)\b/i.test(keyword) &&
    /\b(customer|client|external)\b/i.test(context)
  )
    return "client-relationships";
  return null;
}
export function requirementScope(text: string) {
  const flags = [
    [/\b(assist\w*|support\w*|help\w*)\b/i, "support"],
    [/\boptimi[sz]\w*\b/i, "optimization"],
    [/\b(strategy|strategic)\b/i, "strategy"],
    [/\b(complex|technical|escalat\w*)\b/i, "complex"],
    [/\b(senior|executive)\b/i, "senior"],
    [/\binternal\b/i, "internal"],
  ] as const;
  return [
    ...flags.filter(([pattern]) => pattern.test(text)).map(([, flag]) => flag),
    ...(
      text.match(
        /\b(telephone|phone|email|in-person|face-to-face|salesforce|leadsquared|hubspot|aws|azure|gdpr|hipaa)\b/gi,
      ) ?? []
    ).map((word) => word.toLowerCase().replace("telephone", "phone")),
    ...(
      text.match(
        /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\+?\s+(?:years?|months?)\b/gi,
      ) ?? []
    ).map((word) => word.toLowerCase()),
  ]
    .sort()
    .join(":");
}
export function requirementPriority(
  text: string,
  keyword: string,
  proposed: "required" | "preferred",
) {
  const context =
    text
      .split(/;|\b(?:and|but)\b/i)
      .find((clause) => clause.toLowerCase().includes(keyword.toLowerCase())) ?? text;
  if (/\b(not required|not essential|optional)\b/i.test(context)) return "preferred";
  const required = /\b(must|required|essential)\b/i.test(context);
  const preferred = /\b(desirable|preferred|bonus|advantage|ideally)\b/i.test(context);
  return required === preferred ? proposed : required ? "required" : "preferred";
}
export function requirementGroupKey(criterion: Criterion) {
  const { keyword, jobQuote, category, priority } = criterion;
  const family = serviceCapability(keyword, jobQuote);
  if (
    !family ||
    /\b(certif\w*|licen[cs]\w*|degree|bachelor\w*|master\w*|years?|months?|python|java|salesforce|leadsquared|hubspot|aws|azure|gdpr|hipaa|regulat\w*|clinical|safeguard\w*|senior|leadership|complex|technical|escalat\w*|internal|executive|expert\w*|advanced|optimi[sz]\w*|strateg\w*|financial|budgets?|end-to-end)\b/i.test(
      jobQuote,
    )
  )
    return null;
  const channels = jobQuote.match(/\b(telephone|phone|email|in-person|face-to-face)\b/gi) ?? [];
  return [
    family,
    category,
    priority,
    [...new Set(channels.map((word) => word.toLowerCase()))].sort().join(","),
  ].join(":");
}
export function groupRequirements(criteria: Criterion[]) {
  const groups = new Map<string, Criterion[]>();
  for (const criterion of criteria) {
    const key = requirementGroupKey(criterion) ?? `id:${criterion.id}`;
    const members = groups.get(key) ?? [];
    // Keep the existing bounded quotation format without dropping any source.
    if ([...new Set([...members, criterion].map((row) => row.jobQuote))].join("\n").length > 2000) {
      groups.set(`id:${criterion.id}`, [criterion]);
    } else {
      members.push(criterion);
      groups.set(key, members);
    }
  }
  return [...groups.values()];
}

// Positive source-based aliases. They do not infer named credentials or permit
// generic CRM use to establish record maintenance, reporting or optimization.
export function serviceRelation(keyword: string, jobQuote: string, source: string) {
  const family = serviceCapability(keyword, jobQuote);
  if (family === "inquiries" || family === "first-contact") {
    const customer = /\b(customers?|clients?)\b/i.test(source);
    if (!customer || !/\b(support|inquir\w*|enquir\w*|quer\w*|questions?|contact)\b/i.test(source))
      return "unrelated";
    if (
      family === "first-contact" &&
      !/\b(first|initial|primary)\b[^.!?]*\bcontact\b/i.test(source)
    )
      return "partial";
    return /\b(handl\w*|respond\w*|answer\w*|support\w*|served|act\w*)\b/i.test(source)
      ? "equivalent"
      : "partial";
  }
  if (family === "issue-resolution" || family === "issue-assistance") {
    if (
      !/\b(customers?|clients?)\b/i.test(source) ||
      !/\b(issues?|problems?|cases?)\b/i.test(source)
    )
      return "unrelated";
    if (family === "issue-resolution")
      return /\b(resolv\w*|solv\w*)\b/i.test(source) ? "equivalent" : "transferable";
    return /\b(assist\w*|support\w*|help\w*|resolv\w*)\b/i.test(source)
      ? "equivalent"
      : "unrelated";
  }
  if (family === "account-records") {
    if (
      /\b(maintain\w*|updat\w*|manag\w*|record\w*)\b/i.test(source) &&
      /\b(records?|information|data)\b/i.test(source) &&
      /\b(customer|client|account|crm|salesforce|leadsquared|hubspot)\b/i.test(source)
    )
      return "equivalent";
    return /\b(crm|salesforce|leadsquared|hubspot)\b/i.test(source) ? "partial" : "unrelated";
  }
  if (family === "performance-reporting" || family === "management-reporting") {
    if (
      !/\breport\w*\b/i.test(source) ||
      !/\b(prepar\w*|produc\w*|deliver\w*|compil\w*|present\w*)\b/i.test(source)
    )
      return "unrelated";
    return family === "performance-reporting" &&
      !/\b(performance|kpis?|service levels?|operational results?)\b/i.test(source)
      ? "partial"
      : "equivalent";
  }
  if (family === "client-relationships" || /\bstakeholder management\b/i.test(keyword)) {
    if (/\bstakeholders?\b/i.test(source)) return null;
    if (
      /\b(manag\w*|maintain\w*|develop\w*)\b[^.!?]*\b(?:customer|client) relationships?\b/i.test(
        source,
      )
    )
      return family && !/\b(internal|senior|executive|cross[- ]functional)\b/i.test(jobQuote)
        ? "equivalent"
        : "partial";
    if (family) return "unrelated";
  }
  if (
    /\b(coordinat\w* projects?|project coordination|project delivery)\b/i.test(keyword) &&
    /\bcoordinat\w*\s+projects?\b/i.test(source)
  )
    return /\b(through completion|to completion|completed)\b/i.test(jobQuote) &&
      !/\b(through completion|to completion|completed)\b/i.test(source)
      ? "partial"
      : /\bproject delivery\b/i.test(keyword) &&
          !/\b(through completion|to completion|completed)\b/i.test(source)
        ? "partial"
        : "equivalent";
  return null;
}
