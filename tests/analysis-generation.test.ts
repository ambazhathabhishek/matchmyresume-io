import assert from "node:assert/strict";
import test from "node:test";
import { generateAnalysisStage } from "../src/lib/analysis-generation.server.ts";
import { createLovableAiGatewayProvider } from "../src/lib/ai-gateway.server.ts";
import { configuredAiModel, aiFailureDetails } from "../src/lib/ai-policy.server.ts";
import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { RequirementsSchema, DraftSchema } from "../src/lib/analysis-schema.ts";
import { requirements, draft, inputs, fixtureAnalysis, compactCompletion } from "./fixtures.ts";

function completion(value: unknown, finishReason = "stop", raw = false) {
  return Response.json({
    id: "synthetic",
    object: "chat.completion",
    created: 0,
    choices: [
      {
        index: 0,
        message: { role: "assistant", content: raw ? value : JSON.stringify(value) },
        finish_reason: finishReason,
      },
    ],
    usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
  });
}
function modelFor(fetchImplementation: typeof fetch) {
  return createLovableAiGatewayProvider(
    "synthetic-key",
    fetchImplementation,
  )(configuredAiModel({}));
}
test("one production completion succeeds through a gateway that rejects strict response schemas", async () => {
  const stages: string[] = [];
  const model = modelFor(async (_url, options) => {
    const body = JSON.parse(String(options?.body));
    if (body.response_format)
      return Response.json(
        { error: { message: "Synthetic unsupported strict output" } },
        { status: 400 },
      );
    assert.equal(body.model, "openai/chat-latest");
    return completion(compactCompletion(requirements, draft));
  });
  const result = await runAnalysis(inputs, (stage, schema, system, input) => {
    stages.push(stage);
    return generateAnalysisStage({
      model,
      schema,
      system,
      input,
      signal: AbortSignal.timeout(1000),
    });
  });
  assert.deepEqual(stages, ["analysis"]);
  assert.deepEqual(result, fixtureAnalysis());
  assert.ok(result.bulletRewrites.length > 0);
  assert.ok(result.coverLetter.length > 0);
});
test("complete fenced JSON is accepted but prose, concatenated objects and invalid JSON are rejected", async () => {
  const call = (text: string) =>
    generateAnalysisStage({
      model: modelFor(async () => completion(text, "stop", true)),
      schema: RequirementsSchema,
      system: "Synthetic test",
      input: {},
      signal: AbortSignal.timeout(1000),
    });
  assert.deepEqual(
    await call(`\u0060\u0060\u0060json\n${JSON.stringify(requirements)}\n\u0060\u0060\u0060`),
    requirements,
  );
  for (const text of [
    "not json",
    `Here is the result: ${JSON.stringify(requirements)}`,
    "{}{}",
    '{"units":',
  ])
    await assert.rejects(call(text), /^Error: AI_INVALID_JSON$/);
});
test("output limits and filtering never accept even otherwise valid partial results", async () => {
  for (const [reason, code] of [
    ["length", "AI_OUTPUT_LIMIT"],
    ["content_filter", "AI_CONTENT_FILTER"],
  ]) {
    await assert.rejects(
      generateAnalysisStage({
        model: modelFor(async () => completion(requirements, reason)),
        schema: RequirementsSchema,
        system: "Synthetic",
        input: {},
        signal: AbortSignal.timeout(1000),
      }),
      new RegExp(`^Error: ${code}$`),
    );
  }
});
test("local size/count and source constraints remain mandatory without strict wire schemas", async () => {
  for (const invalid of [
    { ...draft, bullets: [{ ...draft.bullets[0], suggested: "x".repeat(1501) }] },
    { ...draft, paragraphs: [{ ...draft.paragraphs[0], resumeUnitIds: ["r1", "r2"] }] },
  ])
    await assert.rejects(
      generateAnalysisStage({
        model: modelFor(async () => completion(invalid)),
        schema: DraftSchema,
        system: "Synthetic",
        input: {},
        signal: AbortSignal.timeout(1000),
      }),
      /^Error: AI_INVALID_OUTPUT$/,
    );
  const badRequirements = structuredClone(requirements);
  badRequirements.units[0].criteria[0].keyword = "Invented skill";
  let calls = 0;
  const result = await runAnalysis(inputs, (_stage, schema, system, input) =>
    generateAnalysisStage({
      model: modelFor(async () => {
        calls++;
        return completion(compactCompletion(badRequirements, draft));
      }),
      schema,
      system,
      input,
      signal: AbortSignal.timeout(1000),
    }),
  );
  assert.ok(
    result.skills.every((row) => row.keyword !== "Invented skill"),
    "a keyword absent from the job text is dropped, never scored",
  );
  assert.equal(calls, 1, "invalid evidence cannot trigger writing/review calls");
});
test("provider model, format, authentication, credit, rate and timeout failures are distinguished without retries or sensitive diagnostics", async () => {
  const sentinel = "SYNTHETIC_PRIVATE_RESUME_AND_KEY";
  const cases = [
    [400, "AI_REQUEST_REJECTED"],
    [401, "AI_AUTH_FAILED"],
    [403, "AI_AUTH_FAILED"],
    [404, "AI_MODEL_UNAVAILABLE"],
    [402, "NO_CREDITS"],
    [429, "RATE_LIMIT"],
    [503, "AI_PROVIDER_UNAVAILABLE"],
  ] as const;
  for (const [status, code] of cases) {
    let calls = 0;
    try {
      await generateAnalysisStage({
        model: modelFor(async () => {
          calls++;
          return Response.json({ error: { message: sentinel } }, { status });
        }),
        schema: RequirementsSchema,
        system: "Synthetic",
        input: {},
        signal: AbortSignal.timeout(1000),
      });
      assert.fail("must reject provider failure");
    } catch (error) {
      assert.deepEqual(aiFailureDetails(error), { code, httpStatus: status });
      assert.ok(!JSON.stringify(aiFailureDetails(error)).includes(sentinel));
    }
    assert.equal(calls, 1);
  }
  assert.deepEqual(
    aiFailureDetails({
      statusCode: 400,
      responseBody: JSON.stringify({ error: { code: "model_not_found", message: sentinel } }),
    }),
    { code: "AI_MODEL_UNAVAILABLE", httpStatus: 400 },
  );
  assert.equal(aiFailureDetails(new DOMException(sentinel, "TimeoutError")).code, "TIMEOUT");
  for (const message of ["INVALID_COVERAGE", "INVALID_EVIDENCE", "INVALID_REVIEW"])
    assert.deepEqual(aiFailureDetails(new Error(message)), { code: "AI_INVALID_EVIDENCE" });
  assert.deepEqual(aiFailureDetails(new Error(sentinel)), { code: "ANALYSIS_FAILED" });
});

test("one completion retains safe writing while rejecting invented metrics, titles and credentials locally", async () => {
  const proposal = structuredClone(draft);
  proposal.bullets = [
    ...proposal.bullets,
    {
      sourceUnitId: "r2",
      suggested: "Led Java development for 10 years as a senior engineer.",
      reason: "clarity",
    },
  ];
  proposal.paragraphs[0].text += " I hold an AWS certification.";
  let calls = 0;
  const result = await runAnalysis(inputs, async (_stage, schema) => {
    calls++;
    return schema.parse(compactCompletion(requirements, proposal));
  });
  assert.equal(calls, 1);
  assert.notEqual(result.matchScore, null);
  assert.ok(result.bulletRewrites.some((row) => row.after === "Supported API testing."));
  assert.ok(!result.bulletRewrites.some((row) => /10 years|senior engineer/.test(row.after)));
  assert.ok(result.coverLetter.includes("I supported API testing."));
  assert.ok(!result.coverLetter.includes("AWS"));
});

test("single gateway request honors cancellation without retrying", async () => {
  let attempts = 0;
  const signal = AbortSignal.timeout(20);
  const model = modelFor(async (_url, options) => {
    attempts++;
    const requestSignal = options!.signal!;
    return new Promise<Response>((_resolve, reject) => {
      const cancel = () => reject(requestSignal.reason);
      if (requestSignal.aborted) cancel();
      else requestSignal.addEventListener("abort", cancel, { once: true });
    });
  });
  // Node's timeout signal is unref'd; keep the synthetic pending fetch alive.
  const keepAlive = setInterval(() => {}, 1000);
  try {
    await assert.rejects(
      runAnalysis(inputs, (_stage, schema, system, input) =>
        generateAnalysisStage({ model, schema, system, input, signal }),
      ),
      (error: unknown) => aiFailureDetails(error).code === "TIMEOUT",
    );
    assert.equal(attempts, 1);
  } finally {
    clearInterval(keepAlive);
  }
});

test("single-call extraction normalizes duplicates and gives invalid evidence no credit", async () => {
  const req = structuredClone(requirements);
  req.units[0].criteria.push(structuredClone(req.units[0].criteria[0]));
  const proposal = structuredClone(draft);
  proposal.matches.push({ ...proposal.matches[0], criterionId: "j1:1" });
  const result = await runAnalysis(inputs, async (_stage, schema) =>
    schema.parse(compactCompletion(req, proposal)),
  );
  assert.equal(result.skills.length, 2);
  assert.equal(result.matchScore, 86);
  for (const change of ["criterion", "resume"] as const) {
    const bad = structuredClone(draft);
    if (change === "criterion") bad.matches[0].criterionId = "j999:0";
    else bad.matches[0].resumeUnitIds = ["r999"];
    const recovered = await runAnalysis(inputs, async (_stage, schema) =>
      schema.parse({
        ...compactCompletion(requirements, bad),
        matches:
          change === "criterion"
            ? [[59, "strong", ["r2"]]]
            : compactCompletion(requirements, bad).matches,
      }),
    );
    assert.equal(
      recovered.skills.length,
      2,
      "invalid optional evidence must not remove requirements from the denominator",
    );
    assert.equal(recovered.skills[0].status, "uncertain");
    assert.deepEqual(recovered.skills[0].resumeUnitIds, []);
    assert.ok(recovered.matchScore! < 86, "invalid references cannot inflate the estimate");
  }
});

test("exact live four-reference transferable match survives strict gateway response validation", async () => {
  const resumeLines = Array.from(
    { length: 31 },
    (_, index) => `Prepared project ${index + 1} administrative records.`,
  );
  resumeLines[25] = "Managed Salesforce workflows for customer outreach.";
  resumeLines[26] = "Supported LeadSquared customer outreach workflows.";
  resumeLines[29] = "Maintained payroll records.";
  resumeLines[30] = "Managed CRM workflows for customer outreach.";
  const documents = {
    resume: resumeLines.join("\n"),
    job: "Java experience is required.\nAPI testing experience is preferred.\nCRM management is required.",
  };
  const payload = {
    requirements: [
      ["j1", "Java", "tools", "required"],
      ["j2", "API", "tools", "preferred"],
      ["j3", "CRM", "tools", "required"],
    ],
    context: [],
    matches: [
      [0, "missing", []],
      [1, "missing", []],
      [2, "transferable", ["r26", "r27", "r30", "r31"]],
    ],
    bullets: [],
    letter: [],
  };
  const paths: string[][] = [];
  let calls = 0;
  const result = await runAnalysis(
    documents,
    (_stage, schema, system, input, normalize) =>
      generateAnalysisStage({
        model: modelFor(async () => {
          calls++;
          return completion(payload);
        }),
        schema,
        system,
        input,
        normalize,
        signal: AbortSignal.timeout(1000),
      }),
    (value) => paths.push(value),
  );
  assert.equal(calls, 1);
  assert.notEqual(result.matchScore, null);
  const match = result.skills.find((row) => row.keyword === "CRM")!;
  assert.equal(
    match.status,
    "strong",
    "cited CRM management is direct/equivalent evidence, even when the provider labels it transferable",
  );
  assert.deepEqual(match.resumeUnitIds, ["r31", "r26", "r27"]);
  assert.ok(!match.resumeQuote!.includes("payroll"));
  assert.ok(paths.flat().includes("matches.2.2"));
});

test("invalid optional matches, bullets and letter paragraphs cannot discard valid rows", async () => {
  const payload = compactCompletion(requirements, draft);
  const mixed = {
    ...payload,
    matches: [...payload.matches, [59, "strong", ["r999"]], ["__proto__", "strong", []]],
    bullets: [...payload.bullets, ["r1", 123, "clarity"], ["r999", "Unsupported text", "clarity"]],
    letter: [
      ...payload.letter,
      ["x".repeat(1501), "r1", ["j2"]],
      ["Unsupported paragraph", "r999", ["j2"]],
    ],
  };
  const paths: string[][] = [];
  const result = await runAnalysis(
    inputs,
    (_stage, schema, system, input, normalize) =>
      generateAnalysisStage({
        model: modelFor(async () => completion(mixed)),
        schema,
        system,
        input,
        normalize,
        signal: AbortSignal.timeout(1000),
      }),
    (value) => paths.push(value),
  );
  assert.equal(result.matchScore, fixtureAnalysis().matchScore);
  assert.ok(result.bulletRewrites.some((row) => row.after === "Supported API testing."));
  assert.ok(result.coverLetter.includes("I supported API testing."));
  assert.ok(!result.coverLetter.includes("Unsupported"));
  for (const field of ["matches", "bullets", "letter"])
    assert.ok(paths.flat().some((path) => path.startsWith(field)));
});

test("strict validation diagnostics contain only sanitized field paths", async () => {
  const { validationPaths } = await import("../src/lib/validation-diagnostics.ts");
  const sentinel = "SYNTHETIC_PRIVATE_DOCUMENT_OR_SECRET";
  assert.deepEqual(validationPaths([{ path: [sentinel, "matches", 2, 2] }]), ["field.matches.2.2"]);
  const paths: string[][] = [];
  await assert.rejects(
    generateAnalysisStage({
      model: modelFor(async () => completion({ units: [{ unitId: sentinel, kind: sentinel }] })),
      schema: RequirementsSchema,
      system: "Synthetic",
      input: {},
      signal: AbortSignal.timeout(1000),
      onValidation: (value) => paths.push(value),
    }),
    /AI_INVALID_OUTPUT/,
  );
  assert.ok(paths.flat().includes("units.0.kind"));
  assert.ok(!JSON.stringify(paths).includes(sentinel));
});
