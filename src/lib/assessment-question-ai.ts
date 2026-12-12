export const aiAssessmentFormats = ["Mixed", "Multiple choice", "Short answer", "Scenario response"] as const;
export type AiAssessmentFormat = (typeof aiAssessmentFormats)[number];
export const MAX_AI_ASSESSMENT_QUESTIONS = 6;

export type AiAssessmentRequest = {
  count: number;
  format: AiAssessmentFormat;
  outcomes: { id: string; statement: string }[];
  previousPrompts: string[];
};

export function assessmentPromptKey(prompt: string) {
  return prompt.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ").replace(/[?.!]+$/, "");
}
