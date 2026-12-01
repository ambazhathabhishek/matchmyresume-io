// Exercises the built fetch handler locally with synthetic credentials and a mocked upstream.
// No deployment and no real provider requests.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { toJSONAsync } from "seroval";
import worker from "../.output/server/index.mjs";
import { holisticInputs as inputs, holisticCompletion } from "../tests/holistic-fixtures.ts";
import { sampleCatalogue, combinationCatalogue } from "../src/lib/sample-library.ts";
const context = { waitUntil() {}, passThroughOnException() {} };
const origin = "http://localhost";
process.env.LOVABLE_API_KEY = "synthetic-test-key";
process.env.LOVABLE_AI_MODEL = "google/synthetic-test-model";
const secret = "synthetic_perimeter_secret_" + "a".repeat(40);
const originalFetch = globalThis.fetch;
let upstreamAttempts = 0;
let upstreamMode = "rate";
const privateSentinel = "SYNTHETIC_PRIVATE_PROVIDER_CONTENT";
const failureRecords = [];
const originalInfo = console.info;
console.info = (record) => failureRecords.push(JSON.parse(record));
globalThis.fetch = async (url, options) => {
  assert.equal(new URL(String(url)).hostname, "ai.gateway.lovable.dev");
  assert.equal(new Headers(options?.headers).get("x-matchmyresume-perimeter"), null);
  assert.equal(JSON.parse(String(options?.body)).model, "google/synthetic-test-model");
  upstreamAttempts++;
  if (upstreamMode === "request-error")
    return Response.json({ error: { message: privateSentinel } }, { status: 400 });
  if (upstreamMode !== "rate") {
    const body = JSON.parse(String(options?.body));
    assert.equal(body.response_format, undefined);
    const output = structuredClone(holisticCompletion);
    if (upstreamMode === "success") output.skills[0].resumeUnitIds = ["r2", "r999", "r2", "r1"];
    if (upstreamMode === "evidence-error") output.skills[0].resumeUnitIds = ["r999"];
    if (upstreamMode === "invalid-score") output.matchScore = 101;
    return Response.json({
      id: "synthetic",
      object: "chat.completion",
      created: 0,
      choices: [
        {
          index: 0,
          message: {
            role: "assistant",
            content: upstreamMode === "bad-json" ? "not JSON" : JSON.stringify(output),
          },
          finish_reason: "stop",
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
    });
  }
  return Response.json(
    { error: { message: "Synthetic rate limit", type: "rate_limit" } },
    { status: 429 },
  );
};
try {
  const root = await worker.fetch(new Request(`${origin}/`), {}, context);
  assert.equal(root.status, 200);
  const html = await root.text();
  assert.ok(html.includes("Make your resume match your ambition."));
  assert.ok(html.includes("Explore sample analysis"));
  assert.ok(html.includes("/samples"));
  console.log("PASS built worker: home page renders");
  const beforeSamples = upstreamAttempts;
  const catalogueResponse = await worker.fetch(new Request(`${origin}/samples`), {}, context);
  assert.equal(catalogueResponse.status, 200);
  const catalogueHtml = await catalogueResponse.text();
  assert.equal(combinationCatalogue.length, 100);
  assert.ok(catalogueHtml.includes("100 saved assessments"));
  for (const sample of sampleCatalogue) {
    assert.ok(catalogueHtml.includes(sample.company));
    for (const file of [sample.resumeFile, sample.jobFile]) {
      assert.deepEqual(
        await readFile(`.output/public/samples/${file}`),
        await readFile(`public/samples/${file}`),
      );
    }
  }
  assert.equal(upstreamAttempts, beforeSamples);
  console.log(
    "PASS built worker: 100-combination catalogue renders without AI; all supplied DOCX assets survive production build unchanged",
  );

  for (const operation of ["analyse", "extract"]) {
    const files = await readdir(new URL("../.output/server/_ssr/", import.meta.url));
    const file = files.find((name) => name.startsWith(`${operation}.functions-`));
    assert.ok(file);
    const source = await readFile(
      new URL(`../.output/server/_ssr/${file}`, import.meta.url),
      "utf8",
    );
    const id = /id: "([a-f0-9]+)"/.exec(source)?.[1];
    assert.ok(id);
    const data =
      operation === "analyse"
        ? inputs
        : {
            filename: "synthetic.pdf",
            mimeType: "application/pdf",
            kind: "document",
            dataUrl: `data:application/pdf;base64,${Buffer.from("%PDF-1.7 synthetic smoke document").toString("base64")}`,
          };
    async function invoke(token) {
      const response = await worker.fetch(
        new Request(`${origin}/_serverFn/${id}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: origin,
            "sec-fetch-site": "same-origin",
            "x-tsr-serverFn": "true",
            ...(token ? { "x-matchmyresume-perimeter": token } : {}),
          },
          body: JSON.stringify(await toJSONAsync({ data })),
        }),
        {},
        context,
      );
      assert.equal(response.status, 200);
      return response.text();
    }
    delete process.env.AI_PRODUCTION_ENABLED;
    assert.ok((await invoke(secret)).includes("PRODUCTION_AI_DISABLED"));
    Object.assign(process.env, {
      AI_PRODUCTION_ENABLED: "true",
      AI_PROTECTION_MODE: "trusted-perimeter",
      AI_SPENDING_LIMIT_CONFIRMED: "true",
      AI_PERIMETER_SECRET: secret,
    });
    const before = upstreamAttempts;
    assert.ok((await invoke()).includes("AI_ACCESS_DENIED"));
    assert.ok((await invoke("b".repeat(secret.length))).includes("AI_ACCESS_DENIED"));
    assert.equal(upstreamAttempts, before);
    assert.ok((await invoke(secret)).includes("RATE_LIMIT"));
    assert.equal(upstreamAttempts, before + 1);
    console.log(
      `PASS built worker: ${operation} defaults off; direct requests denied; trusted perimeter permits a mocked call and handles 429 safely`,
    );
    process.env.AI_PROTECTION_MODE = "portfolio-demo";
    delete process.env.AI_SPENDING_LIMIT_CONFIRMED;
    delete process.env.AI_PERIMETER_SECRET;
    const beforeDemo = upstreamAttempts;
    assert.ok((await invoke()).includes("RATE_LIMIT")); // Mocked provider 429, not a real call.
    assert.equal(upstreamAttempts, beforeDemo + 1);
    process.env.AI_PRODUCTION_ENABLED = "false";
    assert.ok((await invoke()).includes("PRODUCTION_AI_DISABLED"));
    assert.equal(upstreamAttempts, beforeDemo + 1);
    process.env.AI_PRODUCTION_ENABLED = "true";
    delete process.env.LOVABLE_API_KEY;
    assert.ok((await invoke()).includes("SERVICE_UNAVAILABLE"));
    assert.equal(upstreamAttempts, beforeDemo + 1);
    process.env.LOVABLE_API_KEY = "synthetic-test-key";
    if (operation === "analyse") {
      const beforeSuccess = upstreamAttempts;
      upstreamMode = "success";
      const success = await invoke();
      assert.ok(success.includes("holistic-ai-v1"));
      assert.ok(success.includes("Supported API testing."));
      assert.equal(upstreamAttempts, beforeSuccess + 1);
      for (const [mode, code] of [
        ["request-error", "AI_REQUEST_REJECTED"],
        ["bad-json", "AI_INVALID_JSON"],
        ["invalid-score", "AI_INVALID_OUTPUT"],
      ]) {
        upstreamMode = mode;
        const beforeFailure = upstreamAttempts;
        const failure = await invoke();
        assert.ok(failure.includes(code));
        assert.ok(!failure.includes(privateSentinel));
        assert.equal(upstreamAttempts, beforeFailure + 1);
      }
      upstreamMode = "evidence-error";
      const protectedResult = await invoke();
      assert.ok(protectedResult.includes("The AI score was withheld"));
      assert.ok(protectedResult.includes("Supported API testing."));
      assert.ok(!protectedResult.includes("r999"));
      upstreamMode = "rate";
      assert.ok(
        failureRecords.some(
          (row) =>
            row.stage === "analysis" &&
            row.httpStatus === 400 &&
            row.code === "AI_REQUEST_REJECTED",
        ),
      );
      assert.ok(
        failureRecords.some(
          (row) =>
            row.code === "AI_OUTPUT_VALIDATION" && row.validationPaths.includes("matchScore"),
        ),
      );
      assert.ok(
        failureRecords.some(
          (row) =>
            row.code === "AI_OUTPUT_VALIDATION" &&
            row.validationPaths.includes("skills.0.resumeUnitIds"),
        ),
      );
      assert.ok(!JSON.stringify(failureRecords).includes(privateSentinel));
      for (const row of failureRecords)
        assert.ok(
          Object.keys(row).every((key) =>
            [
              "operation",
              "requestId",
              "durationMs",
              "stage",
              "code",
              "httpStatus",
              "validationPaths",
            ].includes(key),
          ),
        );
      console.log(
        "PASS built worker: holistic analysis succeeds; request/JSON/score errors are safe; factual conflicts withhold the score while retaining usable writing",
      );
    }

    console.log(
      `PASS built worker: ${operation} portfolio-demo uses the managed-key path without a perimeter marker; kill switch and missing key deny provider calls`,
    );
  }
  const oversized = await worker.fetch(
    new Request(origin, { method: "POST", body: new Uint8Array(5 * 1024 * 1024) }),
    {},
    context,
  );
  assert.equal(oversized.status, 413);
  console.log("PASS built worker: oversized request rejected before parsing");
} finally {
  globalThis.fetch = originalFetch;
  console.info = originalInfo;
}
