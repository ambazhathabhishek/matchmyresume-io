// Exercises the built fetch handler locally with synthetic credentials and a mocked upstream.
// No deployment and no real provider requests.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { toJSONAsync } from "seroval";
import worker from "../.output/server/index.mjs";
const context = { waitUntil() {}, passThroughOnException() {} };
const origin = "http://localhost";
process.env.LOVABLE_API_KEY = "synthetic-test-key";
process.env.LOVABLE_AI_MODEL = "google/synthetic-test-model";
const secret = "synthetic_perimeter_secret_" + "a".repeat(40);
const originalFetch = globalThis.fetch;
let upstreamAttempts = 0;
globalThis.fetch = async (url, options) => {
  assert.equal(new URL(String(url)).hostname, "ai.gateway.lovable.dev");
  assert.equal(new Headers(options?.headers).get("x-matchmyresume-perimeter"), null);
  assert.equal(JSON.parse(String(options?.body)).model, "google/synthetic-test-model");
  upstreamAttempts++;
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
  assert.ok(html.includes("sample=true"));
  console.log("PASS built worker: home page renders");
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
        ? { resume: "Helped with testing the API.", job: "API testing experience is required." }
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
}
