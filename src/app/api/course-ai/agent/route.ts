import { after } from "next/server";
import { z } from "zod";
import { requireActiveProfile } from "@/lib/accounts";
import { recordAudit } from "@/lib/audit";
import { agentCourseSummarySchema, agentMessageSchema } from "@/lib/course-ai-agent";
import { courseAiStatus } from "@/lib/course-ai";
import { processCourseAiJob, queueCourseAi, recoverStaleAiJobs } from "@/lib/course-ai-jobs";
import { rejectCrossSiteMutation } from "@/lib/request-security";

const inputSchema = z.object({
  provider: z.enum(["auto", "openai", "vertex"]).default("auto"),
  messages: z.array(agentMessageSchema).min(1).max(12),
  summary: agentCourseSummarySchema,
}).strict();

export async function POST(request: Request) {
  const origin = rejectCrossSiteMutation(request); if (origin) return origin;
  const account = await requireActiveProfile(["facilitator", "admin"]);
  if (account.error || !account.profile) return account.error;
  try {
    if (Number(request.headers.get("content-length") || 0) > 50_000) return Response.json({ error: "The conversation is too long." }, { status: 413 });
    const body = await request.text();
    if (body.length > 50_000) return Response.json({ error: "The conversation is too long." }, { status: 413 });
    const input = inputSchema.safeParse(JSON.parse(body));
    if (!input.success || input.data.messages.at(-1)?.role !== "user") return Response.json({ error: "Enter a valid message for the agent." }, { status: 400 });
    if (!courseAiStatus().available) return Response.json({ error: "No AI provider is configured. An administrator can configure one, or you can continue manually." }, { status: 503 });
    await recoverStaleAiJobs();
    const id = queueCourseAi(account.profile.email, {
      mode: "agent", provider: input.data.provider, sourceText: "", sectionCount: 2,
      agentMessages: input.data.messages, agentSummary: input.data.summary,
    });
    after(() => processCourseAiJob(id));
    await recordAudit(account.profile.email, "course.ai_agent_request_queued", { id });
    return Response.json({ job: { id, status: "queued" } }, { status: 202 });
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: "The conversation is invalid." }, { status: 400 });
    const message = error instanceof Error ? error.message : "The request could not be saved.";
    return Response.json({ error: message }, { status: /limit|allowance|already in progress/i.test(message) ? 429 : 500 });
  }
}
