import test from "node:test";
import assert from "node:assert/strict";
import { terminalConfig, terminalIdleMs, terminalSessionMs } from "../src/lib/coding-terminal-config";
import { initialWorkspaceFiles } from "../src/lib/coding-workspace-starter";
import { TerminalSessions } from "../src/lib/coding-terminal-sessions";
import { workspaceFiles } from "../src/lib/coding-workspace-files";
import { labStarterCode, learningLabTemplate, normalizeLearningLab, parseLabCsv } from "../src/lib/learning-labs";

test("terminal seats and outputs are bound to the account, lesson version and preview context", async () => {
  let now = 0, closed = 0;
  let output: (data: Uint8Array) => void = () => undefined;
  const sessions = new TerminalSessions(() => now, () => 1);
  const backend = { input: async () => {}, resize: async () => {}, write: async () => {}, files: async () => [], close: async () => { closed++; } };
  const a = await sessions.start("learner", "lesson-v1", [], async (_id, _files, receive) => { output = receive; return backend; });
  await assert.rejects(sessions.find(a.id, "other", "lesson-v1"), { status: 404 });
  await assert.rejects(sessions.find(a.id, "learner", "lesson-v2"), { status: 404 });
  await assert.rejects(sessions.start("other", "lesson-v1", [], async () => backend), { status: 429 });
  for (let i = 0; i < 170; i++) output(Buffer.from(String(i)));
  const read = sessions.read(a, 0);
  assert.equal(read.chunks.length, 150);
  assert.equal(read.truncated, true);
  assert.equal(Buffer.from(read.chunks[149].data, "base64").toString(), "169");
  now = terminalIdleMs - 1; await sessions.find(a.id, "learner", "lesson-v1");
  now++; await assert.rejects(sessions.find(a.id, "learner", "lesson-v1"), { status: 410 });
  assert.equal(closed, 1);
  const b = await sessions.start("learner", "lesson-v1", [], async () => backend);
  now += terminalSessionMs;
  await sessions.sweep(); assert.equal(closed, 2);
  await assert.rejects(sessions.find(b.id, "learner", "lesson-v1"), { status: 404 });
});

test("approved Python and JavaScript starters retain the lesson data and terminal is opt-in", () => {
  delete process.env.TERMINAL_LABS_ENABLED;
  assert.equal(terminalConfig("coding"), null);
  assert.equal(terminalConfig("defensive"), null);
  const lab = learningLabTemplate("coding").lab;
  const rows = parseLabCsv(lab.dataCsv).rows;
  assert.deepEqual(JSON.parse(initialWorkspaceFiles(lab, rows).find(file => file.name === "data.json")!.text), rows);
  const python = { ...lab, language: "python" as const, starterCode: labStarterCode("coding", "python") };
  assert.equal(initialWorkspaceFiles(python).find(file => file.name === "data.csv")!.text, lab.dataCsv);
  assert.throws(() => workspaceFiles([{ name: "../main.py", text: "print(1)" }]));
  assert.throws(() => workspaceFiles([{ name: "a.py", text: "é".repeat(10_001) }]));
  const defense = normalizeLearningLab({ kind: "cybersecurity", terminalEnabled: true, aiCodingHelp: true, allowDataUpload: true });
  assert.equal(defense?.aiCodingHelp, undefined);
  assert.equal(defense?.allowDataUpload, false);
});
