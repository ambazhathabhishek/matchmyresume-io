import assert from "node:assert/strict";
import test from "node:test";
import { prepareRequirements } from "../src/lib/analysis.ts";
import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { semanticRelation, sourceUnits } from "../src/lib/evidence.ts";
import { compactCompletion } from "./fixtures.ts";
import {
  evaluateRefinement,
  refinementScenario,
  serviceResume,
} from "./requirement-refinement-fixtures.ts";
import { calibrationCases, evaluateCalibration } from "./scoring-calibration-fixtures.ts";

const run = async (scenario: ReturnType<typeof refinementScenario>) =>
  runAnalysis(scenario, async (_stage, schema, _prompt, _input, normalize) =>
    schema.parse(normalize!(compactCompletion(scenario.requirements, scenario.draft))),
  );

test("equivalent duties consolidate while every source and essential qualification remains accounted for", async () => {
  const scenario = refinementScenario("service-strong");
  const prepared = prepareRequirements(scenario.requirements, scenario.job);
  assert.equal(
    prepared.sourceCriteria.length,
    15,
    "company values are context, not a mandatory candidate qualification",
  );
  assert.equal(prepared.criteria.length, 11);
  assert.equal(prepared.groups.flat().length, prepared.sourceCriteria.length);
  assert.deepEqual(
    prepared.groups.filter((rows) => rows.length > 1).map((rows) => rows.length),
    [3, 2, 2],
  );
  const result = await run(scenario);
  assert.equal(result.coverage.length, 16);
  assert.equal(
    result.coverageSummary.ratio,
    1,
    "consolidation cannot create a missing-coverage penalty",
  );
  assert.equal(result.coverageSummary.contextUnits, 1);
  assert.ok(result.skills.every((row) => row.status === "strong"));
  const resume = sourceUnits(scenario.resume, "r");
  for (const skill of result.skills) {
    const group = prepared.groups.find((rows) => rows[0].id === skill.id)!;
    if (group.length > 1)
      assert.deepEqual(skill.jobUnitIds, [...new Set(group.map((row) => row.jobUnitId))]);
    assert.equal(skill.jobQuote, [...new Set(group.map((row) => row.jobQuote))].join("\n"));
    assert.equal(
      skill.resumeQuote,
      skill.resumeUnitIds.map((id) => resume.find((unit) => unit.id === id)!.text).join("\n"),
    );
  }
  for (const keyword of [
    "Python",
    "safeguarding certification",
    "first point of contact",
    "customer issues",
    "referred customer issues",
  ])
    assert.ok(
      result.skills.some((row) => row.keyword === keyword),
      keyword,
    );
  assert.equal(result.skills.find((row) => row.keyword === "Excel")!.priority, "preferred");
  assert.ok(
    result.recommendations.every((row) => row.kind === "wording"),
    "supported synonyms are optional wording, not gaps",
  );
});

test("same resume produces job-specific requirements, evidence, scores and missing qualifications", async () => {
  const service = await evaluateRefinement("service-strong"),
    finance = await evaluateRefinement("finance"),
    software = await evaluateRefinement("software");
  for (const role of ["service-strong", "finance", "software"] as const)
    assert.equal(refinementScenario(role).resume, serviceResume);
  assert.ok(
    service.matchScore! > finance.matchScore! && finance.matchScore! > software.matchScore!,
  );
  assert.equal(software.matchScore, 0);
  assert.deepEqual(software.missingKeywords, [
    "Kubernetes",
    "Java",
    "AWS",
    "Software architecture",
    "Security certification",
  ]);
  assert.ok(
    !software.skills.some((row) => row.resumeQuote),
    "customer-service facts cannot establish software credentials",
  );
  assert.ok(finance.missingKeywords.includes("CPA license"));
  assert.ok(finance.missingKeywords.includes("Banking regulation"));
  assert.equal(
    finance.skills.find((row) => row.keyword === "Financial reporting")!.status,
    "partial",
    "service-performance reporting is not full financial reporting",
  );
  assert.notDeepEqual(
    service.skills.map((row) => row.keyword),
    finance.skills.map((row) => row.keyword),
  );
});

for (const name of ["service-strong", "service-moderate", "service-weak"] as const)
  test(`client-service benchmark is deterministic and preserves actual gaps: ${name}`, async () => {
    const result = await evaluateRefinement(name);
    assert.deepEqual(result, await evaluateRefinement(name));
    assert.notEqual(result.matchScore, null);
    if (name === "service-strong") assert.ok(result.skills.every((row) => row.status === "strong"));
    else if (name === "service-weak") {
      assert.equal(result.matchScore, 0);
      assert.ok(result.skills.every((row) => row.status === "missing"));
    } else {
      assert.ok(result.matchScore! > (await evaluateRefinement("service-weak")).matchScore!);
      assert.ok(result.matchScore! < (await evaluateRefinement("service-strong")).matchScore!);
      assert.ok(
        result.recommendations.some((row) => row.keyword === "Python" && row.kind === "missing"),
      );
      assert.ok(result.recommendations.some((row) => row.kind === "evidence"));
      assert.equal(
        result.skills.find((row) => row.keyword === "safeguarding certification")!.status,
        "missing",
      );
    }
  });

for (const name of calibrationCases)
  test(`previous six-pair calibration remains reproducible: ${name}`, async () => {
    const result = await evaluateCalibration(name);
    assert.deepEqual(result, await evaluateCalibration(name));
    assert.equal(result.skills.length, name === "essential-gaps" ? 6 : 8);
    if (name === "semantic")
      assert.equal(result.matchScore, (await evaluateCalibration("identical")).matchScore);
    if (name === "weak") assert.equal(result.matchScore, 0);
    if (name === "essential-gaps")
      assert.equal(result.skills.filter((row) => row.status === "missing").length, 4);
  });

test("different scope, ownership, channel, priority and named qualifications cannot be merged", () => {
  const entries = [
    ["Resolve customer issues.", "customer issues"],
    ["Assist with customer issues.", "customer issues"],
    ["Handle complex customer issues.", "customer issues"],
    ["Handle customer inquiries by telephone.", "customer inquiries"],
    ["Handle client enquiries by email.", "client enquiries"],
    ["Handle client enquiries, ideally.", "client enquiries"],
    ["Maintain CRM records using Salesforce.", "CRM records"],
    ["Maintain customer account information.", "customer account information"],
    ["Optimize CRM records.", "CRM records"],
    ["Prepare management reports on financial performance.", "management reports"],
    ["Deliver performance reporting for customer service.", "performance reporting"],
    ["A customer service certification is essential.", "customer service certification"],
    ["A safeguarding certification is required.", "safeguarding certification"],
  ];
  const raw = {
    units: entries.map(([, keyword], i) => ({
      unitId: `j${i + 1}`,
      kind: "requirement",
      criteria: [{ keyword, category: "skills", priority: "required" }],
    })),
  };
  const prepared = prepareRequirements(raw, entries.map(([text]) => text).join("\n"));
  assert.equal(
    prepared.criteria.length,
    entries.length,
    "even identical labels retain distinct scope",
  );
  assert.ok(prepared.groups.every((rows) => rows.length === 1));
  assert.ok(prepared.criteria.some((row) => row.priority === "preferred"));
  assert.equal(prepared.criteria.filter((row) => /certification/.test(row.keyword)).length, 2);
});

test("repeated positive duties cannot conceal a distinct missing requirement", async () => {
  const evaluate = async (repeated: boolean, unknown = false) => {
    const entries = [
      ["Respond to customer inquiries.", "customer inquiries"],
      ...(repeated
        ? [
            ["Handle client enquiries.", "client enquiries"],
            ["Answer customer questions.", "customer questions"],
          ]
        : []),
      ["Financial reporting is required.", "Financial reporting"],
      ["A CPA license is required.", "CPA license"],
    ];
    const requirementRows = entries.map(([, keyword], i) => ({
      unitId: `j${i + 1}`,
      kind: "requirement",
      criteria: [{ keyword, category: "skills", priority: "required" }],
    }));
    const draft = {
      matches: entries.map(([, keyword], i) => ({
        criterionId: `j${i + 1}:0`,
        status: /inquiries|enquiries|questions/.test(keyword) ? "strong" : "missing",
        resumeUnitIds: /inquiries|enquiries|questions/.test(keyword) ? ["r1"] : [],
      })),
      bullets: [],
      paragraphs: [],
    };
    return runAnalysis(
      {
        resume: "Handled client support enquiries for customers during daily service operations.",
        job:
          entries.map(([text]) => text).join("\n") +
          (unknown ? "\nAdditional candidate duties are unclear." : ""),
      },
      async (_stage, schema, _system, _input, normalize) =>
        schema.parse(normalize!(compactCompletion({ units: requirementRows }, draft))),
    );
  };
  const once = await evaluate(false),
    repeated = await evaluate(true);
  assert.equal(repeated.matchScore, once.matchScore);
  assert.equal(repeated.skills.length, once.skills.length);
  assert.deepEqual(repeated.missingKeywords, once.missingKeywords);
  assert.equal(
    (await evaluate(true, true)).matchScore,
    (await evaluate(false, true)).matchScore,
    "duplicate wording cannot dilute the coverage penalty for an unassessed requirement",
  );
});

test("semantic service evidence respects negation, completion, internal scope and unsupported sources", async () => {
  assert.equal(
    semanticRelation(
      "customer inquiries",
      "Respond to customer inquiries.",
      "Handled client support enquiries.",
    ),
    "equivalent",
  );
  assert.equal(
    semanticRelation(
      "CRM records",
      "Maintain CRM records.",
      "Maintained customer account information in Salesforce.",
    ),
    "equivalent",
  );
  assert.equal(
    semanticRelation(
      "performance reporting",
      "Prepare performance reporting.",
      "Prepared management reports covering service performance.",
    ),
    "equivalent",
  );
  assert.equal(
    semanticRelation("Project delivery", "Project delivery is required.", "Coordinated projects."),
    "partial",
  );
  assert.equal(
    semanticRelation(
      "stakeholder management",
      "Manage internal executive stakeholders.",
      "Managed client relationships.",
    ),
    "partial",
  );
  assert.equal(
    semanticRelation(
      "customer issues",
      "Resolve complex customer issues.",
      "Resolved customer problems.",
    ),
    "partial",
  );
  assert.equal(
    semanticRelation("CRM records", "Maintain CRM records.", "Improved conversion by 18%."),
    "unrelated",
  );
  const scenario = refinementScenario("service-strong");
  scenario.resume = scenario.resume.replace(
    "Handled client support enquiries",
    "Never handled client support enquiries",
  );
  const result = await run(scenario);
  assert.ok(
    result.skills
      .filter((row) => /inquiries|contact/.test(row.keyword))
      .every((row) => row.status === "uncertain"),
  );
  assert.ok(result.matchScore! < (await evaluateRefinement("service-strong")).matchScore!);
});

test("explicit qualifications and desirable attributes retain independent clause-level priority", () => {
  const job = "A safeguarding certification is required and Excel is desirable.";
  const result = prepareRequirements(
    {
      units: [
        {
          unitId: "j1",
          kind: "requirement",
          criteria: [
            { keyword: "safeguarding certification", category: "education", priority: "preferred" },
            { keyword: "Excel", category: "tools", priority: "required" },
          ],
        },
      ],
    },
    job,
  );
  assert.equal(
    result.criteria.find((row) => row.keyword === "safeguarding certification")!.priority,
    "required",
  );
  assert.equal(result.criteria.find((row) => row.keyword === "Excel")!.priority, "preferred");
});

test("evidence attached only to a repeated alias survives the live-path criterion lookup", async () => {
  const scenario = refinementScenario("service-strong");
  for (const index of [1, 3]) {
    scenario.draft.matches[index].status = "missing";
    scenario.draft.matches[index].resumeUnitIds = [];
  }
  const result = await run(scenario);
  const inquiries = result.skills.find((row) => row.keyword === "customer inquiries")!;
  assert.equal(inquiries.status, "strong");
  assert.deepEqual(inquiries.jobUnitIds, ["j2", "j4", "j5"]);
  assert.deepEqual(inquiries.resumeUnitIds, ["r1"]);
  assert.ok(
    !result.recommendations.some(
      (row) => row.keyword === inquiries.keyword && row.kind === "missing",
    ),
  );
});
