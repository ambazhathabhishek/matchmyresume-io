import assert from "node:assert/strict";
import test from "node:test";
import { readSession, saveSession, clearSession, SESSION_TTL } from "../src/lib/session.ts";
import { buildAnalysis } from "../src/lib/analysis.ts";
function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}
const inputs = { resume: "I worked with Java for two years.", job: "Java experience is required." };
const analysis = buildAnalysis(
  {
    criteria: [
      {
        keyword: "Java",
        jobQuote: inputs.job,
        category: "skills",
        priority: "required",
        status: "strong",
        resumeQuote: inputs.resume,
      },
    ],
  },
  inputs.resume,
  inputs.job,
);
test("validated tab session preserves inputs for editing and expires without refresh", () => {
  const store = storage();
  saveSession(store, inputs, analysis);
  assert.deepEqual(readSession(store)?.inputs, inputs);
  assert.equal(readSession(store, Date.now() + SESSION_TTL + 1), null);
  assert.equal(store.getItem("mmr:session:v1"), null);
});
test("corrupt, old and incompatible cached analyses are discarded", () => {
  const store = storage();
  for (const value of [
    "not JSON",
    JSON.stringify({ expires: Date.now() + 1000, inputs, analysis: { matchScore: 100 } }),
  ]) {
    store.setItem("mmr:session:v1", value);
    assert.equal(readSession(store), null);
  }
  store.setItem("mmr:analysis", "legacy data");
  clearSession(store);
  assert.equal(store.getItem("mmr:analysis"), null);
});
test("blocked storage is handled without exposing an exception", () => {
  const store = {
    getItem() {
      throw new Error("denied");
    },
    removeItem() {
      throw new Error("denied");
    },
  };
  assert.equal(readSession(store), null);
});
