export const aiAssessmentFormats = ["Mixed", "Multiple choice", "Short answer", "Scenario response", "Essay"] as const;
export type AiAssessmentFormat = (typeof aiAssessmentFormats)[number];
export const MAX_AI_ASSESSMENT_QUESTIONS = 6;

export type AiAssessmentRequest = {
  count: number;
  format: AiAssessmentFormat;
  outcomes: { id: string; statement: string }[];
  previousPrompts: string[];
  rubricFor?: { prompt: string; points: number };
};

export function assessmentPromptKey(prompt: string) {
  return prompt.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ").replace(/[?.!]+$/, "");
}
