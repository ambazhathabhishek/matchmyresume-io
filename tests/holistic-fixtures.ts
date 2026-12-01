import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { HolisticCompletionSchema } from "../src/lib/holistic-analysis.ts";
import { CATEGORIES } from "../src/lib/analysis-schema.ts";
import { calibrationScenario } from "./scoring-calibration-fixtures.ts";
import { refinementScenario } from "./requirement-refinement-fixtures.ts";
import type { z } from "zod";
export const holisticInputs = {
  resume: "Helped with testing the API.\nUsed Java in software development.",
  job: "Java software experience is required.\nAPI testing experience is preferred.",
};
export const holisticCompletion: z.infer<typeof HolisticCompletionSchema> = {
  matchScore: 73,
  verdict: "Relevant technical background with limited testing ownership",
  summary:
    "The documents show relevant development experience and supporting API testing. The testing work is supportive rather than independently owned; this is a provisional assessment requiring review.",
  categories: [
    { category: "skills", score: 81, assessment: "Relevant source evidence." },
    { category: "experience", score: 62, assessment: "Supporting rather than lead ownership." },
    { category: "tools", score: 87, assessment: "Explicit source technologies." },
  ],
  skills: [
    {
      skill: "Java",
      category: "skills",
      priority: "required",
      status: "strong",
      jobUnitIds: ["j1"],
      resumeUnitIds: ["r2"],
      explanation: "Used Java in software development.",
    },
    {
      skill: "API",
      category: "tools",
      priority: "preferred",
      status: "partial",
      jobUnitIds: ["j2"],
      resumeUnitIds: ["r1"],
      explanation: "Helped with testing the API.",
    },
  ],
  bulletRewrites: [
    {
      sourceUnitId: "r1",
      after: "Supported API testing.",
      why: "More concise while preserving supporting ownership.",
    },
  ],
  coverLetter: [
    { text: "I supported API testing.", resumeUnitIds: ["r1"], jobUnitIds: ["j2"] },
    { text: "I used Java in software development.", resumeUnitIds: ["r2"], jobUnitIds: ["j1"] },
  ],
};
// Scores here are illustrative MOCK provider outputs, not calibration targets or
// live model benchmarks. Assertions verify that the application preserves them.
export const holisticCases = [
  "strong",
  "transferable",
  "moderate",
  "weak",
  "essential-gaps",
  "service",
  "finance",
  "software",
] as const;
export async function holisticScenario(kind: (typeof holisticCases)[number]) {
  const legacyKind =
    kind === "strong"
      ? "semantic"
      : kind === "transferable"
        ? "transferable"
        : kind === "moderate"
          ? "moderate"
          : kind === "weak"
            ? "weak"
            : "essential-gaps";
  const input = ["service", "finance", "software"].includes(kind)
    ? refinementScenario(kind === "service" ? "service-strong" : (kind as "finance" | "software"))
    : calibrationScenario(legacyKind);
  const scores = {
    strong: 87,
    transferable: 79,
    moderate: 54,
    weak: 11,
    "essential-gaps": 61,
    service: 88,
    finance: 39,
    software: 8,
  };
  const provider: z.infer<typeof HolisticCompletionSchema> = {
    matchScore: scores[kind],
    verdict: "Provisional recruiter-style document assessment",
    summary:
      "This assessment considers the specific role and the evidence in the complete resume. Review the cited strengths, transferable background and qualification gaps; alignment is not eligibility.",
    categories: Object.keys(CATEGORIES).map((category, i) => ({
      category: category as keyof typeof CATEGORIES,
      score: input.requirements.units.some((unit) =>
        unit.criteria.some((c) => c.category === category),
      )
        ? Math.max(0, scores[kind] - i * 7)
        : null,
      assessment: "Independent model category assessment, not an arithmetic component.",
    })),
    skills: input.draft.matches.flatMap((match) => {
      const [unitId, index] = match.criterionId.split(":");
      const requirement = input.requirements.units.find((row) => row.unitId === unitId)!.criteria[
        Number(index)
      ];
      if (requirement.keyword === "welcoming culture") return [];
      return [
        {
          skill: requirement.keyword,
          category: requirement.category,
          priority: requirement.priority,
          status: match.status,
          jobUnitIds: [unitId],
          resumeUnitIds: match.resumeUnitIds,
          explanation: match.resumeUnitIds.length
            ? "Review the original cited work and its relevance to this role."
            : "No supporting experience was identified for this requirement.",
        },
      ];
    }),
    bulletRewrites: [],
    coverLetter: [],
  };
  let calls = 0;
  const result = await runAnalysis(input, async (_stage, schema, _system, _input, normalize) => {
    calls++;
    return schema.parse(normalize!(provider));
  });
  return { input, provider, result, calls };
}
