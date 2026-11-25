import assert from "node:assert/strict";
import test from "node:test";
import { sampleAnalysis, sampleInputs } from "../src/lib/sample-analysis.ts";
import { AnalysisSchema } from "../src/lib/analysis-schema.ts";

test("explicit synthetic sample is reproducible, schema-valid and uses its own source evidence", () => {
  const result = sampleAnalysis();
  assert.deepEqual(result, sampleAnalysis());
  assert.ok(AnalysisSchema.safeParse(result).success);
  assert.equal(result.matchScore, 73);
  assert.ok(result.bulletRewrites.length > 0);
  assert.ok(result.coverLetter.length > 0);
  assert.ok(result.skills.some((row) => row.status === "uncertain"));
  assert.ok(result.skills.some((row) => row.status === "missing"));
  for (const row of result.skills) {
    assert.ok(sampleInputs.job.includes(row.jobQuote));
    if (row.resumeQuote) assert.ok(sampleInputs.resume.includes(row.resumeQuote));
  }
  for (const bullet of result.bulletRewrites)
    assert.ok(sampleInputs.resume.includes(bullet.before));
  result.skills.length = 0;
  assert.ok(
    sampleAnalysis().skills.length > 0,
    "sample creation does not share mutable result data",
  );
});
