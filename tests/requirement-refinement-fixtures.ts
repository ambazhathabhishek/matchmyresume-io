import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { prepareRequirements } from "../src/lib/analysis.ts";
import { sourceUnits } from "../src/lib/evidence.ts";
import { compactCompletion } from "./fixtures.ts";
import type { CategorySchema, Draft, RequirementOutput } from "../src/lib/analysis-schema.ts";
import type { z } from "zod";
type Spec = [string, string, z.infer<typeof CategorySchema>];
const service: Spec[] = [
  ["We value a welcoming culture.", "welcoming culture", "skills"],
  ["Respond to customer inquiries.", "customer inquiries", "skills"],
  ["Act as the first point of contact for customers.", "first point of contact", "skills"],
  ["Handle client enquiries.", "client enquiries", "skills"],
  ["Answer customer questions.", "customer questions", "skills"],
  ["Resolve referred customer issues.", "customer issues", "skills"],
  ["Assist with referred customer issues.", "referred customer issues", "skills"],
  ["Maintain CRM records.", "CRM records", "tools"],
  ["Manage customer account information.", "customer account information", "tools"],
  ["Prepare management reports on service performance.", "management reports", "experience"],
  ["Deliver performance reporting for customer service.", "performance reporting", "experience"],
  ["Coordinate projects through completion.", "Coordinate projects", "experience"],
  [
    "Manage customer relationships and stakeholder management.",
    "stakeholder management",
    "experience",
  ],
  ["Python programming is essential.", "Python", "tools"],
  ["A safeguarding certification is required.", "safeguarding certification", "education"],
  ["Excel is desirable.", "Excel", "tools"],
];
export const serviceResume = [
  "Handled client support enquiries and served as the initial contact for customers.",
  "Resolved customer problems and assisted with referred customer cases.",
  "Maintained customer account records in Salesforce.",
  "Prepared management reports on service performance using Excel.",
  "Coordinated projects through completion and managed client relationships.",
  "Used Python to process administrative records.",
  "Hold safeguarding certification.",
].join("\n");
export function refinementScenario(
  kind: "service-strong" | "service-moderate" | "service-weak" | "software" | "finance",
) {
  const specs: Spec[] =
    kind === "software"
      ? [
          ["Kubernetes operations is required.", "Kubernetes", "tools"],
          ["Java programming is required.", "Java", "tools"],
          ["AWS deployment is required.", "AWS", "tools"],
          ["Software architecture experience is required.", "Software architecture", "experience"],
          ["Security certification is required.", "Security certification", "education"],
        ]
      : kind === "finance"
        ? [
            ["Financial reporting is required.", "Financial reporting", "skills"],
            ["Team management is required.", "Team management", "experience"],
            ["Excel is required.", "Excel", "tools"],
            ["CPA license is required.", "CPA license", "education"],
            ["Banking regulation is required.", "Banking regulation", "domain"],
          ]
        : service;
  const lines = serviceResume.split("\n");
  if (kind === "service-moderate") {
    lines[1] = "Scheduled office appointments and processed incoming mail.";
    lines[4] = "Tracked project milestones and prepared routine task lists.";
    lines[5] = "Used spreadsheets for simple administrative records.";
    lines[6] = "Completed office induction training.";
  }
  const resume =
    kind === "service-weak"
      ? "Assisted with stock counts and maintained a list of office supplies."
      : lines.join("\n");
  const job = specs.map(([text]) => text).join("\n");
  const requirements: RequirementOutput = {
    units: specs.map(([, keyword, category], index) => ({
      unitId: `j${index + 1}`,
      kind: "requirement",
      criteria: [{ keyword, category, priority: "required" }],
    })),
  };
  const serviceRefs = [
    [],
    ["r1"],
    ["r1"],
    ["r1"],
    ["r1"],
    ["r2"],
    ["r2"],
    ["r3"],
    ["r3"],
    ["r4"],
    ["r4"],
    ["r5"],
    ["r5"],
    ["r6"],
    ["r7"],
    ["r4"],
  ];
  const draft: Draft = {
    matches: specs.map((_, index) => {
      const missing =
        kind === "software" ||
        kind === "service-weak" ||
        (kind === "finance" && ![0, 2].includes(index)) ||
        (kind === "service-moderate" && [0, 5, 6, 12, 13, 14].includes(index)) ||
        (kind === "service-strong" && index === 0);
      const refs = kind === "finance" ? ["r4"] : serviceRefs[index];
      return {
        criterionId: `j${index + 1}:0`,
        status: missing
          ? "missing"
          : (kind === "finance" && index === 2) || index >= 13
            ? "strong"
            : "partial",
        resumeUnitIds: missing ? [] : refs,
      };
    }),
    bullets: [],
    paragraphs: [],
  };
  return { resume, job, requirements, draft };
}
export async function evaluateRefinement(kind: Parameters<typeof refinementScenario>[0]) {
  const scenario = refinementScenario(kind);
  return runAnalysis(scenario, async (_stage, schema, _system, _input, normalize) =>
    schema.parse(normalize!(compactCompletion(scenario.requirements, scenario.draft))),
  );
}
export function requirementCount(kind: Parameters<typeof refinementScenario>[0]) {
  const s = refinementScenario(kind);
  return {
    extracted: s.requirements.units.flatMap((row) => row.criteria).length,
    prepared: prepareRequirements(s.requirements, s.job).criteria.length,
    sourceUnits: sourceUnits(s.job, "j").length,
  };
}
