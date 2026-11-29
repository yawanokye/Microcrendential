/** Keep AI service details in server diagnostics without exposing them in course-authoring messages. */
export function publicCourseAiError(message: unknown, fallback = "The AI request could not be completed. Please try again."): string {
  const text = typeof message === "string" && message.trim() ? message : fallback;
  return /\b(?:openai|vertex|gemini(?:-[\w.]+)?|gpt-[\w.]+)\b/i.test(text)
    ? "The AI service could not complete the request. Please retry or ask an administrator to check the service."
    : text;
}

/** Older generated lessons included a provider name in their source label. */
export function courseAuthorSource(source?: string): string {
  const value = String(source ?? "");
  return /^AI-assisted draft\s*[·-]\s*(?:OpenAI|Google Vertex AI)$/i.test(value.trim()) ? "AI-assisted draft" : value;
}
