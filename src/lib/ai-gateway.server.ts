import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export function createLovableAiGatewayProvider(apiKey: string, fetchImplementation?: typeof fetch) {
  return createOpenAICompatible({
    name: "lovable-ai-gateway",
    fetch: fetchImplementation,
    supportsStructuredOutputs: true,
    baseURL: "https://ai.gateway.lovable.dev/v1",
    headers: { "Lovable-API-Key": apiKey },
  });
}
