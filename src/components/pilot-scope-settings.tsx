"use client";

import { useEffect, useState } from "react";

type Selection = { kind: "course" | "programme"; code: string; version: number };
type Scope = { candidates: (Selection & { title: string; reference: string })[]; selected: Selection[]; stale: Selection[]; ready: boolean };
const key = (item: Selection) => JSON.stringify([item.kind, item.code, item.version]);

export function PilotScopeSettings({ onSaved }: { onSaved: () => void }) {
  const [scope, setScope] = useState<Scope | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function update(value: Scope) {
    setScope(value);
    setSelected(value.selected.map(key).filter(item => value.candidates.some(candidate => key(candidate) === item)));
  }

  async function load() {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/pilot-scope", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load approved offerings.");
      update(await response.json());
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);
  async function save() {
    if (!scope) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const choices = scope.candidates.filter(item => selected.includes(key(item))).map(({ kind, code, version }) => ({ kind, code, version }));
      const response = await fetch("/api/admin/pilot-scope", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ selected: choices }) });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || "Could not save the pilot offerings.");
      update(value);
      setMessage(value.ready ? "Approved pilot offerings saved." : "Pilot offering list cleared.");
      onSaved();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <details>
    <summary>Select approved offerings for the pilot {scope?.ready ? "· Saved" : "· Action required"}</summary>
    <p>Choose the current course or programme versions approved for the pilot. This records the pilot scope. Use catalogue audience settings to manage who can see and enrol in each offering.</p>
    {scope?.stale.length ? <p role="alert">Approval or version changed for {scope.stale.map(item => item.code).join(", ")}. Confirm the current versions and save again.</p> : null}
    {scope?.candidates.length ? <fieldset><legend>Pilot offerings ({selected.length} of 12)</legend>{scope.candidates.map(item => <label key={key(item)}><input type="checkbox" checked={selected.includes(key(item))} disabled={busy || selected.length >= 12 && !selected.includes(key(item))} onChange={event => {
      const option = key(item);
      setSelected(current => event.target.checked ? [...current, option] : current.filter(value => value !== option));
    }} /> {item.title} · {item.code}, version {item.version} · approval {item.reference}</label>)}</fieldset> : scope ? <p>No current courses or programmes have a recorded academic approval reference. Complete academic approval first.</p> : <p>{busy ? "Checking approved offerings…" : "Check approved offerings to continue."}</p>}
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <button type="button" className="secondary" disabled={busy} onClick={() => void load()}>Refresh offerings</button>{" "}
    <button type="button" disabled={busy || !scope || (!selected.length && !scope.selected.length)} onClick={() => void save()}>Save pilot offerings</button>
  </details>;
}
