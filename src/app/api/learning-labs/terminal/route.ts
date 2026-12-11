import { z } from "zod";
import { createHash } from "node:crypto";
import { stripVTControlCharacters } from "node:util";
import { getRawDb } from "@/db/raw";
import { requireActiveProfile, type AccountProfile } from "@/lib/accounts";
import { coursePermission, learningAccess, parseRecord, type DeliveryCourse } from "@/lib/course-access";
import { ensureStructuredLearningActivities } from "@/lib/structured-learning-activities";
import type { CourseMaterialRecord } from "@/lib/course-design";
import { rejectCrossSiteMutation } from "@/lib/request-security";
import { fullFunctionalityEnabled } from "@/lib/platform-mode";
import { terminalConfig } from "@/lib/coding-terminal-config";
import { createTerminalBackend } from "@/lib/coding-terminal-provider";
import { sweepTerminalsInBackground, TerminalError, terminalSessions } from "@/lib/coding-terminal-sessions";
import { isWorkspaceFileName, workspaceFiles } from "@/lib/coding-workspace-files";
import { readWorkspaceProject, reserveWorkspaceAi, saveWorkspaceProject, terminalProjectKey } from "@/lib/coding-workspace-store";
import { suggestWorkspaceCode, workspaceAiActions, workspaceAiConfigured } from "@/lib/coding-workspace-ai";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const ids = z.object({ courseCode: z.string().trim().min(1).max(100), activityId: z.string().trim().min(1).max(100), preview: z.boolean().default(false) });
const action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), consent: z.literal(true) }),
  z.object({ action: z.literal("input"), sessionId: z.uuid(), data: z.string().min(1).max(4096) }),
  z.object({ action: z.literal("resize"), sessionId: z.uuid(), cols: z.number().int().min(30).max(160), rows: z.number().int().min(8).max(60) }),
  z.object({ action: z.literal("save"), sessionId: z.uuid(), files: z.unknown() }),
  z.object({ action: z.literal("capture"), sessionId: z.uuid() }),
  z.object({ action: z.literal("close"), sessionId: z.uuid() }),
  z.object({ action: z.literal("ask"), task: z.enum(workspaceAiActions), filename: z.string().max(60), code: z.string().trim().min(1).max(6500), consent: z.literal(true) }),
]);
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

async function binding(actor: AccountProfile, target: z.infer<typeof ids>) {
  if (!await fullFunctionalityEnabled()) throw new TerminalError("Learning labs are paused in this environment.", 503);
  let course: DeliveryCourse | null = null;
  if (target.preview) {
    if (actor.role === "learner" || !await coursePermission(actor, target.courseCode, "teach")) throw new TerminalError("This course preview is not available.", 403);
    course = await getRawDb().prepare("SELECT * FROM course_drafts WHERE code=? ORDER BY version_number DESC LIMIT 1")
      .bind(target.courseCode).first<DeliveryCourse>();
  } else {
    if (actor.role !== "learner") throw new TerminalError("Open the saved course preview to test this lab.", 403);
    const access = await learningAccess(actor, target.courseCode);
    if (access.error) throw new TerminalError("An eligible, active enrolment is required to use this terminal.", 403);
    course = access.course;
  }
  if (!course) throw new TerminalError("The course is not available.", 404);
  const activities = ensureStructuredLearningActivities(parseRecord<CourseMaterialRecord[]>(course.materials_json, []), parseRecord<unknown[]>(course.activities_json, []));
  const labActivity = activities.find(item => item.id === target.activityId && item.kind === "inline");
  const lab = labActivity?.lab;
  if (!labActivity || !lab?.terminalEnabled || lab.kind === "experiment") throw new TerminalError("A terminal has not been enabled for this activity.", 404);
  if (!target.preview && labActivity.dueAt && Date.parse(labActivity.dueAt) < Date.now()) throw new TerminalError("The deadline for this activity has passed.", 409);
  const config = terminalConfig(lab.kind === "cybersecurity" ? "defensive" : "coding");
  const key = terminalProjectKey(actor.email, course.code, labActivity.id, course.version_number, target.preview);
  const ai = Boolean(config && lab.aiCodingHelp && !labActivity.required && lab.kind !== "cybersecurity" && workspaceAiConfigured());
  return { lab, config, key, ai };
}

function failure(error: unknown) {
  if (error instanceof TerminalError) return json({ error: error.message }, error.status);
  if (error instanceof z.ZodError || error instanceof SyntaxError) return json({ error: "Invalid terminal request." }, 400);
  return json({ error: "The isolated workspace could not complete the request. Your saved files are retained." }, 503);
}

async function bodyWithLimit(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new TerminalError("A terminal request body is required.", 400);
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    total += part.value.byteLength;
    if (total > 140_000) { void reader.cancel(); throw new TerminalError("The terminal request is too large.", 413); }
    chunks.push(part.value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}

export async function GET(request: Request) {
  const account = await requireActiveProfile(); if (account.error || !account.profile) return account.error;
  try {
    const url = new URL(request.url);
    const target = ids.parse({ courseCode: url.searchParams.get("courseCode"), activityId: url.searchParams.get("activityId"), preview: url.searchParams.get("preview") === "true" });
    const { lab, config, key, ai } = await binding(account.profile, target);
    const sessionId = url.searchParams.get("sessionId");
    if (!sessionId) return json({ available: Boolean(config), ai, files: config ? readWorkspaceProject(key, lab) : [] });
    if (!config) throw new TerminalError("The terminal is paused.", 503);
    const session = await terminalSessions.find(z.uuid().parse(sessionId), account.profile.email, key);
    const after = z.number().int().min(0).max(10_000_000).parse(Number(url.searchParams.get("after") || "0"));
    return json(terminalSessions.read(session.active, after));
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  const origin = rejectCrossSiteMutation(request); if (origin) return origin;
  const account = await requireActiveProfile(); if (account.error || !account.profile) return account.error;
  try {
    const body = await bodyWithLimit(request);
    const target = ids.parse(body);
    const options = action.parse(body);
    const { lab, config, key, ai } = await binding(account.profile, target);
    if (!config) throw new TerminalError("An isolated terminal has not been configured. Continue in the browser lab.", 503);
    const actor = account.profile.email;
    if (options.action === "ask") {
      if (!ai || !isWorkspaceFileName(options.filename) || !/\.(py|js|mjs|cjs)$/.test(options.filename)) throw new TerminalError("AI help is unavailable for this activity or file.", 403);
      if (!reserveWorkspaceAi(actor)) throw new TerminalError("The pilot AI allowance has been reached for today. Continue manually.", 429);
      return json(await suggestWorkspaceCode({ task: lab.task, filename: options.filename, code: options.code, action: options.task }));
    }
    if (options.action === "start") {
      sweepTerminalsInBackground();
      const files = readWorkspaceProject(key, lab);
      const session = await terminalSessions.start(actor, key, files, (id, project, output, ended) => createTerminalBackend(config, id, project, output, ended));
      return json({ ...terminalSessions.read(session, 0), files });
    }
    if (options.action === "close") { await terminalSessions.end(options.sessionId, actor, key); return json({ closed: true }); }
    const { backend, active } = await terminalSessions.find(options.sessionId, actor, key);
    active.lastUse = Date.now();
    if (options.action === "input") {
      if (active.ended || active.inputBusy) throw new TerminalError("Terminal input is busy or the shell has ended.", 409);
      const data = Buffer.from(options.data, "utf8");
      if (data.length > 8192) throw new TerminalError("Paste a shorter terminal command.", 413);
      active.inputBusy = true;
      try { await backend.input(data); } finally { active.inputBusy = false; }
      return json({ sent: true });
    }
    if (options.action === "resize") { if (!active.ended) await backend.resize(options.cols, options.rows); return json({ resized: true }); }
    if (options.action === "save") {
      let files; try { files = workspaceFiles(options.files); } catch (error) { throw new TerminalError((error as Error).message, 400); }
      await backend.write(files);
      return json({ files: saveWorkspaceProject(key, files) });
    }
    const files = saveWorkspaceProject(key, await backend.files());
    const digest = createHash("sha256").update(JSON.stringify(files)).digest("hex");
    const output = stripVTControlCharacters(Buffer.concat(active.output.map(item => item.data)).toString("utf8")).slice(-6000);
    return json({ files, digest, output });
  } catch (error) { return failure(error); }
}
