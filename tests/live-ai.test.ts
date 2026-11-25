import assert from "node:assert/strict";
import test from "node:test";
import { generateText, Output } from "ai";
import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { createLovableAiGatewayProvider } from "../src/lib/ai-gateway.server.ts";
import { reserveSharedAiBudget } from "../src/lib/shared-ai-budget.server.ts";
import { configuredAiModel, publicAiError } from "../src/lib/ai-policy.server.ts";
import { CATEGORIES } from "../src/lib/analysis-schema.ts";
import { sourceUnits } from "../src/lib/evidence.ts";
import { writingRisk } from "../src/lib/writing.ts";
import { inputs } from "./fixtures.ts";

test(
  "LIVE gateway: synthetic three-stage structured analysis (opt-in; no credentials means unrun)",
  {
    skip: process.env.MATCHMYRESUME_LIVE_TEST !== "1" || !process.env.LOVABLE_API_KEY,
  },
  async () => {
    let calls = 0;
    let activeStage = "initialization";
    const model = createLovableAiGatewayProvider(process.env.LOVABLE_API_KEY!)(
      configuredAiModel(process.env),
    );
    const signal = AbortSignal.timeout(45_000);
    try {
      const result = await runAnalysis(inputs, async (stage, schema, system, data) => {
        activeStage = stage;
        assert.ok(++calls <= 3);
        const release =
          process.env.AI_PROTECTION_MODE === "shared-budget"
            ? await reserveSharedAiBudget(process.env)
            : undefined;
        try {
          return (
            await generateText({
              model,
              system,
              prompt: JSON.stringify(data),
              output: Output.object({ schema }),
              temperature: 0,
              maxOutputTokens: 2500,
              maxRetries: 0,
              abortSignal: signal,
            })
          ).output;
        } finally {
          await release?.();
        }
      });
      assert.equal(calls, 3);
      assert.ok(result.skills.length >= 2, "Expected both synthetic job requirements");
      assert.equal(
        result.warnings.length,
        0,
        "Source coverage should be complete for this fixture",
      );
      assert.ok(result.bulletRewrites.length > 0, "Expected a supported useful rewrite");
      assert.ok(result.coverLetter.length > 0, "Expected a supported tailored letter");
      assert.notEqual(result.matchScore, null, "Expected a score for complete synthetic coverage");
      let weightedScore = 0,
        activeWeight = 0;
      for (const [category, config] of Object.entries(CATEGORIES)) {
        const criteria = result.skills.filter((row) => row.category === category);
        if (!criteria.length) continue;
        const possible = criteria.reduce(
          (sum, row) => sum + (row.priority === "required" ? 4 : 1),
          0,
        );
        const earned = criteria.reduce(
          (sum, row) =>
            sum +
            (row.priority === "required" ? 4 : 1) *
              { strong: 1, partial: 0.5, missing: 0, uncertain: 0 }[row.status],
          0,
        );
        weightedScore += (earned / possible) * config.weight;
        activeWeight += config.weight;
      }
      assert.equal(result.matchScore, Math.round((100 * weightedScore) / activeWeight));
      const resumeUnits = sourceUnits(inputs.resume, "r");
      const jobUnits = sourceUnits(inputs.job, "j");
      assert.equal(result.coverage.length, jobUnits.length);
      for (const unit of result.coverage)
        assert.equal(inputs.job.slice(unit.start, unit.end), unit.text);
      for (const criterion of result.skills) {
        assert.ok(
          jobUnits.some(
            (unit) => unit.id === criterion.jobUnitId && unit.text === criterion.jobQuote,
          ),
        );
        if (criterion.resumeQuote)
          assert.equal(
            criterion.resumeQuote,
            criterion.resumeUnitIds
              .map((id) => resumeUnits.find((unit) => unit.id === id)?.text)
              .join("\n"),
          );
      }
      for (const bullet of result.bulletRewrites) {
        assert.ok(
          resumeUnits.some(
            (unit) => unit.id === bullet.sourceUnitId && unit.text === bullet.before,
          ),
        );
        assert.equal(writingRisk(bullet.after, bullet.before, inputs.job), null);
      }
      for (const paragraph of result.coverLetterSources) {
        assert.ok(
          paragraph.resumeQuotes.every((quote) => resumeUnits.some((unit) => unit.text === quote)),
        );
        assert.ok(
          paragraph.jobQuotes.every((quote) => jobUnits.some((unit) => unit.text === quote)),
        );
        assert.equal(
          writingRisk(paragraph.text, paragraph.resumeQuotes.join("\n"), inputs.job),
          null,
        );
      }
    } catch (error) {
      // Do not allow test-runner exception inspection to dump raw provider failures or headers.
      throw new Error(
        `Live synthetic compatibility check failed at ${activeStage}: ${publicAiError(error).message}`,
      );
    }
  },
);
