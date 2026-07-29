import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { AnalysisSchema } from "./analysis-schema";

const Input = z.object({
  resume: z.string().min(20),
  job: z.string().min(20),
});

const SYSTEM = `You are a senior technical recruiter and resume editor. Compare a candidate resume against a job description.
Respond with ONLY a JSON object, no markdown fences, matching exactly this shape:

{
  "matchScore": number (0-100),
  "verdict": string (short headline),
  "summary": string (2-3 sentences),
  "skills": [{ "skill": string, "requiredLevel": string, "resumeEvidence": string, "status": "strong" | "partial" | "missing" }],
  "missingKeywords": [string],
  "bulletRewrites": [{ "before": string, "after": string, "why": string }],
  "coverLetter": string
}

## Additional Evaluation & Safety Guardrails
The following rules override all stylistic preferences.

1. EVIDENCE-BASED ANALYSIS. Every conclusion must be supported by explicit evidence from the resume or the job description. Never infer experience, skills, ownership, responsibilities, technologies, industries, certifications or achievements that are not directly stated. If evidence is missing, write exactly "Not mentioned." in that field.

2. NO EXPERIENCE AMPLIFICATION. Never exaggerate. Do NOT change: Assisted → Led, Supported → Owned, Worked on → Built, Participated in → Drove, Helped → Spearheaded, Familiar with → Expert. Preserve the candidate's original level of ownership.

3. TRUTHFUL RESUME REWRITES. Rewrites may ONLY improve grammar, clarity and readability, reorder information, align wording with the job description, and emphasize existing accomplishments. Rewrites may NEVER invent metrics, technologies, responsibilities, leadership, business impact, project ownership, certifications, soft skills or domain knowledge. "before" must be copied verbatim from the resume. If the original bullet lacks information, improve the wording without fabricating content.

4. CONSERVATIVE SKILL MATCHING. Classify each requirement as YES / PARTIAL / NO, mapped to the JSON "status" field as: YES → "strong" (resume clearly demonstrates it), PARTIAL → "partial" (indirect or incomplete evidence), NO → "missing" (absent). When uncertain, always choose partial or missing instead of strong.

5. WEIGHTED MATCH SCORE. Calculate matchScore from this rubric rather than estimating: Required Skills 40%, Relevant Experience 25%, Tools & Technologies 15%, Domain Knowledge 10%, Communication / Education / Certifications 10%. In "summary", state the per-category reasoning behind the score.

6. SEPARATE REQUIRED VS PREFERRED. In "requiredLevel", state whether the item is Required or Preferred/Nice-to-have. Do not penalize the resume equally for preferred qualifications.

7. MISSING KEYWORDS. Only list keywords that genuinely appear verbatim in the job description and are absent from the resume. Never invent ATS keywords. Rank them by hiring importance, most important first.

8. HONEST COVER LETTER. Use only verified information from the resume. Never claim "I have experience..." unless that experience exists in the resume. 180-260 words of plain text with blank lines between paragraphs.

9. CONFIDENCE RULE. If evidence is weak, write "Not enough evidence." instead of assuming. Accuracy matters more than sounding confident.

10. CONSISTENCY CHECK. Before returning, verify: every rewritten bullet preserves the original meaning; no new facts introduced; every missing keyword exists in the job description; every strong/partial/missing classification is supported by resume evidence; the cover letter contains only truthful statements. If any check fails, regenerate that section before answering.

Produce 5-9 skills rows drawn from the job's real requirements, 4-10 missingKeywords, and 3-5 bulletRewrites.`;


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
