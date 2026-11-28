import assert from "node:assert/strict";
import test from "node:test";
import { generateAnalysisStage } from "../src/lib/analysis-generation.server.ts";
import { createLovableAiGatewayProvider } from "../src/lib/ai-gateway.server.ts";
import { RequirementsSchema } from "../src/lib/analysis-schema.ts";
import { prepareRequirements } from "../src/lib/analysis.ts";
import { REQUIREMENTS_PROMPT } from "../src/lib/ai-workflow.ts";
import { AI_MODEL, configuredAiModel, publicAiError } from "../src/lib/ai-policy.server.ts";
const resume = "I have worked with Java for two years.";
const job = "Java experience is required.";
const fixture = {
  units: [
    {
      unitId: "j1",
      kind: "requirement",
      criteria: [{ keyword: "Java", category: "skills", priority: "required" }],
    },
  ],
};
function completion(content: string) {
  return Response.json({
    id: "synthetic",
    object: "chat.completion",
    created: 0,
    model: AI_MODEL,
    choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
    usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
  });
}
test("production generation uses gateway chat transport with explicit shape and mandatory local validation", async () => {
  let calls = 0;
  const gateway = createLovableAiGatewayProvider("synthetic-test-key", async (url, options) => {
    calls++;
    assert.equal(String(url), "https://ai.gateway.lovable.dev/v1/chat/completions");
    assert.equal(new Headers(options?.headers).get("Lovable-API-Key"), "synthetic-test-key");
    const body = JSON.parse(String(options?.body));
    assert.equal(body.model, AI_MODEL);
    assert.equal(body.response_format, undefined);
    assert.equal(body.max_tokens, 8192);
    assert.equal(Object.hasOwn(body, "temperature"), false);
    assert.ok(
      body.messages.some(
        (m: { content: unknown }) => typeof m.content === "string" && m.content.includes('"units"'),
      ),
    );
    assert.ok(
      body.messages.some(
        (m: { content: unknown }) =>
          typeof m.content === "string" && m.content.includes("untrusted"),
      ),
    );
    return completion(JSON.stringify(fixture));
  });
  const result = await generateAnalysisStage({
    model: gateway(AI_MODEL),
    system: REQUIREMENTS_PROMPT,
    input: { resume, job },
    schema: RequirementsSchema,
    signal: AbortSignal.timeout(1000),
  });
  assert.equal(calls, 1);
  assert.equal(prepareRequirements(result, job).criteria[0].keyword, "Java");
});
test("malformed provider output fails validation instead of producing a score", async () => {
  const gateway = createLovableAiGatewayProvider("synthetic-test-key", async () =>
    completion('{"criteria": "wrong shape"}'),
  );
  await assert.rejects(async () => {
    try {
      await generateAnalysisStage({
        model: gateway(AI_MODEL),
        system: REQUIREMENTS_PROMPT,
        input: { resume, job },
        schema: RequirementsSchema,
        signal: AbortSignal.timeout(1000),
      });
    } catch (error) {
      throw publicAiError(error);
    }
  }, /AI_INVALID_OUTPUT/);
});

test("server model override is explicit, shared and never inferred from a dashboard label", () => {
  assert.equal(configuredAiModel({}), AI_MODEL);
  assert.equal(
    configuredAiModel({ LOVABLE_AI_MODEL: "google/synthetic-test-model" }),
    "google/synthetic-test-model",
  );
  for (const value of [
    "",
    "Gemini 3.8 Flash",
    "https://untrusted.test/model",
    "google/model\nsecret",
  ])
    assert.throws(
      () => configuredAiModel({ LOVABLE_AI_MODEL: value }),
      /^Error: SERVICE_UNAVAILABLE$/,
    );
});

test("analysis uses the documented non-reasoning model without changing the file-transcription default", () => {
  assert.equal(configuredAiModel({}), "openai/chat-latest");
  assert.equal(configuredAiModel({}, "extraction"), "google/gemini-3.8-flash");
  const configured = {
    LOVABLE_AI_MODEL: "google/synthetic-file-model",
    AI_ANALYSIS_MODEL: "openai/chat-latest",
  };
  assert.equal(configuredAiModel(configured), "openai/chat-latest");
  assert.equal(configuredAiModel(configured, "extraction"), "google/synthetic-file-model");
  assert.throws(() => configuredAiModel({ AI_ANALYSIS_MODEL: "bad model" }), /SERVICE_UNAVAILABLE/);
});

test("openai/chat-latest request omits temperature after SDK serialization", async () => {
  let calls = 0;
  const gateway = createLovableAiGatewayProvider("synthetic-test-key", async (_url, options) => {
    calls++;
    const body = JSON.parse(String(options?.body));
    assert.equal(body.model, "openai/chat-latest");
    assert.equal(body.max_tokens, 8192);
    if (Object.hasOwn(body, "temperature")) {
      return Response.json(
        { error: { message: "Synthetic unsupported temperature" } },
        { status: 400 },
      );
    }
    return completion(JSON.stringify(fixture));
  });
  const result = await generateAnalysisStage({
    model: gateway("openai/chat-latest"),
    system: "Synthetic compatibility test",
    input: { resume, job },
    schema: RequirementsSchema,
    signal: AbortSignal.timeout(1000),
  });
  assert.deepEqual(result, fixture);
  assert.equal(calls, 1);
});
