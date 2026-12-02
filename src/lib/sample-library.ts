// Static portfolio demonstrations only. No imports from live analysis, uploads or session state.
import type { Analysis } from "./analysis-schema.ts";
import scenarios from "./samples/scenarios.ts";
import crossPairs from "./samples/cross-pairs.ts";
export interface SampleScenario {
  id: string;
  number: string;
  company: string;
  role: string;
  candidate: string;
  resumeFile: string;
  jobFile: string;
  inputs: { resume: string; job: string };
  analysis: Analysis;
}
export const sampleCatalogue = scenarios.map(({ inputs, analysis, ...metadata }) => ({
  ...metadata,
  score: analysis.matchScore,
  background: inputs.resume.split("\n")[1].split("|")[0].trim(),
  industry: inputs.job.match(/^Industry: (.*?)\s+Experience:/m)?.[1] ?? "",
}));
export const defaultSampleId = sampleCatalogue[0].id;
export function getSample(id: string): SampleScenario | undefined {
  const scenario = scenarios.find((row) => row.id === id);
  return scenario ? structuredClone(scenario) : undefined;
}
export function sampleDownload(file: string) {
  return `/samples/${encodeURIComponent(file)}`;
}

export const sampleDemonstrationLabel =
  "Precomputed fictional portfolio demonstration. Illustrative assessment, not live AI analysis or a hiring prediction.";
export interface SampleCombination extends SampleScenario {
  resumeId: string;
  jobId: string;
}
export function getCombination(resumeId: string, jobId: string): SampleCombination | undefined {
  const resume = scenarios.find((row) => row.id === resumeId);
  const job = scenarios.find((row) => row.id === jobId);
  if (!resume || !job) return undefined;
  const analysis = resumeId === jobId ? resume.analysis : crossPairs[`${resumeId}--${jobId}`];
  if (!analysis) return undefined;
  return structuredClone({
    ...job,
    id: `${resumeId}--${jobId}`,
    resumeId,
    jobId,
    candidate: resume.candidate,
    resumeFile: resume.resumeFile,
    inputs: { resume: resume.inputs.resume, job: job.inputs.job },
    analysis,
  });
}
export const combinationCatalogue = sampleCatalogue.flatMap((resume) =>
  sampleCatalogue.map((job) => ({
    resumeId: resume.id,
    jobId: job.id,
    score: resume.id === job.id ? resume.score : crossPairs[`${resume.id}--${job.id}`]?.matchScore,
  })),
);
