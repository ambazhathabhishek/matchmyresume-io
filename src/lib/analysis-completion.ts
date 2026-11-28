import { z } from "zod";
import {
  CategorySchema,
  StatusSchema,
  RequirementsSchema,
  DraftSchema,
} from "./analysis-schema.ts";

const sourceId = z.string().min(2).max(20);
// Compact wire-only rows avoid repeating object keys, quotations and review flags.
// The dashboard/session result format remains unchanged.
export const AnalysisCompletionSchema = z.object({
  role: z.string().max(120).nullish(),
  requirements: z
    .array(
      z.tuple([
        sourceId,
        z.string().trim().min(1).max(100),
        CategorySchema,
        z.enum(["required", "preferred"]),
      ]),
    )
    .max(60),
  context: z.array(sourceId).max(120),
  matches: z
    .array(z.tuple([z.number().int().min(0).max(59), StatusSchema, z.array(sourceId).max(3)]))
    .max(60),
  bullets: z
    .array(
      z.tuple([
        sourceId,
        z.string().min(1).max(1500),
        DraftSchema.shape.bullets.element.shape.reason,
      ]),
    )
    .max(5),
  letter: z
    .array(z.tuple([z.string().min(1).max(1500), sourceId, z.array(sourceId).min(1).max(3)]))
    .max(3),
});

export function expandCompletion(raw: unknown) {
  const compact = AnalysisCompletionSchema.parse(raw);
  const units: z.infer<typeof RequirementsSchema>["units"] = [];
  const criterionIds: string[] = [];
  for (const [unitId, keyword, category, priority] of compact.requirements) {
    let unit = units.find((item) => item.unitId === unitId);
    if (!unit) {
      unit = { unitId, kind: "requirement", criteria: [] };
      units.push(unit);
    }
    criterionIds.push(`${unitId}:${unit.criteria.length}`);
    unit.criteria.push({ keyword, category, priority });
  }
  for (const unitId of compact.context) {
    if (units.some((unit) => unit.unitId === unitId)) throw new Error("INVALID_COVERAGE");
    units.push({ unitId, kind: "context", criteria: [] });
  }
  const requirements = RequirementsSchema.parse({ targetRole: compact.role, units });
  const draft = DraftSchema.parse({
    matches: compact.matches.map(([index, status, resumeUnitIds]) => {
      const criterionId = criterionIds[index];
      if (!criterionId) throw new Error("INVALID_EVIDENCE");
      return { criterionId, status, resumeUnitIds };
    }),
    bullets: compact.bullets.map(([sourceUnitId, suggested, reason]) => ({
      sourceUnitId,
      suggested,
      reason,
    })),
    paragraphs: compact.letter.map(([text, resumeId, jobUnitIds]) => ({
      text,
      resumeUnitIds: [resumeId],
      jobUnitIds,
    })),
  });
  return { requirements, draft };
}
