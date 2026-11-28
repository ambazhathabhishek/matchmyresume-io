import { timingSafeEqual } from "node:crypto";
// Verified in the public Lovable /v1/models catalog; chat-latest is explicitly
// non-reasoning in Lovable's chat documentation. Keep file transcription separate.
export const AI_MODEL = "openai/chat-latest";
export const EXTRACTION_MODEL = "google/gemini-3.8-flash";
// Use the gateway's exact API model ID, not its human-readable dashboard label.
export function configuredAiModel(
  environment: Record<string, string | undefined>,
  purpose: "analysis" | "extraction" = "analysis",
) {
  const model =
    (purpose === "analysis" ? environment.LOVABLE_ANALYSIS_MODEL : undefined) ??
    environment.LOVABLE_AI_MODEL ??
    (purpose === "extraction" ? EXTRACTION_MODEL : AI_MODEL);
  if (!/^[a-z0-9][a-z0-9._-]{0,79}\/[a-z0-9][a-z0-9._-]{0,119}$/.test(model))
    throw new Error("SERVICE_UNAVAILABLE");
  return model;
}
export const PERIMETER_HEADER = "x-matchmyresume-perimeter";
export function aiServiceStatus(
  environment: Record<string, string | undefined>,
  request: { production?: boolean; perimeterToken?: string } = {},
) {
  if (request.production || environment.NODE_ENV === "production") {
    // Both settings are server-only. Portfolio demos deliberately use the existing
    // per-instance budget, not a claimed durable quota or verified spending cap.
    if (environment.AI_PRODUCTION_ENABLED !== "true") return "PRODUCTION_AI_DISABLED";
    if (environment.AI_PROTECTION_MODE !== "portfolio-demo") {
      if (
        environment.AI_PROTECTION_MODE !== "trusted-perimeter" ||
        environment.AI_SPENDING_LIMIT_CONFIRMED !== "true"
      )
        return "PRODUCTION_AI_DISABLED";
      const secret = environment.AI_PERIMETER_SECRET;
      if (!secret || !/^[A-Za-z0-9_-]{43,128}$/.test(secret)) return "PRODUCTION_AI_DISABLED";
      const supplied = request.perimeterToken;
      if (
        !supplied ||
        !/^[A-Za-z0-9_-]{43,128}$/.test(supplied) ||
        supplied.length !== secret.length ||
        !timingSafeEqual(Buffer.from(supplied), Buffer.from(secret))
      )
        return "AI_ACCESS_DENIED";
    }
  }
  if (!environment.LOVABLE_API_KEY) return "SERVICE_UNAVAILABLE";
  try {
    configuredAiModel(environment);
  } catch {
    return "SERVICE_UNAVAILABLE";
  }
  return null;
}

// Return only allowlisted codes and an integer status. Never copy provider messages,
// response bodies, headers, generated text, Zod issues or arbitrary cause data to logs.
export function aiFailureDetails(error: unknown): { code: string; httpStatus?: number } {
  const chain: {
    name?: unknown;
    message?: unknown;
    statusCode?: unknown;
    status?: unknown;
    code?: unknown;
    cause?: unknown;
    finishReason?: unknown;
    responseBody?: unknown;
  }[] = [];
  let current = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    const item = current as (typeof chain)[number];
    chain.push(item);
    current = item.cause;
  }
  const rawStatus = chain
    .map((item) => item.statusCode ?? item.status)
    .find(
      (status) =>
        typeof status === "number" && Number.isInteger(status) && status >= 400 && status <= 599,
    );
  const status = typeof rawStatus === "number" ? rawStatus : undefined;
  const details = (code: string) => ({
    code,
    ...(status === undefined ? {} : { httpStatus: status }),
  });
  if (chain.some((item) => item.name === "AbortError" || item.name === "TimeoutError"))
    return details("TIMEOUT");
  for (const item of chain) {
    if (
      [
        "RATE_LIMIT",
        "DOCUMENT_COMPLEXITY",
        "AI_INVALID_JSON",
        "AI_INVALID_OUTPUT",
        "AI_OUTPUT_LIMIT",
        "AI_CONTENT_FILTER",
      ].includes(String(item.message))
    )
      return details(String(item.message));
    if (["INVALID_EVIDENCE", "INVALID_COVERAGE", "INVALID_REVIEW"].includes(String(item.message)))
      return details("AI_INVALID_EVIDENCE");
    if (item.finishReason === "length") return details("AI_OUTPUT_LIMIT");
  }
  if (status === 429) return details("RATE_LIMIT");
  if (status === 402) return details("NO_CREDITS");
  if (status === 401 || status === 403) return details("AI_AUTH_FAILED");
  if (status === 404) return details("AI_MODEL_UNAVAILABLE");
  // Providers sometimes identify a missing model with 400 rather than 404. Inspect
  // only standard machine fields; their contents are never returned or logged.
  if (status === 400 || status === 422) {
    for (const item of chain) {
      if (typeof item.responseBody !== "string" || item.responseBody.length > 8192) continue;
      try {
        const body = JSON.parse(item.responseBody);
        if (
          ["model_not_found", "invalid_model", "unsupported_model"].includes(body?.error?.code) ||
          body?.error?.param === "model"
        )
          return details("AI_MODEL_UNAVAILABLE");
      } catch {
        /* An opaque provider error is still a request rejection. */
      }
    }
    return details("AI_REQUEST_REJECTED");
  }
  if (status !== undefined && status >= 500) return details("AI_PROVIDER_UNAVAILABLE");
  if (chain.some((item) => item.name === "AI_JSONParseError")) return details("AI_INVALID_JSON");
  if (
    chain.some((item) =>
      ["AI_TypeValidationError", "AI_NoObjectGeneratedError", "ZodError"].includes(
        String(item.name),
      ),
    )
  )
    return details("AI_INVALID_OUTPUT");
  return details("ANALYSIS_FAILED");
}

export function publicAiError(error: unknown): Error {
  return new Error(aiFailureDetails(error).code);
}

// Shared demo budget per server instance. No user identifiers or document content retained.
// Not durable across restarts/replicas; portfolio-demo is for occasional demonstrations.
export function createAiBudget(now = () => Date.now()) {
  let active = 0;
  let attempts: number[] = [];
  return {
    acquire() {
      const time = now();
      attempts = attempts.filter((at) => time - at < 86_400_000);
      if (
        active >= 2 ||
        attempts.length >= 60 ||
        attempts.filter((at) => time - at < 600_000).length >= 10
      )
        throw new Error("RATE_LIMIT");
      attempts.push(time);
      active++;
      let released = false;
      return () => {
        if (!released) {
          active--;
          released = true;
        }
      };
    },
  };
}
export const aiBudget = createAiBudget();
