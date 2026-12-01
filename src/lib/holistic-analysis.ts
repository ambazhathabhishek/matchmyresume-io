import { z } from "zod";
import {
  AnalysisSchema,
  CATEGORIES,
  CategorySchema,
  StatusSchema,
  type SourceUnit,
} from "./analysis-schema.ts";
import { sourceUnits, containsTerm, clearlyContextual, qualificationContext } from "./evidence.ts";
import { writingRisk, resolveSources } from "./writing.ts";
import { validationPaths } from "./validation-diagnostics.ts";
export const HOLISTIC_VERSION = "holistic-ai-v1";
const id = z.string().min(2).max(20);
export const HolisticCompletionSchema = z.object({
  matchScore: z.number().int().min(0).max(100).nullable(),
  verdict: z.string().min(1).max(300),
  summary: z.string().min(1).max(1000),
  categories: z
    .array(
      z.object({
        category: CategorySchema,
        score: z.number().min(0).max(100).nullable(),
        assessment: z.string().max(400),
      }),
    )
    .max(5),
  skills: z
    .array(
      z.object({
        skill: z.string().min(1).max(100),
        category: CategorySchema,
        priority: z.enum(["required", "preferred"]),
        status: StatusSchema,
        jobUnitIds: z.array(id).min(1).max(3),
        resumeUnitIds: z.array(id).max(3),
        explanation: z.string().max(400),
      }),
    )
    .max(16),
  bulletRewrites: z
    .array(
      z.object({
        sourceUnitId: id,
        after: z.string().min(1).max(1500),
        why: z.string().min(1).max(300),
      }),
    )
    .max(5),
  coverLetter: z
    .array(
      z.object({
        text: z.string().min(1).max(1500),
        resumeUnitIds: z.array(id).length(1),
        jobUnitIds: z.array(id).min(1).max(3),
      }),
    )
    .max(4),
});
type Completion = z.infer<typeof HolisticCompletionSchema>;
export function normalizeHolistic(
  raw: unknown,
  report?: (paths: string[]) => void,
  validIds?: { resumeUnitIds: Set<string>; jobUnitIds: Set<string> },
): Completion {
  const core = HolisticCompletionSchema.pick({
    matchScore: true,
    verdict: true,
    summary: true,
  }).safeParse(raw);
  if (!core.success) {
    report?.(validationPaths(core.error.issues));
    throw new Error("AI_INVALID_OUTPUT");
  }
  const input = raw as Record<string, unknown>;
  const issues: { path: PropertyKey[] }[] = [];
  const rows = <T>(key: string, schema: z.ZodType<T>, limit: number): T[] => {
    if (!Array.isArray(input[key])) {
      issues.push({ path: [key] });
      return [];
    }
    const result: T[] = [];
    for (const [index, rawRow] of (input[key] as unknown[]).entries()) {
      let row = rawRow;
      if (row && typeof row === "object" && !Array.isArray(row)) {
        row = { ...row };
        for (const field of ["resumeUnitIds", "jobUnitIds"]) {
          const ids = (row as Record<string, unknown>)[field];
          if (Array.isArray(ids)) {
            const valid = validIds?.[field as "resumeUnitIds" | "jobUnitIds"];
            const retained = [...new Set(ids.filter((id) => !valid || valid.has(id)))].slice(0, 3);
            if (JSON.stringify(retained) !== JSON.stringify(ids))
              issues.push({ path: [key, index, field] });
            (row as Record<string, unknown>)[field] = retained;
          }
        }
      }
      const parsed = schema.safeParse(row);
      if (parsed.success && result.length < limit) result.push(parsed.data);
      else
        issues.push(
          ...(parsed.success
            ? [{ path: [key, index] }]
            : parsed.error.issues.map((issue) => ({ path: [key, index, ...issue.path] }))),
        );
    }
    return result;
  };
  const shape = HolisticCompletionSchema.shape;
  const result = {
    ...core.data,
    categories: rows("categories", shape.categories.element, 5),
    skills: rows("skills", shape.skills.element, 16),
    bulletRewrites: rows("bulletRewrites", shape.bulletRewrites.element, 5),
    coverLetter: rows("coverLetter", shape.coverLetter.element, 4),
  };
  if (issues.length) report?.(validationPaths(issues));
  return result;
}
// Check explicit candidate facts, not semantic equivalence or match credit.
function qualificationContradiction(keyword: string, source: string) {
  const technologies =
    keyword.match(
      /(?<![\p{L}\p{N}+#])(JavaScript|Java|Python|SQL|NoSQL|Rust|C\+\+|C#|Salesforce|LeadSquared|HubSpot|Kubernetes|AWS|Azure|PMP|CPA)(?![\p{L}\p{N}+#])/giu,
    ) ?? [];
  if (technologies.length === 1 && !containsTerm(source, technologies[0])) return true;
  if (
    /\b(certif\w*|licen[cs]\w*|degree|phd|mba)\b/i.test(keyword) &&
    /\b(pursuing|pending|studying|aspiring|working toward|preparing for)\b/i.test(source)
  )
    return true;
  const levels = [
    [/\b(phd|doctorate|doctoral)\b/i, /\b(phd|doctorate|doctoral)\b/i],
    [/\bmba\b/i, /\b(mba|master of business administration)\b/i],
    [/\b(master(?:'s)?|msc)\b/i, /\b(master(?:'s)?|msc|mba)\b/i],
    [/\b(bachelor(?:'s)?|bsc)\b/i, /\b(bachelor(?:'s)?|bsc|ba|bs)\b/i],
  ];
  if (levels.some(([target, evidence]) => target.test(keyword) && !evidence.test(source)))
    return true;
  return (
    /\b(certif\w*|licen[cs]\w*|degree|phd|mba|bachelor\w*|master\w*)\b/i.test(keyword) &&
    !/\b(certif\w*|licen[cs]\w*|degree|phd|mba|bsc|msc|bachelor\w*|master\w*)\b/i.test(source)
  );
}
function negatedClaim(keyword: string, units: SourceUnit[], ids: string[]) {
  return ids.some((id) => {
    const source = qualificationContext(units, id);
    const clauses = source.split(
      /;|\bbut\b|,(?=\s*(?:I\s+)?(?:managed|handled|led|supported|assisted|worked|maintained|prepared|coordinated)\b)/i,
    );
    const negative = (text: string) =>
      /\b(?:no|lack\w*|without)(?:\s+[\w+#-]+){0,5}\s+(?:experience|knowledge|qualifications?|certifications?|licen[cs]e|degree)\b|\b(?:not|never)\s+(?:managed|handled|used|worked|led|owned|held|certified|experienced|have|had|supported)\b/i.test(
        text.replace(/\bnot only\b/gi, ""),
      );
    return (
      clauses.some(
        (clause) => negative(clause) && (containsTerm(clause, keyword) || clauses.length === 1),
      ) ||
      (source !== units.find((unit) => unit.id === id)?.text && negative(source))
    );
  });
}
const NEGATIVE_EVALUATION =
  /\b(no|not|without|missing|lacks?|gaps?|required|requires|needed|needs)\b|\brather than\b|\binstead of\b/i;
function inventedEmployer(text: string, source: string) {
  const name = /\b(?:worked|employed|served)\s+(?:at|for)\s+([A-Z][A-Za-z0-9&.-]*)/.exec(text)?.[1];
  return !!name && !containsTerm(source, name);
}
export function buildHolisticAnalysis(
  raw: Completion,
  input: { resume: string; job: string },
  report?: (paths: string[]) => void,
) {
  const resume = sourceUnits(input.resume, "r"),
    job = sourceUnits(input.job, "j");
  const warnings: string[] = [],
    writingWarnings: string[] = [];
  const issues: { path: PropertyKey[] }[] = [];
  let factualConflict = false;
  const skills = raw.skills.flatMap((row, index) => {
    const jobs = resolveSources(row.jobUnitIds, job);
    const evidence = row.resumeUnitIds.length ? resolveSources(row.resumeUnitIds, resume) : [];
    if (!jobs || !evidence || jobs.map((unit) => unit.text).join("\n").length > 2000) {
      issues.push({ path: ["skills", index, !jobs ? "jobUnitIds" : "resumeUnitIds"] });
      if (["strong", "partial", "transferable"].includes(row.status)) factualConflict = true;
      return [];
    }
    const quote = evidence.map((unit) => unit.text).join("\n");
    let status = row.status;
    if (
      ["strong", "partial", "transferable"].includes(status) &&
      (!quote ||
        (status === "strong" && qualificationContradiction(row.skill, quote)) ||
        negatedClaim(row.skill, resume, row.resumeUnitIds))
    ) {
      factualConflict = true;
      status = "uncertain";
      issues.push({ path: ["skills", index, "status"] });
    }
    const explanationRisk = quote
      ? writingRisk(row.explanation, quote, input.job, { reviewed: true, allowOmissions: true })
      : null;
    if (
      ["strong", "partial", "transferable"].includes(status) &&
      !NEGATIVE_EVALUATION.test(row.explanation.replace(/\bnot only\b/gi, "")) &&
      (inventedEmployer(row.explanation, quote) ||
        (/\b(has|have|holds?|used|possess\w*|earned)\b/i.test(row.explanation) &&
          qualificationContradiction(row.explanation, quote)) ||
        [
          "New, removed or changed metrics",
          "Stronger ownership",
          "Unsupported qualification or achievement",
          "Unsupported employer",
        ].includes(explanationRisk ?? ""))
    ) {
      factualConflict = true;
      status = "uncertain";
      issues.push({ path: ["skills", index, "explanation"] });
    }
    const safeExplanation = !explanationRisk;
    return [
      {
        id: `ai:${index}`,
        keyword: row.skill,
        category: row.category,
        priority: row.priority,
        jobUnitId: jobs[0].id,
        jobUnitIds: jobs.map((unit) => unit.id),
        jobQuote: jobs.map((unit) => unit.text).join("\n"),
        status,
        resumeUnitIds: evidence.map((unit) => unit.id),
        resumeQuote: quote || null,
        qualificationGap: qualificationContradiction(row.skill, quote),
        evidenceWarning:
          status !== row.status
            ? "An unsupported factual conclusion was withheld; review the original source and its limitations."
            : safeExplanation
              ? row.explanation
              : "Review the original cited evidence; an unsupported explanation was omitted.",
      },
    ];
  });
  const cited = new Set(skills.flatMap((row) => row.jobUnitIds));
  const coverage = job.map((unit) => ({
    ...unit,
    kind: cited.has(unit.id)
      ? ("requirement" as const)
      : clearlyContextual(unit.text)
        ? ("context" as const)
        : ("uncertain" as const),
  }));
  let safeNarrative = true;
  const unsafeAssessments = new Set<string>();
  const narratives: [string, string, string?][] = [
    ["verdict", raw.verdict],
    ["summary", raw.summary],
    ...raw.categories.map((row): [string, string, string] => [
      "categories",
      row.assessment,
      row.category,
    ]),
  ];
  for (const [field, text, category] of narratives) {
    for (const sentence of sourceUnits(text, "r")) {
      const claim =
        /\b(?:candidate|applicant|they|he|she|I|you)\s+(?:has|have|holds?|possess\w*|earned|worked|employed|achieved|increased|reduced|led|owned)\b|^(?:Has|Holds|Possesses|Worked|Employed|Led|Owned)\b/i.test(
          sentence.text,
        );
      if (!NEGATIVE_EVALUATION.test(sentence.text.replace(/\bnot only\b/gi, "")) && claim) {
        const risk = writingRisk(sentence.text, input.resume, input.job, {
          reviewed: true,
          allowOmissions: true,
        });
        if (
          [
            "New, removed or changed metrics",
            "Stronger ownership",
            "Unsupported qualification or achievement",
            "Unsupported employer",
          ].includes(risk ?? "") ||
          inventedEmployer(sentence.text, input.resume) ||
          qualificationContradiction(sentence.text, input.resume)
        ) {
          factualConflict = true;
          if (category) unsafeAssessments.add(category);
          else safeNarrative = false;
          issues.push({ path: [field] });
        }
      }
    }
  }
  const matchScore = !factualConflict && skills.length ? raw.matchScore : null;
  if (factualConflict)
    warnings.push(
      "The AI score was withheld because an important conclusion conflicts with source references or explicit candidate facts. Usable evidence and drafts are retained; review the excerpts and run again.",
    );
  if (!skills.length)
    warnings.push(
      "No traceable conclusions were returned. Add clear resume and job details and try again.",
    );
  if (raw.matchScore === null)
    warnings.push(
      "The AI could not provide a meaningful estimate from these documents. Review its explanation and add missing details.",
    );
  const breakdown = Object.entries(CATEGORIES).map(([category, spec]) => {
    const rows = raw.categories.filter((row) => row.category === category);
    return {
      category: spec.label,
      weight: spec.weight,
      score: rows.length === 1 && !factualConflict ? rows[0].score : null,
      count: skills.filter((row) => row.category === category).length,
      assessment: unsafeAssessments.has(category)
        ? "An unsupported factual claim was omitted; review the cited evidence."
        : rows.length === 1
          ? rows[0].assessment
          : undefined,
    };
  });
  const bulletRewrites: { before: string; after: string; why: string; sourceUnitId: string }[] = [];
  const seen = new Set<string>();
  for (const [index, item] of raw.bulletRewrites.entries()) {
    const original = resume.find((unit) => unit.id === item.sourceUnitId);
    if (
      !original ||
      seen.has(original.id) ||
      qualificationContext(resume, original.id) !== original.text ||
      writingRisk(item.after, original.text, input.job, { reviewed: true }) ||
      item.after === original.text
    ) {
      writingWarnings.push("An unsupported or ambiguous bullet suggestion was omitted.");
      issues.push({ path: ["bulletRewrites", index] });
      continue;
    }
    seen.add(original.id);
    bulletRewrites.push({
      before: original.text,
      after: item.after,
      why: writingRisk(item.why, original.text, input.job, { reviewed: true, allowOmissions: true })
        ? "Clearer professional wording; review against the original facts."
        : item.why,
      sourceUnitId: original.id,
    });
  }
  const coverLetterSources: { text: string; resumeQuotes: string[]; jobQuotes: string[] }[] = [];
  for (const [index, item] of raw.coverLetter.entries()) {
    const sources = resolveSources(item.resumeUnitIds, resume),
      jobs = resolveSources(item.jobUnitIds, job);
    if (
      !sources ||
      !jobs ||
      sources.some((unit) => qualificationContext(resume, unit.id) !== unit.text)
    ) {
      writingWarnings.push("An unsupported cover-letter source was omitted.");
      issues.push({ path: ["coverLetter", index] });
      continue;
    }
    const kept = sourceUnits(item.text, "r").filter(
      (sentence) =>
        !writingRisk(sentence.text, sources.map((unit) => unit.text).join("\n"), input.job, {
          reviewed: true,
          allowOmissions: true,
        }),
    );
    if (kept.length !== sourceUnits(item.text, "r").length) {
      writingWarnings.push(
        "An unsupported cover-letter sentence was omitted; supported sentences were retained.",
      );
      issues.push({ path: ["coverLetter", index] });
    }
    if (kept.length)
      coverLetterSources.push({
        text: kept.map((row) => row.text).join(" "),
        resumeQuotes: sources.map((row) => row.text),
        jobQuotes: jobs.map((row) => row.text),
      });
  }
  const coverLetter = coverLetterSources.length
    ? [
        "Dear hiring team,",
        "I am applying for this role.",
        ...coverLetterSources.map((row) => row.text),
        "Thank you for considering my application. I would welcome the opportunity to discuss how my experience relates to your team's needs.",
        "Best regards,\n[Your name]",
      ].join("\n\n")
    : "";
  const recommendations = skills.flatMap<{
    keyword: string;
    kind: "missing" | "evidence";
    explanation: string;
  }>((row) =>
    row.status === "missing" || row.qualificationGap
      ? [
          {
            keyword: row.keyword,
            kind: "missing" as const,
            explanation:
              "The AI identified a genuine gap against this job. Do not add a qualification you do not possess; review the cited requirement.",
          },
        ]
      : ["partial", "transferable", "uncertain"].includes(row.status)
        ? [
            {
              keyword: row.keyword,
              kind: "evidence" as const,
              explanation:
                row.evidenceWarning ||
                "Explain the relevant experience and its limits using truthful examples.",
            },
          ]
        : [],
  );
  for (const row of skills)
    if (
      row.priority === "required" &&
      (row.status === "missing" || row.qualificationGap) &&
      /\b(certif\w*|licen[cs]\w*|degree|python|java|aws|kubernetes)\b/i.test(row.keyword)
    )
      warnings.push(
        `Essential requirement not demonstrated: ${row.keyword}. Alignment is not eligibility.`,
      );
  if (issues.length) report?.(validationPaths(issues));
  return AnalysisSchema.parse({
    rubricVersion: HOLISTIC_VERSION,
    matchScore,
    verdict: factualConflict
      ? "Review factual conflicts before using this assessment"
      : raw.verdict,
    summary: safeNarrative
      ? raw.summary
      : "An unsupported narrative claim was omitted. Review the cited resume evidence and job requirements before using this draft.",
    skills,
    breakdown,
    recommendations,
    missingKeywords: skills
      .filter(
        (row) =>
          (row.status === "missing" || row.qualificationGap) &&
          containsTerm(input.job, row.keyword) &&
          !containsTerm(input.resume, row.keyword),
      )
      .map((row) => row.keyword),
    bulletRewrites,
    coverLetter,
    coverLetterSources,
    writingWarnings: [...new Set(writingWarnings)],
    warnings: [...new Set(warnings)],
    coverage,
    coverageSummary: {
      usableUnits: cited.size,
      unresolvedUnits: coverage.filter((row) => row.kind === "uncertain").length,
      contextUnits: coverage.filter((row) => row.kind === "context").length,
      duplicateUnits: 0,
      usableCriteria: skills.length,
      ratio: job.length ? cited.size / job.length : 0,
      sufficient: matchScore !== null,
    },
  });
}
