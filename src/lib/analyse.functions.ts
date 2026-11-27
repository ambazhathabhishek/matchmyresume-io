import { providerSchema } from "./provider-schema";
import { createServerFn } from "@tanstack/react-start";
import { generateText, Output } from "ai";
import { AnalysisInput } from "./input-schema";
import { runAnalysis } from "./ai-workflow";

export const analyseResume = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const result = AnalysisInput.safeParse(input);
    if (!result.success) throw new Error("INVALID_INPUT");
    return result.data;
  })
  .handler(async ({ data }) => {
    const { configuredAiModel, aiBudget, publicAiError, aiServiceStatus, PERIMETER_HEADER } =
      await import("./ai-policy.server");
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const unavailable = aiServiceStatus(process.env, {
      production: import.meta.env.PROD,
      perimeterToken: getRequestHeader(PERIMETER_HEADER),
    });
    if (unavailable) return { ok: false as const, code: unavailable };
    const requestId = crypto.randomUUID();
    const started = Date.now();
    const signal = AbortSignal.timeout(45_000);
    try {
      const { createLovableAiGatewayProvider } = await import("./ai-gateway.server");
      const model = createLovableAiGatewayProvider(process.env.LOVABLE_API_KEY!)(
        configuredAiModel(process.env),
      );
      const analysis = await runAnalysis(data, async (_stage, schema, system, input) => {
        const release = aiBudget.acquire();
        try {
          const result = await generateText({
            model,
            system,
            prompt: JSON.stringify(input),
            output: Output.object({ schema: providerSchema(schema) }),
            temperature: 0,
            maxOutputTokens: 6000,
            maxRetries: 0,
            abortSignal: signal,
          });
          return result.output;
        } finally {
          release();
        }
      });
      return { ok: true as const, analysis };
    } catch (error) {
      const code =
        error instanceof Error && error.message === "RATE_LIMIT"
          ? "RATE_LIMIT"
          : publicAiError(signal.aborted ? signal.reason : error).message;
      console.info(
        JSON.stringify({
          operation: "analysis",
          requestId,
          durationMs: Date.now() - started,
          code,
        }),
      );
      return { ok: false as const, code };
    }
  });
