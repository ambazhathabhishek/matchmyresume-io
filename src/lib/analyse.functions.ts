import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { AnalysisSchema } from "./analysis-schema";

const Input = z.object({
  resume: z.string().min(20),
  job: z.string().min(20),
});

const SYSTEM = `You are a senior technical recruiter and resume editor. Compare a candidate resume against a job description.
Be honest, specific and concrete. Respond with ONLY a JSON object, no markdown fences, matching exactly this shape:

{
  "matchScore": number (0-100),
  "verdict": string (short headline, e.g. "Strong frontend base, missing TypeScript depth"),
  "summary": string (2-3 sentences),
  "skills": [{ "skill": string, "requiredLevel": string, "resumeEvidence": string, "status": "strong" | "partial" | "missing" }],
  "missingKeywords": [string],
  "bulletRewrites": [{ "before": string, "after": string, "why": string }],
  "coverLetter": string
}

Rules: 5-9 skills rows drawn from the job's real requirements. 4-10 missingKeywords that are exact terms from the job description absent from the resume. 3-5 bulletRewrites where "before" is copied verbatim from the resume and "after" adds metrics and job-aligned language. coverLetter is 180-260 words of plain text with blank lines between paragraphs.`;

function extractJson(text: string): unknown {
  const cleaned = text.replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("No JSON in model response");
  return JSON.parse(cleaned.slice(start, end + 1));
}

export const analyseResume = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const { createLovableAiGatewayProvider } = await import("./ai-gateway.server");
    const gateway = createLovableAiGatewayProvider(key);

    let text: string;
    try {
      const res = await generateText({
        model: gateway("google/gemini-3.6-flash"),
        system: SYSTEM,
        prompt: `RESUME:\n${data.resume}\n\n---\n\nJOB DESCRIPTION:\n${data.job}`,
      });
      text = res.text;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes("429")) throw new Error("RATE_LIMIT");
      if (message.includes("402")) throw new Error("NO_CREDITS");
      throw new Error("Analysis failed. Please try again.");
    }

    return AnalysisSchema.parse(extractJson(text));
  });
