import assert from "node:assert/strict";
import test from "node:test";
import { buildAnalysis, prepareRequirements, containsTerm } from "../src/lib/analysis.ts";
import { sourceUnits } from "../src/lib/evidence.ts";
import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { inputs, requirements, draft, review, compactCompletion } from "./fixtures.ts";
const copy = <T>(value: T): T => structuredClone(value);

test("deterministic rubric combines unrounded category scores with applicable weights and provisional coverage", () => {
  const result = buildAnalysis(requirements, draft, review, inputs.resume, inputs.job);
  assert.equal(result.matchScore, 86); // (100*40 + 50*15) / 55
  assert.equal(result.breakdown.find((row) => row.category === "Domain knowledge")?.score, null);
  assert.deepEqual(result, buildAnalysis(requirements, draft, review, inputs.resume, inputs.job));
});
test("preferred requirements weigh one quarter within a category", () => {
  const req = copy(requirements);
  req.units[1].criteria[0].category = "skills";
  const evidence = copy(draft);
  evidence.matches[1].status = "missing";
  evidence.matches[1].resumeUnitIds = [];
  assert.equal(buildAnalysis(req, evidence, review, inputs.resume, inputs.job).matchScore, 80);
});
test("insufficient usable extraction withholds a score and exact duplicate criteria are counted once", () => {
  const variants = [
    { units: [requirements.units[0]] },
    { units: [requirements.units[0], { unitId: "j2", kind: "uncertain", criteria: [] }] },
    { units: [requirements.units[0], { ...requirements.units[1], criteria: [] }] },
  ];
  for (const value of variants) {
    const prepared = prepareRequirements(value, inputs.job);
    assert.ok(prepared.warnings.length);
    const limited = { ...draft, matches: [draft.matches[0]] };
    assert.equal(buildAnalysis(value, limited, review, inputs.resume, inputs.job).matchScore, null);
  }
  const duplicate = copy(requirements);
  duplicate.units[1].criteria[0].keyword = "Java";
  assert.ok(
    prepareRequirements(duplicate, inputs.job).criteria.every(
      (row) => !(row.jobUnitId === duplicate.units[1].unitId && row.keyword === "Java"),
    ),
    "a keyword not present in its job unit is dropped",
  );
  const longJob = "Java experience is required.\nJava experience is required.";
  assert.equal(
    buildAnalysis(
      { units: [requirements.units[0], { ...requirements.units[0], unitId: "j2" }] },
      { ...draft, matches: [draft.matches[0]] },
      review,
      inputs.resume,
      longJob,
    ).matchScore,
    null,
  );
});
test("independent coverage objections prevent a matched subset producing a high score", () => {
  const result = buildAnalysis(
    requirements,
    draft,
    { ...review, uncoveredJobUnitIds: ["j2"] },
    inputs.resume,
    inputs.job,
  );
  assert.equal(result.matchScore, null);
});
test("requirement-like context cannot silently disappear from the denominator", () => {
  const req = copy(requirements);
  req.units[1] = { unitId: "j2", kind: "context", criteria: [] };
  assert.ok(prepareRequirements(req, inputs.job).warnings.length);
});
test("all source units retain exact offsets and full negated clauses", () => {
  const source = "  No Java experience.\nUsed C++ and .NET for software development.";
  const units = sourceUnits(source, "r");
  assert.equal(units[0].text, "No Java experience.");
  for (const unit of units) assert.equal(source.slice(unit.start, unit.end), unit.text);
  assert.ok(units.some((unit) => unit.text.includes(".NET")));
});
test("negated, limited and aspirational experience never receives positive credit", () => {
  for (const resume of [
    "No Java software experience.",
    "Limited Java software experience.",
    "Seeking Java software experience.",
  ]) {
    const result = buildAnalysis(
      { units: [requirements.units[0]] },
      {
        matches: [{ criterionId: "j1:0", status: "strong", resumeUnitIds: ["r1"] }],
        bullets: [],
        paragraphs: [],
      },
      { uncoveredJobUnitIds: [], matches: [review.matches[0]], bullets: [], paragraphs: [] },
      resume,
      requirements.units[0] ? "Java software experience is required." : "",
    );
    assert.equal(result.skills[0].status, "uncertain");
    assert.equal(result.matchScore, null, "one criterion is insufficient for an overall estimate");
  }
});
test("whole units prevent arbitrary quotation fragments and missing evidence receives zero", () => {
  const bad = copy(draft);
  bad.matches[0].resumeUnitIds = ["Java experience"];
  const invalid = buildAnalysis(requirements, bad, review, inputs.resume, inputs.job).skills[0];
  assert.deepEqual(invalid.resumeUnitIds, [], "unknown citations are not evidence");
  assert.equal(invalid.resumeQuote, null);
  assert.notEqual(invalid.status, "strong", "invalid citations earn no positive credit");
  const missing = { ...draft, matches: [draft.matches[1]] };
  assert.equal(
    buildAnalysis(requirements, missing, review, inputs.resume, inputs.job).skills[0].status,
    "uncertain",
  );
});
test("C and R technical skills work without matching C++, C-level or R&D", () => {
  for (const keyword of ["C", "R"]) {
    const source = `${keyword} programming language experience.`;
    const result = buildAnalysis(
      {
        units: [
          {
            unitId: "j1",
            kind: "requirement",
            criteria: [{ keyword, category: "tools", priority: "required" }],
          },
        ],
      },
      {
        matches: [{ criterionId: "j1:0", status: "strong", resumeUnitIds: ["r1"] }],
        bullets: [],
        paragraphs: [],
      },
      { uncoveredJobUnitIds: [], matches: [review.matches[0]], bullets: [], paragraphs: [] },
      source,
      source,
    );
    assert.equal(result.skills[0].status, "strong");
    assert.equal(result.matchScore, null, "a single criterion does not meet the minimum threshold");
  }
  for (const [source, keyword] of [
    ["C++", "C"],
    ["C-level", "C"],
    ["R&D", "R"],
    ["JavaScript", "Java"],
    ["NoSQL", "SQL"],
  ])
    assert.equal(containsTerm(source, keyword), false);
  assert.equal(containsTerm("C# and .NET", "C#"), true);
  assert.equal(containsTerm("C# and .NET", ".NET"), true);
});
test("all-context or empty extraction cannot produce a numeric score", () => {
  const result = buildAnalysis(
    { units: [{ unitId: "j1", kind: "context", criteria: [] }] },
    { matches: [], bullets: [], paragraphs: [] },
    { uncoveredJobUnitIds: [], matches: [], bullets: [], paragraphs: [] },
    inputs.resume,
    "Welcome to our company.",
  );
  assert.equal(result.matchScore, null);
  assert.equal(
    result.coverLetter,
    "",
    "a company introduction alone is not a job to tailor a letter to",
  );
});
test("workflow uses one combined completion followed by local validation and scoring", async () => {
  const stages: string[] = [];
  const result = await runAnalysis(inputs, async (stage, schema, _prompt, data) => {
    stages.push(stage);
    assert.ok(JSON.stringify(data).includes("Helped with testing"));
    return schema.parse(compactCompletion(requirements, draft));
  });
  assert.deepEqual(stages, ["analysis"]);
  assert.equal(result.matchScore, 86);
});
test("overlong or truncated source processing fails before paid calls", async () => {
  let calls = 0;
  await assert.rejects(
    () =>
      runAnalysis({ resume: "x".repeat(2001), job: inputs.job }, async () => {
        calls++;
        throw new Error();
      }),
    /DOCUMENT_COMPLEXITY/,
  );
  assert.equal(calls, 0);
});
