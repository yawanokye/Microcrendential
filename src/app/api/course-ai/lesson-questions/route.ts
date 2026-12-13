import { after } from "next/server";
import { getRawDb } from "@/db/raw";
import { requireActiveProfile } from "@/lib/accounts";
import { recordAudit } from "@/lib/audit";
import { coursePermission } from "@/lib/course-access";
import { courseAiStatus } from "@/lib/course-ai";
import { processWholeCourseAiJob, queueCourseAi, recoverStaleAiJobs } from "@/lib/course-ai-jobs";
import { planLessonQuestions } from "@/lib/lesson-question-ai";
import { rejectCrossSiteMutation } from "@/lib/request-security";

const clip = (value: unknown, limit: number) => typeof value === "string" ? value.trim().slice(0, limit) : "";

export async function POST(request: Request) {
  const origin = rejectCrossSiteMutation(request); if (origin) return origin;
  const account = await requireActiveProfile(["facilitator", "admin"]);
  if (account.error || !account.profile) return account.error;
  const body = await request.json().catch(() => null) as { courseCode?: unknown; lessonId?: unknown; lessonTitle?: unknown; context?: unknown; activity?: unknown; action?: unknown } | null;
  const code = clip(body?.courseCode, 80).toUpperCase(), title = clip(body?.lessonTitle, 240), lessonId = clip(body?.lessonId, 100);
  if (!title || !lessonId || (body?.action !== "complete" && body?.action !== "add")) return Response.json({ error: "Choose a lesson and how many questions to draft." }, { status: 400 });
  const lessonQuestionRequest = planLessonQuestions(body.activity, body.action);
  if (!lessonQuestionRequest) return Response.json({ error: "Check this assessment’s format or choose to complete its missing items first." }, { status: 400 });
  if (code && await getRawDb().prepare("SELECT code FROM course_drafts WHERE code=?").bind(code).first() && !await coursePermission(account.profile, code, "teach")) {
    return Response.json({ error: "This course is not editable by your account." }, { status: 403 });
  }
  if (!courseAiStatus().available) return Response.json({ error: "AI authoring is unavailable. Your existing questions have not changed." }, { status: 503 });
  try {
    await recoverStaleAiJobs();
    const id = queueCourseAi(account.profile.email, { mode: "lesson_assessment", provider: "auto", sectionCount: 1,
      targetCourseCode: code, targetMaterialId: lessonId, preferredTitle: title,
      sourceText: `${title}\n${clip(body.context, 13500)}`, lessonQuestionRequest });
    after(() => processWholeCourseAiJob(id));
    await recordAudit(account.profile.email, "course_ai.lesson_questions_queued", { jobId: id, courseCode: code, lessonId, count: lessonQuestionRequest.count });
    return Response.json({ job: { id } }, { status: 202 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not start drafting lesson questions." }, { status: 409 });
  }
}
