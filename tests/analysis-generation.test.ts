import assert from "node:assert/strict";
import test from "node:test";
import { generateAnalysisStage } from "../src/lib/analysis-generation.server.ts";
import { createLovableAiGatewayProvider } from "../src/lib/ai-gateway.server.ts";
import { configuredAiModel, aiFailureDetails } from "../src/lib/ai-policy.server.ts";
import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { RequirementsSchema, DraftSchema } from "../src/lib/analysis-schema.ts";
import { requirements, draft, review, inputs, fixtureAnalysis } from "./fixtures.ts";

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
test("all three production stages complete through a gateway that rejects strict response schemas", async () => {
  const stages: string[] = [];
  const outputs = [requirements, draft, review];
  const model = modelFor(async (_url, options) => {
    const body = JSON.parse(String(options?.body));
    if (body.response_format)
      return Response.json(
        { error: { message: "Synthetic unsupported strict output" } },
        { status: 400 },
      );
    assert.equal(body.model, "google/gemini-3.8-flash");
    return completion(outputs[stages.length - 1]);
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
  assert.deepEqual(stages, ["requirements", "draft", "review"]);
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
  await assert.rejects(
    runAnalysis(inputs, (_stage, schema, system, input) =>
      generateAnalysisStage({
        model: modelFor(async () => {
          calls++;
          return completion(badRequirements);
        }),
        schema,
        system,
        input,
        signal: AbortSignal.timeout(1000),
      }),
    ),
    /INVALID_EVIDENCE/,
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
