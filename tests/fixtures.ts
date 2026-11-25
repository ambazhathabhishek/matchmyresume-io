import { buildAnalysis } from "../src/lib/analysis.ts";
export const inputs = {
  resume: "Helped with testing the API.\nUsed Java in software development.",
  job: "Java software experience is required.\nAPI testing experience is preferred.",
};
export const requirements = {
  units: [
    {
      unitId: "j1",
      kind: "requirement",
      criteria: [{ keyword: "Java", category: "skills", priority: "required" }],
    },
    {
      unitId: "j2",
      kind: "requirement",
      criteria: [{ keyword: "API", category: "tools", priority: "preferred" }],
    },
  ],
};
export const draft = {
  matches: [
    { criterionId: "j1:0", status: "strong", resumeUnitIds: ["r2"] },
    { criterionId: "j2:0", status: "partial", resumeUnitIds: ["r1"] },
  ],
  bullets: [{ sourceUnitId: "r1", suggested: "Supported API testing.", reason: "conciseness" }],
  paragraphs: [{ text: "I supported API testing.", resumeUnitIds: ["r1"], jobUnitIds: ["j2"] }],
};
export const verdict = {
  index: 0,
  supported: true,
  preservesPolarity: true,
  preservesOwnership: true,
  preservesQualifications: true,
};
export const review = {
  uncoveredJobUnitIds: [],
  matches: [
    { criterionId: "j1:0", supported: true },
    { criterionId: "j2:0", supported: true },
  ],
  bullets: [verdict],
  paragraphs: [verdict],
};
export const fixtureAnalysis = () =>
  buildAnalysis(requirements, draft, review, inputs.resume, inputs.job);
