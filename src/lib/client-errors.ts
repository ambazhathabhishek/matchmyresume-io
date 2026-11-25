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
  if (message.includes("FILE_SIZE")) return "Choose a non-empty file up to 3 MB.";
  if (message.includes("FILE_TYPE")) return "Choose a PDF, DOCX, PNG, JPG or WEBP file.";
  return "We couldn't complete this request. Review your text and try again. No result was saved.";
}
