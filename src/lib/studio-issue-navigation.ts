export type StudioIssueStage = "details" | "outcomes" | "content" | "activities" | "assessment" | "review";
export type StudioIssueAction = { stage: StudioIssueStage; selector: string; label: string; material?: "accessibility" | "development" | "placement" };

const blueprint: Record<string, StudioIssueAction> = {
  "Course identity": { stage: "details", selector: "#studio-course-identity", label: "Complete course identity" },
  "Learner-facing description": { stage: "details", selector: "#studio-course-description", label: "Complete description" },
  "Audience and entry guidance": { stage: "details", selector: "#studio-course-audience", label: "Complete audience and entry guidance" },
  "Delivery and accessibility": { stage: "details", selector: "#studio-accessibility-commitment", label: "Complete delivery and accessibility" },
  "Programme governance record": { stage: "details", selector: "#studio-governance-record", label: "Complete programme record" },
};
const outcomes: Record<string, StudioIssueAction> = {
  "Course objectives": { stage: "outcomes", selector: ".objective-builder", label: "Complete objectives" },
  "Measurable outcomes": { stage: "outcomes", selector: ".outcome-builder", label: "Complete outcomes" },
  "Skills selected": { stage: "outcomes", selector: ".skill-builder", label: "Choose skills" },
  "Syllabus sections": { stage: "outcomes", selector: ".section-builder", label: "Complete sections" },
};
const components: StudioIssueAction = { stage: "outcomes", selector: ".component-credential-grid", label: "Review component credentials" };
const content: Record<string, StudioIssueAction> = {
  "Learning sequence": { stage: "content", selector: ".section-content-builder", label: "Add learning blocks" },
  "Section placement": { stage: "content", selector: ".section-content-builder", label: "Fix block placement", material: "placement" },
  "Outcome coverage": { stage: "content", selector: ".section-content-builder", label: "Review lesson outcome links" },
  "Accessible content": { stage: "content", selector: ".structured-content-outline", label: "Review accessibility", material: "accessibility" },
  "Learning activity grading": { stage: "review", selector: "#studio-marking-review", label: "Review activities and assessments" },
  "AI teaching notes and alignment": { stage: "content", selector: ".studio-tools", label: "Develop or align lessons", material: "development" },
  "Existing component credentials": components,
  "Broader outcome coverage": { stage: "outcomes", selector: ".broader-outcome-matrix, .component-credential-grid", label: "Map component outcomes" },
  "No duplicated curriculum": { stage: "details", selector: ".credential-pathway-editor", label: "Review credential structure" },
  "Component accessibility inherited": components,
};
const activities: Record<string, StudioIssueAction> = {
  "Activity instructions and rubric": { stage: "activities", selector: ".programme-activity-heading", label: "Complete practical settings" },
  "Practical tools remain optional": { stage: "activities", selector: ".programme-activity-heading", label: "Review practical settings" },
  "Component activities inherited": components,
  "No duplicate activities": { stage: "details", selector: ".credential-pathway-editor", label: "Review credential structure" },
};
const assessment: Record<string, StudioIssueAction> = {
  "Evidence method selected": { stage: "assessment", selector: ".mode-grid", label: "Choose an assessment method" },
  "Question previewed and approved": { stage: "assessment", selector: ".question-bank-summary", label: "Review assessment questions" },
  "Optional corporate controls": { stage: "assessment", selector: ".corporate-settings", label: "Review optional controls" },
  "Progression rules": { stage: "assessment", selector: ".gate-settings", label: "Set pass mark and attempts" },
  "Outcome-linked assessment": { stage: "assessment", selector: ".question-bank-summary", label: "Review question outcome links" },
  "Component assessments inherited": components,
  "No duplicate question bank": { stage: "assessment", selector: ".broader-inherited-stage", label: "Review inherited assessment" },
  "Broader outcomes evidenced": { stage: "outcomes", selector: ".broader-outcome-matrix, .component-credential-grid", label: "Map component outcomes" },
};
const quality: Record<string, StudioIssueAction> = {
  identity: blueprint["Course identity"], governance: blueprint["Programme governance record"], audience: blueprint["Audience and entry guidance"],
  certificate: { stage: "details", selector: ".certificate-issuance-editor", label: "Complete certificate settings" },
  stacking: { stage: "details", selector: ".credential-pathway-editor", label: "Review credential structure" },
  objectives: outcomes["Course objectives"], outcomes: outcomes["Measurable outcomes"], structure: content["Learning sequence"],
  "ai-review": content["AI teaching notes and alignment"],
  alignment: content["Outcome coverage"], accessible: content["Accessible content"], assessment: assessment["Question previewed and approved"],
  "lesson-questions": content["Learning activity grading"], activities: content["Learning activity grading"], "working-labs": { stage: "content", selector: "#working-lab-author", label: "Review working labs" },
  "assessment-release": { stage: "assessment", selector: "#studio-assessment-settings", label: "Set result release" },
  assurance: assessment["Optional corporate controls"],
};
export function studioIssueAction(stage: StudioIssueStage, label: string, qualityId?: string, broader = false): StudioIssueAction {
  if (broader && qualityId && ["stacking", "structure", "accessible"].includes(qualityId)) return components;
  if (broader && qualityId === "alignment") return content["Broader outcome coverage"];
  const byStage: Record<StudioIssueStage, Record<string, StudioIssueAction>> = { details: blueprint, outcomes, content, activities, assessment, review: {} };
  return qualityId && quality[qualityId] || byStage[stage][label] || { stage, selector: ".studio-current-stage", label: "Review this stage" };
}
