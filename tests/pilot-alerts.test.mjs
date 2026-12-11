import test from "node:test";
import assert from "node:assert/strict";
import { pilotAlertSender } from "../scripts/pilot-alerts.mjs";

test("configured operations alerts send fixed, minimal data without following redirects or paging repeatedly", async () => {
  let time = 125_000;
  const received = [];
  const send = pilotAlertSender({ endpoint: "https://monitor.example.test/event?token=fake", now: () => time, request: async (url, options) => {
    received.push({ url, options }); return new Response(null, { status: 204 });
  } });
  assert.equal(await send("maintenance.backup_failed"), true);
  assert.equal(await send("maintenance.backup_failed"), false);
  assert.equal(await send("unrecognised.event"), false);
  assert.equal(received[0].options.redirect, "error");
  assert.deepEqual(JSON.parse(received[0].options.body), { application: "ucc-growth-plus", event: "maintenance.backup_failed", occurredAt: new Date(time).toISOString() });
  time += 16 * 60_000;
  assert.equal(await send("maintenance.backup_failed"), true);
  assert.equal(received.length, 2);
});
