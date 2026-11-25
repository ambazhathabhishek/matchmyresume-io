import {
  AnalysisSchema,
  CATEGORIES,
  DraftSchema,
  RequirementsSchema,
  ReviewSchema,
  RUBRIC_VERSION,
  type Criterion,
  type SourceUnit,
} from "./analysis-schema.ts";
import { sourceUnits, contextFor, containsTerm, ambiguousEvidence } from "./evidence.ts";
import { writingRisk, approvedWriting, resolveSources } from "./writing.ts";
export { containsTerm } from "./evidence.ts";

export function prepareRequirements(raw: unknown, job: string) {
  const parsed = RequirementsSchema.parse(raw);
  const units = sourceUnits(job, "j");
  if (units.length > 120 || units.some((unit) => unit.text.length > 2000))
    throw new Error("DOCUMENT_COMPLEXITY");
  const ids = new Set<string>();
  const warnings: string[] = [];
  const keywords = new Set<string>();
  const criteria: Criterion[] = [];
  for (const row of parsed.units) {
    if (!units.some((unit) => unit.id === row.unitId) || ids.has(row.unitId))
      throw new Error("INVALID_COVERAGE");
    ids.add(row.unitId);
  }
  const coverage = units.map((unit) => {
    const row = parsed.units.find((row) => row.unitId === unit.id);
    let kind = row?.kind ?? "uncertain";
    if (kind === "requirement" && !row?.criteria.length) kind = "uncertain";
    if (kind !== "requirement" && row?.criteria.length) kind = "uncertain";
    const heading = /^(requirements|qualifications|responsibilities|preferred|skills)\s*:?$/i.test(
      unit.text,
    );
    if (
      kind === "context" &&
      !heading &&
      /\b(must|required|experience|proficien\w*|knowledge|years|degree|certif\w*|responsib\w*|develop\w*|maintain\w*|manage\w*)\b/i.test(
        unit.text,
      )
    )
      kind = "uncertain";
    if (kind === "uncertain")
      warnings.push(
        `${unit.id}: requirement coverage needs clarification. Edit the job text and analyse again.`,
      );
    for (const [index, item] of (row?.criteria ?? []).entries()) {
      if (!containsTerm(unit.text, item.keyword)) throw new Error("INVALID_EVIDENCE");
      const key = item.keyword.toLowerCase();
      if (keywords.has(key))
        warnings.push(`${unit.id}: duplicate requirement keyword needs consolidation.`);
      keywords.add(key);
      criteria.push({
        ...item,
        id: `${unit.id}:${index}`,
        jobUnitId: unit.id,
        jobQuote: unit.text,
      });
    }
    return { ...unit, kind };
  });
  if (criteria.length > 60) throw new Error("DOCUMENT_COMPLEXITY");
  if (!criteria.length) warnings.push("No scorable requirements were identified.");
  return { criteria, coverage, warnings };
}

export function buildAnalysis(
  requirements: unknown,
  rawDraft: unknown,
  rawReview: unknown,
  resume: string,
  job: string,
) {
  const prepared = prepareRequirements(requirements, job);
  const draft = DraftSchema.parse(rawDraft);
  const review = ReviewSchema.parse(rawReview);
  const resumeUnits = sourceUnits(resume, "r");
  const jobUnits = sourceUnits(job, "j");
  const warnings = [...prepared.warnings];
  if (review.uncoveredJobUnitIds.some((id) => !jobUnits.some((unit) => unit.id === id)))
    throw new Error("INVALID_REVIEW");
  if (review.uncoveredJobUnitIds.length)
    warnings.push(
      "The independent review found incomplete or uncertain job coverage. Revise the job requirements before scoring.",
    );
  if (
    draft.matches.some(
      (row) => !prepared.criteria.some((criterion) => criterion.id === row.criterionId),
    )
  )
    throw new Error("INVALID_EVIDENCE");
  const skills = prepared.criteria.map((criterion) => {
    const rows = draft.matches.filter((row) => row.criterionId === criterion.id);
    const match = rows.length === 1 ? rows[0] : null;
    let status = match?.status ?? "uncertain";
    let evidenceWarning: string | null = null;
    const selected = match?.resumeUnitIds.length
      ? resolveSources(match.resumeUnitIds, resumeUnits)
      : [];
    if (!selected) throw new Error("INVALID_EVIDENCE");
    const quote = selected.map((unit) => unit.text).join("\n");
    const context = selected.map((unit) => contextFor(resumeUnits, unit.id)).join("\n");
    const verdicts = review.matches.filter((row) => row.criterionId === criterion.id);
    if (!match || status === "uncertain")
      evidenceWarning = "Evidence assessment is incomplete or uncertain; no positive credit.";
    else if (
      status !== "missing" &&
      (!quote ||
        verdicts.length !== 1 ||
        !verdicts[0].supported ||
        ambiguousEvidence(context, criterion.keyword))
    ) {
      status = "uncertain";
      evidenceWarning = "Context, negation or relevance could not be verified; no positive credit.";
    }
    if (status === "strong" && !containsTerm(quote, criterion.keyword)) status = "partial";
    if (
      /^[CR]$/i.test(criterion.keyword) &&
      ambiguousEvidence(criterion.jobQuote, criterion.keyword)
    ) {
      status = "uncertain";
      evidenceWarning =
        "Single-character skill needs explicit technical context; no positive credit.";
    }
    return {
      ...criterion,
      status,
      resumeUnitIds: selected.map((unit) => unit.id),
      resumeQuote: quote || null,
      evidenceWarning,
    };
  });
  const breakdown = Object.entries(CATEGORIES).map(([category, spec]) => {
    const rows = skills.filter((row) => row.category === category);
    const total = rows.reduce((sum, row) => sum + (row.priority === "required" ? 1 : 0.25), 0);
    const earned = rows.reduce(
      (sum, row) =>
        sum +
        (row.priority === "required" ? 1 : 0.25) *
          { strong: 1, partial: 0.5, missing: 0, uncertain: 0 }[row.status],
      0,
    );
    return {
      category: spec.label,
      weight: spec.weight,
      score: total ? (earned / total) * 100 : null,
      count: rows.length,
    };
  });
  const weight = breakdown.reduce((sum, row) => sum + (row.count ? row.weight : 0), 0);
  const matchScore =
    warnings.length || !weight
      ? null
      : Math.round(breakdown.reduce((sum, row) => sum + (row.score ?? 0) * row.weight, 0) / weight);
  const writingWarnings: string[] = [];
  const seenBullets = new Set<string>();
  const bulletRewrites = draft.bullets.flatMap((item, index) => {
    const source = resumeUnits.find((unit) => unit.id === item.sourceUnitId);
    const safe =
      source &&
      !(
        ambiguousEvidence(contextFor(resumeUnits, source.id), "") &&
        !ambiguousEvidence(source.text, "")
      ) &&
      !seenBullets.has(source.id) &&
      approvedWriting(review.bullets, index) &&
      !writingRisk(item.suggested, source.text, job) &&
      source.text !== item.suggested;
    if (!safe) {
      writingWarnings.push(
        `Suggestion ${index + 1} withheld: unsupported, ambiguous, duplicate or unchanged wording.`,
      );
      return [];
    }
    seenBullets.add(source.id);
    return [
      { before: source.text, after: item.suggested, why: item.reason, sourceUnitId: source.id },
    ];
  });
  const coverLetterSources = draft.paragraphs.flatMap((item, index) => {
    const selected = resolveSources(item.resumeUnitIds, resumeUnits);
    const validJobIds =
      new Set(item.jobUnitIds).size === item.jobUnitIds.length &&
      item.jobUnitIds.every((id) => jobUnits.some((unit) => unit.id === id));
    const safe =
      selected &&
      !selected.some(
        (unit) =>
          ambiguousEvidence(contextFor(resumeUnits, unit.id), "") &&
          !ambiguousEvidence(unit.text, ""),
      ) &&
      validJobIds &&
      skills.some(
        (row) =>
          (row.status === "strong" || row.status === "partial") &&
          item.jobUnitIds.includes(row.jobUnitId) &&
          row.resumeUnitIds.some((id) => item.resumeUnitIds.includes(id)),
      ) &&
      approvedWriting(review.paragraphs, index) &&
      !writingRisk(item.text, selected.map((unit) => unit.text).join("\n"), job);
    if (!safe) {
      writingWarnings.push(
        `Cover-letter paragraph ${index + 1} withheld: factual support could not be verified.`,
      );
      return [];
    }
    return [
      {
        text: item.text,
        resumeQuotes: selected.map((unit) => unit.text),
        jobQuotes: item.jobUnitIds.map((id) => jobUnits.find((unit) => unit.id === id)!.text),
      },
    ];
  });
  // Never present a partially rejected letter as a complete coherent draft.
  const completeLetter =
    coverLetterSources.length === draft.paragraphs.length && coverLetterSources.length > 0;
  const coverLetter = completeLetter
    ? [
        "Dear hiring team,",
        "I am applying for this opportunity.",
        ...coverLetterSources.map((item) => item.text),
        "Thank you for considering my application.",
        "Best regards,\n[Your name]",
      ].join("\n\n")
    : "";
  return AnalysisSchema.parse({
    rubricVersion: RUBRIC_VERSION,
    matchScore,
    verdict:
      matchScore === null
        ? "Requirement coverage needs review"
        : "Review requirements before viewing your alignment score",
    summary:
      "AI-assisted judgments need your review. Source citations verify text, not semantic accuracy. Uncertain matches receive no positive credit.",
    warnings,
    coverage: prepared.coverage,
    breakdown,
    skills,
    missingKeywords: skills
      .filter((row) => row.status === "missing" && !containsTerm(resume, row.keyword))
      .map((row) => row.keyword),
    bulletRewrites,
    coverLetter,
    coverLetterSources: completeLetter ? coverLetterSources : [],
    writingWarnings,
  });
}
