import { recordAudit } from "@/lib/audit";
import { after } from "next/server";
import { requireActiveProfile } from "@/lib/accounts";
import { getRawDb } from "@/db/raw";
import { aiDailyLimit, aiInstitutionDailyLimit, aiEstimatedCost, ensureAiTables, processWholeCourseAiJob, queueCourseAi, recoverStaleAiJobs } from "@/lib/course-ai-jobs";
import { rejectCrossSiteMutation } from "@/lib/request-security";
export async function GET(request: Request) {
  const account = await requireActiveProfile(["admin","facilitator"]); if (account.error || !account.profile) return account.error;
  await recoverStaleAiJobs(); const db = getRawDb();
  const params = new URL(request.url).searchParams;
  const view = params.get("view");
  const jobId = (params.get("id") || "").slice(0, 100);
  const assessmentCode = (params.get("code") || "").trim().toUpperCase().slice(0, 80);
  const revision = Math.max(0, Math.floor(Number(params.get("revisionId")) || 0));
  if ((view === "assessment" || view === "whole-assessment") && !assessmentCode) return Response.json({ error: "Choose a course for the assessment requests." }, { status: 400 });
  const filter = jobId ? " AND id=?" : view === "course-proposals" ? " AND json_extract(input_json,'$.mode') IN ('idea','manual','media','improve')" : view === "agent" ? " AND json_extract(input_json,'$.mode')='agent'"
    : view === "assessment" ? " AND json_extract(input_json,'$.mode')='assessment' AND json_extract(input_json,'$.assessmentRequest.rubricFor') IS NULL AND json_extract(input_json,'$.targetCourseCode')=?"
    : view === "whole-assessment" ? " AND json_extract(input_json,'$.mode')='whole_assessment' AND json_extract(input_json,'$.targetCourseCode')=? AND COALESCE(json_extract(input_json,'$.wholeAssessment.revisionId'),0)=?" : "";
  const limit = view === "course-proposals" || view === "agent" ? 30 : view === "assessment" || view === "whole-assessment" ? 8 : 15;
  const rows = await db.prepare(`SELECT id,status,proposal_json,error,created_at,input_tokens,output_tokens,json_extract(input_json,'$.mode') mode,json_extract(input_json,'$.stage') stage,CASE WHEN length(COALESCE(json_extract(input_json,'$.approvedOutline'),''))>0 THEN 1 ELSE 0 END outline_approved,json_extract(input_json,'$.targetMaterialId') target_material_id,json_extract(input_json,'$.targetCourseCode') target_course_code,CASE WHEN json_extract(input_json,'$.mode')='agent' THEN json_extract(input_json,'$.agentMessages') ELSE NULL END agent_messages,CASE WHEN json_extract(input_json,'$.mode')='agent' THEN json_extract(input_json,'$.sourceFile.name') ELSE NULL END agent_source_name FROM course_ai_jobs WHERE owner_email=? AND COALESCE(json_extract(input_json,'$.verification'),0)!=1${filter} ORDER BY created_at DESC,id DESC LIMIT ${limit}`).bind(account.profile.email,...(jobId ? [jobId] : view === "assessment" ? [assessmentCode] : view === "whole-assessment" ? [assessmentCode,revision] : [])).all<{id:string;status:string;proposal_json:string|null;error:string|null;created_at:string;input_tokens:number;output_tokens:number;mode:string;stage:string;outline_approved:number;target_material_id:string;target_course_code:string;agent_messages:string|null;agent_source_name:string|null}>();
  for (const row of rows.results.filter(r => r.status === "queued")) after(() => processWholeCourseAiJob(row.id));
  const usage = await db.prepare("SELECT COALESCE(SUM(request_units),0) requests,SUM(input_tokens) inputTokens,SUM(output_tokens) outputTokens FROM course_ai_jobs WHERE owner_email=? AND date(created_at)=date('now')").bind(account.profile.email).first<{requests:number;inputTokens:number;outputTokens:number}>();
  const institutionUsage = account.profile.role === "admin" ? (await db.prepare("SELECT owner_email,SUM(request_units) requests,SUM(input_tokens) input_tokens,SUM(output_tokens) output_tokens FROM course_ai_jobs WHERE date(created_at)=date('now') GROUP BY owner_email").all()).results : undefined;
  const progress = await db.prepare("SELECT s.job_id,COUNT(*) total,SUM(s.status='completed') completed FROM course_ai_job_sections s JOIN course_ai_jobs j ON j.id=s.job_id WHERE j.owner_email=? GROUP BY s.job_id").bind(account.profile.email).all<{job_id:string;total:number;completed:number}>();
  const sectionProgress = await db.prepare("SELECT s.job_id,s.section_index,s.status,s.phase FROM course_ai_job_sections s JOIN course_ai_jobs j ON j.id=s.job_id WHERE j.owner_email=? ORDER BY s.section_index").bind(account.profile.email).all<{job_id:string;section_index:number;status:string;phase:string}>();
  return Response.json({ jobs: rows.results.map(r=>({id:r.id,status:r.status,mode:r.mode,stage:r.stage,outlineApproved:Boolean(r.outline_approved),targetMaterialId:r.target_material_id,targetCourseCode:r.target_course_code,proposal:r.proposal_json?JSON.parse(r.proposal_json):undefined,agentMessages:r.agent_messages?JSON.parse(r.agent_messages):undefined,agentSourceName:r.agent_source_name||undefined,error:r.error,createdAt:r.created_at,progress:progress.results.find(p=>p.job_id===r.id)?{...progress.results.find(p=>p.job_id===r.id),sections:sectionProgress.results.filter(s=>s.job_id===r.id).map(s=>({index:s.section_index,status:s.status,phase:s.phase}))}:undefined})),usage:{...usage,estimatedUsd:aiEstimatedCost(usage?.inputTokens||0,usage?.outputTokens||0)}, dailyLimit:aiDailyLimit(), institutionDailyLimit:aiInstitutionDailyLimit(), institutionUsage,admin:account.profile.role==="admin" });
}
export async function POST(request:Request) {
  const origin = rejectCrossSiteMutation(request); if(origin)return origin;
  const account=await requireActiveProfile(["admin","facilitator"]);if(account.error||!account.profile)return account.error;
  ensureAiTables(); const body=await request.json() as {id?:string;action?:string;approvedOutline?:string;resourceOptions?:{videos?:unknown;readings?:unknown}};
  const row=await getRawDb().prepare("SELECT input_json,status FROM course_ai_jobs WHERE id=? AND owner_email=?").bind(String(body.id||""),account.profile.email).first<{input_json:string;status:string}>();
  if(!row||(body.action==="develop"?row.status!=="completed":row.status!=="failed"))return Response.json({error:"Only your failed requests can be retried."},{status:409});
  try { const input=JSON.parse(row.input_json); if(body.action==="develop"){if(input.stage!=="outline")return Response.json({error:"Only an approved outline can be developed."},{status:409});input.stage="lessons";input.generationStrategy="sectioned";input.approvedOutline=String(body.approvedOutline||"").slice(0,24000);input.resourceOptions={videos:body.resourceOptions?.videos===true,readings:body.resourceOptions?.readings===true};} const id=queueCourseAi(account.profile.email,input,body.action==="develop"?undefined:body.id);after(()=>processWholeCourseAiJob(id));return Response.json({job:{id,status:"queued"}},{status:202}); }
  catch(e){return Response.json({error:e instanceof Error?e.message:"Retry unavailable."},{status:429});}
}

export async function PATCH(request:Request) {
  const origin=rejectCrossSiteMutation(request);if(origin)return origin;
  const account=await requireActiveProfile(["admin"]);if(account.error||!account.profile)return account.error;
  const body=await request.json() as {dailyLimit?:unknown;institutionDailyLimit?:unknown}|null;
  if(!body || typeof body!=="object" || Array.isArray(body) || (body.dailyLimit===undefined && body.institutionDailyLimit===undefined))return Response.json({error:"Provide an AI limit to update."},{status:400});
  const valid=(value:unknown,max:number) => value===null || typeof value==="number" && Number.isSafeInteger(value) && value>=1 && value<=max;
  if(body.dailyLimit!==undefined&&!valid(body.dailyLimit,1_000_000))return Response.json({error:"Set a facilitator limit between 1 and 1,000,000, or choose no limit."},{status:400});
  if(body.institutionDailyLimit!==undefined&&!valid(body.institutionDailyLimit,10_000_000))return Response.json({error:"Set an institution-wide limit between 1 and 10,000,000, or choose no limit."},{status:400});
  const changes: [string,number|null][]=[];
  if(body.dailyLimit!==undefined)changes.push(["course_ai_daily_limit",body.dailyLimit as number|null]);
  if(body.institutionDailyLimit!==undefined)changes.push(["course_ai_institution_daily_limit",body.institutionDailyLimit as number|null]);
  getRawDb().transaction(db=>{for(const [key,value] of changes)db.prepare("INSERT INTO platform_settings(setting_key,setting_value,updated_by_email) VALUES(?,?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_by_email=excluded.updated_by_email,updated_at=CURRENT_TIMESTAMP").run(key,value===null?"unlimited":String(value),account.profile!.email);});
  const limit=aiDailyLimit(),institutionLimit=aiInstitutionDailyLimit();
  await recordAudit(account.profile.email,"course.ai_limit_changed",{dailyLimit:limit,institutionDailyLimit:institutionLimit});return Response.json({dailyLimit:limit,institutionDailyLimit:institutionLimit});
}
