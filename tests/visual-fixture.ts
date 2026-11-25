// Synthetic data exclusively for responsive browser checks and review screenshots.
// Never imported by application code or used as an unavailable-service fallback.
import { buildAnalysis } from "../src/lib/analysis.ts";
import type { RequirementOutput, Draft, Review } from "../src/lib/analysis-schema";
export const visualInputs = {
  resume: [
    "Frontend engineer with 5 years of experience building accessible web applications.",
    "Built React and TypeScript interfaces for a subscription analytics product.",
    "Improved performance by 28% through code splitting and asset optimization.",
    "Supported API testing and documented component behaviors.",
    "Used Git and CI pipelines to ship reviewed changes.",
    "Designed interfaces that follow WCAG accessibility standards.",
    "Collaborated with product designers using Figma.",
    "Learning Python for data analysis.",
  ].join("\n"),
  job: [
    "Build production React and TypeScript interfaces.",
    "Improve performance and maintain accessible interfaces using WCAG standards.",
    "Collaborate using Git and CI pipelines.",
    "Experience with automated testing using Playwright is preferred.",
    "Use Figma to collaborate with product designers.",
    "Python programming experience is preferred.",
    "Knowledge of financial services is preferred.",
  ].join("\n"),
};
const requirements: RequirementOutput = {
  units: [
    {
      unitId: "j1",
      kind: "requirement",
      criteria: [
        { keyword: "React", category: "skills", priority: "required" },
        { keyword: "TypeScript", category: "tools", priority: "required" },
      ],
    },
    {
      unitId: "j2",
      kind: "requirement",
      criteria: [
        { keyword: "performance", category: "experience", priority: "required" },
        { keyword: "WCAG", category: "skills", priority: "required" },
      ],
    },
    {
      unitId: "j3",
      kind: "requirement",
      criteria: [{ keyword: "Git", category: "tools", priority: "required" }],
    },
    {
      unitId: "j4",
      kind: "requirement",
      criteria: [{ keyword: "Playwright", category: "tools", priority: "preferred" }],
    },
    {
      unitId: "j5",
      kind: "requirement",
      criteria: [{ keyword: "Figma", category: "experience", priority: "required" }],
    },
    {
      unitId: "j6",
      kind: "requirement",
      criteria: [{ keyword: "Python", category: "tools", priority: "preferred" }],
    },
    {
      unitId: "j7",
      kind: "requirement",
      criteria: [{ keyword: "financial services", category: "domain", priority: "preferred" }],
    },
  ],
};
const draft: Draft = {
  matches: [
    { criterionId: "j1:0", status: "strong", resumeUnitIds: ["r2"] },
    { criterionId: "j1:1", status: "strong", resumeUnitIds: ["r2"] },
    { criterionId: "j2:0", status: "strong", resumeUnitIds: ["r3"] },
    { criterionId: "j2:1", status: "strong", resumeUnitIds: ["r6"] },
    { criterionId: "j3:0", status: "strong", resumeUnitIds: ["r5"] },
    { criterionId: "j4:0", status: "partial", resumeUnitIds: ["r4"] },
    { criterionId: "j5:0", status: "strong", resumeUnitIds: ["r7"] },
    { criterionId: "j6:0", status: "uncertain", resumeUnitIds: ["r8"] },
    { criterionId: "j7:0", status: "missing", resumeUnitIds: [] },
  ],
  bullets: [
    {
      sourceUnitId: "r2",
      suggested: "Developed React and TypeScript interfaces for a subscription analytics product.",
      reason: "professional wording",
    },
    {
      sourceUnitId: "r3",
      suggested: "Enhanced performance by 28% through code splitting and asset optimization.",
      reason: "clarity",
    },
  ],
  paragraphs: [
    {
      text: "I built React and TypeScript interfaces for a subscription analytics product.",
      resumeUnitIds: ["r2"],
      jobUnitIds: ["j1"],
    },
    {
      text: "I improved performance by 28% through code splitting and asset optimization.",
      resumeUnitIds: ["r3"],
      jobUnitIds: ["j2"],
    },
  ],
};
const approved = {
  supported: true,
  preservesPolarity: true,
  preservesOwnership: true,
  preservesQualifications: true,
};
const review: Review = {
  uncoveredJobUnitIds: [],
  matches: draft.matches.map((match) => ({ criterionId: match.criterionId, supported: true })),
  bullets: draft.bullets.map((_, index) => ({ index, ...approved })),
  paragraphs: draft.paragraphs.map((_, index) => ({ index, ...approved })),
};
export function visualAnalysis() {
  return buildAnalysis(requirements, draft, review, visualInputs.resume, visualInputs.job);
}
