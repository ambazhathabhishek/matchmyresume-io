// Static portfolio demonstrations only. No imports from live analysis, uploads or session state.
import type { Analysis } from "./analysis-schema.ts";
import scenarios from "./samples/scenarios.ts";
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
}));
export const defaultSampleId = sampleCatalogue[0].id;
export function getSample(id: string): SampleScenario | undefined {
  const scenario = scenarios.find((row) => row.id === id);
  return scenario ? structuredClone(scenario) : undefined;
}
export function sampleDownload(file: string) {
  return `/samples/${encodeURIComponent(file)}`;
}
