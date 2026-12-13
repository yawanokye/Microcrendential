import { getRawDb } from "@/db/raw";
import { requireActiveProfile } from "@/lib/accounts";
import { essayEvidence } from "@/lib/assessment-essay-evidence";
import { coursePermission, parseRecord } from "@/lib/course-access";
import { getStoredFile } from "@/lib/render-storage";

export async function GET(request: Request) {
  const account = await requireActiveProfile();
  if (account.error || !account.profile) return account.error;
  const params = new URL(request.url).searchParams;
  const id = Number(params.get("submissionId"));
  const questionId = params.get("questionId") || "";
  const row = await getRawDb().prepare("SELECT user_email,course_code,answers_json FROM assessment_submissions WHERE id=?").bind(id)
    .first<{ user_email: string; course_code: string; answers_json: string }>();
  if (!row || (account.profile.role === "learner" ? row.user_email !== account.profile.email : !await coursePermission(account.profile, row.course_code, "mark"))) {
    return Response.json({ error: "Assessment evidence was not found." }, { status: 404 });
  }
  const file = essayEvidence(parseRecord<Record<string, unknown>>(row.answers_json, {})[questionId]);
  if (!file) return Response.json({ error: "No document was submitted for this question." }, { status: 404 });
  try {
    const { body, metadata } = await getStoredFile(file.key);
    if (metadata.ownerEmail !== row.user_email || metadata.evidenceKind !== "assessment-essay") throw new Error();
    return new Response(new Uint8Array(body), { headers: {
      "content-type": "application/octet-stream", "content-disposition": `attachment; filename="${file.name.replace(/[^\w.-]/g, "_")}"`,
      "cache-control": "private, no-store", "x-content-type-options": "nosniff",
    } });
  } catch {
    return Response.json({ error: "Assessment evidence was not found." }, { status: 404 });
  }
}
