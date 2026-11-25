import type { Analysis } from "./analysis-schema.ts";
export const SESSION_TTL = 30 * 60 * 1000;
export type Session = {
  resume: string;
  job: string;
  analysis: Analysis | null;
  requirementsConfirmed: boolean;
};
export const emptySession = (): Session => ({
  resume: "",
  job: "",
  analysis: null,
  requirementsConfirmed: false,
});
// Migration is deletion-only. Never read or write resume content in Web Storage.
export function purgeLegacyStorage(storage: Pick<Storage, "removeItem"> | undefined) {
  for (const key of ["mmr:session:v1", "mmr:analysis"]) {
    try {
      storage?.removeItem(key);
    } catch {
      /* Storage denial must not break memory-only editing. */
    }
  }
}
