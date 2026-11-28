import { compactCompletion } from "./fixtures.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { marketingScenario } from "./functional-fixtures.ts";
import { buildAnalysis } from "../src/lib/analysis.ts";
import { writingRisk } from "../src/lib/writing.ts";

for (const kind of ["strong", "partial", "weak"] as const)
  test(`acceptance ${kind}: provisional scores, factual writing and useful gaps`, () => {
    const scenario = marketingScenario(kind);
    const result = scenario.result();
    assert.notEqual(result.matchScore, null);
    assert.deepEqual(
      result,
      scenario.result(),
      "same validated inputs reproduce the same estimate",
    );
    if (kind === "strong") {
      assert.ok(result.matchScore! >= 80);
      assert.ok(result.skills.filter((row) => row.status === "strong").length >= 6);
      assert.equal(result.breakdown.filter((row) => row.count).length, 5);
    } else if (kind === "partial") {
      assert.ok(result.matchScore! > 20 && result.matchScore! < 75);
      assert.ok(result.skills.some((row) => row.status === "missing"));
      assert.ok(result.skills.some((row) => row.status === "transferable"));
      assert.ok(result.recommendations.some((row) => row.kind === "missing"));
    } else {
      assert.equal(result.matchScore, 0);
      assert.ok(!result.coverLetter.includes("certification"));
      assert.ok(result.coverLetter.length > 0);
      assert.ok(result.coverLetterSources.every((paragraph) => paragraph.jobQuotes.length === 0));
      assert.ok(!result.bulletRewrites.some((row) => /Salesforce|certification/.test(row.after)));
    }
    if (kind !== "weak") {
      assert.ok(result.bulletRewrites.length >= 3);
      assert.ok(result.coverLetter.includes("CRM Marketing Manager"));
      assert.ok(result.coverLetterSources.length >= 2);
      assert.ok(result.recommendations.some((row) => row.kind === "wording"));
    }
  });
test("company, benefits and process context do not block a score; one unresolved excerpt reduces rather than cancels it", () => {
  const complete = marketingScenario("strong").result();
  const partial = marketingScenario("strong", true).result();
  assert.notEqual(partial.matchScore, null);
  assert.ok(partial.matchScore! < complete.matchScore!);
  assert.equal(partial.coverageSummary.unresolvedUnits, 1);
  assert.equal(partial.coverageSummary.contextUnits, 5);
  assert.equal(partial.warnings.length, 1);
});
test("semantic matches recognize CRM/analysis/email while unrelated dashboard evidence remains missing", () => {
  const result = marketingScenario("partial").result();
  for (const keyword of ["CRM", "Customer data analysis", "email campaigns"])
    assert.equal(result.skills.find((row) => row.keyword === keyword)?.status, "strong");
  assert.equal(result.skills.find((row) => row.keyword === "dashboards")?.status, "missing");
  assert.equal(result.skills.find((row) => row.keyword === "Collaborate")?.status, "transferable");
  const scenario = marketingScenario("strong");
  const job = scenario.job.replace("Manage CRM workflows.", "Optimize CRM workflows.");
  const result2 = buildAnalysis(
    scenario.requirements,
    scenario.draft,
    scenario.review,
    scenario.resume,
    job,
  );
  assert.equal(result2.skills.find((row) => row.keyword === "CRM")?.status, "partial");
});
test("writing accepts reviewed paraphrases but rejects new metrics, named facts, credentials and ownership", () => {
  const source = "Managed Salesforce and LeadSquared workflows for customer outreach.";
  assert.equal(
    writingRisk(
      "Coordinated Salesforce and LeadSquared workflows for customer outreach.",
      source,
      "",
      { reviewed: true },
    ),
    null,
  );
  for (const added of [
    "at Acme",
    "as a senior engineer",
    "with AWS certification",
    "increasing revenue by 90%",
    "independently",
  ])
    assert.ok(
      writingRisk(`${source.slice(0, -1)} ${added}.`, source, "", { reviewed: true }),
      added,
    );
  assert.ok(
    writingRisk("Led API testing.", "Helped with testing the API.", "", { reviewed: true }),
  );
  assert.ok(
    writingRisk("Managed Salesforce workflows.", "No Salesforce experience.", "", {
      reviewed: true,
    }),
  );
});
test("a rejected statement does not discard supported sentences or other letter paragraphs", () => {
  const scenario = marketingScenario("strong");
  scenario.draft.paragraphs[0].text += " I hold a PhD.";
  scenario.review.paragraphs[0].supported = false;
  const approved = {
    supported: true,
    preservesPolarity: true,
    preservesOwnership: true,
    preservesQualifications: true,
  };
  scenario.review.sentences = [
    { paragraphIndex: 0, index: 0, ...approved },
    { paragraphIndex: 0, index: 1, ...approved, supported: false },
  ];
  const result = scenario.result();
  assert.ok(result.coverLetter.includes("Salesforce"));
  assert.ok(result.coverLetter.includes("customer interactions"));
  assert.ok(!result.coverLetter.includes("PhD"));
  assert.ok(result.coverLetterSources.length >= 2);
});
test("insufficient extraction, excessive unresolved coverage and truly inadequate resumes cannot fabricate a score", () => {
  const scenario = marketingScenario("strong", true);
  const minimal = {
    units: scenario.requirements.units.map((unit) => ({
      ...unit,
      kind: "uncertain",
      criteria: [],
    })),
  };
  assert.equal(
    buildAnalysis(
      minimal,
      { matches: [], bullets: [], paragraphs: [] },
      { uncoveredJobUnitIds: [], matches: [], bullets: [], paragraphs: [] },
      scenario.resume,
      scenario.job,
    ).matchScore,
    null,
  );
  assert.equal(
    buildAnalysis(
      scenario.requirements,
      { matches: [], bullets: [], paragraphs: [] },
      scenario.review,
      "Hello",
      scenario.job,
    ).matchScore,
    null,
  );
});

test("qualification scope does not contaminate unrelated evidence, and two technical criteria can score", () => {
  const scenario = marketingScenario("partial");
  assert.equal(scenario.result().skills.find((row) => row.keyword === "CRM")?.status, "strong");
  const requirements = {
    units: ["C", "R"].map((keyword, index) => ({
      unitId: `j${index + 1}`,
      kind: "requirement",
      criteria: [{ keyword, category: "tools", priority: "required" }],
    })),
  };
  const draft = {
    matches: ["j1:0", "j2:0"].map((criterionId) => ({
      criterionId,
      status: "strong",
      resumeUnitIds: ["r1"],
    })),
    bullets: [],
    paragraphs: [],
  };
  const review = {
    uncoveredJobUnitIds: [],
    matches: draft.matches.map((row) => ({ criterionId: row.criterionId, supported: true })),
    bullets: [],
    paragraphs: [],
  };
  assert.equal(
    buildAnalysis(
      requirements,
      draft,
      review,
      "Developed software in C and R programming languages.",
      "C programming language experience is required.\nR programming language experience is required.",
    ).matchScore,
    100,
  );
  assert.ok(
    writingRisk("Optimized Salesforce workflows.", "Managed Salesforce workflows.", "", {
      reviewed: true,
    }),
  );
  assert.ok(
    writingRisk("Acme supported API testing.", "Supported API testing.", "", { reviewed: true }),
  );
  assert.ok(
    writingRisk("I am excited about this company.", "Supported API testing.", "", {
      reviewed: true,
      allowOmissions: true,
    }),
  );
});

test("semantic review cannot manufacture credentials or substitute JavaScript for Java", () => {
  const scenario = marketingScenario("strong");
  scenario.draft.matches[7].resumeUnitIds = ["r1"];
  const result = scenario.result();
  assert.equal(
    result.skills.find((row) => row.keyword === "Google Analytics certification")?.status,
    "missing",
  );
  const req = {
    units: [
      {
        unitId: "j1",
        kind: "requirement",
        criteria: [{ keyword: "Java", category: "tools", priority: "required" }],
      },
    ],
  };
  const matches = [{ criterionId: "j1:0", status: "strong", resumeUnitIds: ["r1"] }];
  const review = {
    uncoveredJobUnitIds: [],
    matches: [{ criterionId: "j1:0", supported: true, relation: "equivalent" }],
    bullets: [],
    paragraphs: [],
  };
  const java = buildAnalysis(
    req,
    { matches, bullets: [], paragraphs: [] },
    review,
    "Built JavaScript interfaces for a customer-facing application.",
    "Java programming experience is required.",
  );
  assert.equal(java.skills[0].status, "missing");
});

test("qualification list headers apply to subsequent cited units without leaking positive credit", () => {
  const requirements = {
    units: ["C", "R"].map((keyword, index) => ({
      unitId: `j${index + 1}`,
      kind: "requirement",
      criteria: [{ keyword, category: "tools", priority: "required" }],
    })),
  };
  const matches = ["j1:0", "j2:0"].map((criterionId, index) => ({
    criterionId,
    status: "strong",
    resumeUnitIds: [`r${index + 2}`],
  }));
  const review = {
    uncoveredJobUnitIds: [],
    matches: matches.map((row) => ({ criterionId: row.criterionId, supported: true })),
    bullets: [],
    paragraphs: [],
  };
  const result = buildAnalysis(
    requirements,
    { matches, bullets: [], paragraphs: [] },
    review,
    "No practical experience with the following.\nC programming language.\nR programming language.",
    "C programming language experience is required.\nR programming language experience is required.",
  );
  assert.equal(result.matchScore, 0);
  assert.ok(result.skills.every((row) => row.status === "uncertain"));
});

test("paraphrasing cannot change spelled metrics or numeric units", () => {
  assert.ok(
    writingRisk("Managed thirty campaigns.", "Managed three campaigns.", "", { reviewed: true }),
  );
  assert.ok(writingRisk("Supported 3 years.", "Supported 3 projects.", "", { reviewed: true }));
  assert.equal(
    writingRisk("Developed three campaigns.", "Built three campaigns.", "", { reviewed: true }),
    null,
  );
});

test("single-request pipeline returns strong, partial and weak results with local factual safeguards", async () => {
  const { runAnalysis } = await import("../src/lib/ai-workflow.ts");
  const scores: number[] = [];
  for (const kind of ["strong", "partial", "weak"] as const) {
    const scenario = marketingScenario(kind);
    let calls = 0;
    const result = await runAnalysis(scenario, async (stage, schema) => {
      assert.equal(stage, "analysis");
      calls++;
      return schema.parse(compactCompletion(scenario.requirements, scenario.draft));
    });
    assert.equal(calls, 1);
    assert.notEqual(result.matchScore, null);
    scores.push(result.matchScore!);
    assert.ok(result.bulletRewrites.length >= 2);
    assert.ok(result.coverLetter.length > 0);
    if (kind === "weak") assert.ok(result.skills.every((row) => row.status === "missing"));
    else assert.ok(result.skills.some((row) => row.status === "strong"));
    if (kind === "partial") assert.ok(result.recommendations.some((row) => row.kind === "missing"));
    for (const bullet of result.bulletRewrites)
      assert.equal(
        writingRisk(bullet.after, bullet.before, scenario.job, { reviewed: true }),
        null,
      );
  }
  assert.ok(scores[0] > scores[1] && scores[1] > scores[2]);
  assert.equal(scores[2], 0);
});
