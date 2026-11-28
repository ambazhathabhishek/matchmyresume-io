import type { Draft, RequirementOutput, Review } from "../src/lib/analysis-schema.ts";
import { sourceUnits } from "../src/lib/evidence.ts";
import { buildAnalysis } from "../src/lib/analysis.ts";
export function marketingScenario(kind: "strong" | "partial" | "weak", ambiguous = false) {
  const job = [
    "Role: CRM Marketing Manager.",
    "We are a financial technology company serving local businesses.",
    "Manage CRM workflows.",
    "Customer data analysis experience is required.",
    "Build segmented automated email campaigns.",
    "Develop dashboards for campaign reporting.",
    "Collaborate across teams.",
    "Three years of campaign management experience is required.",
    "Financial services industry knowledge is preferred.",
    "Google Analytics certification is preferred.",
    "Benefits include health insurance and paid leave.",
    "Our interview process includes two conversations.",
    "Our office is in Bristol.",
    ...(ambiguous ? ["Stakeholder expectations may vary."] : []),
  ].join("\n");
  const strong = [
    "Managed Salesforce and LeadSquared workflows for customer outreach.",
    "Analyzed customer interactions to identify insights.",
    "Built segmented and automated email campaigns.",
    "Developed dashboards for campaign reporting.",
    "Collaborated with sales and product teams.",
    "Managed campaign delivery for 4 years.",
    "Worked in financial services.",
    "Hold Google Analytics certification.",
    "Improved campaign conversion by 18%.",
  ];
  const partial = [
    strong[0],
    strong[1],
    strong[2],
    "Supported team coordination in retail operations.",
    "Improved conversion by 12%.",
    "Learning Python for future projects.",
  ];
  const resume = (
    kind === "strong"
      ? strong
      : kind === "partial"
        ? partial
        : [
            "Assisted with stock checks at a local retail store.",
            "Used spreadsheets for product lists and delivery records.",
          ]
  ).join("\n");
  const keywords = [
    "CRM",
    "Customer data analysis",
    "email campaigns",
    "dashboards",
    "Collaborate",
    "campaign management",
    "Financial services",
    "Google Analytics certification",
  ];
  const units = sourceUnits(job, "j");
  const requirements: RequirementOutput = {
    targetRole: "CRM Marketing Manager",
    units: units.map((unit) => {
      const keyword = unit.text.startsWith("Role:")
        ? undefined
        : keywords.find((word) => unit.text.includes(word));
      return {
        unitId: unit.id,
        kind: keyword
          ? "requirement"
          : unit.text.startsWith("Stakeholder")
            ? "uncertain"
            : "context",
        criteria: keyword
          ? [
              {
                keyword,
                category: "skills",
                priority: /preferred/.test(unit.text) ? "preferred" : "required",
              },
            ]
          : [],
      };
    }),
  };
  const ids = keywords.map(
    (keyword) =>
      `${units.find((unit) => !unit.text.startsWith("Role:") && unit.text.includes(keyword))!.id}:0`,
  );
  const draft: Draft = {
    matches: ids.map((criterionId, index) => ({
      criterionId,
      status:
        kind === "weak" || (kind === "partial" && index >= 5)
          ? "missing"
          : kind === "partial" && index === 4
            ? "transferable"
            : "strong",
      resumeUnitIds:
        kind === "weak" || (kind === "partial" && index >= 5)
          ? []
          : [
              `r${kind === "partial" && index === 3 ? 5 : kind === "partial" && index === 4 ? 4 : index + 1}`,
            ],
    })),
    bullets:
      kind === "weak"
        ? []
        : [
            {
              sourceUnitId: "r1",
              suggested: "Coordinated Salesforce and LeadSquared workflows for customer outreach.",
              reason: "professional wording",
            },
            {
              sourceUnitId: "r2",
              suggested: "Examined customer interactions to uncover insights.",
              reason: "clarity",
            },
            {
              sourceUnitId: "r3",
              suggested: "Developed segmented and automated email campaigns.",
              reason: "conciseness",
            },
          ],
    paragraphs:
      kind === "weak"
        ? []
        : [
            {
              text: "I coordinated Salesforce and LeadSquared workflows for customer outreach.",
              resumeUnitIds: ["r1"],
              jobUnitIds: [ids[0].split(":")[0]],
            },
            {
              text: "I examined customer interactions to uncover insights.",
              resumeUnitIds: ["r2"],
              jobUnitIds: [ids[1].split(":")[0]],
            },
            {
              text: "I developed segmented and automated email campaigns.",
              resumeUnitIds: ["r3"],
              jobUnitIds: [ids[2].split(":")[0]],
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
    matches: ids.map((criterionId, index) => ({
      criterionId,
      supported: true,
      relation: kind === "partial" && index === 4 ? "transferable" : "equivalent",
    })),
    bullets: draft.bullets.map((_, index) => ({ index, ...approved })),
    paragraphs: draft.paragraphs.map((_, index) => ({ index, ...approved })),
  };
  return {
    resume,
    job,
    requirements,
    draft,
    review,
    result: () => buildAnalysis(requirements, draft, review, resume, job),
  };
}
