import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHmac } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES + '/playwright'); }
const directory = mkdtempSync(join(tmpdir(), 'ucc-browser-test-working-labs-'));
const port = Number(process.env.TEST_PORT || 3116), origin = `http://127.0.0.1:${port}`, secret = 'isolated-working-labs';
const env = { ...process.env, DATA_DIR: directory, SQLITE_PATH: join(directory, 'test.sqlite'), AUTH_SECRET: secret, NODE_ENV: 'production', TERMINAL_LABS_ENABLED: 'false', DEMONSTRATION_FULL_FUNCTIONALITY: 'true', NEXT_PUBLIC_APP_URL: origin, AUTO_BACKUP_ENABLED: 'false', PORT: String(port), HOSTNAME: '127.0.0.1' };
for (const key of Object.keys(env)) if (/^(OPENAI_|GOOGLE_|RESEND_|GMAIL_|SMTP_)/.test(key) || key === 'SUPPORT_EMAIL') delete env[key];
execFileSync(process.execPath, ['--import', 'tsx', 'scripts/seed-learning-labs-test.ts'], { env, stdio: 'pipe' });
const server = spawn(process.execPath, [resolve('.next/standalone/server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let logs = '', browser; server.stdout.on('data', d => logs += d); server.stderr.on('data', d => logs += d);
const cookie = name => { const body = Buffer.from(JSON.stringify({ email: `${name}@example.test`, fullName: `Test ${name}`, expiresAt: Date.now() + 3600000, version: 3, sessionVersion: 1 })).toString('base64url'); return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`; };
async function api(name, path, payload, method = 'POST') { const response = await fetch(origin + path, { method: payload ? method : 'GET', headers: { cookie: `ucc_render_session=${cookie(name)}`, origin, ...(payload instanceof FormData ? {} : { 'content-type': 'application/json' }) }, ...(payload ? { body: payload instanceof FormData ? payload : JSON.stringify(payload) } : {}) }); return { response, data: await response.json() }; }
const checks = [], errors = [], result = {};
const passed = message => { checks.push(message); console.log(message); };
const out = resolve(process.env.TEST_ARTIFACT_DIR || 'validation/working-labs-v13.4.0');
async function context(name, viewport = { width: 1440, height: 1000 }) { const c = await browser.newContext({ viewport }); await c.addCookies([{ name: 'ucc_render_session', value: cookie(name), url: origin }]); return c; }
try {
  let ready = false; for (let i = 0; i < 100; i++) { try { if ((await fetch(origin + '/api/health/live')).ok) { ready = true; break; } } catch {} await new Promise(r => setTimeout(r, 250)); } assert.ok(ready);
  const runtime = await fetch(origin + '/api/learning-labs/runtime'); assert.match(runtime.headers.get('content-security-policy'), /sandbox allow-scripts/); assert.ok(runtime.headers.get('content-security-policy').includes('connect-src ' + origin + '/api/learning-labs/python/')); assert.equal(runtime.headers.get('x-frame-options'), 'SAMEORIGIN');
  browser = await playwright.chromium.launch({ headless: true, executablePath: process.env.TEST_CHROMIUM_EXECUTABLE || playwright.chromium.executablePath(), args: process.env.TEST_CHROMIUM_EXECUTABLE ? ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--disable-gpu'] : [] });
  const owner = await context('owner'), page = await owner.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto(origin + '/facilitator-studio'); await page.getByRole('navigation', { name: 'Facilitator workspace' }).getByRole('button', { name: /Saved courses/ }).click();
  await page.locator('.clickable-course-card').filter({ hasText: 'E2E-LAB-DRAFT' }).getByRole('button', { name: /Open editor|Review and continue/ }).click();
  await page.getByLabel('Jump to any stage').selectOption('content'); const author = page.locator('.lab-author'); await author.getByText('Plan, build and test a learning lab', { exact: true }).click();
  assert.equal(await author.getByLabel('Lab pass mark %').inputValue(), '70');
  assert.equal(await author.getByLabel('Require a passing result for lesson completion').count(), 0);
  assert.equal(await author.getByRole('button', { name: 'Apply working lab to lesson', exact: true }).isEnabled(), false);
  await author.getByRole('button', { name: 'Test working lab as learner', exact: true }).click(); const dialog = page.getByRole('dialog'); const preview = dialog.locator('.learning-lab');
  await preview.getByRole('button', { name: 'Run code', exact: true }).click(); await preview.getByLabel('Lab output', { exact: true }).filter({ hasText: '250' }).waitFor();
  passed('Facilitator tests an actual JavaScript programme before applying a required lab');
  await preview.getByLabel('JavaScript programme', { exact: true }).fill('while (true) {}'); await preview.getByRole('button', { name: 'Run code', exact: true }).click(); await preview.getByRole('alert').filter({ hasText: '1.8 seconds' }).waitFor();
  await preview.getByLabel('JavaScript programme', { exact: true }).fill('return { document: typeof document, window: typeof window, origin: self.origin };'); await preview.getByRole('button', { name: 'Run code', exact: true }).click(); await preview.getByLabel('Lab output', { exact: true }).filter({ hasText: '"origin": "null"' }).waitFor(); assert.match(await preview.getByLabel('Lab output', { exact: true }).innerText(), /"document": "undefined"/);
  passed('Browser code has an opaque origin, no document access, and an enforced execution timeout');
  await dialog.getByRole('button', { name: 'Return to lab design', exact: true }).click();
  await author.getByLabel('I checked the task, required resources, evidence, rubric and outcome links').check(); assert.equal(await author.getByRole('button', { name: 'Apply working lab to lesson', exact: true }).isEnabled(), true);
  await author.getByRole('button', { name: 'Apply working lab to lesson', exact: true }).click(); await page.getByRole('button', { name: 'Undo last studio change', exact: true }).click();
  await author.getByRole('button', { name: 'Apply working lab to lesson', exact: true }).click(); const save = page.waitForResponse(r => r.url() === origin + '/api/courses' && r.request().method() === 'PUT'); await page.locator('.studio-command-bar').getByRole('button', { name: 'Save draft', exact: true }).click(); assert.ok((await save).ok());
  let data = await api('owner', '/api/courses?code=E2E-LAB-DRAFT'); assert.equal(data.data.courses[0].activities[0].lab.reviewed, true); assert.equal(data.data.courses[0].activities[0].required, true); assert.equal(data.data.courses[0].activities[0].gradingMode, 'facilitator');
  passed('Applied labs save with reviewed settings and required completion, and their changes support Undo');
  await author.getByLabel('Lab title', { exact: true }).fill('Revised lab title needs a new test'); assert.equal(await author.getByRole('button', { name: 'Apply working lab to lesson', exact: true }).isEnabled(), false);
  await page.getByLabel('Jump to any stage').selectOption('review');
  const outcomeTable = page.getByRole('table', { name: 'Outcome coverage in the current draft' });
  await outcomeTable.getByRole('columnheader', { name: 'Required activities' }).waitFor();
  const activityCounts = await outcomeTable.locator('tbody td:last-child').allTextContents();
  assert.ok(activityCounts.some(count => Number(count) > 0), 'The required lab supplies evidence for its linked outcome');
  passed('Changed lab settings need another preview, and the saved lab counts as required outcome evidence');
  const learner = await context('learner', { width: 390, height: 844 }), lp = await learner.newPage(); lp.on('pageerror', e => errors.push(e.message));
  data = await api('learner', '/api/courses?code=E2E-LABS'); assert.equal(data.data.courses[0].activities.filter(a => a.lab).length, 5);
  const invalid = new FormData(); invalid.append('courseCode', 'E2E-LABS'); invalid.append('activityId', 'working-coding'); invalid.append('responseText', JSON.stringify({ version: 1, kind: 'coding', mark: 100, passed: true })); data = await api('learner', '/api/learning-activity-submissions', invalid); assert.equal(data.response.status, 400);
  passed('Incomplete or forged lab completion fields cannot bypass required evidence');
  for (const kind of ['coding', 'data_science', 'ai', 'cybersecurity', 'experiment']) {
    await lp.goto(origin + `/learn/E2E-LABS/lab-${kind}`); const lab = lp.locator('.learning-lab'); await lab.waitFor();
    if (kind === 'coding') { await lab.getByRole('button', { name: 'Run code', exact: true }).click(); await lab.getByLabel('Lab output', { exact: true }).filter({ hasText: '250' }).waitFor(); await lab.getByLabel('Working dataset CSV', { exact: true }).fill('item,cost\nBooks,125\nTransport,50\nMaterials,80'); await lab.getByRole('button', { name: 'Run code', exact: true }).click(); await lab.getByLabel('Lab output', { exact: true }).filter({ hasText: '255' }).waitFor(); }
    if (kind === 'data_science') { await lab.getByRole('button', { name: 'Calculate statistics', exact: true }).click(); await lab.getByLabel('Lab output', { exact: true }).filter({ hasText: 'missingOrNonNumeric' }).waitFor(); const output = JSON.parse(await lab.getByLabel('Lab output', { exact: true }).innerText()); assert.equal(output.count, 7); assert.equal(output.missingOrNonNumeric, 1); }
    if (kind === 'ai') { await lab.getByRole('button', { name: 'Train and evaluate model', exact: true }).click(); let output = JSON.parse(await lab.getByLabel('Lab output', { exact: true }).innerText()); const slope = output.slope; assert.equal(output.trainingRows, 9); assert.equal(output.testRows, 3); await lab.getByLabel('Working dataset CSV', { exact: true }).fill((await lab.getByLabel('Working dataset CSV', { exact: true }).inputValue()).replace('2,37', '2,90')); await lab.getByRole('button', { name: 'Train and evaluate model', exact: true }).click(); output = JSON.parse(await lab.getByLabel('Lab output', { exact: true }).innerText()); assert.notEqual(output.slope, slope); }
    if (kind === 'cybersecurity') { await lab.getByRole('button', { name: 'Run detection rule', exact: true }).click(); let output = JSON.parse(await lab.getByLabel('Lab output', { exact: true }).innerText()); assert.equal(output.alerts.length, 1); await lab.getByLabel('Failure threshold', { exact: true }).fill('1'); await lab.getByRole('button', { name: 'Run detection rule', exact: true }).click(); output = JSON.parse(await lab.getByLabel('Lab output', { exact: true }).innerText()); assert.equal(output.alerts.length, 2); }
    if (kind === 'experiment') { for (const voltage of [2, 4, 6]) { await lab.getByLabel('Voltage V', { exact: true }).fill(String(voltage)); await lab.getByRole('button', { name: 'Record measurement', exact: true }).click(); } await lab.getByRole('button', { name: 'Fit observation trend', exact: true }).click(); const output = JSON.parse(await lab.getByLabel('Lab output', { exact: true }).innerText()); assert.ok(Math.abs(output.slope - .01) < 1e-9); await lab.getByRole('img', { name: /Scatter plot of current against voltage/ }).waitFor(); }
    await lab.getByLabel('Findings and limitations', { exact: true }).fill('I changed an input and compared the result with an independent check. These observations support a limited conclusion about this supplied dataset and model.');
    await lp.waitForTimeout(1250); await lp.reload(); await lp.waitForFunction(() => document.querySelector('[aria-label="Findings and limitations"]')?.value.includes('I changed an input'));
    const overflow = await lp.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(overflow <= 2, `${kind}: no horizontal overflow (${overflow})`);
    await lp.getByRole('button', { name: 'Submit evidence for human marking', exact: true }).click(); await lp.getByRole('button', { name: 'Evidence saved; grading pending', exact: true }).waitFor();
    data = await api('learner', `/api/learning-activity-submissions?courseCode=E2E-LABS&activityId=working-${kind}`); const submission = data.data.submissions[0]; assert.equal(submission.status, 'submitted'); assert.equal(submission.mark, null); assert.equal(submission.passed, 0); result[kind] = submission.id;
    if (process.env.TEST_SCREENSHOT_DIR) { mkdirSync(process.env.TEST_SCREENSHOT_DIR, { recursive: true }); await lp.screenshot({ path: join(process.env.TEST_SCREENSHOT_DIR, `working-${kind}-mobile.png`), fullPage: true }); }
    passed(`${kind}: a working experiment changes results, survives refresh and submits complete evidence on mobile without awarding a client grade`);
  }
  await lp.goto(origin + '/learn/E2E-PYTHON/python-lesson');
  const python = lp.locator('.learning-lab'); await python.getByLabel('Python programme', { exact: true }).waitFor();
  const workspace = python.getByRole('region', { name: 'Programming workspace' });
  await workspace.getByRole('button', { name: 'Check terminal availability', exact: true }).click();
  await workspace.getByRole('status').filter({ hasText: 'continue with the browser exercise' }).waitFor();
  assert.equal(await workspace.getByRole('button', { name: 'Open terminal', exact: true }).count(), 0);
  const terminalPath = '/api/learning-labs/terminal?courseCode=E2E-PYTHON&activityId=working-python';
  assert.equal((await api('learner', terminalPath)).data.available, false);
  assert.equal((await api('outsider', terminalPath)).response.status, 403);
  assert.equal((await api('learner', terminalPath + '&preview=true')).response.status, 403);
  assert.equal((await api('learner', '/api/learning-labs/terminal', { action: 'start', courseCode: 'E2E-PYTHON', activityId: 'working-python' })).response.status, 400);
  assert.equal((await api('learner', '/api/learning-labs/terminal', { action: 'start', consent: true, courseCode: 'E2E-PYTHON', activityId: 'working-python' })).response.status, 503);
  passed('Hosted terminal controls require consent and eligible enrolment, and keep the browser lab available when the service is disabled');

  await python.getByRole('button', { name: 'Run code', exact: true }).click(); await python.getByLabel('Lab output', { exact: true }).filter({ hasText: '250' }).waitFor({ timeout: 65000 });
  assert.match(await python.getByLabel('Lab output', { exact: true }).innerText(), /Records examined:/);
  passed('Python executes inside the lesson using the bundled local interpreter without a Colab or AI account');
  await python.getByLabel('Python programme', { exact: true }).fill("import numpy as np\nimport pandas as pd\nframe = pd.DataFrame(data)\nresult = {'rows': len(frame), 'total': float(np.sum(frame['cost']))}\nprint(frame.to_string(index=False))");
  await python.getByRole('button', { name: 'Run code', exact: true }).click(); await python.getByLabel('Lab output', { exact: true }).filter({ hasText: 'Books' }).waitFor({ timeout: 65000 });
  assert.match(await python.getByLabel('Lab output', { exact: true }).innerText(), /Books/);
  if (process.env.TEST_SCREENSHOT_DIR) await lp.screenshot({ path: join(process.env.TEST_SCREENSHOT_DIR, 'working-python-mobile.png'), fullPage: true });
  passed('NumPy and pandas run real calculations against the lesson dataset with locally supplied package files');
  await python.getByLabel('Python programme', { exact: true }).fill('while True:\n    pass'); await python.getByRole('button', { name: 'Run code', exact: true }).click(); await python.getByRole('alert').filter({ hasText: '5 seconds' }).waitFor({ timeout: 65000 });
  await python.getByLabel('Python programme', { exact: true }).fill("print('Python recovered')\nresult = {'rows': len(data)}"); await python.getByRole('button', { name: 'Run code', exact: true }).click(); await python.getByLabel('Lab output', { exact: true }).filter({ hasText: 'Python recovered' }).waitFor({ timeout: 65000 });
  const downloading = lp.waitForEvent('download'); await python.getByRole('button', { name: 'Download Python notebook', exact: true }).click(); const download = await downloading; const notebook = JSON.parse(readFileSync(await download.path(), 'utf8')); assert.equal(notebook.nbformat, 4); assert.ok(notebook.cells[1].source.join('').includes('Python recovered'));
  passed('Timed-out Python work recovers and the learner can export an editable Jupyter notebook');
  await python.getByLabel('Findings and limitations', { exact: true }).fill('I ran Python and scientific libraries, checked the totals and confirmed that this dataset is fictional and small.');
  await lp.getByRole('button', { name: 'Submit evidence for human marking', exact: true }).click(); await lp.getByRole('button', { name: 'Evidence saved; grading pending', exact: true }).waitFor();
  data = await api('learner', '/api/learning-activity-submissions?courseCode=E2E-PYTHON&activityId=working-python'); assert.equal(data.data.submissions[0].mark, null); const pythonId = data.data.submissions[0].id; data = await api('owner', '/api/delivery/evidence?type=inline&id=' + pythonId); assert.equal(JSON.parse(data.data.record.response_text).language, 'python');
  const terminal = await learner.newPage();
  terminal.on('pageerror', e => errors.push(e.message));
  const termActions = [], sessionId = 'a77e17c4-c204-49c6-9b20-00ffe3ac0102';
  const files = [{ name: 'main.mjs', text: 'console.log(2 + 3);' }];
  const frames = { sessionId, expiresAt: Date.now() + 180000, ended: false, truncated: false, chunks: [{ index: 1, data: Buffer.from('Pilot practice terminal\r\n$ ').toString('base64') }] };
  await terminal.route('**/api/learning-labs/terminal**', async route => {
    const req = route.request();
    if (req.method() === 'GET') {
      await route.fulfill({ json: new URL(req.url()).searchParams.has('sessionId') ? { ...frames, chunks: [] } : { available: true, ai: true, files } }); return;
    }
    const request = req.postDataJSON(); termActions.push(request);
    if (request.action === 'start') { await route.fulfill({ json: { ...frames, files } }); return; }
    if (request.action === 'ask') { await route.fulfill({ json: { advice: 'Use a named total variable.', proposedCode: 'const total = 2 + 3; console.log(total);' } }); return; }
    if (request.action === 'save') { await route.fulfill({ json: { files: request.files } }); return; }
    await route.fulfill({ json: { ok: true } });
  });
  await terminal.goto(origin + '/learn/E2E-LABS/lab-data_science');
  const term = terminal.getByRole('region', { name: 'Programming workspace' });
  await term.getByRole('button', { name: 'Check terminal availability' }).click();
  assert.equal(await term.getByRole('button', { name: 'Open terminal' }).isEnabled(), false);
  await term.getByLabel(/Use the approved isolated service/).check();
  await term.getByRole('button', { name: 'Open terminal' }).click();
  const input = term.getByLabel('Linux terminal input');
  await input.waitFor({ state: 'attached' });
  await input.focus();
  await terminal.keyboard.type('node main.mjs');
  await terminal.keyboard.press('Enter');
  await terminal.waitForTimeout(250);
  assert.match(termActions.filter(req => req.action === 'input').map(req => req.data).join(''), /node main\.mjs\r/);
  await terminal.keyboard.press('Escape');
  await terminal.keyboard.press('Tab');
  assert.equal(await input.evaluate(e => document.activeElement === e), false);
  await term.getByText('Optional AI coding help', { exact: true }).click();
  await term.getByLabel(/Send this file and the lab task/).check();
  await term.getByRole('button', { name: 'Suggest a fix' }).click();
  await term.getByText('Use a named total variable.').waitFor();
  assert.equal(await term.getByLabel('Editing main.mjs').inputValue(), files[0].text);
  await term.getByRole('button', { name: 'Use suggestion in editor' }).click();
  assert.equal(termActions.filter(req => req.action === 'save').length, 0);
  await term.getByRole('button', { name: 'Save project files' }).click();
  await term.getByText('Project files saved and copied into the terminal.').waitFor();
  assert.equal(termActions.find(req => req.action === 'ask').consent, true);
  assert.equal(termActions.find(req => req.action === 'save').files[0].text, 'const total = 2 + 3; console.log(total);');
  await term.getByRole('button', { name: 'Close terminal' }).click();
  await term.getByRole('button', { name: 'Open terminal' }).waitFor();
  await terminal.close();
  passed('Terminal controls send manual commands and allow keyboard exit; simulated AI suggestions require review and a separate save');
  data = await api('learner', '/api/assessments', { courseCode: 'E2E-LABS', answers: { final: 'Evidence' } }); assert.equal(data.response.status, 409);
  data = await api('outsider', '/api/delivery/evidence', { type: 'inline', id: result.coding, mark: 100, feedback: 'Attempted unassigned marking' }, 'PATCH'); assert.equal(data.response.status, 403);
  data = await api('owner', '/api/delivery/evidence?type=inline&id=' + result.coding); assert.ok(JSON.parse(data.data.record.response_text).runs.length >= 2); assert.match(data.data.record.rubric, /test cases/);
  data = await api('owner', '/api/delivery/evidence', { type: 'inline', id: result.coding, mark: 85, feedback: 'The code and independent check demonstrate the task. Improve the explanation of edge cases.' }, 'PATCH'); assert.equal(data.response.status, 200); assert.equal(data.data.passed, true);
  data = await api('learner', '/api/assessments', { courseCode: 'E2E-LABS', answers: { final: 'Evidence' } }); assert.equal(data.response.status, 202);
  passed('Required lab evidence blocks the final assessment until an authorised facilitator records a passing result');
  data = await api('owner', '/api/delivery/evidence?courseCode=E2E-LABS&filter=all'); assert.equal(data.data.items.length, 5);
  assert.deepEqual(errors, []); passed('Lab evidence appears in the gradebook queue and all authoring and learner screens render without page errors');
  mkdirSync(out, { recursive: true }); writeFileSync(join(out, 'results.json'), JSON.stringify({ passed: checks.length, checks, node: process.version, environment: 'Local production standalone server and synthetic test data', liveServices: 'No AI, email, payment, Colab or external lab service contacted' }, null, 2) + '\n'); console.log(JSON.stringify({ passed: checks.length, checks }));
} catch (error) { console.error(logs.slice(-4000)); throw error; }
finally { await browser?.close(); server.kill('SIGTERM'); }
