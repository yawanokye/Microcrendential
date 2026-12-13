import { interactiveLabels, type InteractiveKind } from "@/lib/interactive-activities";
import { normalizeTeachingFocus, type TeachingFocus } from "@/lib/course-development";
import { after } from "next/server";
import { queueCourseAi, processWholeCourseAiJob, recoverStaleAiJobs, ensureAiTables } from "@/lib/course-ai-jobs";
import { requireActiveProfile } from "@/lib/accounts";
import { courseAiStatus, type CourseAiMode, type CourseAiProvider } from "@/lib/course-ai";
import { extractCourseSource, transcriptSpans, type SourceSpan } from "@/lib/course-source";
import { extractScannedDocumentWithAi } from "@/lib/ai-document-extraction";
import { validatePublicHttpUrl } from "@/lib/public-url";
import { putStoredFile } from "@/lib/render-storage";
import { rejectCrossSiteMutation } from "@/lib/request-security";
import { recordAudit } from "@/lib/audit";
import { getRawDb } from "@/db/raw";
import type { GenerateInput } from "@/lib/course-ai";
import { approvedCourseOutline } from "@/lib/course-ai-sections";
import { normalizeLibraryResource, type LibraryResource } from "@/lib/open-library-policy";

const manualExtensions = new Set(["pdf", "ppt", "pptx", "docx", "txt", "md", "html", "htm", "rtf"]);
const mediaExtensions = new Set(["mp3", "wav", "m4a", "aac", "ogg", "mp4", "webm", "mov", "mpeg", "mpg"]);
const field = (form: FormData, key: string, maximum = 100_000) => String(form.get(key) ?? "").trim().slice(0, maximum);

export async function GET() {
  const account = await requireActiveProfile(["facilitator", "admin"]);
  if (account.error) return account.error;
  return Response.json(courseAiStatus());
}

export async function POST(request: Request) {
  const origin = rejectCrossSiteMutation(request); if (origin) return origin;
  const account = await requireActiveProfile(["facilitator", "admin"]);
  if (account.error || !account.profile) return account.error;

  try {
    const form = await request.formData();
    const requestedMode = field(form, "mode", 20) as CourseAiMode;
    const mode: CourseAiMode = ["idea", "manual", "media", "improve", "lesson"].includes(requestedMode) ? requestedMode : "idea";
    const sectionedRedesign = mode === "improve" && field(form,"sectionedRedesign",10) === "true";
    const requestedProvider = field(form, "provider", 20) as CourseAiProvider;
    const provider: CourseAiProvider = ["auto", "openai", "vertex"].includes(requestedProvider) ? requestedProvider : "auto";
    const sectionCount = Math.min(12, Math.max(mode === "lesson" ? 1 : 2, Number(field(form, "sectionCount", 3)) || 6));
    const preferredTitle = field(form, "preferredTitle", 240); const preferredDiscipline = field(form, "preferredDiscipline", 160);
    let sourceText = field(form, "sourceText", 600_000); let sourceTotalCharacters = String(form.get("sourceText") || "").length; let sourceFile: { key: string; name: string; mimeType: string } | undefined;
    let sourceSpans: SourceSpan[] = [], sourceNote = "";
    let media: { mimeType: string; dataBase64?: string; publicUrl?: string; name?: string } | undefined;
    const file = form.get("file");

    if (mode === "manual") {
      const sourceJobId = field(form,"sourceJobId",100);
      if (!(file instanceof File) && sourceJobId) {
        ensureAiTables();
      const row=await getRawDb().prepare("SELECT input_json FROM course_ai_jobs WHERE id=? AND owner_email=?").bind(sourceJobId,account.profile.email).first<{input_json:string}>();
        const prior=row ? JSON.parse(row.input_json) as GenerateInput : null;
        if (!prior || prior.mode!=="agent" || !prior.sourceFile || !prior.sourceText) return Response.json({error:"The saved agent document could not be found."},{status:404});
        sourceText=prior.sourceText;sourceTotalCharacters=prior.sourceTotalCharacters || sourceText.length;sourceSpans=prior.sourceSpans || [];sourceNote=prior.sourceNote || "";sourceFile=prior.sourceFile;
      } else if (!(file instanceof File)) return Response.json({ error: "Choose a PDF, PowerPoint, DOCX, TXT, Markdown, HTML or RTF manual." }, { status: 400 });
      else {
      if (file.size > 25 * 1024 * 1024) return Response.json({ error: "Learning manuals must be 25 MB or smaller." }, { status: 413 });
      const extension = file.name.toLowerCase().split(".").pop() || "";
      if (!manualExtensions.has(extension)) return Response.json({ error: "Use PDF, PPT/PPTX, DOCX, TXT, Markdown, HTML or RTF." }, { status: 415 });
      const body = Buffer.from(await file.arrayBuffer()); const mimeType = extension === "pdf" ? "application/pdf" : extension === "pptx" ? "application/vnd.openxmlformats-officedocument.presentationml.presentation" : extension === "ppt" ? "application/vnd.ms-powerpoint" : file.type || "application/octet-stream";
      let extracted = await extractCourseSource(body, file.name, mimeType);
      if (extracted.wordCount < 35 || extracted.text.length < 200) { const scanned = await extractScannedDocumentWithAi(body, file.name, mimeType); extracted = { ...scanned, spans: [], totalPages: undefined, extractionLimited: false }; }
      sourceTotalCharacters = extracted.text.length; sourceText = extracted.text.slice(0, 600_000); sourceSpans = extracted.spans; sourceNote = extracted.note || "";
      const stored = new File([body], file.name, { type: mimeType }); const key = await putStoredFile("course-materials", stored, { contentType: mimeType, originalName: file.name, ownerEmail: account.profile.email, evidenceKind: "course-material" });
      sourceFile = { key, name: file.name, mimeType };
      }
    } else if (mode === "media") {
      const youtubeUrl = field(form, "youtubeUrl", 3000);
      if (file instanceof File) {
        if (file.size > 15 * 1024 * 1024) return Response.json({ error: "Direct AI media analysis is limited to 15 MB. For a larger or 30-minute video, use a public YouTube URL." }, { status: 413 });
        const extension = file.name.toLowerCase().split(".").pop() || "";
        if (!mediaExtensions.has(extension)) return Response.json({ error: "Use MP3, WAV, M4A, AAC, OGG, MP4, WebM, MOV or MPEG media." }, { status: 415 });
        const body = Buffer.from(await file.arrayBuffer()); const mimeType = file.type || (extension === "mp3" ? "audio/mpeg" : extension === "wav" ? "audio/wav" : "video/mp4");
        const stored = new File([body], file.name, { type: mimeType }); const key = await putStoredFile("course-materials", stored, { contentType: mimeType, originalName: file.name, ownerEmail: account.profile.email, evidenceKind: "course-material" });
        sourceFile = { key, name: file.name, mimeType }; media = { mimeType, dataBase64: body.toString("base64"), name: file.name };
        sourceText = sourceText || `Analyse the supplied ${mimeType.startsWith("audio/") ? "audio" : "video"} and design a course from its teachable concepts.`;
      } else if (youtubeUrl) {
        const url = await validatePublicHttpUrl(youtubeUrl); const host = url.hostname.toLowerCase().replace(/^www\./, "");
        if (!(host === "youtu.be" || host.endsWith("youtube.com"))) return Response.json({ error: "For URL-based media analysis, use a public YouTube link." }, { status: 400 });
        media = { mimeType: "video/mp4", publicUrl: url.toString(), name: "Public YouTube video" };
        sourceText = sourceText || "Analyse this public YouTube teaching video and design a course from its teachable concepts.";
      } else return Response.json({ error: "Upload an audio/video file or paste a public YouTube URL." }, { status: 400 });
    } else if (sourceText.length < 30) {
      return Response.json({ error: mode === "improve" ? "The current draft is too small to improve." : "Describe the course idea in at least 30 characters." }, { status: 400 });
    }

    let readingSource:LibraryResource|undefined;
    const readingSourceJson=field(form,"readingSource",16_000);
    if (readingSourceJson) {
      if (mode!=="lesson" || field(form,"sourceReuseConfirmed",10)!=="true") return Response.json({error:"Review the source and its reuse terms before creating a source-based reading."},{status:400});
      try { readingSource=normalizeLibraryResource(JSON.parse(readingSourceJson)); }
      catch { return Response.json({error:"The selected source details are invalid."},{status:400}); }
      sourceSpans=[{label:readingSource.title,start:0,end:sourceText.length}];
      sourceNote="Source text was supplied for this draft. Review the original, licence and generated claims; an excerpt match does not verify every claim.";
    }
    if (mode === "media") { const transcript = field(form, "transcript", 600_000); if (transcript) { sourceText = transcript; sourceTotalCharacters = transcript.length; sourceSpans = transcriptSpans(transcript); sourceNote = "Timestamp references come only from the supplied reviewed transcript. Media claims still require facilitator verification."; } }
    let brief: { audience: string; level: string; durationHours: number; goals: string; deliveryMode: string; awardType: string; teachingFocus?: TeachingFocus; learnerResources?: string; evidenceGoal?: string } | undefined;
    try { const b = JSON.parse(field(form,"brief",16000) || "{}"); brief = { audience:String(b.audience||"").slice(0,2000),level:String(b.level||"applied").slice(0,80),durationHours:Math.min(500,Math.max(1,Number(b.durationHours)||24)),goals:String(b.goals||"").slice(0,3000),deliveryMode:String(b.deliveryMode||"asynchronous").slice(0,80),awardType:String(b.awardType||"").slice(0,120),teachingFocus:normalizeTeachingFocus(b.teachingFocus),learnerResources:String(b.learnerResources||"").slice(0,1500),evidenceGoal:String(b.evidenceGoal||"").slice(0,2000) }; } catch { return Response.json({error:"The course brief is invalid."},{status:400}); }
    if (sectionedRedesign) {
      try {
        const supplied = JSON.parse(field(form,"sourceSpans",12000) || "[]") as SourceSpan[];
        if (!Array.isArray(supplied) || supplied.length > 13 || !supplied.every(span => typeof span.label === "string" && span.label.length <= 200 && Number.isSafeInteger(span.start) && Number.isSafeInteger(span.end) && span.start >= 0 && span.end > span.start && span.end <= sourceText.length)) throw new Error();
        sourceSpans = supplied.map(({label,start,end}) => ({label,start,end}));
      } catch { return Response.json({error:"The existing course source details are invalid. Reopen the course and try again."},{status:400}); }
      sourceNote = "The existing course's stored lesson text was supplied, up to 20,000 characters per block. Attached files and external pages were not reread.";
      if (file instanceof File) {
        if (file.size > 25 * 1024 * 1024) return Response.json({error:"Additional course documents must be 25 MB or smaller."},{status:413});
        const extension = file.name.toLowerCase().split(".").pop() || "";
        if (!manualExtensions.has(extension)) return Response.json({error:"Use PDF, PPT/PPTX, DOCX, TXT, Markdown, HTML or RTF for additional course notes."},{status:415});
        const buffer=Buffer.from(await file.arrayBuffer());
        const mimeType=extension === "pdf" ? "application/pdf" : extension === "pptx" ? "application/vnd.openxmlformats-officedocument.presentationml.presentation" : extension === "ppt" ? "application/vnd.ms-powerpoint" : file.type || "application/octet-stream";
        let extracted=await extractCourseSource(buffer,file.name,mimeType);
        if (extracted.wordCount < 35 || extracted.text.length < 200) {
          const scanned=await extractScannedDocumentWithAi(buffer,file.name,mimeType);
          extracted={...scanned,spans:[],totalPages:undefined,extractionLimited:false};
        }
        const room=600_000-sourceText.length-2;
        if (room <= 0) return Response.json({error:"Select fewer sections so there is room to include the additional document."},{status:400});
        sourceTotalCharacters += extracted.text.length;
        const offset=sourceText.length+2, added=extracted.text.slice(0,room);
        sourceText += `\n\n${added}`;
        const spans=extracted.spans.length ? extracted.spans : [{label:"Extracted text",start:0,end:added.length}];
        sourceSpans.push(...spans.filter(span=>span.start<added.length).map(span=>({...span,label:`${file.name}: ${span.label}`.slice(0,200),start:offset+span.start,end:offset+Math.min(span.end,added.length)})));
        sourceNote += ` Additional document: ${file.name}. ${extracted.note || "Text was extracted for this request."}${added.length < extracted.text.length ? " The document exceeded the source limit, so only part was included." : ""}`;
      }
    }
    const purpose = field(form, "authoringPurpose", 20);
    const input: GenerateInput = { mode,provider,
      ...(purpose === "cpd" || purpose === "workplace" ? { authoringPurpose: purpose } : {}),
      ...(field(form, "employeesOnly", 8) === "true" ? { employeesOnly: true } : {}),sourceText,sourceTotalCharacters,sourceSpans,sourceNote,sectionCount,preferredTitle,preferredDiscipline,sourceFile,readingSource,media,targetMaterialId:field(form,"targetMaterialId",80),targetCourseCode:field(form,"targetCourseCode",80),stage:field(form,"stage",20)==="outline"?"outline":"lessons",brief:sectionedRedesign?undefined:brief,action:field(form,"action",1000),approvedOutline:field(form,"approvedOutline",24000) };
    const practiceKind = field(form,"practiceKind",30) as InteractiveKind;
    if (mode === "lesson" && Object.hasOwn(interactiveLabels,practiceKind)) input.practiceKind = practiceKind;
    if (sectionedRedesign) {
      if (!input.targetCourseCode) return Response.json({error:"Open a saved course before redesigning it."},{status:400});
      input.generationStrategy = "sectioned";
      input.resourceOptions = { videos: field(form,"findVideos",10) === "true", readings: field(form,"findReadings",10) === "true" };
      try { input.sectionCount = approvedCourseOutline(input).design.sections.length; }
      catch (error) { return Response.json({error:error instanceof Error?error.message:"The selected course outline is invalid."},{status:400}); }
    }
    await recoverStaleAiJobs();
    const id = queueCourseAi(account.profile.email,input);
    after(()=>processWholeCourseAiJob(id));
    await recordAudit(account.profile.email,"course.ai_request_queued",{id,mode,sectionCount});
    return Response.json({job:{id,status:"queued"}},{status:202});
  } catch (error) {
    const message = error instanceof Error ? error.message : "The AI course proposal could not be generated.";
    const timeout = /timeout|aborted/i.test(message);
    const timeoutSeconds = courseAiStatus().timeoutSeconds;
    return Response.json({ error: timeout ? `The AI service did not finish within ${timeoutSeconds} seconds. Your draft was not changed. Retry with fewer sections or continue with manual design.` : message }, { status: /limit|allowance|already in progress/i.test(message) ? 429 : timeout ? 504 : 502 });
  }
}
