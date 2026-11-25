// Never log raw exceptions, stacks, messages or causes: SDK errors may contain documents.
export function describeError(_error: unknown): string {
  return "Application error (details redacted)";
}
