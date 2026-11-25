import { z } from "zod";

export const CATEGORIES = {
  skills: { label: "Required skills", weight: 40 },
  experience: { label: "Relevant experience", weight: 25 },
  tools: { label: "Tools & technologies", weight: 15 },
  domain: { label: "Domain knowledge", weight: 10 },
  education: { label: "Communication & education", weight: 10 },
} as const;
export const RUBRIC_VERSION = "alignment-v1";
const text = z.string().trim().min(1).max(1000);
export const CriterionSchema = z.object({
  keyword: z.string().trim().min(2).max(100),
  jobQuote: text,
  category: z.enum(["skills", "experience", "tools", "domain", "education"]),
  priority: z.enum(["required", "preferred"]),
  status: z.enum(["strong", "partial", "missing"]),
  resumeQuote: z.string().max(1000).nullable(),
});
export const ModelAnalysisSchema = z.object({ criteria: z.array(CriterionSchema).min(1).max(30) });
export const AnalysisSchema = z.object({
  rubricVersion: z.literal(RUBRIC_VERSION),
  matchScore: z.number().int().min(0).max(100),
  verdict: text,
  summary: text,
  breakdown: z
    .array(
      z.object({
        category: z.string().max(100),
        weight: z.number().min(0).max(100),
        score: z.number().min(0).max(100).nullable(),
        count: z.number().int().min(0).max(30),
      }),
    )
    .length(5),
  skills: z
    .array(CriterionSchema.extend({ skill: text, requiredLevel: text, resumeEvidence: text }))
    .min(1)
    .max(30),
  missingKeywords: z.array(z.string().max(100)).max(30),
  bulletRewrites: z
    .array(z.object({ before: z.string().min(1).max(1000), after: text, why: text }))
    .max(5),
  coverLetter: z.string().max(8000),
});
export type Analysis = z.infer<typeof AnalysisSchema>;
export type Criterion = z.infer<typeof CriterionSchema>;
