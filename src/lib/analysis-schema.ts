import { z } from "zod";
export const CATEGORIES = {
  skills: { label: "Skills", weight: 40 },
  experience: { label: "Relevant experience", weight: 25 },
  tools: { label: "Tools & technologies", weight: 15 },
  domain: { label: "Domain knowledge", weight: 10 },
  education: { label: "Communication & education", weight: 10 },
} as const;
export const RUBRIC_VERSION = "alignment-v3";
export const CategorySchema = z.enum(["skills", "experience", "tools", "domain", "education"]);
export const StatusSchema = z.enum(["strong", "partial", "transferable", "missing", "uncertain"]);
export const RequirementSchema = z.object({
  keyword: z.string().trim().min(1).max(100),
  category: CategorySchema,
  priority: z.enum(["required", "preferred"]),
});
export const RequirementsSchema = z.object({
  targetRole: z.string().max(120).nullish(),
  units: z
    .array(
      z.object({
        unitId: z.string().max(20),
        kind: z.enum(["requirement", "context", "uncertain"]),
        criteria: z.array(RequirementSchema).max(8),
      }),
    )
    .max(120),
});
export const DraftSchema = z.object({
  matches: z
    .array(
      z.object({
        criterionId: z.string().max(30),
        status: StatusSchema,
        resumeUnitIds: z.array(z.string().max(20)).max(3),
        explanation: z.string().max(400).nullish(),
      }),
    )
    .max(60),
  bullets: z
    .array(
      z.object({
        sourceUnitId: z.string().max(20),
        suggested: z.string().min(1).max(1500),
        reason: z.enum(["clarity", "grammar", "conciseness", "professional wording"]),
      }),
    )
    .max(5),
  paragraphs: z
    .array(
      z.object({
        text: z.string().min(1).max(1500),
        resumeUnitIds: z.array(z.string().max(20)).length(1),
        jobUnitIds: z.array(z.string().max(20)).min(1).max(3),
      }),
    )
    .max(4),
});
const VerdictSchema = z.object({
  index: z.number().int().min(0).max(10),
  supported: z.boolean(),
  preservesPolarity: z.boolean(),
  preservesOwnership: z.boolean(),
  preservesQualifications: z.boolean(),
});
export const ReviewSchema = z.object({
  uncoveredJobUnitIds: z.array(z.string().max(20)).max(120),
  matches: z
    .array(
      z.object({
        criterionId: z.string().max(30),
        supported: z.boolean(),
        relation: z
          .enum(["direct", "equivalent", "transferable", "unsupported", "uncertain"])
          .optional(),
      }),
    )
    .max(60),
  sentences: z
    .array(
      VerdictSchema.extend({
        index: z.number().int().min(0).max(20),
        paragraphIndex: z.number().int().min(0).max(3),
      }),
    )
    .max(80)
    .optional(),
  bullets: z.array(VerdictSchema).max(5),
  paragraphs: z.array(VerdictSchema).max(4),
});
export const SourceUnitSchema = z.object({
  id: z.string().max(20),
  text: z.string().max(2000),
  start: z.number().int().min(0),
  end: z.number().int().min(0),
});
export type SourceUnit = z.infer<typeof SourceUnitSchema>;
export const CriterionSchema = RequirementSchema.extend({
  id: z.string(),
  jobUnitId: z.string(),
  jobUnitIds: z.array(z.string().max(20)).max(120).optional(),
  jobQuote: z.string().max(2000),
});
export type Criterion = z.infer<typeof CriterionSchema>;
export const AnalysisSchema = z.object({
  rubricVersion: z.enum([RUBRIC_VERSION, "holistic-ai-v1"]),
  matchScore: z.number().int().min(0).max(100).nullable(),
  coverageSummary: z.object({
    usableUnits: z.number().int(),
    unresolvedUnits: z.number().int(),
    contextUnits: z.number().int(),
    duplicateUnits: z.number().int(),
    usableCriteria: z.number().int(),
    ratio: z.number(),
    sufficient: z.boolean(),
  }),
  verdict: z.string().max(300),
  summary: z.string().max(1000),
  warnings: z.array(z.string().max(500)).max(130),
  coverage: z
    .array(SourceUnitSchema.extend({ kind: z.enum(["requirement", "context", "uncertain"]) }))
    .max(120),
  breakdown: z
    .array(
      z.object({
        category: z.string(),
        weight: z.number(),
        score: z.number().nullable(),
        count: z.number(),
        assessment: z.string().max(400).optional(),
      }),
    )
    .length(5),
  skills: z
    .array(
      CriterionSchema.extend({
        status: StatusSchema,
        resumeUnitIds: z.array(z.string()),
        resumeQuote: z.string().nullable(),
        evidenceWarning: z.string().nullable(),
      }),
    )
    .max(60),
  missingKeywords: z.array(z.string()).max(60),
  recommendations: z
    .array(
      z.object({
        keyword: z.string(),
        kind: z.enum(["missing", "wording", "evidence"]),
        explanation: z.string(),
      }),
    )
    .max(60),
  bulletRewrites: z
    .array(
      z.object({
        before: z.string(),
        after: z.string(),
        why: z.string(),
        sourceUnitId: z.string(),
      }),
    )
    .max(5),
  coverLetter: z.string().max(8000),
  coverLetterSources: z
    .array(
      z.object({
        text: z.string(),
        resumeQuotes: z.array(z.string()),
        jobQuotes: z.array(z.string()),
      }),
    )
    .max(4),
  writingWarnings: z.array(z.string()).max(10),
});
export type Analysis = z.infer<typeof AnalysisSchema>;
export type Draft = z.infer<typeof DraftSchema>;
export type Review = z.infer<typeof ReviewSchema>;
export type RequirementOutput = z.infer<typeof RequirementsSchema>;
