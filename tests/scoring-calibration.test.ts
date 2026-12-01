import assert from "node:assert/strict";
import test from "node:test";
import {
  calibrationCases,
  calibrationScenario,
  evaluateCalibration,
} from "./scoring-calibration-fixtures.ts";
import { buildAnalysis } from "../src/lib/analysis.ts";
import { semanticRelation, sourceUnits } from "../src/lib/evidence.ts";
import { CATEGORIES } from "../src/lib/analysis-schema.ts";
import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { compactCompletion } from "./fixtures.ts";

for (const kind of calibrationCases)
  test(`calibration benchmark: ${kind}`, async () => {
    const scenario = calibrationScenario(kind);
    const result = await evaluateCalibration(kind);
    assert.deepEqual(
      result,
      await evaluateCalibration(kind),
      "same synthetic criteria and evidence reproduce the result",
    );
    assert.notEqual(result.matchScore, null);
    assert.equal(result.skills.length, scenario.requirements.units.length);
    assert.equal(result.coverageSummary.ratio, 1);
    const resume = sourceUnits(scenario.resume, "r");
    for (const criterion of result.skills) {
      assert.equal(
        criterion.jobQuote,
        scenario.job.split("\n")[Number(criterion.jobUnitId.slice(1)) - 1],
      );
      if (criterion.resumeQuote)
        assert.equal(
          criterion.resumeQuote,
          criterion.resumeUnitIds
            .map((id) => resume.find((unit) => unit.id === id)!.text)
            .join("\n"),
        );
    }
    assert.deepEqual(
      result.breakdown.map((row) => row.weight),
      Object.values(CATEGORIES).map((row) => row.weight),
    );
    assert.ok(result.summary.length > 0);
    if (kind === "identical" || kind === "semantic") {
      assert.ok(
        result.skills.every((row) => row.status === "strong"),
        "credible synonyms should match the same competency as literal wording",
      );
      assert.equal(result.matchScore, (await evaluateCalibration("identical")).matchScore);
    } else if (kind === "transferable") {
      assert.equal(
        result.skills[4].status,
        "transferable",
        "supporting project coordinators is not end-to-end project ownership",
      );
      assert.ok(result.skills.slice(0, 4).every((row) => row.status === "strong"));
      assert.ok(result.matchScore! < (await evaluateCalibration("semantic")).matchScore!);
      assert.ok(result.matchScore! > (await evaluateCalibration("moderate")).matchScore!);
    } else if (kind === "weak") {
      assert.equal(result.matchScore, 0);
      assert.ok(result.skills.every((row) => row.status === "missing"));
    } else {
      assert.equal(result.skills.filter((row) => row.status === "missing").length, 4);
      assert.equal(result.missingKeywords.length, 4);
      assert.ok(
        result.matchScore! > 0 &&
          result.matchScore! < (await evaluateCalibration("transferable")).matchScore!,
      );
      if (kind === "essential-gaps")
        for (const name of [
          "Tools & technologies",
          "Domain knowledge",
          "Communication & education",
        ])
          assert.equal(result.breakdown.find((row) => row.category === name)!.score, 0);
    }
  });

test("clear equivalents can recover a mistaken missing/uncertain label, while unquoted and negated claims cannot", async () => {
  const scenario = calibrationScenario("semantic");
  scenario.draft.matches[0].status = "missing";
  scenario.draft.matches[1].status = "uncertain";
  const evaluate = () =>
    runAnalysis(scenario, async (_stage, schema, _system, _input, normalize) =>
      schema.parse(normalize!(compactCompletion(scenario.requirements, scenario.draft))),
    );
  const recovered = await evaluate();
  assert.equal(recovered.skills[0].status, "strong");
  assert.equal(recovered.skills[1].status, "strong");
  scenario.resume = scenario.resume.replace(
    "Led a cross-functional team",
    "Never led a cross-functional team",
  );
  assert.equal((await evaluate()).skills[0].status, "uncertain");
  scenario.draft.matches[1].resumeUnitIds = [];
  assert.equal((await evaluate()).skills[1].status, "uncertain");
});

test("semantic overlap does not establish additional duration, scope or a financial specialism", () => {
  assert.equal(
    semanticRelation(
      "Team management",
      "Five years of team management is required.",
      "Led a team for two years.",
    ),
    "partial",
  );
  assert.equal(
    semanticRelation(
      "Team management",
      "Five years of team management is required.",
      "Led a team for seven years.",
    ),
    "equivalent",
  );
  assert.equal(
    semanticRelation(
      "Team management",
      "Cross-functional team management is required.",
      "Managed a team.",
    ),
    "partial",
  );
  assert.equal(
    semanticRelation(
      "Customer acquisition",
      "Customer acquisition strategy is required.",
      "Delivered new client growth by winning new accounts.",
    ),
    "partial",
  );
  assert.equal(
    semanticRelation(
      "Financial reporting",
      "Financial reporting is required.",
      "Prepared management reports covering employee attendance.",
    ),
    "partial",
  );
  assert.equal(
    semanticRelation("Customer acquisition", "", "Generated sales leads."),
    "transferable",
  );
  assert.equal(
    semanticRelation("Stakeholder management", "", "Scheduled stakeholder meetings."),
    "transferable",
  );
});

test("genuinely missing named technologies and credentials cannot earn transferable credit", async () => {
  const scenario = calibrationScenario("essential-gaps");
  for (let index = 2; index < scenario.draft.matches.length; index++) {
    scenario.draft.matches[index].status = "transferable";
    scenario.draft.matches[index].resumeUnitIds = [index === 2 ? "r6" : "r1"];
  }
  // Keep the domain gap genuinely missing: a generic quote is not a domain synonym.
  scenario.draft.matches[3].status = "missing";
  const result = await runAnalysis(scenario, async (_stage, schema, _system, _input, normalize) =>
    schema.parse(normalize!(compactCompletion(scenario.requirements, scenario.draft))),
  );
  for (const keyword of ["Python", "CPA license", "Master's degree in accounting"])
    assert.equal(result.skills.find((row) => row.keyword === keyword)!.status, "missing");
});

test("an unresolved criterion is charged once; only unrepresented job content adds a coverage reduction", () => {
  const keywords = ["Alpha methods", "Beta methods", "Gamma methods"];
  const requirements = {
    units: keywords.map((keyword, i) => ({
      unitId: `j${i + 1}`,
      kind: "requirement",
      criteria: [{ keyword, category: "skills", priority: "required" }],
    })),
  };
  const draft = {
    matches: keywords.map((_, i) => ({
      criterionId: `j${i + 1}:0`,
      status: "strong",
      resumeUnitIds: ["r1"],
    })),
    bullets: [],
    paragraphs: [],
  };
  const review = {
    uncoveredJobUnitIds: ["j3"],
    matches: draft.matches.map((row) => ({ criterionId: row.criterionId, supported: true })),
    bullets: [],
    paragraphs: [],
  };
  const resume = "Used Alpha methods and Beta methods while preparing routine operational reports.";
  const job = keywords.map((keyword) => `${keyword} is required.`).join("\n");
  const result = buildAnalysis(requirements, draft, review, resume, job);
  assert.equal(result.skills[2].status, "uncertain");
  assert.equal(result.breakdown[0].count, 3);
  assert.equal(result.coverageSummary.ratio, 2 / 3, "coverage uncertainty remains disclosed");
  assert.equal(
    result.matchScore,
    67,
    "two of three criteria receive full credit; no second 2/3 penalty",
  );
  const omitted = buildAnalysis(
    requirements,
    draft,
    review,
    resume,
    `${job}\nAdditional candidate expectations vary.`,
  );
  assert.equal(
    omitted.matchScore,
    50,
    "unrepresented fourth excerpt still reduces the estimate by 3/4",
  );
  assert.equal(omitted.coverageSummary.unresolvedUnits, 2);
});
