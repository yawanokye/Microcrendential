import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getRawDb } from "../src/db/raw";
import { readPilotScope, savePilotScope } from "../src/lib/pilot-offerings";

test("pilot scope requires a named and still approved course or programme version", () => {
  process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "ucc-pilot-scope-test-"));
  process.env.SQLITE_PATH = join(process.env.DATA_DIR, "test.sqlite");
  const db = getRawDb();
  db.read(native => native.exec(`
    INSERT INTO course_drafts(code,title,created_by_email,status,version_number,approval_reference) VALUES
      ('PILOT-101','Pilot course','owner@example.test','active',1,'BOARD-001'),
      ('UCC-ILL-SAMPLE','Illustration','owner@example.test','active',1,'BOARD-002'),
      ('NO-APPROVAL','Ordinary course','owner@example.test','active',1,'');
    INSERT INTO academic_programmes(code,title,version,status,config_json,created_by_email,approval_json)
      VALUES('PROG-TEST','Pilot programme',2,'active','{}','owner@example.test','{"reference":"BOARD-003"}');
  `));
  const course = { kind: "course", code: "PILOT-101", version: 1 } as const;
  const programme = { kind: "programme", code: "PROG-TEST", version: 2 } as const;
  const admin = "admin@example.test";
  assert.deepEqual(readPilotScope().candidates.map(item => item.code).sort(), ["PILOT-101", "PROG-TEST"]);
  assert.equal(readPilotScope().ready, false);
  assert.equal(savePilotScope(admin, [course, course]), false);
  assert.equal(savePilotScope(admin, [{ ...course, code: "UCC-ILL-SAMPLE" }]), false);
  assert.equal(savePilotScope(admin, [course, programme]), true);
  assert.equal(readPilotScope().ready, true);
  db.read(native => native.prepare("UPDATE course_drafts SET version_number=2 WHERE code='PILOT-101'").run());
  assert.deepEqual(readPilotScope().stale, [course]);
  assert.equal(readPilotScope().ready, false);
  assert.equal(savePilotScope(admin, [programme]), true);
  assert.equal(readPilotScope().ready, true);
});
