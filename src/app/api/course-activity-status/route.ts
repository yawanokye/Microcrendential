import { requireActiveProfile } from "@/lib/accounts";
import { activityProgress } from "@/lib/course-activity-progress";
import { learningAccess, parseRecord } from "@/lib/course-access";
import type { CourseMaterialRecord } from "@/lib/course-design";
import { ensureStructuredLearningActivities } from "@/lib/structured-learning-activities";

export async function GET(request: Request) {
  const account = await requireActiveProfile(["learner"]);
  if (account.error || !account.profile) return account.error;
  const courseCode = new URL(request.url).searchParams.get("courseCode")?.trim() ?? "";
  const access = await learningAccess(account.profile, courseCode);
  if (access.error) return access.error;
  const course = access.course;
  if (!course) return Response.json({ error: "Active course not found." }, { status: 404 });
  const activities = ensureStructuredLearningActivities(parseRecord<CourseMaterialRecord[]>(course.materials_json, []), parseRecord(course.activities_json, []));
  const statuses = Object.fromEntries(await Promise.all(activities.map(async activity => [activity.id, await activityProgress(account.profile!.email, courseCode, activity)])));
  return Response.json({ statuses });
}
