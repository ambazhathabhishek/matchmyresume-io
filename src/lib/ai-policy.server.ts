import { timingSafeEqual } from "node:crypto";
import { sharedBudgetConfig, reserveSharedAiBudget } from "./shared-ai-budget.server.ts";
export const AI_MODEL = "google/gemini-3.6-flash";
// Use the gateway's exact API model ID, not its human-readable dashboard label.
export function configuredAiModel(environment: Record<string, string | undefined>) {
  const model = environment.LOVABLE_AI_MODEL ?? AI_MODEL;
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
    // Explicit server-side opt-in plus a configured access/usage policy.
    // Browser-supplied flags and credentials cannot enable production access.
    if (environment.AI_PRODUCTION_ENABLED !== "true") return "PRODUCTION_AI_DISABLED";
    if (environment.AI_PROTECTION_MODE === "shared-budget") {
      if (!sharedBudgetConfig(environment)) return "PRODUCTION_AI_DISABLED";
    } else {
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

export function publicAiError(error: unknown): Error {
  if (
    error instanceof Error &&
    ["RATE_LIMIT", "DOCUMENT_COMPLEXITY", "SERVICE_UNAVAILABLE"].includes(error.message)
  )
    return new Error(error.message);
  const e = error as { statusCode?: number; status?: number; name?: string } | null;
  const status = e?.statusCode ?? e?.status;
  if (status === 429) return new Error("RATE_LIMIT");
  if (status === 402) return new Error("NO_CREDITS");
  if (e?.name === "AbortError" || e?.name === "TimeoutError") return new Error("TIMEOUT");
  return new Error("ANALYSIS_FAILED");
}

// Shared demo budget per server instance. No user identifiers or document content retained.
// Secondary safeguard; shared-budget mode also reserves atomic quota across instances.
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

// All production shared-budget calls reserve durable quota BEFORE contacting Lovable.
export async function acquireAiCall(
  environment: Record<string, string | undefined>,
  production: boolean,
) {
  const releaseLocal = aiBudget.acquire();
  let releaseShared: (() => Promise<void>) | undefined;
  try {
    if (
      (production || environment.NODE_ENV === "production") &&
      environment.AI_PROTECTION_MODE === "shared-budget"
    )
      releaseShared = await reserveSharedAiBudget(environment);
  } catch (error) {
    releaseLocal();
    throw error;
  }
  return async () => {
    try {
      await releaseShared?.();
    } finally {
      releaseLocal();
    }
  };
}
