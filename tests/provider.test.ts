import assert from "node:assert/strict";
import test from "node:test";
import { generateText, Output } from "ai";
import { createLovableAiGatewayProvider } from "../src/lib/ai-gateway.server.ts";
import { ModelAnalysisSchema } from "../src/lib/analysis-schema.ts";
import { buildAnalysis } from "../src/lib/analysis.ts";
import { AI_MODEL, AI_SYSTEM, publicAiError } from "../src/lib/ai-policy.server.ts";
const resume = "I have worked with Java for two years.";
const job = "Java experience is required.";
const fixture = {
  criteria: [
    {
      keyword: "Java",
      jobQuote: job,
      category: "skills",
      priority: "required",
      status: "strong",
      resumeQuote: resume,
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
test("the configured gateway supports the structured-output SDK path with a synthetic response", async () => {
  let calls = 0;
  const gateway = createLovableAiGatewayProvider("synthetic-test-key", async (url, options) => {
    calls++;
    assert.equal(String(url), "https://ai.gateway.lovable.dev/v1/chat/completions");
    assert.equal(new Headers(options?.headers).get("Lovable-API-Key"), "synthetic-test-key");
    const body = JSON.parse(String(options?.body));
    assert.equal(body.model, AI_MODEL);
    assert.equal(body.response_format.type, "json_schema");
    assert.ok(
      body.messages.some(
        (m: { content: unknown }) =>
          typeof m.content === "string" && m.content.includes("untrusted"),
      ),
    );
    return completion(JSON.stringify(fixture));
  });
  const result = await generateText({
    model: gateway(AI_MODEL),
    system: AI_SYSTEM,
    prompt: JSON.stringify({ resume, job }),
    output: Output.object({ schema: ModelAnalysisSchema }),
    maxRetries: 0,
  });
  assert.equal(calls, 1);
  assert.equal(buildAnalysis(result.output, resume, job).matchScore, 100);
});
test("malformed provider output fails validation instead of producing a score", async () => {
  const gateway = createLovableAiGatewayProvider("synthetic-test-key", async () =>
    completion('{"criteria": "wrong shape"}'),
  );
  await assert.rejects(async () => {
    try {
      await generateText({
        model: gateway(AI_MODEL),
        prompt: "Synthetic test",
        output: Output.object({ schema: ModelAnalysisSchema }),
        maxRetries: 0,
      });
    } catch (error) {
      throw publicAiError(error);
    }
  }, /ANALYSIS_FAILED/);
});
