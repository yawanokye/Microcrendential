const events = new Set([
  "delivery.maintenance_failed",
  "delivery.maintenance_unavailable",
  "maintenance.backup_start_failed",
  "maintenance.backup_failed",
  "maintenance.retention_failed",
]);

/** Endpoint set by the service operator. Only fixed operational labels leave the service. */
export function pilotAlertSender({ endpoint, request = fetch, now = Date.now, log = console.error } = {}) {
  let url;
  try {
    const candidate = new URL(endpoint?.trim());
    if (candidate.protocol === "https:" && !candidate.username && !candidate.password) url = candidate;
  } catch { /* Monitoring is optional in acceptance. */ }
  const last = new Map();
  return async function send(event) {
    if (!url || !events.has(event)) return false;
    const at = now();
    if (last.has(event) && at - last.get(event) < 15 * 60 * 1000) return false;
    last.set(event, at);
    try {
      const response = await request(url, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(6000),
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ application: "ucc-growth-plus", event, occurredAt: new Date(at).toISOString() }),
      });
      if (response.ok) return true;
    } catch { /* Do not log a URL that may contain the provider token. */ }
    log(JSON.stringify({ event: "monitoring.alert_failed", originalEvent: event }));
    return false;
  };
}
