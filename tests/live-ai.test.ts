import assert from "node:assert/strict";
import test from "node:test";
import { generateAnalysisStage } from "../src/lib/analysis-generation.server.ts";
import { runAnalysis } from "../src/lib/ai-workflow.ts";
import { createLovableAiGatewayProvider } from "../src/lib/ai-gateway.server.ts";
import { configuredAiModel, publicAiError } from "../src/lib/ai-policy.server.ts";
import { HolisticCompletionSchema } from "../src/lib/holistic-analysis.ts";
import { sourceUnits } from "../src/lib/evidence.ts";
import { writingRisk } from "../src/lib/writing.ts";
import { inputs } from "./fixtures.ts";

test(
  "LIVE gateway: synthetic single-request structured analysis (opt-in; no credentials means unrun)",
  {
    skip: process.env.MATCHMYRESUME_LIVE_TEST !== "1" || !process.env.LOVABLE_API_KEY,
  },
  async () => {
    let calls = 0;
    let suppliedScore: number | null = null;
    let activeStage = "initialization";
    const model = createLovableAiGatewayProvider(process.env.LOVABLE_API_KEY!)(
      configuredAiModel(process.env),
    );
    const signal = AbortSignal.timeout(45_000);
    try {
      const result = await runAnalysis(inputs, async (stage, schema, system, data, normalize) => {
        activeStage = stage;
        assert.ok(++calls <= 1);
        const completion = await generateAnalysisStage({
          model,
          schema,
          normalize,
          system,
          input: data,

          signal,
        });
        suppliedScore = HolisticCompletionSchema.parse(completion).matchScore;
        return completion;
      });
      assert.equal(calls, 1);
      assert.ok(result.skills.length >= 2, "Expected both synthetic job requirements");
      assert.equal(
        result.warnings.length,
        0,
        "Source coverage should be complete for this fixture",
      );
      assert.ok(result.bulletRewrites.length > 0, "Expected a supported useful rewrite");
      assert.ok(result.coverLetter.length > 0, "Expected a supported tailored letter");
      assert.notEqual(result.matchScore, null, "Expected the AI to supply a source-grounded score");
      assert.equal(
        result.matchScore,
        suppliedScore,
        "AI score must survive factual validation without deterministic recalculation",
      );
      const resumeUnits = sourceUnits(inputs.resume, "r");
      const jobUnits = sourceUnits(inputs.job, "j");
      assert.equal(result.coverage.length, jobUnits.length);
      for (const unit of result.coverage)
        assert.equal(inputs.job.slice(unit.start, unit.end), unit.text);
      for (const criterion of result.skills) {
        assert.equal(
          criterion.jobQuote,
          criterion.jobUnitIds
            .map((id) => jobUnits.find((unit) => unit.id === id)?.text)
            .join("\n"),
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
        assert.equal(
          writingRisk(bullet.after, bullet.before, inputs.job, { reviewed: true }),
          null,
        );
      }
      for (const paragraph of result.coverLetterSources) {
        assert.ok(
          paragraph.resumeQuotes.every((quote) => resumeUnits.some((unit) => unit.text === quote)),
        );
        assert.ok(
          paragraph.jobQuotes.every((quote) => jobUnits.some((unit) => unit.text === quote)),
        );
        assert.equal(
          writingRisk(paragraph.text, paragraph.resumeQuotes.join("\n"), inputs.job, {
            reviewed: true,
            allowOmissions: true,
          }),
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
