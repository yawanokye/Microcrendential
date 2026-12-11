import { createHash } from "node:crypto";
import { getRawDb } from "@/db/raw";
import { parseLabCsv, type LearningLab } from "./learning-labs";
import { workspaceFiles, type WorkspaceFile } from "./coding-workspace-files";
import { initialWorkspaceFiles } from "./coding-workspace-starter";

export function terminalProjectKey(email: string, courseCode: string, activityId: string, version: number, preview: boolean) {
  return createHash("sha256").update(JSON.stringify([email, courseCode, activityId, version, preview])).digest("hex");
}

export function readWorkspaceProject(key: string, lab: LearningLab) {
  return getRawDb().read(db => {
    const row = db.prepare("SELECT files_json FROM coding_workspace_projects WHERE project_key=?").get(key) as {files_json: string} | undefined;
    if (row) return workspaceFiles(JSON.parse(row.files_json));
    return initialWorkspaceFiles(lab, lab.language === "javascript" ? parseLabCsv(lab.dataCsv).rows : []);
  });
}
export function saveWorkspaceProject(key: string, files: WorkspaceFile[]) {
  const value = workspaceFiles(files);
  getRawDb().read(db => db.prepare(
    "INSERT INTO coding_workspace_projects(project_key,files_json,updated_at) VALUES(?,?,?) ON CONFLICT(project_key) DO UPDATE SET files_json=excluded.files_json,updated_at=excluded.updated_at"
  ).run(key, JSON.stringify(value), Date.now()));
  return value;
}

/** A shared, transactional cost guard for the optional student assistant. */
export function reserveWorkspaceAi(email: string) {
  const day = new Date().toISOString().slice(0, 10);
  const key = createHash("sha256").update(email).digest("hex");
  return getRawDb().transaction(db => {
    const requests = db.prepare("SELECT requests FROM coding_workspace_ai_usage WHERE learner_key=? AND day=?").get(key, day) as { requests: number } | undefined;
    const total = db.prepare("SELECT SUM(requests) AS requests FROM coding_workspace_ai_usage WHERE day=?").get(day) as { requests: number | null };
    if ((requests?.requests ?? 0) >= 8 || (total.requests ?? 0) >= 120) return false;
    db.prepare("INSERT INTO coding_workspace_ai_usage(learner_key,day,requests) VALUES(?,?,1) ON CONFLICT(learner_key,day) DO UPDATE SET requests=requests+1").run(key, day);
    db.prepare("DELETE FROM coding_workspace_ai_usage WHERE day < date('now','-30 days')").run();
    return true;
  });
}
