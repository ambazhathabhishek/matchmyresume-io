import { createServerFn } from "@tanstack/react-start";
import { generateText, Output } from "ai";
import { ModelAnalysisSchema } from "./analysis-schema";
import { AnalysisInput } from "./input-schema";
import { buildAnalysis } from "./analysis";

export const analyseResume = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const result = AnalysisInput.safeParse(input);
    if (!result.success) throw new Error("INVALID_INPUT");
    return result.data;
  })
  .handler(async ({ data }) => {
    const { AI_MODEL, AI_SYSTEM, aiBudget, publicAiError } = await import("./ai-policy.server");
    const key = process.env.LOVABLE_API_KEY;
    if (!key) return { ok: false as const, code: "SERVICE_UNAVAILABLE" };
    let release: (() => void) | undefined;
    try {
      release = aiBudget.acquire();
      const { createLovableAiGatewayProvider } = await import("./ai-gateway.server");
      const result = await generateText({
        model: createLovableAiGatewayProvider(key)(AI_MODEL),
        system: AI_SYSTEM,
        prompt: JSON.stringify(data),
        output: Output.object({ schema: ModelAnalysisSchema }),
        temperature: 0,
        maxOutputTokens: 6000,
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(45_000),
      });
      return { ok: true as const, analysis: buildAnalysis(result.output, data.resume, data.job) };
    } catch (error) {
      return { ok: false as const, code: publicAiError(error).message };
    } finally {
      release?.();
    }
  });
