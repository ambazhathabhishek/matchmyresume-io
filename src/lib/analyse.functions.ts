import { createServerFn } from "@tanstack/react-start";
import { generateAnalysisStage } from "./analysis-generation.server";
import { AnalysisInput } from "./input-schema";
import { runAnalysis } from "./ai-workflow";

export const analyseResume = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const result = AnalysisInput.safeParse(input);
    if (!result.success) throw new Error("INVALID_INPUT");
    return result.data;
  })
  .handler(async ({ data }) => {
    const { configuredAiModel, aiBudget, aiFailureDetails, aiServiceStatus, PERIMETER_HEADER } =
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
    let stage = "initialization";
    try {
      const { createLovableAiGatewayProvider } = await import("./ai-gateway.server");
      const model = createLovableAiGatewayProvider(process.env.LOVABLE_API_KEY!)(
        configuredAiModel(process.env),
      );
      const onValidation = (validationPaths: string[]) =>
        console.info(
          JSON.stringify({
            operation: "analysis",
            requestId,
            durationMs: Date.now() - started,
            stage: "analysis-validation",
            code: "AI_OUTPUT_VALIDATION",
            validationPaths,
          }),
        );
      const analysis = await runAnalysis(
        data,
        async (currentStage, schema, system, input, normalize) => {
          stage = currentStage;
          const release = aiBudget.acquire();
          try {
            const result = await generateAnalysisStage({
              model,
              schema,
              system,
              input,
              signal,
              normalize,
              onValidation,
            });
            stage = `${currentStage}-validation`;
            return result;
          } finally {
            release();
          }
        },
        onValidation,
      );
      return { ok: true as const, analysis };
    } catch (error) {
      const { code, httpStatus } = aiFailureDetails(signal.aborted ? signal.reason : error);
      console.info(
        JSON.stringify({
          operation: "analysis",
          requestId,
          durationMs: Date.now() - started,
          stage,
          code,
          ...(httpStatus === undefined ? {} : { httpStatus }),
        }),
      );
      return { ok: false as const, code };
    }
  });
