import {
  AnalysisSchema,
  CATEGORIES,
  DraftSchema,
  RequirementsSchema,
  ReviewSchema,
  RUBRIC_VERSION,
  type Criterion,
} from "./analysis-schema.ts";
import {
  sourceUnits,
  contextFor,
  containsTerm,
  ambiguousEvidence,
  clearlyContextual,
  requirementLike,
  qualificationContext,
  matchAmbiguous,
  semanticRelation,
  requirementCategory,
  credentialSupported,
} from "./evidence.ts";
import { groupRequirements, requirementScope, requirementPriority } from "./requirement-groups.ts";
import { writingRisk, approvedWriting, resolveSources, conservativeRewrite } from "./writing.ts";
export { containsTerm } from "./evidence.ts";
export const MATCH_CREDIT = {
  strong: 1,
  partial: 0.5,
  transferable: 0.25,
  missing: 0,
  uncertain: 0,
} as const;
export const MIN_USABLE_CRITERIA = 2;
export const MIN_USABLE_COVERAGE = 0.5;

export function prepareRequirements(raw: unknown, job: string) {
  const parsed = RequirementsSchema.parse(raw);
  const units = sourceUnits(job, "j");
  if (units.length > 120 || units.some((unit) => unit.text.length > 2000))
    throw new Error("DOCUMENT_COMPLEXITY");
  // Accept valid rows independently: unknown or repeated unit IDs are ignored,
  // never allowed to discard the rest of an otherwise usable response.
  const ids = new Set<string>();
  parsed.units = parsed.units.filter((row) => {
    if (!units.some((unit) => unit.id === row.unitId) || ids.has(row.unitId)) return false;
    ids.add(row.unitId);
    return true;
  });
  const seen = new Map<string, Criterion>();
  const criteria: Criterion[] = [];
  const coverage = units.map((unit) => {
    const row = parsed.units.find((row) => row.unitId === unit.id);
    let kind = clearlyContextual(unit.text) ? ("context" as const) : (row?.kind ?? "uncertain");
    if (kind === "context" && requirementLike(unit.text)) kind = "uncertain";
    if (kind === "requirement" && !row?.criteria.length) kind = "uncertain";
    if (kind !== "context")
      for (const [index, item] of (row?.criteria ?? []).entries()) {
        // A keyword absent from its job unit is not job evidence: drop it, never score it.
        if (!containsTerm(unit.text, item.keyword)) continue;
        const category = requirementCategory(item.keyword, item.category);
        const scope = requirementScope(unit.text);
        const key = `${item.keyword.toLowerCase().replace(/\s+/g, " ")}${scope}`;
        const criterion = {
          ...item,
          priority: requirementPriority(unit.text, item.keyword, item.priority),
          category,
          id: `${unit.id}:${index}`,
          jobUnitId: unit.id,
          jobQuote: unit.text,
        };
        const previous = seen.get(key);
        if (previous) {
          if (previous.priority === "preferred" && criterion.priority === "required") {
            criteria[criteria.indexOf(previous)] = criterion;
            seen.set(key, criterion);
          }
          continue;
        }
        seen.set(key, criterion);
        criteria.push(criterion);
      }
    return { ...unit, kind };
  });
  if (criteria.length > 60) throw new Error("DOCUMENT_COMPLEXITY");
  const warnings = coverage.some((unit) => unit.kind === "uncertain")
    ? [
        "Some job content is unresolved. Its uncertainty is reported separately and reduces coverage confidence.",
      ]
    : [];
  if (!criteria.length) warnings.push("No usable candidate requirements were identified.");
  const groups = groupRequirements(criteria);
  return {
    criteria: groups.map((members) => members[0]),
    sourceCriteria: criteria,
    groups,
    coverage,
    warnings,
    targetRole: parsed.targetRole && containsTerm(job, parsed.targetRole) ? parsed.targetRole : "",
  };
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
  review.uncoveredJobUnitIds = review.uncoveredJobUnitIds.filter((id) =>
    jobUnits.some((unit) => unit.id === id),
  );
  // Matches for unknown criteria cannot earn credit; ignore them individually.
  draft.matches = draft.matches.filter((row) =>
    prepared.sourceCriteria.some((criterion) => criterion.id === row.criterionId),
  );
  const coverage = prepared.coverage.map((unit) => ({
    ...unit,
    kind:
      review.uncoveredJobUnitIds.includes(unit.id) && !clearlyContextual(unit.text)
        ? ("uncertain" as const)
        : unit.kind,
  }));
  const contributes = (id: string) =>
    prepared.sourceCriteria.some((criterion) => criterion.jobUnitId === id);
  const usableUnits = coverage.filter(
    (unit) => unit.kind === "requirement" && contributes(unit.id),
  ).length;
  const duplicateUnits = coverage.filter(
    (unit) => unit.kind === "requirement" && !contributes(unit.id),
  ).length;
  const unresolvedUnits = coverage.filter((unit) => unit.kind === "uncertain").length;
  const ratio = usableUnits + unresolvedUnits ? usableUnits / (usableUnits + unresolvedUnits) : 0;
  const usableCriteria = prepared.groups.filter((members) =>
    members.some(
      (criterion) =>
        coverage.find((unit) => unit.id === criterion.jobUnitId)?.kind === "requirement",
    ),
  ).length;
  const sufficient =
    usableCriteria >= MIN_USABLE_CRITERIA &&
    ratio >= MIN_USABLE_COVERAGE &&
    (resume.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) >= 6;
  const coverageSummary = {
    usableUnits,
    unresolvedUnits,
    contextUnits: coverage.filter((unit) => unit.kind === "context").length,
    duplicateUnits,
    usableCriteria,
    ratio,
    sufficient,
  };
  const warnings = unresolvedUnits
    ? [
        "Some job content needs review. The provisional estimate includes a coverage reduction; inspect the excerpts below.",
      ]
    : [];
  if (!sufficient)
    warnings.push(
      "Add a more detailed resume and at least two distinct candidate requirements, with half or more of the relevant job content usable for assessment.",
    );
  const skills = prepared.sourceCriteria.map((criterion) => {
    const rows = draft.matches.filter((row) => row.criterionId === criterion.id);
    const match = rows.length === 1 ? rows[0] : null;
    let status = match?.status ?? "uncertain";
    let evidenceWarning: string | null = null;
    // Invalid citations mean no evidence (and so no positive credit), not a failed analysis.
    const selected =
      (match?.resumeUnitIds.length
        ? resolveSources([...new Set(match.resumeUnitIds)], resumeUnits)
        : []) ?? [];
    const quote = selected.map((unit) => unit.text).join("\n");
    const verdicts = review.matches.filter((row) => row.criterionId === criterion.id);
    const verdict = verdicts.length === 1 ? verdicts[0] : null;
    const relation = semanticRelation(criterion.keyword, criterion.jobQuote, quote);
    if (
      !match ||
      coverage.find((unit) => unit.id === criterion.jobUnitId)?.kind !== "requirement"
    ) {
      status = "uncertain";
      evidenceWarning = "Requirement extraction or evidence is incomplete; no positive credit.";
    } else if (
      (status !== "missing" && status !== "uncertain") ||
      relation === "equivalent" ||
      relation === "partial" ||
      relation === "transferable"
    ) {
      if (
        !quote ||
        !verdict?.supported ||
        verdict.relation === "unsupported" ||
        verdict.relation === "uncertain" ||
        matchAmbiguous(resumeUnits, match.resumeUnitIds, criterion.keyword)
      ) {
        status = "uncertain";
        evidenceWarning =
          "The claim is limited, negated or unsupported by the cited evidence; no positive credit.";
      } else if (!credentialSupported(criterion.keyword, quote)) {
        status = "missing";
        evidenceWarning =
          "The required credential is not established by the cited resume evidence.";
      } else if (
        /^(?:Java|JavaScript|SQL|NoSQL|Python|Rust|C#|C\+\+|Salesforce|LeadSquared|HubSpot|Kubernetes|AWS|Azure)$/i.test(
          criterion.keyword,
        ) &&
        !containsTerm(quote, criterion.keyword)
      ) {
        status = "missing";
        evidenceWarning =
          "Related experience does not establish this specific technology or platform.";
      } else if (relation === "unrelated") {
        status = "missing";
        evidenceWarning = "The selected experience does not establish this requirement.";
      } else if (relation === "partial") {
        status = "partial";
        evidenceWarning =
          "Relevant experience is shown, but the more advanced requirement needs stronger evidence.";
      } else if (relation === "equivalent") {
        status = "strong";
        if (match?.status !== "strong")
          evidenceWarning =
            "The cited resume demonstrates the same competency using equivalent wording.";
      } else if (relation === "transferable" || verdict.relation === "transferable") {
        status = "transferable";
        evidenceWarning =
          "The cited experience is relevant but adjacent; limited transferable credit only.";
      } else if (
        status === "strong" &&
        !containsTerm(quote, criterion.keyword) &&
        relation !== "equivalent" &&
        verdict.relation !== "equivalent" &&
        verdict.relation !== "direct"
      ) {
        status = "partial";
        evidenceWarning =
          "Relevant experience is supported, but equivalence to the full requirement is not established.";
      }
    }
    if (
      /^[CR]$/i.test(criterion.keyword) &&
      ambiguousEvidence(criterion.jobQuote, criterion.keyword)
    ) {
      status = "uncertain";
      evidenceWarning =
        "A single-character skill needs explicit technical context; no positive credit.";
    }
    return {
      ...criterion,
      status,
      resumeUnitIds: selected.map((unit) => unit.id),
      resumeQuote: quote || null,
      evidenceWarning: evidenceWarning || match?.explanation || null,
    };
  });
  const scoredSkills = prepared.groups.map((members) => {
    const candidates = skills.filter((skill) => members.some((member) => member.id === skill.id));
    const best = [...candidates].sort(
      (a, b) =>
        MATCH_CREDIT[b.status] - MATCH_CREDIT[a.status] ||
        Number(b.status === "uncertain") - Number(a.status === "uncertain"),
    )[0];
    return {
      ...best,
      ...members[0],
      status: best.status,
      ...(members.length > 1
        ? { jobUnitIds: [...new Set(members.map((member) => member.jobUnitId))] }
        : {}),
      jobQuote: [...new Set(members.map((member) => member.jobQuote))].join("\n"),
      resumeUnitIds: best.resumeUnitIds,
      resumeQuote: best.resumeQuote,
      evidenceWarning: best.evidenceWarning,
    };
  });
  const breakdown = Object.entries(CATEGORIES).map(([category, spec]) => {
    const rows = scoredSkills.filter((row) => row.category === category);
    const total = rows.reduce((sum, row) => sum + (row.priority === "required" ? 1 : 0.25), 0);
    const earned = rows.reduce(
      (sum, row) => sum + (row.priority === "required" ? 1 : 0.25) * MATCH_CREDIT[row.status],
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
  // Criteria already represented in a category denominator receive zero there
  // when unresolved. Only unrepresented job units need a further coverage factor.
  // Repeated duties must not dilute the penalty for genuinely unassessed content.
  const representedUnits = new Set(prepared.criteria.map((criterion) => criterion.jobUnitId)).size;
  const unrepresentedUnresolved = coverage.filter(
    (unit) => unit.kind === "uncertain" && !contributes(unit.id),
  ).length;
  const scoringCoverage =
    representedUnits + unrepresentedUnresolved
      ? representedUnits / (representedUnits + unrepresentedUnresolved)
      : 0;
  const matchScore =
    sufficient && weight
      ? Math.round(
          (breakdown.reduce((sum, row) => sum + (row.score ?? 0) * row.weight, 0) / weight) *
            scoringCoverage,
        )
      : null;
  const writingWarnings: string[] = [];
  const bulletRewrites: { before: string; after: string; why: string; sourceUnitId: string }[] = [];
  const seenBullets = new Set<string>();
  for (const [index, item] of draft.bullets.entries()) {
    const source = resumeUnits.find((unit) => unit.id === item.sourceUnitId);
    const qualified =
      source &&
      qualificationContext(resumeUnits, source.id) !== source.text &&
      ambiguousEvidence(qualificationContext(resumeUnits, source.id), "");
    const safe =
      source &&
      !qualified &&
      !seenBullets.has(source.id) &&
      approvedWriting(review.bullets, index) &&
      !writingRisk(item.suggested, source.text, job, { reviewed: true }) &&
      source.text !== item.suggested;
    if (safe) {
      seenBullets.add(source.id);
      bulletRewrites.push({
        before: source.text,
        after: item.suggested,
        why: `Improves ${item.reason} while retaining the original facts.`,
        sourceUnitId: source.id,
      });
    } else
      writingWarnings.push(
        "An unsupported or ambiguous AI rewrite was omitted. Conservative alternatives, where shown, are generated independently from the original text.",
      );
  }
  for (const source of resumeUnits) {
    if (bulletRewrites.length >= 5) break;
    if (seenBullets.has(source.id) || qualificationContext(resumeUnits, source.id) !== source.text)
      continue;
    const alternative = conservativeRewrite(source.text);
    if (alternative) {
      seenBullets.add(source.id);
      bulletRewrites.push({
        before: source.text,
        after: alternative,
        why: "Conservative source-based alternative: clearer action wording; original facts and metrics retained.",
        sourceUnitId: source.id,
      });
    }
  }
  const coverLetterSources: { text: string; resumeQuotes: string[]; jobQuotes: string[] }[] = [];
  for (const [paragraphIndex, item] of draft.paragraphs.entries()) {
    const selected = resolveSources(item.resumeUnitIds, resumeUnits);
    const validJobIds =
      new Set(item.jobUnitIds).size === item.jobUnitIds.length &&
      item.jobUnitIds.every((id) => jobUnits.some((unit) => unit.id === id));
    const linked = skills.some(
      (row) =>
        MATCH_CREDIT[row.status] > 0 &&
        item.jobUnitIds.includes(row.jobUnitId) &&
        row.resumeUnitIds.some((id) => item.resumeUnitIds.includes(id)),
    );
    if (
      !selected ||
      !validJobIds ||
      !linked ||
      selected.some((unit) => qualificationContext(resumeUnits, unit.id) !== unit.text)
    ) {
      writingWarnings.push("An unsupported cover-letter claim was omitted.");
      continue;
    }
    const sentences = sourceUnits(item.text, "r");
    const individual =
      review.sentences?.filter((row) => row.paragraphIndex === paragraphIndex) ?? [];
    const kept = sentences.filter((sentence, sentenceIndex) => {
      const verdicts = individual.filter((row) => row.index === sentenceIndex);
      const approved = individual.length
        ? approvedWriting(verdicts, sentenceIndex)
        : approvedWriting(review.paragraphs, paragraphIndex);
      return (
        approved &&
        !writingRisk(sentence.text, selected.map((unit) => unit.text).join("\n"), job, {
          reviewed: true,
          allowOmissions: true,
        })
      );
    });
    if (kept.length < sentences.length)
      writingWarnings.push(
        "An unsupported cover-letter statement was omitted; supported statements were retained.",
      );
    if (kept.length)
      coverLetterSources.push({
        text: kept.map((sentence) => sentence.text).join(" "),
        resumeQuotes: selected.map((unit) => unit.text),
        jobQuotes: item.jobUnitIds.map((id) => jobUnits.find((unit) => unit.id === id)!.text),
      });
  }
  // Prefer independently constructed source facts over an empty letter. If no
  // positive job link exists, label them as background, never as met requirements.
  if (!coverLetterSources.length) {
    const linked = skills.filter((row) => MATCH_CREDIT[row.status] > 0);
    const ids = linked.length
      ? [...new Set(linked.flatMap((row) => row.resumeUnitIds))]
      : usableCriteria >= MIN_USABLE_CRITERIA
        ? resumeUnits.map((unit) => unit.id)
        : [];
    for (const id of ids) {
      if (coverLetterSources.length >= 3) break;
      const source = resumeUnits.find((unit) => unit.id === id)!;
      if (
        qualificationContext(resumeUnits, id) !== source.text ||
        ambiguousEvidence(source.text, "")
      )
        continue;
      const wording = conservativeRewrite(source.text) ?? source.text;
      if (
        !/^(?:Used|Utilized|Built|Developed|Created|Managed|Analy[sz]ed|Examined|Improved|Supported|Assisted|Coordinated|Helped|Designed)\b/i.test(
          wording,
        )
      )
        continue;
      const text = `I ${wording[0].toLowerCase()}${wording.slice(1)}`;
      if (!writingRisk(text, source.text, job, { reviewed: true, allowOmissions: true }))
        coverLetterSources.push({
          text,
          resumeQuotes: [source.text],
          jobQuotes: linked
            .filter((row) => row.resumeUnitIds.includes(id))
            .map((row) => row.jobQuote),
        });
    }
    if (!linked.length && coverLetterSources.length)
      writingWarnings.push(
        "This limited draft describes verified background without claiming the missing qualifications.",
      );
  }
  const coverLetter = coverLetterSources.length
    ? [
        "Dear hiring team,",
        prepared.targetRole
          ? `I am applying for the ${prepared.targetRole} position.`
          : "I am applying for this role.",
        ...coverLetterSources.map((item) => item.text),
        "Thank you for considering my application. I would welcome the opportunity to discuss how my experience relates to your team's needs.",
        "Best regards,\n[Your name]",
      ].join("\n\n")
    : "";
  const recommendations = scoredSkills.flatMap<{
    keyword: string;
    kind: "missing" | "evidence" | "wording";
    explanation: string;
  }>((skill) => {
    if (skill.status === "missing")
      return [
        {
          keyword: skill.keyword,
          kind: "missing" as const,
          explanation:
            "This job requirement has no supported resume evidence. Treat it as a development gap; add it only after gaining and documenting that experience.",
        },
      ];
    if (
      skill.status === "partial" ||
      skill.status === "transferable" ||
      skill.status === "uncertain"
    )
      return [
        {
          keyword: skill.keyword,
          kind: "evidence" as const,
          explanation:
            skill.status === "transferable"
              ? "Transferable experience is relevant, but the resume should explain its limits and connection to this requirement."
              : "Add specific, truthful examples of your existing work to substantiate this requirement; do not invent experience.",
        },
      ];
    if (!containsTerm(resume, skill.keyword))
      return [
        {
          keyword: skill.keyword,
          kind: "wording" as const,
          explanation:
            "Relevant experience is already supported using different terminology. This job term may clarify that experience if it accurately describes your work.",
        },
      ];
    return [];
  });
  return AnalysisSchema.parse({
    rubricVersion: RUBRIC_VERSION,
    matchScore,
    coverageSummary,
    verdict: sufficient
      ? "Provisional AI-assisted alignment estimate"
      : "More information is needed for a meaningful estimate",
    summary:
      "An explained estimate of the evidence in your documents, not an ATS result or hiring probability. Uncertainty and missing requirements receive no positive credit; review AI judgments before use.",
    warnings,
    coverage,
    breakdown,
    skills: scoredSkills,
    recommendations,
    missingKeywords: scoredSkills
      .filter((row) => row.status === "missing" && !containsTerm(resume, row.keyword))
      .map((row) => row.keyword),
    bulletRewrites,
    coverLetter,
    coverLetterSources,
    writingWarnings: [...new Set(writingWarnings)],
  });
}
