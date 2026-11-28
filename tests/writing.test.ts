import assert from "node:assert/strict";
import test from "node:test";
import { buildAnalysis } from "../src/lib/analysis.ts";
import { writingRisk } from "../src/lib/writing.ts";
import { inputs, requirements, draft, review, fixtureAnalysis } from "./fixtures.ts";
test("useful paraphrasing is restored with exact original and suggested text", () => {
  const result = fixtureAnalysis();
  assert.equal(result.bulletRewrites[0].before, "Helped with testing the API.");
  assert.equal(result.bulletRewrites[0].after, "Supported API testing.");
  assert.ok(result.coverLetter.includes("I supported API testing."));
  assert.ok(result.coverLetterSources[0].jobQuotes[0].includes("API testing"));
});
test("new metrics, employers, titles, certifications, achievements and skills are withheld", () => {
  for (const suggested of [
    "Led API testing.",
    "Supported API testing for 100 engineers.",
    "Supported API testing at Acme.",
    "Supported API testing as Senior Engineer.",
    "Supported API testing with an AWS certification.",
    "Supported API testing with Kubernetes.",
    "Supported API testing, increasing revenue 300%.",
  ]) {
    const result = buildAnalysis(
      requirements,
      { ...draft, bullets: [{ ...draft.bullets[0], suggested }] },
      review,
      inputs.resume,
      inputs.job,
    );
    assert.ok(!result.bulletRewrites.some((bullet) => bullet.after === suggested), suggested);
    for (const bullet of result.bulletRewrites) {
      assert.match(bullet.why, /Conservative source-based alternative/);
      assert.equal(writingRisk(bullet.after, bullet.before, inputs.job), null);
    }
    assert.ok(result.writingWarnings.length);
  }
});
test("negations, uncertainty, ownership and numeric qualifications must survive rewriting", () => {
  for (const [source, suggested] of [
    ["No Java experience.", "Java experience."],
    ["Limited exposure to Java.", "Java expertise."],
    ["Assisted with testing.", "Owned testing."],
    ["Supported up to 3 projects.", "Supported 30 projects."],
  ])
    assert.ok(writingRisk(suggested, source, "Java required."));
});
test("a reviewer rejection cannot accept the AI proposal; independent alternatives are labelled", () => {
  for (const bullets of [
    [],
    [{ ...review.bullets[0], preservesOwnership: false }],
    [review.bullets[0], review.bullets[0]],
  ]) {
    const result = buildAnalysis(
      requirements,
      draft,
      { ...review, bullets },
      inputs.resume,
      inputs.job,
    );
    assert.ok(!result.bulletRewrites.some((bullet) => bullet.after === draft.bullets[0].suggested));
    assert.ok(
      result.bulletRewrites.every((bullet) =>
        bullet.why.includes("Conservative source-based alternative"),
      ),
    );
  }
});
test("missing sources and cross-role merged source claims are rejected", () => {
  const result = buildAnalysis(
    requirements,
    { ...draft, bullets: [{ ...draft.bullets[0], sourceUnitId: "r99" }] },
    review,
    inputs.resume,
    inputs.job,
  );
  assert.ok(
    result.bulletRewrites.every(
      (bullet) =>
        bullet.sourceUnitId !== "r99" &&
        bullet.why.includes("Conservative source-based alternative"),
    ),
  );
  assert.throws(() =>
    buildAnalysis(
      requirements,
      { ...draft, paragraphs: [{ ...draft.paragraphs[0], resumeUnitIds: ["r1", "r2"] }] },
      review,
      inputs.resume,
      inputs.job,
    ),
  );
});
test("unsupported cover-letter facts are omitted while safe source-grounded alternatives remain", () => {
  const result = buildAnalysis(
    requirements,
    {
      ...draft,
      paragraphs: [{ ...draft.paragraphs[0], text: "I supported API testing and hold a PhD." }],
    },
    review,
    inputs.resume,
    inputs.job,
  );
  assert.ok(!result.coverLetter.includes("PhD"));
  assert.ok(result.coverLetterSources.length > 0);
  assert.ok(
    result.coverLetterSources.every((paragraph) =>
      paragraph.resumeQuotes.every((quote) => inputs.resume.includes(quote)),
    ),
  );
});
test("job-only candidate claims are blocked even when lowercase", () => {
  assert.ok(
    writingRisk("I supported kubernetes testing.", inputs.resume, "kubernetes testing required"),
  );
});

test("novel lowercase achievements, titles and factual words fail even if AI review approves", () => {
  for (const text of [
    "I supported API testing and increased efficiency.",
    "I supported API testing as an engineer.",
    "I supported API testing at acme.",
    "I supported API testing independently.",
  ])
    assert.ok(writingRisk(text, inputs.resume, ""));
});

test("qualification on an adjacent source unit cannot be dropped from suggested writing", () => {
  const resume = "No practical experience with the following.\nHelped with testing the API.";
  const proposal = {
    ...draft,
    matches: [],
    bullets: [{ ...draft.bullets[0], sourceUnitId: "r2" }],
    paragraphs: [{ ...draft.paragraphs[0], resumeUnitIds: ["r2"] }],
  };
  const result = buildAnalysis(requirements, proposal, review, resume, inputs.job);
  assert.equal(result.bulletRewrites.length, 0);
  assert.equal(result.coverLetter, "");
});

test("aspirational certifications cannot be converted to held qualifications", () => {
  assert.ok(writingRisk("My AWS certification.", "Pursuing AWS certification.", ""));
  assert.ok(writingRisk("Used Java.", "Willing to learn to use Java.", ""));
});
test("unlinked letter background does not pretend to satisfy job requirements", () => {
  const noMatches = {
    ...draft,
    matches: draft.matches.map((row) => ({ ...row, status: "missing", resumeUnitIds: [] })),
  };
  const result = buildAnalysis(requirements, noMatches, review, inputs.resume, inputs.job);
  assert.ok(result.coverLetter.length > 0);
  assert.ok(result.coverLetterSources.every((paragraph) => paragraph.jobQuotes.length === 0));
  assert.ok(
    result.writingWarnings.some((warning) =>
      warning.includes("without claiming the missing qualifications"),
    ),
  );
  assert.throws(() =>
    buildAnalysis(
      requirements,
      { ...draft, paragraphs: [{ ...draft.paragraphs[0], jobUnitIds: [] }] },
      review,
      inputs.resume,
      inputs.job,
    ),
  );
});
