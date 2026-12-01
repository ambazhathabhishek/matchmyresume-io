import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { compactCompletion } from "./fixtures.ts";
import type { CategorySchema, Draft, RequirementOutput } from "../src/lib/analysis-schema.ts";
import type { z } from "zod";

const criteria: [string, z.infer<typeof CategorySchema>, "required" | "preferred"][] = [
  ["Team management", "experience", "required"],
  ["Customer acquisition", "skills", "required"],
  ["Financial reporting", "skills", "required"],
  ["Stakeholder management", "experience", "required"],
  ["Project delivery", "experience", "required"],
  ["Excel", "tools", "required"],
  ["Business communication", "education", "preferred"],
  ["Retail operations", "domain", "preferred"],
];
const exact = [
  "Delivered team management across customer operations.",
  "Delivered customer acquisition through targeted outreach.",
  "Prepared financial reporting covering budgets and variances.",
  "Led stakeholder management with senior business stakeholders.",
  "Managed project delivery through completion.",
  "Used Excel to reconcile operating budgets.",
  "Delivered business communication through written briefings and presentations.",
  "Managed retail operations across branch locations.",
];
const equivalent = [
  "Led a cross-functional team across sales and operations.",
  "Delivered new client growth by winning new accounts.",
  "Prepared management reporting covering budgets and cost variances.",
  "Worked with senior business stakeholders to resolve delivery priorities.",
  "Coordinated projects through completion.",
  ...exact.slice(5),
];
export const calibrationCases = [
  "identical",
  "semantic",
  "transferable",
  "moderate",
  "weak",
  "essential-gaps",
] as const;
export type CalibrationCase = (typeof calibrationCases)[number];
export function calibrationScenario(kind: CalibrationCase) {
  const specs =
    kind === "essential-gaps"
      ? ([
          criteria[0],
          criteria[2],
          ["Python", "tools", "required"],
          ["Banking regulation", "domain", "required"],
          ["CPA license", "education", "required"],
          ["Master's degree in accounting", "education", "required"],
        ] as typeof criteria)
      : criteria;
  const lines =
    kind === "identical"
      ? exact
      : kind === "weak"
        ? ["Assisted with office filing and scheduled routine deliveries."]
        : [...equivalent];
  if (kind === "moderate") {
    lines[1] = "Scheduled routine appointments for office visitors.";
    lines[2] = "Organized staff attendance sheets.";
    lines[4] = "Maintained basic office supply lists.";
    lines[7] = "Worked in a community arts charity.";
  }
  if (kind === "transferable")
    lines[4] = "Supported project coordinators by tracking milestones and scheduling tasks.";
  const requirements: RequirementOutput = {
    units: specs.map(([keyword, category, priority], index) => ({
      unitId: `j${index + 1}`,
      kind: "requirement",
      criteria: [{ keyword, category, priority }],
    })),
  };
  const draft: Draft = {
    matches: specs.map((_, index) => {
      const missing =
        kind === "weak" ||
        (kind === "moderate" && [1, 2, 4, 7].includes(index)) ||
        (kind === "essential-gaps" && index >= 2);
      return {
        criterionId: `j${index + 1}:0`,
        status: missing
          ? "missing"
          : kind === "transferable" && index < 5
            ? "transferable"
            : "strong",
        resumeUnitIds: missing
          ? []
          : [`r${kind === "essential-gaps" && index === 1 ? 3 : index + 1}`],
      };
    }),
    bullets: [],
    paragraphs: [],
  };
  return {
    resume: lines.join("\n"),
    job: specs.map(([keyword, , priority]) => `${keyword} is ${priority}.`).join("\n"),
    requirements,
    draft,
  };
}
export async function evaluateCalibration(kind: CalibrationCase) {
  const scenario = calibrationScenario(kind);
  return runAnalysis(scenario, async (_stage, schema, _system, _input, normalize) =>
    schema.parse(normalize!(compactCompletion(scenario.requirements, scenario.draft))),
  );
}
