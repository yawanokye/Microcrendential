import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch { ({ chromium } = require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES + "/playwright")); }

const directory = mkdtempSync(join(tmpdir(), "ucc-browser-test-calendar-"));
const port = Number(process.env.TEST_PORT || 3193);
const origin = "http://127.0.0.1:" + port, secret = "synthetic-calendar-acceptance";
const env = {
  PATH: process.env.PATH, DATA_DIR: directory, SQLITE_PATH: join(directory,"test.sqlite"), AUTH_SECRET: secret,
  NODE_ENV: "production", PLATFORM_MODE: "demonstration", DEMONSTRATION_FULL_FUNCTIONALITY:"true",
  NEXT_PUBLIC_APP_URL: origin, AUTO_BACKUP_ENABLED: "false", HOSTNAME: "127.0.0.1", PORT: String(port),
};
execFileSync(process.execPath, ["--import","tsx","scripts/seed-programme-test.ts"], { env, stdio:"pipe" });
const db = new DatabaseSync(env.SQLITE_PATH);
const base = db.prepare("SELECT * FROM course_drafts WHERE code='E2E-COMM'").get();
const month = new Date();
const event = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 15, 10));
const key = date => date.toISOString().slice(0,10);
const at = (date, hours) => new Date(date.getTime() + hours*3600000).toISOString();
const day = key(event);
const from = key(new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth(),1)));
const to = key(new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1)));
const original = JSON.parse(base.design_json);
original.delivery.assessmentDueAt = at(event, 7);
const material = { id: "date-lesson", title: "Calendar test lesson", kind: "Read", source: "Synthetic facilitator", readableHtml: "<h2>Evidence</h2><p>Compare two examples in the lesson.</p>", sectionId: "section-1", accessibilityChecked: true, outcomeIds: ["outcome-1"] };
const courseCode="E2E-CALENDAR", privateCode="E2E-CALENDAR-PRIVATE";
const activity = { id:"exercise", kind:"inline", materialId:material.id, title:"Workshop evidence due", dueAt:at(event,5), required:false, instructions:"Explain the worked example.", gradingMode:"facilitator", rubric:"Explains evidence and the reasoning for the decision.", passMark:60, attemptsAllowed:2 };
for (const [code, title] of [[courseCode,"Calendar teaching course"],[privateCode,"Private workplace training"]]) {
  db.prepare("INSERT INTO course_drafts(code,title,status,created_by_email,design_json,materials_json,activities_json,assessment_config_json) VALUES(?,?,'active','owner@example.test',?,?,?,?)").run(code,title,JSON.stringify(original),JSON.stringify([material]),JSON.stringify([activity]),base.assessment_config_json);
  const snapshot = db.prepare("SELECT * FROM course_drafts WHERE code=?").get(code);
  db.prepare("INSERT INTO enrollments(user_email,course_code,course_snapshot_json) VALUES('learner@example.test',?,?)").run(code,JSON.stringify(snapshot));
}
db.prepare("INSERT INTO offering_access(offering_kind,offering_code,visibility,updated_by) VALUES('course',?,'private','admin@example.test')").run(privateCode);
const programme = JSON.parse(readFileSync(join(directory,"programme-fixture.json"),"utf8"));
const pId = Number(db.prepare("INSERT INTO academic_programmes(code,title,version,status,config_json,created_by_email) VALUES(?,?,1,'active',?,'owner@example.test')").run(programme.code,programme.title,JSON.stringify(programme)).lastInsertRowid);
const pEnrollment = Number(db.prepare("INSERT INTO programme_enrolments(programme_id,programme_code,user_email,status) VALUES(?,?,'learner@example.test','active')").run(pId,programme.code).lastInsertRowid);
db.prepare("INSERT INTO programme_registrations(enrolment_id,course_code,course_version,registered_by_email) VALUES(?,'E2E-P1',1,'admin@example.test')").run(pEnrollment);
db.prepare("INSERT INTO enrollments(user_email,course_code,course_snapshot_json) VALUES('learner@example.test','E2E-P1',?)").run(JSON.stringify(db.prepare("SELECT * FROM course_drafts WHERE code='E2E-P1'").get()));
const schedule = db.prepare("INSERT INTO delivery_sessions(course_code,title,starts_at,ends_at,meeting_url,cancelled,created_by) VALUES(?,?,?,?,'https://example.test/synthetic-meeting',?,'owner@example.test')");
const sessionId = Number(schedule.run(courseCode,"Live evidence seminar",at(event,0),at(event,1),0).lastInsertRowid);
schedule.run(courseCode,"Cancelled seminar",at(event,3),at(event,4),1);
schedule.run(privateCode,"Confidential employee meeting",at(event,3),at(event,4),0);
schedule.run("E2E-P1","Programme methods workshop",at(event,4),at(event,5),0);
db.prepare("UPDATE course_drafts SET design_json=json_set(design_json,'$.delivery.assessmentDueAt','2099-01-01T13:00:00.000Z') WHERE code=?").run(courseCode);
db.close();

const server = spawn(process.execPath,[resolve(".next/standalone/server.js")],{env,stdio:["ignore","pipe","pipe"]});
let logs="",browser;
server.stdout.on("data",data=>logs+=data); server.stderr.on("data",data=>logs+=data);
const cookie = name => {
  const body = Buffer.from(JSON.stringify({ email:name+"@example.test",fullName:"Test "+name,expiresAt:Date.now()+3600000,version:3,sessionVersion:1 })).toString("base64url");
  return body+"."+createHmac("sha256",secret).update(body).digest("base64url");
};
const api = (path, actor) => fetch(origin+path,{headers:actor?{cookie:"ucc_render_session="+cookie(actor)}:{}});
try {
  let ready = false;
  for(let i=0;i<120;i++) {
    if(await fetch(origin+"/api/health/live").then(response=>response.ok,()=>false)){ready=true;break;}
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  assert.ok(ready);
  const endpoint = `/api/learner/calendar?from=${from}&to=${to}`;
  assert.equal((await api(endpoint)).status,401);
  assert.equal((await api(endpoint,"owner")).status,403);
  assert.equal((await api("/api/learner/calendar?from=2027-02-30&to=2027-03-20","learner")).status,400);
  const data = await (await api(endpoint,"learner")).json();
  assert.deepEqual(data.events.map(item=>item.title),["Live evidence seminar","Programme methods workshop","Workshop evidence due","Final assessment due"]);
  assert.equal(data.events.at(-1).startsAt,at(event,7));
  assert.equal(data.events[0].meeting_url,undefined);
  assert.equal(data.courses.some(item=>item.code===privateCode),false);
  const other = await (await api(endpoint,"otherlearner")).json();
  assert.equal(other.events.length,0);
  const live = await (await api("/api/delivery?area=sessions","learner")).json();
  assert.equal(live.items.some(item=>item.course_code===privateCode),false);

  browser = await chromium.launch({ executablePath:process.env.TEST_CHROMIUM_EXECUTABLE || undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"] });
  const context = await browser.newContext({viewport:{width:1280,height:900}});
  await context.addCookies([{name:"ucc_render_session",value:cookie("learner"),url:origin}]);
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(origin+"/?view=calendar");
  const calendar=page.getByRole("region",{name:"Calendar",exact:true});
  await calendar.getByRole("table",{name:"Month calendar"}).waitFor();
  await calendar.getByText("Loading scheduled items…").waitFor({state:"hidden"});
  await calendar.getByRole("button",{name:/15 .*4 scheduled items/}).click();
  const agenda=calendar.getByRole("region",{name:"Selected day"});
  await agenda.getByRole("link",{name:"Programme methods workshop"}).waitFor();
  assert.equal(await agenda.getByRole("link",{name:"Workshop evidence due"}).getAttribute("href"),`/learn/${courseCode}/${material.id}`);
  await calendar.getByRole("button",{name:"Week",exact:true}).click();
  await calendar.getByRole("table",{name:"Week calendar"}).waitFor();
  await calendar.getByRole("button",{name:"List",exact:true}).click();
  await calendar.getByLabel("Course",{exact:true}).selectOption(courseCode);
  await calendar.getByLabel("Activity type").selectOption("assessment");
  const final = calendar.getByRole("link",{name:"Final assessment due"});
  await final.waitFor();
  assert.equal(await final.getAttribute("href"),`/learn/${courseCode}?view=assessment`);
  assert.equal(await calendar.getByText("Programme methods workshop").count(),0);
  await calendar.getByRole("button",{name:"Next month"}).click();
  await calendar.getByText("No matching items are scheduled this month.").waitFor();

  await page.setViewportSize({width:390,height:844});
  await page.goto(origin+"/?view=calendar");
  await calendar.getByRole("button",{name:/15 .*4 scheduled items/}).click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await calendar.getByRole("link",{name:"Live evidence seminar"}).click();
  await page.locator(`#learning-session-${sessionId}`).getByRole("heading",{name:"Live evidence seminar"}).waitFor();
  await page.goto(origin+`/learn/${courseCode}`);
  await page.getByRole("navigation",{name:"Learner account",exact:true}).getByRole("link",{name:"Calendar",exact:true}).waitFor();
  console.log("Calendar displays authorised sessions, assessments and activities in month, week and list views, including on mobile. Cancelled and private unassigned events are excluded.");
} catch(error) { console.error(logs.slice(-3300)); throw error; }
finally { await browser?.close(); server.kill("SIGTERM"); }
