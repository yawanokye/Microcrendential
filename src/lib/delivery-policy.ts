export type DeliveryPolicy = {
  identityRequired: "before_award" | "before_learning";
  requireLessonSequence: boolean;
  markingMode: "automatic" | "human" | "assisted";
  attendancePercent: number;
  requiredPracticalIds: string[];
  assessmentDueAt: string;
  assessmentReleaseMode?: "immediate" | "scheduled";
  assessmentReleaseAt?: string;
  feedbackDays: number;
  refundDays: number;
  refundPolicy: string;
};
export const defaultDeliveryPolicy = (): DeliveryPolicy => ({ identityRequired: "before_award", requireLessonSequence:false, markingMode: "automatic", attendancePercent: 80, requiredPracticalIds: [], assessmentDueAt: "", assessmentReleaseMode: "immediate", assessmentReleaseAt: "", feedbackDays: 7, refundDays: 14, refundPolicy: "Refund requests are reviewed by UCC under the published course terms. Submitting a request does not approve a refund." });
export function normalizeDeliveryPolicy(value: unknown): DeliveryPolicy {
  const input = value && typeof value === "object" ? value as Partial<DeliveryPolicy> : {};
  const fallback = defaultDeliveryPolicy();
  const due = String(input.assessmentDueAt || "");
  return { identityRequired: input.identityRequired === "before_learning" ? "before_learning" : "before_award", requireLessonSequence:input.requireLessonSequence===true, markingMode: input.markingMode === "human" || input.markingMode === "assisted" ? input.markingMode : "automatic", attendancePercent: Math.min(100, Math.max(0, Number(input.attendancePercent ?? 80))), requiredPracticalIds: Array.isArray(input.requiredPracticalIds) ? input.requiredPracticalIds.map(String).slice(0,100) : [], assessmentReleaseMode: input.assessmentReleaseMode === "scheduled" ? "scheduled" : "immediate", assessmentReleaseAt: input.assessmentReleaseMode === "scheduled" ? validReleaseAt(input.assessmentReleaseAt) : "", assessmentDueAt: due && Number.isFinite(Date.parse(due)) ? new Date(due).toISOString() : "", feedbackDays: Math.min(60, Math.max(1, Number(input.feedbackDays) || 7)), refundDays: Math.min(90, Math.max(0, Number(input.refundDays ?? 14))), refundPolicy: String(input.refundPolicy || fallback.refundPolicy).trim().slice(0,2000) };
}
export function assessmentRequired(awardType: string) { return !["attendance", "cpd_participation"].includes(awardType); }

export function previousRequiredLessons(materials:{id?:string;required?:boolean}[],targetId:string){
  const target=materials.findIndex((m,i)=>String(m.id??`material-${i+1}`)===targetId);
  return target<0?[]:materials.slice(0,target).map((m,i)=>({id:String(m.id??`material-${i+1}`),required:m.required!==false})).filter(m=>m.required).map(m=>m.id);
}

const validReleaseAt = (value: unknown): string => {
  const date = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(date) ? new Date(date).toISOString() : "";
};
export function assessmentReleaseIssue(policy: DeliveryPolicy) {
  if (policy.assessmentReleaseMode !== "scheduled") return "";
  const at = validReleaseAt(policy.assessmentReleaseAt);
  if (!at) return "Set the date and time when assessed results will become visible.";
  if (policy.assessmentDueAt && Date.parse(at) < Date.parse(policy.assessmentDueAt)) return "Schedule results for the assessment deadline or later.";
  return "";
}
export function futureAssessmentRelease(policy: Pick<DeliveryPolicy, "assessmentReleaseMode" | "assessmentReleaseAt">, now = Date.now()) {
  const at = policy.assessmentReleaseMode === "scheduled" ? validReleaseAt(policy.assessmentReleaseAt) : "";
  return Date.parse(at) > now ? at : "";
}
