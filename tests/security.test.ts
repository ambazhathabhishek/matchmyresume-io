import assert from "node:assert/strict";
import test from "node:test";
import {
  AnalysisInput,
  ExtractionInput,
  MAX_FILE_BYTES,
  MAX_REQUEST_BYTES,
  validateFile,
} from "../src/lib/input-schema.ts";
import { createAiBudget, publicAiError, aiServiceStatus } from "../src/lib/ai-policy.server.ts";
import { limitRequest } from "../src/lib/request-limit.ts";
import { describeError } from "../src/lib/error-capture.ts";

const pdf = {
  filename: "resume.pdf",
  mimeType: "application/pdf",
  kind: "document",
  dataUrl: "data:application/pdf;base64," + btoa("%PDF-1.7 test document"),
};
test("server inputs trim text and reject oversized or blank documents", () => {
  assert.equal(
    AnalysisInput.safeParse({ resume: " ".repeat(30), job: "a".repeat(25) }).success,
    false,
  );
  assert.equal(
    AnalysisInput.safeParse({ resume: "a".repeat(30001), job: "b".repeat(25) }).success,
    false,
  );
  assert.equal(
    AnalysisInput.parse({ resume: "  " + "a".repeat(20), job: "b".repeat(25) }).resume.length,
    20,
  );
});
test("upload checks reject remote URLs, mismatches, malformed base64 and disguised files", () => {
  assert.equal(ExtractionInput.safeParse(pdf).success, true);
  for (const patch of [
    { dataUrl: "https://internal.example/resume.pdf" },
    { dataUrl: "data:application/pdf;base64,!!!!" },
    { dataUrl: "data:application/pdf;base64," + btoa("<script>not a PDF</script>") },
    { filename: "resume.exe" },
    { mimeType: "text/html" },
    { kind: "image" },
  ])
    assert.equal(ExtractionInput.safeParse({ ...pdf, ...patch }).success, false);
  assert.throws(() =>
    validateFile({ name: "r.pdf", type: "application/pdf", size: MAX_FILE_BYTES + 1 }),
  );
});
test("global demo budget enforces concurrency, rolling and daily caps without retaining PII", () => {
  let now = 0;
  const budget = createAiBudget(() => now);
  const a = budget.acquire();
  const b = budget.acquire();
  assert.throws(() => budget.acquire(), /RATE_LIMIT/);
  a();
  a();
  b(); // release must be idempotent
  for (let i = 0; i < 8; i++) budget.acquire()();
  assert.throws(() => budget.acquire(), /RATE_LIMIT/);
  for (let window = 1; window < 6; window++) {
    now += 600_001;
    for (let i = 0; i < 10; i++) budget.acquire()();
  }
  now += 600_001;
  assert.throws(() => budget.acquire(), /RATE_LIMIT/);
  now += 86_400_000;
  budget.acquire()();
});
test("request limiter checks actual streamed bytes without trusting content-length", async () => {
  const huge = new Uint8Array(MAX_REQUEST_BYTES + 1);
  const request = new Request("https://example.test/action", { method: "POST", body: huge });
  const result = await limitRequest(request);
  assert.ok(result instanceof Response);
  assert.equal(result.status, 413);
  const valid = await limitRequest(
    new Request("https://example.test/action", { method: "POST", body: '{"safe":true}' }),
  );
  assert.ok(valid instanceof Request);
  assert.equal(await valid.text(), '{"safe":true}');
});
test("public errors and diagnostics never include raw secrets, prompts or causes", () => {
  const raw = Object.assign(new Error("secret resume and API key"), {
    statusCode: 429,
    cause: new Error("private"),
  });
  assert.equal(publicAiError(raw).message, "RATE_LIMIT");
  assert.equal(publicAiError(new Error("secret")).message, "ANALYSIS_FAILED");
  assert.equal(publicAiError({ name: "TimeoutError" }).message, "TIMEOUT");
  assert.equal(publicAiError({ status: 402 }).message, "NO_CREDITS");
  assert.equal(describeError(raw), "Application error (details redacted)");
});

test("production AI stays disabled even if a key is present", () => {
  assert.equal(
    aiServiceStatus({ NODE_ENV: "production", LOVABLE_API_KEY: "synthetic-test-key" }),
    "PRODUCTION_AI_DISABLED",
  );
  assert.equal(aiServiceStatus({ NODE_ENV: "development" }), "SERVICE_UNAVAILABLE");
  assert.equal(
    aiServiceStatus({ NODE_ENV: "development", LOVABLE_API_KEY: "synthetic-test-key" }),
    null,
  );
});

test("trusted-perimeter enablement fails closed unless every operational requirement is configured", () => {
  const configured = {
    NODE_ENV: "production",
    LOVABLE_API_KEY: "synthetic-test-key",
    AI_PRODUCTION_ENABLED: "true",
    AI_PROTECTION_MODE: "trusted-perimeter",
    AI_SPENDING_LIMIT_CONFIRMED: "true",
    AI_PERIMETER_SECRET: "a".repeat(64),
  };
  assert.equal(
    aiServiceStatus(configured, { perimeterToken: configured.AI_PERIMETER_SECRET }),
    null,
  );
  for (const name of [
    "AI_PRODUCTION_ENABLED",
    "AI_PROTECTION_MODE",
    "AI_SPENDING_LIMIT_CONFIRMED",
    "AI_PERIMETER_SECRET",
  ]) {
    assert.equal(
      aiServiceStatus(
        { ...configured, [name]: "" },
        { perimeterToken: configured.AI_PERIMETER_SECRET },
      ),
      "PRODUCTION_AI_DISABLED",
    );
  }
  assert.equal(
    aiServiceStatus({ ...configured, AI_PERIMETER_SECRET: "short" }, { perimeterToken: "short" }),
    "PRODUCTION_AI_DISABLED",
  );
  for (const perimeterToken of [undefined, "b".repeat(64), "a".repeat(63), "é".repeat(64)]) {
    assert.equal(aiServiceStatus(configured, { perimeterToken }), "AI_ACCESS_DENIED");
  }
  assert.equal(
    aiServiceStatus({ ...configured, NODE_ENV: "development" }, { production: true }),
    "AI_ACCESS_DENIED",
  );
  assert.equal(
    aiServiceStatus(
      { ...configured, LOVABLE_API_KEY: "" },
      { perimeterToken: configured.AI_PERIMETER_SECRET },
    ),
    "SERVICE_UNAVAILABLE",
  );
});

test("portfolio-demo requires deliberate server opt-in and a gateway key without false protection attestations", () => {
  const demo = {
    NODE_ENV: "production",
    AI_PRODUCTION_ENABLED: "true",
    AI_PROTECTION_MODE: "portfolio-demo",
    LOVABLE_API_KEY: "synthetic-test-key",
  };
  assert.equal(aiServiceStatus(demo), null);
  assert.equal(aiServiceStatus({ ...demo, NODE_ENV: "development" }, { production: true }), null);
  for (const setting of ["AI_PRODUCTION_ENABLED", "AI_PROTECTION_MODE"])
    for (const value of [undefined, "", "false", "TRUE", "unknown"])
      assert.equal(aiServiceStatus({ ...demo, [setting]: value }), "PRODUCTION_AI_DISABLED");
  assert.equal(aiServiceStatus({ ...demo, LOVABLE_API_KEY: "" }), "SERVICE_UNAVAILABLE");
  assert.equal(
    aiServiceStatus({ ...demo, LOVABLE_AI_MODEL: "invalid model" }),
    "SERVICE_UNAVAILABLE",
  );
  assert.equal(
    aiServiceStatus(
      { ...demo, AI_PRODUCTION_ENABLED: "false" },
      { perimeterToken: "a".repeat(64) },
    ),
    "PRODUCTION_AI_DISABLED",
  );
});
