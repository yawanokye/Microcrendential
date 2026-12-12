import type { CourseAuthoringPurpose } from "./course-design";

export type AiJourneyPhase = "describe" | "agent_reply" | "brief" | "outline" | "lessons" | "applied" | "saved" | "submitted";
export type AiJourney = {
  phase: AiJourneyPhase;
  jobId?: string;
  agentId?: string;
  mode?: string;
  title?: string;
  outlineApproved?: boolean;
  separate?: boolean;
  purpose?: CourseAuthoringPurpose;
  employeesOnly?: boolean;
  courseId?: number | null;
  revisionId?: number | null;
};
export type AiJourneyEvent = Partial<AiJourney> & { phase: AiJourneyPhase };
export type AiJourneyJob = {
  id: string;
  mode: string;
  status: string;
  outlineApproved?: boolean;
  progress?: { total: number; completed: number; sections?: Array<{ index: number; status: string; phase: string }> };
  proposal?: { stage?: string; draft?: { title?: string } };
};
export type AiStepStatus = "complete" | "current" | "waiting" | "upcoming" | "skipped" | "unrecorded";
export type AiStep = { label: string; status: AiStepStatus };
export type AiNext = "start" | "agent" | "agent_reply" | "brief" | "requests" | "review" | "restore" | "save" | "open_course" | "course_review" | "done";

export function aiJourneyView(journey: AiJourney | null, job: AiJourneyJob | undefined, editorReady: boolean) {
  const phase = journey?.phase ?? "describe";
  const isImprovement = (journey?.mode || job?.mode) === "improve";
  const outlined = Boolean(journey?.outlineApproved || job?.outlineApproved);
  const applied = ["applied", "saved", "submitted"].includes(phase);
  const saved = phase === "saved" || phase === "submitted";
  const lessonsReady = phase === "lessons" && job?.status === "completed";
  const waiting = (phase === "outline" || phase === "lessons") && (job?.status === "queued" || job?.status === "running");
  const failed = (phase === "outline" || phase === "lessons") && job?.status === "failed";
  const steps: AiStep[] = [
    {label:"Course brief",status:phase === "describe" || phase === "agent_reply" ? "current" : "complete"},
    {label:"Approve outline",status:isImprovement ? "skipped" : outlined ? "complete" : phase === "outline" || phase === "brief" ? "current" : phase === "lessons" || applied ? "unrecorded" : "upcoming"},
    {label:isImprovement ? "Develop improvements" : "Develop lessons",status:applied || lessonsReady ? "complete" : phase === "lessons" ? waiting ? "waiting" : "current" : phase === "brief" && isImprovement ? "current" : "upcoming"},
    {label:"Review and apply",status:applied ? "complete" : lessonsReady ? "current" : "upcoming"},
    {label:"Save draft",status:saved ? "complete" : phase === "applied" ? "current" : "upcoming"},
    {label:"Review for approval",status:phase === "submitted" ? "complete" : phase === "saved" ? "current" : "upcoming"},
  ];
  let next: AiNext = "start", label = "Next: Start a course", message = "Start a new AI course or select a saved proposal below.";
  if (journey) {
    if (phase === "describe") {next="agent";label="Next: Describe the course";message="Tell the agent what you want learners to achieve.";}
    else if (phase === "agent_reply") {next="agent_reply";label="Next: Review the suggested brief";message="Review the agent's suggestions and choose Use brief to plan an outline.";}
    else if (phase === "brief") {next="brief";label=isImprovement ? "Next: Review the proposed improvements" : "Next: Review brief and generate outline";message=isImprovement ? "Check what should be improved, then request a proposal." : "Check the audience and learning goals, then generate the outline.";}
    else if (phase === "outline" || phase === "lessons") {
      const part=phase === "outline" ? "outline" : isImprovement ? "improvements" : "lessons";
      if (!job) {next="requests";label="Next: Find the saved request";message="Open saved AI requests to continue this course.";}
      else if (failed) {next="requests";label="Next: Retry the saved request";message=`The ${part} request needs attention. Open it and select Resume saved request.`;}
      else if (waiting) {const current=job.progress?.sections?.find(section=>section.status==="running");next="requests";label="Next: View generation progress";message=`The ${part} ${phase === "outline" ? "is" : "are"} being prepared${job.progress?.total ? `, ${job.progress.completed} of ${job.progress.total} sections complete` : ""}${current ? `; ${current.phase==="resources"?"finding resources for":"developing"} section ${current.index+1}` : ""}.`;}
      else if (job.status === "completed" && job.proposal) {
        next="review";label=phase === "outline" ? "Next: Review the outline" : "Next: Review lessons and activities";
        message=phase === "outline" ? "The outline is ready. Review and approve it to develop the lessons." : "The lessons and activities are ready. Review them and apply the selected changes.";
      } else {next="requests";label="Next: Open saved requests";message="Open the saved request to check its status.";}
    } else if (phase === "applied") {
      next=editorReady ? "save" : "restore";label=editorReady ? "Next: Save draft" : "Next: Restore the working copy";
      message=editorReady ? "The selected changes are in the editor and must be saved." : "The changes were applied before this page was refreshed. Restore the working copy or review the saved proposal again.";
    } else if (phase === "saved") {
      next=editorReady ? "course_review" : "open_course";label=editorReady ? "Next: Review course for approval" : "Next: Open the saved course";
      message="The course draft is saved. Review the six stages and submit when ready.";
    } else {next="done";label="Open submitted course";message="The course was submitted for academic review. Submission is not the same as approval.";}
  }
  return {steps,next,label,message};
}

export function readAiJourney(value: unknown): AiJourney | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const item=value as Record<string,unknown>;
  if (!["describe","agent_reply","brief","outline","lessons","applied","saved","submitted"].includes(String(item.phase))) return null;
  const text=(key:string) => typeof item[key] === "string" ? String(item[key]).slice(0,240) : undefined;
  const number=(key:string) => typeof item[key] === "number" && Number.isSafeInteger(item[key]) && Number(item[key]) > 0 ? Number(item[key]) : null;
  return {phase:item.phase as AiJourneyPhase,jobId:text("jobId"),agentId:text("agentId"),mode:text("mode"),title:text("title"),outlineApproved:item.outlineApproved===true,separate:item.separate===true,...(item.purpose === "cpd" || item.purpose === "workplace" ? { purpose: item.purpose } : {}),...(item.employeesOnly === true ? { employeesOnly:true } : {}),courseId:number("courseId"),revisionId:number("revisionId")};
}
