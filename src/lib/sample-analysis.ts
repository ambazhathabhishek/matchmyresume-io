// Backward-compatible sample=true entry point; all public samples are now static holistic results.
import { defaultSampleId, getSample } from "./sample-library.ts";
export const sampleInputs = getSample(defaultSampleId)!.inputs;
export function sampleAnalysis() {
  return getSample(defaultSampleId)!.analysis;
}
