import { generateText, type LanguageModel } from "ai";
import type { z } from "zod";
import { validationPaths } from "./validation-diagnostics.ts";
import { providerSchema } from "./provider-schema.ts";

export const ANALYSIS_OUTPUT_TOKENS = 8192;

// Use the original gateway's plain chat transport. Output constraints are guidance
// to the model and mandatory local validation, not unsupported strict gateway schema.
export async function generateAnalysisStage<T>({
  model,
  schema,
  system,
  input,
  signal,
  maxOutputTokens = ANALYSIS_OUTPUT_TOKENS,
  normalize,
  onValidation,
}: {
  model: LanguageModel;
  schema: z.ZodType<T>;
  system: string;
  input: unknown;
  signal: AbortSignal;
  maxOutputTokens?: number;
  normalize?: (value: unknown) => unknown;
  onValidation?: (paths: string[]) => void;
}): Promise<T> {
  const result = await generateText({
    model,
    system: `${system}\nReturn exactly one JSON object matching this output shape. Do not include commentary or markdown. All source IDs and factual checks above still apply.\n${JSON.stringify(providerSchema(schema).jsonSchema)}`,
    prompt: JSON.stringify(input),
    maxOutputTokens,
    maxRetries: 0,
    abortSignal: signal,
  });
  if (result.finishReason === "length") throw new Error("AI_OUTPUT_LIMIT");
  if (result.finishReason === "content-filter") throw new Error("AI_CONTENT_FILTER");
  // Accept only a whole JSON object, optionally wrapped in a single complete fence.
  // Never extract a convenient substring from prose or repair truncated JSON.
  const text = result.text.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, "$1");
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("AI_INVALID_JSON");
  }
  const parsed = schema.safeParse(normalize ? normalize(value) : value);
  if (!parsed.success) {
    onValidation?.(validationPaths(parsed.error.issues));
    throw new Error("AI_INVALID_OUTPUT");
  }
  return parsed.data;
}
