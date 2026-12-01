import assert from "node:assert/strict";
import test from "node:test";
import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { generateAnalysisStage } from "../src/lib/analysis-generation.server.ts";
import { createLovableAiGatewayProvider } from "../src/lib/ai-gateway.server.ts";
import { HolisticCompletionSchema, normalizeHolistic } from "../src/lib/holistic-analysis.ts";
import {
  holisticCompletion,
  holisticInputs,
  holisticCases,
  holisticScenario,
} from "./holistic-fixtures.ts";
import { sourceUnits } from "../src/lib/evidence.ts";
const copy = <T>(value: T): T => structuredClone(value);
const evaluate = (value: unknown, input = holisticInputs) =>
  runAnalysis(input, async (_stage, schema, _system, _input, normalize) =>
    schema.parse(normalize!(value)),
  );

test("single gateway call preserves the AI score and independent category assessments, not the old 86-point formula", async () => {
  let calls = 0;
  const model = createLovableAiGatewayProvider("synthetic-key", async (_url, options) => {
    calls++;
    const body = JSON.parse(String(options?.body));
    assert.equal(body.model, "openai/chat-latest");
    assert.equal(Object.hasOwn(body, "temperature"), false);
    assert.equal(body.max_tokens, 8192);
    assert.ok(
      body.messages.some((m: { content: string }) => m.content.includes("senior recruiter")),
    );
    return Response.json({
      id: "synthetic",
      object: "chat.completion",
      created: 0,
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: JSON.stringify(holisticCompletion) },
          finish_reason: "stop",
        },
      ],
      usage: { prompt_tokens: 100, completion_tokens: 100, total_tokens: 200 },
    });
  })("openai/chat-latest");
  const result = await runAnalysis(holisticInputs, (_stage, schema, system, input, normalize) =>
    generateAnalysisStage({
      model,
      schema,
      system,
      input,
      normalize,
      signal: AbortSignal.timeout(1000),
    }),
  );
  assert.equal(calls, 1);
  assert.equal(result.rubricVersion, "holistic-ai-v1");
  assert.equal(result.matchScore, 73);
  assert.equal(result.breakdown.find((row) => row.category === "Tools & technologies")!.score, 87);
  assert.equal(result.bulletRewrites[0].before, "Helped with testing the API.");
  assert.ok(result.coverLetter.includes("I supported API testing."));
});

test("semantic and transferable AI judgements survive without synonym dictionaries, keyword repetition or coverage multipliers", async () => {
  const raw = copy(holisticCompletion);
  raw.matchScore = 82;
  raw.verdict = "Relevant client-relationship background";
  raw.summary =
    "The documented client and partner work supports this role, with transferable community-service background.";
  raw.categories = [
    { category: "experience", score: 82, assessment: "Relevant client relationship work." },
    {
      category: "domain",
      score: 74,
      assessment: "Transferable context rather than identical sector experience.",
    },
  ];
  raw.skills[0] = {
    skill: "Stakeholder engagement",
    category: "experience",
    priority: "required",
    status: "strong",
    jobUnitIds: ["j1"],
    resumeUnitIds: ["r1"],
    explanation: "Relevant client relationships support this competency.",
  };
  raw.skills[1] = {
    skill: "Cross-sector experience",
    category: "domain",
    priority: "preferred",
    status: "transferable",
    jobUnitIds: ["j2"],
    resumeUnitIds: ["r1"],
    explanation: "Relevant adjacent background.",
  };
  raw.bulletRewrites = [];
  raw.coverLetter = [];
  const input = {
    resume: "Managed client relationships and coordinated partner contacts in community services.",
    job: "Stakeholder engagement is required.\nCross-sector experience is preferred.\nOther responsibilities are discussed at interview.\nAdditional duties may evolve.",
  };
  const result = await evaluate(raw, input);
  assert.equal(result.matchScore, 82);
  assert.equal(result.skills[0].status, "strong");
  assert.equal(result.skills[1].status, "transferable");
  assert.ok(result.coverageSummary.ratio < 1);
  const limited = copy(raw);
  limited.skills = [limited.skills[0]];
  assert.equal(
    (await evaluate(limited, input)).matchScore,
    82,
    "one traceable conclusion is not a two-criterion score gate",
  );
});

for (const kind of holisticCases)
  test(`holistic mock benchmark: ${kind}`, async () => {
    const { input, provider, result, calls } = await holisticScenario(kind);
    assert.equal(calls, 1);
    assert.equal(
      result.matchScore,
      provider.matchScore,
      "mock provider score is preserved, not calibrated locally",
    );
    for (const row of result.skills) {
      assert.equal(
        row.resumeQuote,
        row.resumeUnitIds.length
          ? row.resumeUnitIds
              .map((id) => sourceUnits(input.resume, "r").find((unit) => unit.id === id)!.text)
              .join("\n")
          : null,
      );
      assert.ok(sourceUnits(input.job, "j").some((unit) => unit.id === row.jobUnitId));
    }
    if (kind === "essential-gaps") {
      assert.ok(
        result.skills.some((row) => row.keyword === "CPA license" && row.status === "missing"),
      );
      assert.ok(result.warnings.some((warning) => /not eligibility/.test(warning)));
    }
  });

test("same resume is independently evaluated for three jobs; exact historic 31-point input was not provided", async () => {
  const rows = await Promise.all([
    holisticScenario("service"),
    holisticScenario("finance"),
    holisticScenario("software"),
  ]);
  assert.ok(rows.every((row) => row.input.resume === rows[0].input.resume));
  assert.equal(new Set(rows.map((row) => row.input.job)).size, 3);
  assert.equal(new Set(rows.map((row) => row.result.matchScore)).size, 3);
  assert.ok(rows[1].result.missingKeywords.includes("CPA license"));
  assert.ok(rows[2].result.missingKeywords.includes("Java"));
});

test("source IDs are normalized without rejecting four valid citations or optional malformed writing", async () => {
  const raw = {
    ...copy(holisticCompletion),
    skills: [{ ...holisticCompletion.skills[0], resumeUnitIds: ["r999", "r2", "r1", "r3", "r4"] }],
    bulletRewrites: [
      ...holisticCompletion.bulletRewrites,
      { sourceUnitId: "r1", after: 12, why: "Invalid" },
    ],
  };
  const result = await evaluate(raw, {
    ...holisticInputs,
    resume: `${holisticInputs.resume}\nPrepared routine reports.\nMaintained office records.`,
  });
  assert.equal(result.matchScore, 73);
  assert.equal(result.skills[0].resumeUnitIds.length, 3);
  assert.ok(result.bulletRewrites.some((row) => row.after === "Supported API testing."));
});

test("explicit false credentials and negative source facts withhold the score without discarding safe writing", async () => {
  for (const resume of [
    "No Java software experience.\nHelped with testing the API.",
    "Worked with JavaScript interfaces.\nHelped with testing the API.",
  ]) {
    const raw = copy(holisticCompletion);
    raw.skills[0].resumeUnitIds = ["r1"];
    raw.skills[1].resumeUnitIds = ["r2"];
    raw.bulletRewrites[0].sourceUnitId = "r2";
    raw.coverLetter = [
      { text: "I supported API testing.", resumeUnitIds: ["r2"], jobUnitIds: ["j2"] },
    ];
    const result = await evaluate(raw, { ...holisticInputs, resume });
    assert.equal(result.matchScore, null);
    assert.equal(result.skills[0].status, "uncertain");
    assert.ok(result.coverLetter.includes("I supported API testing."));
  }
});

test("adjacent named-tool experience can remain transferable without claiming the missing qualification", async () => {
  const raw = copy(holisticCompletion);
  raw.skills[0].status = "transferable";
  raw.skills[0].explanation = "Related programming background, but Java is not demonstrated.";
  raw.bulletRewrites = [];
  raw.coverLetter = [];
  const result = await evaluate(raw, {
    ...holisticInputs,
    resume: "Helped with testing the API.\nUsed Python in software development.",
  });
  assert.equal(result.matchScore, 73);
  assert.equal(result.skills[0].status, "transferable");
  assert.ok(result.recommendations.some((row) => row.keyword === "Java" && row.kind === "missing"));
});

test("writing accepts natural paraphrases but rejects fabricated metrics, employers, credentials, ownership and reversals", async () => {
  const raw = copy(holisticCompletion);
  raw.bulletRewrites.push({
    sourceUnitId: "r1",
    after: "Led API testing for 10 years at Acme with PMP certification.",
    why: "Unsupported",
  });
  raw.coverLetter[0].text += " I hold a PhD.";
  const result = await evaluate(raw);
  assert.equal(
    result.matchScore,
    73,
    "a bad optional writing sentence is not a new score calculation",
  );
  assert.ok(result.bulletRewrites.some((row) => row.after === "Supported API testing."));
  assert.ok(result.coverLetter.includes("I supported API testing."));
  assert.ok(!result.coverLetter.includes("PhD"));
  assert.ok(!result.bulletRewrites.some((row) => /Acme|10 years/.test(row.after)));
});

test("invented numeric and employer claims in important conclusions cannot accompany an accepted score", async () => {
  const raw = copy(holisticCompletion);
  raw.skills[0].explanation = "Used Java for 15 years.";
  assert.equal((await evaluate(raw)).matchScore, null);
  const narrative = copy(holisticCompletion);
  narrative.summary = "The candidate worked at Acme and has 15 years of experience.";
  const result = await evaluate(narrative);
  assert.equal(result.matchScore, null);
  assert.ok(!result.summary.includes("Acme"));
});

test("invalid scores fail safely and no useful source conclusions cannot fabricate a score", async () => {
  assert.throws(
    () => normalizeHolistic({ ...holisticCompletion, matchScore: 101 }),
    /AI_INVALID_OUTPUT/,
  );
  const raw = copy(holisticCompletion);
  raw.skills = [];
  assert.equal((await evaluate(raw)).matchScore, null);
  assert.equal(HolisticCompletionSchema.safeParse({ ...raw, matchScore: -1 }).success, false);
});

test("natural recruiter paraphrasing is accepted while an AI-declared insufficient estimate stays null", async () => {
  const raw = copy(holisticCompletion);
  raw.skills = [
    {
      skill: "Stakeholder engagement",
      category: "experience",
      priority: "required",
      status: "strong",
      jobUnitIds: ["j1"],
      resumeUnitIds: ["r1"],
      explanation: "Relevant stakeholder work.",
    },
  ];
  raw.verdict = "Relevant stakeholder background";
  raw.summary = "The cited work is relevant to this role.";
  raw.categories = [
    { category: "experience", score: 78, assessment: "Related professional experience." },
  ];
  raw.bulletRewrites = [
    {
      sourceUnitId: "r1",
      after: "Collaborated with senior business stakeholders to address delivery priorities.",
      why: "Clearer professional wording.",
    },
  ];
  raw.coverLetter = [
    {
      text: "I collaborated with senior business stakeholders to address delivery priorities.",
      resumeUnitIds: ["r1"],
      jobUnitIds: ["j1"],
    },
  ];
  const input = {
    resume: "Worked with senior business stakeholders to resolve delivery priorities.",
    job: "Stakeholder engagement is required.",
  };
  const result = await evaluate(raw, input);
  assert.equal(result.matchScore, 73);
  assert.equal(result.bulletRewrites[0].after, raw.bulletRewrites[0].after);
  assert.ok(result.coverLetter.includes("I collaborated"));
  raw.matchScore = null;
  assert.equal((await evaluate(raw, input)).matchScore, null);
  raw.matchScore = 73;
  raw.bulletRewrites = [];
  raw.coverLetter = [];
  assert.equal(
    (await evaluate(raw, { ...input, resume: "Managed client relationships professionally." }))
      .matchScore,
    73,
    "word-count heuristics cannot replace the model's judgement",
  );
});
