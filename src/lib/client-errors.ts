export function errorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("PRODUCTION_AI_DISABLED"))
    return "Live analysis is not enabled on this deployment. Your text is still here; you can explore the labelled synthetic sample.";
  if (message.includes("AI_ACCESS_DENIED"))
    return "AI access is restricted. Open this application through its approved protected address.";
  if (message.includes("RATE_LIMIT"))
    return "The demo request limit has been reached. Please try again later.";
  if (message.includes("NO_CREDITS") || message.includes("SERVICE_UNAVAILABLE"))
    return "Analysis is temporarily unavailable. Your text is still here; try again later.";
  if (message.includes("DOCUMENT_COMPLEXITY"))
    return "This document has too many sections or an unusually long paragraph. Shorten it or add paragraph breaks, then try again.";
  if (message.includes("TIMEOUT"))
    return "The request took too long. Please try again, or paste a shorter document.";
  if (message.includes("AI_MODEL_UNAVAILABLE") || message.includes("AI_AUTH_FAILED"))
    return "The AI service configuration needs attention. Your text is still here; the operator should check the gateway credential and model setting.";
  if (message.includes("AI_REQUEST_REJECTED") || message.includes("AI_PROVIDER_UNAVAILABLE"))
    return "The AI provider could not accept this request. Your text is still here; please try again later.";
  if (message.includes("AI_OUTPUT_LIMIT"))
    return "The AI response reached its output limit. Your text is still here; try shorter documents.";
  if (
    ["AI_INVALID_JSON", "AI_INVALID_OUTPUT", "AI_INVALID_EVIDENCE", "AI_CONTENT_FILTER"].some(
      (code) => message.includes(code),
    )
  )
    return "The AI response could not be safely validated. No score or writing was accepted. Your text is still here.";
  if (message.includes("FILE_SIZE")) return "Choose a non-empty file up to 3 MB.";
  if (message.includes("FILE_TYPE")) return "Choose a PDF, DOCX, PNG, JPG or WEBP file.";
  return "We couldn't complete this request. Review your text and try again. No result was saved.";
}
