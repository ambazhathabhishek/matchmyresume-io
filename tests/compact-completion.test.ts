import assert from "node:assert/strict";
import test from "node:test";
import { AnalysisCompletionSchema, expandCompletion } from "../src/lib/analysis-completion.ts";
import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { compactCompletion } from "./fixtures.ts";
import { sourceUnits } from "../src/lib/evidence.ts";
import { marketingScenario } from "./functional-fixtures.ts";

test("compact response cuts repeated metadata and preserves useful writing with realistic input lengths", async () => {
  const scenario = marketingScenario("strong");
  const payload = compactCompletion(scenario.requirements, scenario.draft);
  assert.ok(
    JSON.stringify(payload).length <
      JSON.stringify({ requirements: scenario.requirements, draft: scenario.draft }).length * 0.7,
  );
  const resume = `${scenario.resume}\n${Array.from({ length: 45 }, (_, i) => `Project ${i + 1}: Managed customer outreach workflows and prepared weekly campaign reports, documenting follow-up activities and coordinating delivery schedules with the account team while preserving customer preferences and internal review requirements.`).join("\n")}`;
  const job = `${scenario.job}\n${Array.from({ length: 20 }, (_, i) => `Our office location ${i + 1} offers benefits including flexible working arrangements, paid leave, training resources and health coverage, with an interview process explained separately to applicants.`).join("\n")}`;
  assert.ok(resume.length > 10_000 && job.length > 4000);
  payload.context.push(
    ...sourceUnits(job, "j")
      .slice(sourceUnits(scenario.job, "j").length)
      .map((unit) => unit.id),
  );
  let calls = 0;
  const result = await runAnalysis({ resume, job }, async (_stage, schema) => {
    calls++;
    return schema.parse(payload);
  });
  assert.equal(calls, 1);
  assert.equal(result.skills.length, 8);
  assert.equal(result.coverageSummary.unresolvedUnits, 0);
  assert.ok(result.matchScore! >= 80);
  assert.ok(result.bulletRewrites.length >= 3 && result.bulletRewrites.length <= 5);
  assert.ok(result.coverLetter.includes("CRM Marketing Manager"));
});

test("sixty compact criteria retain all missing requirements without verbose JSON", async () => {
  const requirements = Array.from({ length: 60 }, (_, i) => [
    `j${i + 1}`,
    `Tool${i + 1}`,
    "tools",
    "required",
  ]);
  const payload = AnalysisCompletionSchema.parse({
    requirements,
    context: [],
    matches: requirements.map((_, index) => [index, "missing", []]),
    bullets: [],
    letter: [],
  });
  assert.ok(
    JSON.stringify(payload).length < 6000,
    "synthetic JSON character count, not measured provider tokens",
  );
  const result = await runAnalysis(
    {
      resume: "Managed general office scheduling and prepared administrative notes.",
      job: requirements
        .map(([id, keyword]) => `${keyword} experience is required for project ${id}.`)
        .join("\n"),
    },
    async (_stage, schema) => schema.parse(payload),
  );
  assert.equal(result.skills.length, 60);
  assert.equal(result.matchScore, 0);
  assert.equal(result.missingKeywords.length, 60);
});

test("compact parsing rejects conflicting context, broken indices and oversized writing", () => {
  const scenario = marketingScenario("strong");
  const payload = compactCompletion(scenario.requirements, scenario.draft);
  const requirementId = String(payload.requirements[0][0]);
  const conflicting = expandCompletion({
    ...payload,
    context: [...payload.context, requirementId],
  });
  assert.equal(
    conflicting.requirements.units.find((unit) => unit.unitId === requirementId)?.kind,
    "requirement",
    "a requirement unit also listed as context stays a requirement",
  );
  assert.deepEqual(
    expandCompletion({ ...payload, matches: [[59, "strong", ["r1"]]] }).draft.matches,
    [],
    "a match pointing at no requirement is dropped",
  );
  assert.equal(
    AnalysisCompletionSchema.safeParse({
      ...payload,
      bullets: Array(6).fill(["r1", "Invented bullet", "clarity"]),
    }).success,
    false,
  );
});
