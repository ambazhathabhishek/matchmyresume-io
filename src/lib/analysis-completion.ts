import { z } from "zod";
import {
  CategorySchema,
  StatusSchema,
  RequirementsSchema,
  DraftSchema,
} from "./analysis-schema.ts";

import { type SourceUnit } from "./analysis-schema.ts";
import { containsTerm, semanticRelation } from "./evidence.ts";
import { validationPaths } from "./validation-diagnostics.ts";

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
    // A unit already listed as a requirement stays a requirement; ignore the conflict.
    if (units.some((unit) => unit.unitId === unitId)) continue;
    units.push({ unitId, kind: "context", criteria: [] });
  }
  const requirements = RequirementsSchema.parse({ targetRole: compact.role, units });
  const draft = DraftSchema.parse({
    matches: compact.matches.flatMap(([index, status, resumeUnitIds]) => {
      const criterionId = criterionIds[index];
      // A match pointing at no requirement is dropped; that requirement stays unscored.
      return criterionId ? [{ criterionId, status, resumeUnitIds }] : [];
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

// The provider shape stays strict. Normalize only optional result rows before
// applying it, using the original documents to check and rank evidence IDs.
export function normalizeCompletion(
  raw: unknown,
  resumeUnits: SourceUnit[],
  jobUnits: SourceUnit[],
  report?: (paths: string[]) => void,
) {
  const issues: { path: PropertyKey[] }[] = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    report?.(["output"]);
    throw new Error("AI_INVALID_OUTPUT");
  }
  const value = raw as Record<string, unknown>;
  // Accept each requirement/context row independently; invalid rows are dropped
  // and reported, so one malformed row cannot reject the whole analysis.
  const shape = AnalysisCompletionSchema.shape;
  const roleResult = shape.role.safeParse(value.role);
  if (!roleResult.success) issues.push({ path: ["role"] });
  // Original requirement index -> index after invalid rows are dropped.
  const requirementIndex = new Map<number, number>();
  const keep = <T>(field: string, list: unknown, schema: z.ZodType<T>, limit: number) => {
    if (!Array.isArray(list)) {
      issues.push({ path: [field] });
      return [] as T[];
    }
    const kept: T[] = [];
    for (const [index, row] of list.entries()) {
      const result = schema.safeParse(row);
      if (result.success && kept.length < limit) {
        if (field === "requirements") requirementIndex.set(index, kept.length);
        kept.push(result.data);
      } else issues.push({ path: [field, index] });
    }
    return kept;
  };
  const core = {
    data: {
      role: roleResult.success ? roleResult.data : null,
      requirements: keep("requirements", value.requirements, shape.requirements.element, 60),
      context: keep("context", value.context, shape.context.element, 120),
    },
  };
  const refs = (rawIds: unknown[], units: SourceUnit[], keyword: string, quote: string) => {
    const ids = [
      ...new Set(
        rawIds.filter(
          (id): id is string => typeof id === "string" && units.some((unit) => unit.id === id),
        ),
      ),
    ];
    return ids
      .map((id, index) => {
        const text = units.find((unit) => unit.id === id)!.text;
        const relation = semanticRelation(keyword, quote, text);
        const rank =
          relation === "unrelated"
            ? -1
            : containsTerm(text, keyword)
              ? 3
              : relation === "equivalent"
                ? 2
                : relation === "partial"
                  ? 1
                  : 0;
        return { id, index, rank };
      })
      .filter((row) => row.rank >= 0)
      .sort((a, b) => b.rank - a.rank || a.index - b.index)
      .slice(0, 3)
      .map((row) => row.id);
  };
  const rows = <T>(
    field: "matches" | "bullets" | "letter",
    schema: z.ZodType<T>,
    limit: number,
    normalize: (row: unknown, index: number) => unknown,
  ) => {
    const list = value[field];
    if (!Array.isArray(list)) {
      issues.push({ path: [field] });
      return [];
    }
    const kept: T[] = [];
    for (const [index, row] of list.entries()) {
      const normalized = normalize(row, index);
      const result = schema.safeParse(normalized);
      if (!result.success) {
        issues.push(
          ...result.error.issues.map((issue) => ({ path: [field, index, ...issue.path] })),
        );
      } else if (kept.length < limit) kept.push(result.data);
      else issues.push({ path: [field, index] });
    }
    return kept;
  };
  const matches = rows(
    "matches",
    AnalysisCompletionSchema.shape.matches.element,
    60,
    (rawRow, index) => {
      if (!Array.isArray(rawRow) || rawRow.length !== 3) return rawRow;
      const mapped = typeof rawRow[0] === "number" ? requirementIndex.get(rawRow[0]) : undefined;
      const requirement = mapped === undefined ? undefined : core.data.requirements[mapped];
      if (!requirement) {
        issues.push({ path: ["matches", index, 0] });
        return null;
      }
      if (!Array.isArray(rawRow[2])) return rawRow;
      const quote = jobUnits.find((unit) => unit.id === requirement[0])?.text ?? "";
      const ids = refs(rawRow[2], resumeUnits, requirement[1], quote);
      if (JSON.stringify(ids) !== JSON.stringify(rawRow[2]))
        issues.push({ path: ["matches", index, 2] });
      return [mapped, rawRow[1], ids];
    },
  );
  const bullets = rows("bullets", AnalysisCompletionSchema.shape.bullets.element, 5, (row) =>
    Array.isArray(row) && resumeUnits.some((unit) => unit.id === row[0]) ? row : null,
  );
  const letter = rows("letter", AnalysisCompletionSchema.shape.letter.element, 3, (row, index) => {
    if (!Array.isArray(row) || !resumeUnits.some((unit) => unit.id === row[1])) return null;
    if (!Array.isArray(row[2])) return row;
    const ids = [...new Set(row[2].filter((id) => jobUnits.some((unit) => unit.id === id)))].slice(
      0,
      3,
    );
    if (JSON.stringify(ids) !== JSON.stringify(row[2])) issues.push({ path: ["letter", index, 2] });
    return [row[0], row[1], ids];
  });
  if (issues.length) report?.(validationPaths(issues));
  return { ...core.data, matches, bullets, letter };
}
