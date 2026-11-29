import { after } from "next/server";
import { z } from "zod";
import { requireActiveProfile } from "@/lib/accounts";
import { recordAudit } from "@/lib/audit";
import { agentCourseSummarySchema, agentMessageSchema } from "@/lib/course-ai-agent";
import { courseAiStatus } from "@/lib/course-ai";
import { processCourseAiJob, queueCourseAi, recoverStaleAiJobs, ensureAiTables } from "@/lib/course-ai-jobs";
import { rejectCrossSiteMutation } from "@/lib/request-security";
import { extractCourseSource, type SourceSpan } from "@/lib/course-source";
import { extractScannedDocumentWithAi } from "@/lib/ai-document-extraction";
import { putStoredFile } from "@/lib/render-storage";
import { getRawDb } from "@/db/raw";
import type { GenerateInput } from "@/lib/course-ai";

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
    const multipart = (request.headers.get("content-type") || "").includes("multipart/form-data");
    if (Number(request.headers.get("content-length") || 0) > (multipart ? 27 * 1024 * 1024 : 50_000)) return Response.json({ error: multipart ? "The document must be 25 MB or smaller." : "The conversation is too long." }, { status: 413 });
    const form = multipart ? await request.formData() : null;
    const body = form ? String(form.get("payload") || "") : await request.text();
    if (body.length > 50_000) return Response.json({ error: "The conversation is too long." }, { status: 413 });
    const input = inputSchema.safeParse(JSON.parse(body));
    if (!input.success || input.data.messages.at(-1)?.role !== "user") return Response.json({ error: "Enter a valid message for the agent." }, { status: 400 });
    if (!courseAiStatus().available) return Response.json({ error: "No AI provider is configured. An administrator can configure one, or you can continue manually." }, { status: 503 });
    let sourceText = "", sourceTotalCharacters = 0, sourceSpans:SourceSpan[] = [], sourceNote = "";
    let sourceFile:GenerateInput["sourceFile"];
    const file = form?.get("file");
    const sourceJobId = String(form?.get("sourceJobId") || "").slice(0, 100);
    if (file instanceof File) {
      if (file.size > 25 * 1024 * 1024) return Response.json({error:"Documents must be 25 MB or smaller."},{status:413});
      const extension=file.name.toLowerCase().split(".").pop() || "";
      if (!["pdf","ppt","pptx","docx","txt","md","html","htm","rtf"].includes(extension)) return Response.json({error:"Use PDF, PowerPoint, DOCX, text, Markdown, HTML or RTF."},{status:415});
      const body = Buffer.from(await file.arrayBuffer());
      const mimeType=extension === "pdf" ? "application/pdf" : extension === "pptx" ? "application/vnd.openxmlformats-officedocument.presentationml.presentation" : extension === "ppt" ? "application/vnd.ms-powerpoint" : file.type || "application/octet-stream";
      let extracted=await extractCourseSource(body,file.name,mimeType);
      if (["pdf","ppt","pptx"].includes(extension) && (extracted.wordCount < 35 || extracted.text.length < 200)) {
        try {
          const scanned=await extractScannedDocumentWithAi(body,file.name,mimeType);
          extracted={...scanned,note:"Content was extracted from a scanned or image-based document. Review it against the original before publishing.",spans:[],totalPages:undefined,extractionLimited:false};
        } catch (error) { if (extracted.text.trim().length < 30) throw error; }
      }
      if (extracted.text.trim().length < 30) return Response.json({error:"The document did not contain enough readable text. Try a searchable file or a clearer scan."},{status:422});
      sourceText=extracted.text.slice(0,600_000);sourceTotalCharacters=extracted.text.length;sourceSpans=extracted.spans;sourceNote=extracted.note || "";
      const key=await putStoredFile("course-materials",new File([body],file.name,{type:mimeType}),{contentType:mimeType,originalName:file.name,ownerEmail:account.profile.email,evidenceKind:"course-material"});
      sourceFile={key,name:file.name,mimeType};
    } else if (sourceJobId) {
      ensureAiTables();
      const row=await getRawDb().prepare("SELECT input_json FROM course_ai_jobs WHERE id=? AND owner_email=?").bind(sourceJobId,account.profile.email).first<{input_json:string}>();
      const prior=row ? JSON.parse(row.input_json) as GenerateInput : null;
      if (!prior || prior.mode!=="agent" || !prior.sourceFile || !prior.sourceText) return Response.json({error:"The saved document could not be found in your agent requests."},{status:404});
      sourceText=prior.sourceText;sourceTotalCharacters=prior.sourceTotalCharacters || sourceText.length;sourceSpans=prior.sourceSpans || [];sourceNote=prior.sourceNote || "";sourceFile=prior.sourceFile;
    }
    await recoverStaleAiJobs();
    const id = queueCourseAi(account.profile.email, {
      mode: "agent", provider: input.data.provider, sourceText, sourceTotalCharacters, sourceSpans, sourceNote, sourceFile, sectionCount: 2,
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
