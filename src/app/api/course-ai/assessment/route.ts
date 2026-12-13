import { after } from "next/server";
import { getRawDb } from "@/db/raw";
import { requireActiveProfile } from "@/lib/accounts";
import { aiAssessmentFormats, MAX_AI_ASSESSMENT_QUESTIONS, type AiAssessmentFormat } from "@/lib/assessment-question-ai";
import { recordAudit } from "@/lib/audit";
import { coursePermission } from "@/lib/course-access";
import { courseAiStatus } from "@/lib/course-ai";
import { processWholeCourseAiJob, queueCourseAi, recoverStaleAiJobs } from "@/lib/course-ai-jobs";
import { rejectCrossSiteMutation } from "@/lib/request-security";

const clip = (value: unknown, length: number) => typeof value === "string" ? value.trim().slice(0, length) : "";
const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

export async function POST(request: Request) {
  const origin = rejectCrossSiteMutation(request);
  if (origin) return origin;
  const account = await requireActiveProfile(["facilitator", "admin"]);
  if (account.error || !account.profile) return account.error;
  const body = object(await request.json().catch(() => null));
  const courseCode = clip(body.courseCode, 80).toUpperCase();
  const title = clip(body.title, 240);
  const count = Number(body.count);
  const format = body.format as AiAssessmentFormat;
  const rubricRequest = object(body.rubricFor);
  const rubricFor = body.rubricFor ? { prompt: clip(rubricRequest.prompt, 1800), points: Number(rubricRequest.points) } : undefined;
  if (rubricFor && (count !== 1 || format !== "Essay" || rubricFor.prompt.length < 10 || !Number.isInteger(rubricFor.points) || rubricFor.points < 1 || rubricFor.points > 100)) {
    return Response.json({ error: "Write the essay prompt and set its total points before drafting the rubric." }, { status: 400 });
  }
  const outcomes = (Array.isArray(body.outcomes) ? body.outcomes.slice(0, 20) : []).flatMap(item => {
    const outcome = object(item), id = clip(outcome.id, 80), statement = clip(outcome.statement, 600);
    return id && statement ? [{ id, statement }] : [];
  });
  if (!courseCode || !title || !outcomes.length) return Response.json({ error: "Enter the course title and code and select at least one learning outcome." }, { status: 400 });
  if (!Number.isInteger(count) || count < 1 || count > MAX_AI_ASSESSMENT_QUESTIONS || !aiAssessmentFormats.includes(format)) {
    return Response.json({ error: "Choose a question format and a number from 1 to 6." }, { status: 400 });
  }
  const existing = await getRawDb().prepare("SELECT code FROM course_drafts WHERE code=?").bind(courseCode).first();
  if (existing && !await coursePermission(account.profile, courseCode, "teach")) {
    return Response.json({ error: "This course is not editable by your account." }, { status: 403 });
  }
  if (!courseAiStatus().providers.some(provider => provider.configured)) return Response.json({ error: "AI authoring is unavailable. You can still add questions manually." }, { status: 503 });
  const previousPrompts = (Array.isArray(body.previousPrompts) ? body.previousPrompts : []).slice(0, 100).map(prompt => clip(prompt, 300)).filter(Boolean);
  try {
    await recoverStaleAiJobs();
    const id = queueCourseAi(account.profile.email, {
      mode: "assessment", provider: "auto", sectionCount: 1, targetCourseCode: courseCode,
      preferredTitle: title, sourceText: clip(body.lessonContext, 10000),
      assessmentRequest: { count, format, outcomes, previousPrompts, rubricFor },
    });
    after(() => processWholeCourseAiJob(id));
    await recordAudit(account.profile.email, "course_ai.assessment_queued", { jobId: id, courseCode, count, format });
    return Response.json({ job: { id } }, { status: 202 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "The assessment request could not be started." }, { status: 409 });
  }
}
