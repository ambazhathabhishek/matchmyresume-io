import {
  AnalysisSchema,
  CATEGORIES,
  ModelAnalysisSchema,
  RUBRIC_VERSION,
} from "./analysis-schema.ts";

// Match whole terms, so "Java" does not match "JavaScript" and "C" does not match "C++".
export function containsTerm(source: string, term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}_+#])${escaped}(?![\\p{L}\\p{N}_+#])`, "iu").test(source);
}

export function buildAnalysis(raw: unknown, resume: string, job: string) {
  const parsed = ModelAnalysisSchema.parse(raw);
  const seen = new Set<string>();
  const criteria = parsed.criteria.map((row) => {
    const identity = row.keyword.toLocaleLowerCase();
    if (
      seen.has(identity) ||
      !job.includes(row.jobQuote) ||
      !containsTerm(row.jobQuote, row.keyword)
    )
      throw new Error("INVALID_EVIDENCE");
    seen.add(identity);
    if (row.status === "missing") {
      if (row.resumeQuote !== null) throw new Error("INVALID_EVIDENCE");
    } else if (!row.resumeQuote?.trim() || !resume.includes(row.resumeQuote)) {
      throw new Error("INVALID_EVIDENCE");
    }
    // Exact mentions alone do not prove experience, but inferred matches must not get full credit.
    return {
      ...row,
      status:
        row.status === "strong" && !containsTerm(row.resumeQuote ?? "", row.keyword)
          ? ("partial" as const)
          : row.status,
    };
  });
  const breakdown = Object.entries(CATEGORIES).map(([category, spec]) => {
    const rows = criteria.filter((row) => row.category === category);
    const total = rows.reduce((sum, row) => sum + (row.priority === "required" ? 1 : 0.25), 0);
    const earned = rows.reduce(
      (sum, row) =>
        sum +
        (row.priority === "required" ? 1 : 0.25) *
          { strong: 1, partial: 0.5, missing: 0 }[row.status],
      0,
    );
    return {
      category: spec.label,
      weight: spec.weight,
      score: total ? (earned / total) * 100 : null,
      count: rows.length,
    };
  });
  const activeWeight = breakdown.reduce(
    (sum, row) => sum + (row.score === null ? 0 : row.weight),
    0,
  );
  const matchScore = Math.round(
    breakdown.reduce((sum, row) => sum + (row.score ?? 0) * row.weight, 0) / activeWeight,
  );
  // Only whitespace and leading bullet markers change. No generative factual edits.
  const bulletRewrites = resume
    .split(/\r?\n/)
    .filter((line) => line.length <= 1000 && /^\s*[-*•]\s+\S/.test(line))
    .slice(0, 5)
    .map((line) => ({
      before: line,
      after: line
        .replace(/^\s*[-*•]\s+/, "")
        .replace(/[\t ]+/g, " ")
        .trim(),
      why: "Formatting only: original wording and facts preserved. Review before use.",
    }))
    .filter((row) => row.before !== row.after);
  const quotes = [
    ...new Set(
      criteria.flatMap((row) =>
        row.status !== "missing" && row.resumeQuote ? [row.resumeQuote] : [],
      ),
    ),
  ].slice(0, 3);
  const coverLetter = [
    "Dear hiring team,",
    "I am writing to apply for this opportunity. The following excerpts from my resume are included for your review:",
    ...quotes.map((quote) => `“${quote}”`),
    "Thank you for considering my application.",
    "Best regards,\n[Your name]",
  ].join("\n\n");
  return AnalysisSchema.parse({
    rubricVersion: RUBRIC_VERSION,
    matchScore,
    verdict: `${matchScore}% alignment with extracted requirements`,
    summary: `${criteria.length} job criteria reviewed. Evidence and relevance are AI-assisted judgments; verify them against the quotations below.`,
    breakdown,
    skills: criteria.map((row) => ({
      ...row,
      skill: row.keyword,
      requiredLevel: row.priority === "required" ? "Required" : "Preferred",
      resumeEvidence: row.resumeQuote ?? "No supporting evidence identified.",
    })),
    missingKeywords: criteria
      .filter((row) => row.status === "missing" && !containsTerm(resume, row.keyword))
      .map((row) => row.keyword),
    bulletRewrites,
    coverLetter: quotes.length ? coverLetter : "",
  });
}
