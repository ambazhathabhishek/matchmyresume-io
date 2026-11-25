import assert from "node:assert/strict";
import test from "node:test";
import {
  sharedBudgetConfig,
  reserveSharedAiBudget,
  SHARED_RESERVATION_SCRIPT,
  SHARED_ATTEMPTS_KEY,
  SHARED_LEASES_KEY,
} from "../src/lib/shared-ai-budget.server.ts";
import { aiServiceStatus, publicAiError } from "../src/lib/ai-policy.server.ts";
const environment = {
  NODE_ENV: "production",
  LOVABLE_API_KEY: "synthetic-test-key",
  AI_PRODUCTION_ENABLED: "true",
  AI_PROTECTION_MODE: "shared-budget",
  AI_BUDGET_REST_URL: "https://synthetic-budget.upstash.io",
  AI_BUDGET_REST_TOKEN: "synthetic-counter-token-not-a-real-credential",
};
test("shared-budget production enablement needs real counter configuration, not legacy attestations", () => {
  assert.equal(aiServiceStatus(environment), null);
  for (const field of [
    "AI_PRODUCTION_ENABLED",
    "AI_PROTECTION_MODE",
    "AI_BUDGET_REST_URL",
    "AI_BUDGET_REST_TOKEN",
  ])
    assert.equal(aiServiceStatus({ ...environment, [field]: "" }), "PRODUCTION_AI_DISABLED");
  assert.equal(aiServiceStatus({ ...environment, LOVABLE_API_KEY: "" }), "SERVICE_UNAVAILABLE");
  assert.equal(
    aiServiceStatus({ ...environment, NODE_ENV: "development" }, { production: true }),
    null,
  );
});
test("counter configuration accepts only server-configured HTTPS Upstash origins", () => {
  for (const url of [
    "http://synthetic-budget.upstash.io",
    "https://other.test",
    "https://synthetic-budget.upstash.io/commands",
    "https://user:pass@synthetic-budget.upstash.io",
    "https://synthetic-budget.upstash.io?token=secret",
  ])
    assert.equal(sharedBudgetConfig({ ...environment, AI_BUDGET_REST_URL: url }), null);
  assert.equal(sharedBudgetConfig({ ...environment, AI_BUDGET_REST_TOKEN: "bad\ntoken" }), null);
});
test("an atomic reservation precedes calls and sends only random IDs and timestamps to the counter", async () => {
  const commands: (string | number)[][] = [];
  const release = await reserveSharedAiBudget(environment, async (url, options) => {
    assert.equal(url, environment.AI_BUDGET_REST_URL);
    assert.equal(
      new Headers(options?.headers).get("authorization"),
      `Bearer ${environment.AI_BUDGET_REST_TOKEN}`,
    );
    assert.equal(new Headers(options?.headers).get("Lovable-API-Key"), null);
    assert.equal(options?.redirect, "error");
    assert.ok(options?.signal);
    const command = JSON.parse(String(options?.body));
    commands.push(command);
    return Response.json({ result: 1 });
  });
  assert.equal(commands.length, 1);
  assert.deepEqual(commands[0].slice(0, 5), [
    "EVAL",
    SHARED_RESERVATION_SCRIPT,
    2,
    SHARED_ATTEMPTS_KEY,
    SHARED_LEASES_KEY,
  ]);
  assert.match(String(commands[0][5]), /^[0-9a-f-]{36}$/);
  await release();
  await release();
  assert.deepEqual(commands[1], ["ZREM", SHARED_LEASES_KEY, commands[0][5]]);
  assert.equal(commands.length, 2, "cleanup is idempotent and never refunds an attempt");
});
test("exhausted shared quota denies the request", async () => {
  await assert.rejects(
    reserveSharedAiBudget(environment, async () => Response.json({ result: 0 })),
    /RATE_LIMIT/,
  );
});
test("network, store errors and malformed counter replies deny rather than bypass usage protection", async () => {
  for (const reply of [
    {},
    { result: "1" },
    { result: 2 },
    { error: "synthetic private error" },
    { result: 1, error: "partial error" },
  ])
    await assert.rejects(
      reserveSharedAiBudget(environment, async () => Response.json(reply)),
      /^Error: SERVICE_UNAVAILABLE$/,
    );
  await assert.rejects(
    reserveSharedAiBudget(environment, async () => new Response("private", { status: 503 })),
    /^Error: SERVICE_UNAVAILABLE$/,
  );
  await assert.rejects(
    reserveSharedAiBudget(environment, async () => {
      throw new Error("private token and provider error");
    }),
    /^Error: SERVICE_UNAVAILABLE$/,
  );
  assert.equal(publicAiError(new Error("SERVICE_UNAVAILABLE")).message, "SERVICE_UNAVAILABLE");
});
test("failed release does not refund quota or leak errors; lease expiry provides cleanup", async () => {
  let calls = 0;
  const release = await reserveSharedAiBudget(environment, async () => {
    if (++calls === 1) return Response.json({ result: 1 });
    throw new Error("synthetic private counter error");
  });
  await assert.doesNotReject(release());
});
