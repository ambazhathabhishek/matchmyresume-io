import { z } from "zod";
import { AnalysisSchema } from "./analysis-schema.ts";
import { AnalysisInput } from "./input-schema.ts";
export function tabStorage(): Storage | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}
const KEY = "mmr:session:v1";
export const SESSION_TTL = 30 * 60 * 1000;
const SessionSchema = z.object({
  expires: z.number(),
  inputs: AnalysisInput,
  analysis: AnalysisSchema,
});
export function readSession(
  storage: Pick<Storage, "getItem" | "removeItem"> | undefined,
  now = Date.now(),
) {
  try {
    const parsed = SessionSchema.safeParse(JSON.parse(storage?.getItem(KEY) ?? "null"));
    if (parsed.success && parsed.data.expires > now && parsed.data.expires <= now + SESSION_TTL)
      return parsed.data;
  } catch {
    /* Storage may be unavailable. */
  }
  clearSession(storage);
  return null;
}
export function clearSession(storage: Pick<Storage, "removeItem"> | undefined) {
  try {
    storage?.removeItem(KEY);
    storage?.removeItem("mmr:analysis");
  } catch {
    /* Nothing can be retained here when storage is denied. */
  }
}
export function saveSession(
  storage: Pick<Storage, "setItem"> | undefined,
  inputs: z.infer<typeof AnalysisInput>,
  analysis: z.infer<typeof AnalysisSchema>,
) {
  const session = SessionSchema.parse({ expires: Date.now() + SESSION_TTL, inputs, analysis });
  if (!storage) throw new Error("STORAGE_UNAVAILABLE");
  storage.setItem(KEY, JSON.stringify(session));
}
