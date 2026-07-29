import { z } from "zod";

export const AnalysisSchema = z.object({
  matchScore: z.number().min(0).max(100),
  verdict: z.string(),
  summary: z.string(),
  skills: z.array(
    z.object({
      skill: z.string(),
      requiredLevel: z.string(),
      resumeEvidence: z.string(),
      status: z.enum(["strong", "partial", "missing"]),
    }),
  ),
  missingKeywords: z.array(z.string()),
  bulletRewrites: z.array(
    z.object({
      before: z.string(),
      after: z.string(),
      why: z.string(),
    }),
  ),
  coverLetter: z.string(),
});

export type Analysis = z.infer<typeof AnalysisSchema>;
