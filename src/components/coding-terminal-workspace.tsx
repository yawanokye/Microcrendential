"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Terminal } from "@xterm/xterm";
import { isWorkspaceFileName, type WorkspaceFile, WORKSPACE_MAX_FILES } from "@/lib/coding-workspace-files";

type Frame = { index: number; data: string };
type TerminalStatus = { available: boolean; ai: boolean; files: WorkspaceFile[] };
type TerminalRead = { sessionId: string; expiresAt: number; ended: boolean; truncated: boolean; chunks: Frame[]; files?: WorkspaceFile[] };
type Snapshot = { files: WorkspaceFile[]; digest: string; output: string };
type AiResult = { advice: string; proposedCode: string; filename: string; original: string };
const endpoint = "/api/learning-labs/terminal";

export function CodingTerminalWorkspace({ courseCode, activityId, preview, onEvidence }: {
  courseCode: string; activityId: string; preview: boolean; onEvidence: (result: Snapshot) => void;
}) {
  const [status, setStatus] = useState<TerminalStatus | null>(null), [session, setSession] = useState("");
  const [files, setFiles] = useState<WorkspaceFile[]>([]), [selected, setSelected] = useState(""), [newName, setNewName] = useState("");
  const [dirty, setDirty] = useState(false), [working, setWorking] = useState(""), [message, setMessage] = useState(""), [problem, setProblem] = useState("");
  const [ended, setEnded] = useState(false), [expiry, setExpiry] = useState<number | null>(null), [suggestion, setSuggestion] = useState<AiResult | null>(null);
  const [share, setShare] = useState(false), [consent, setConsent] = useState(false);
  const mount = useRef<HTMLDivElement>(null), term = useRef<Terminal | null>(null), cursor = useRef(0), frames = useRef<Frame[]>([]);
  const query = useCallback((id?: string, after?: number) => {
    const params = new URLSearchParams({ courseCode, activityId, preview: String(preview) });
    if (id) params.set("sessionId", id);
    if (after !== undefined) params.set("after", String(after));
    return endpoint + "?" + params.toString();
  }, [courseCode, activityId, preview]);
  const api = useCallback(async <T,>(payload: Record<string, unknown>): Promise<T> => {
    const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...payload, courseCode, activityId, preview }) });
    const result = await response.json() as T & { error?: string };
    if (!response.ok) throw new Error(result.error || "The workspace could not complete that action.");
    return result;
  }, [courseCode, activityId, preview]);
  const paint = useCallback((chunks: Frame[]) => {
    for (const frame of chunks) {
      if (frame.index <= cursor.current) continue;
      cursor.current = frame.index;
      if (term.current) term.current.write(Uint8Array.from(atob(frame.data), char => char.charCodeAt(0)));
      else {
        frames.current.push(frame);
        if (frames.current.length > 150) frames.current.shift();
      }
    }
  }, []);
  const loadFiles = (next: WorkspaceFile[]) => {
    setFiles(next); setSelected(old => next.some(file => file.name === old) ? old : next[0]?.name || "");
    setDirty(false);
  };
  async function act(label: string, task: () => Promise<void>) {
    setWorking(label); setProblem(""); setMessage("");
    try { await task(); } catch (e) { setProblem(e instanceof Error ? e.message : "The workspace action failed."); }
    finally { setWorking(""); }
  }
  const check = () => void act("Checking workspace", async () => {
    const r = await fetch(query(), { cache: "no-store" });
    const state = await r.json() as TerminalStatus & { error?: string };
    if (!r.ok) throw new Error(preview ? "Save the course draft with the terminal enabled, then open Preview as student again." : state.error || "The terminal is unavailable.");
    setStatus(state); loadFiles(state.files);
  });
  const start = () => void act("Starting isolated terminal", async () => {
    const result = await api<TerminalRead>({ action: "start", consent });
    setSession(result.sessionId); cursor.current = 0; frames.current = []; paint(result.chunks);
    if (result.files) loadFiles(result.files);
    setEnded(result.ended); setExpiry(result.expiresAt);
  });

  useEffect(() => {
    if (!session || !mount.current) return;
    let stop = false, timer: ReturnType<typeof setTimeout> | undefined;
    let instance: Terminal | undefined, pending = "", sending = false, observer: ResizeObserver | undefined;
    const send = async () => {
      timer = undefined;
      if (stop || sending || !pending) return;
      sending = true;
      const data = pending.slice(0, 1000); pending = pending.slice(data.length);
      try { await api({ action: "input", sessionId: session, data }); }
      catch (error) { if (!stop) setProblem(error instanceof Error ? error.message : "Terminal input could not be sent."); }
      finally { sending = false; if (!stop && pending) timer = setTimeout(() => void send(), 65); }
    };
    void import("@xterm/xterm").then(({ Terminal: Xterm }) => {
      if (stop || !mount.current) return;
      instance = new Xterm({
        cols: 80, rows: 18, fontSize: 14, scrollback: 350,
        cursorBlink: false, screenReaderMode: true, allowProposedApi: false,
        convertEol: false, linkHandler: { activate: () => undefined },
        theme: { background: "#102532", foreground: "#ecf4f3", cursor: "#81e2cc" },
      });
      term.current = instance;
      instance.open(mount.current);
      instance.textarea?.setAttribute("aria-label", "Linux terminal input");
      let leaveOnTab = false;
      instance.attachCustomKeyEventHandler(event => {
        if (event.type !== "keydown") return true;
        const leave = leaveOnTab && event.key === "Tab";
        leaveOnTab = event.key === "Escape";
        return !leave;
      });
      for (const frame of frames.current) instance.write(Uint8Array.from(atob(frame.data), char => char.charCodeAt(0)));
      frames.current = [];
      instance.onData(data => { if (pending.length + data.length <= 8192) pending += data; if (!sending && !timer) timer = setTimeout(() => void send(), 65); });
      observer = new ResizeObserver(entries => {
        const cols = Math.max(30, Math.min(140, Math.floor((entries[0].contentRect.width - 16) / 8.6)));
        if (!instance || instance.cols === cols) return;
        instance.resize(cols, 18);
        void api({ action: "resize", sessionId: session, cols, rows: 18 }).catch(() => undefined);
      });
      observer.observe(mount.current);
    }).catch(() => { if (!stop) setProblem("Could not load the terminal display. Close this session and try again."); });
    return () => { stop = true; clearTimeout(timer); observer?.disconnect(); instance?.dispose(); if (term.current === instance) term.current = null; };
  }, [session, api]);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    const poll = async () => {
      let delay = 1200;
      try {
        const response = await fetch(query(session, cursor.current), { cache: "no-store", signal: controller.signal });
        if (controller.signal.aborted) return;
        if ([401, 403, 404, 410].includes(response.status)) {
          setSession(""); setExpiry(null);
          setMessage("The session ended. Open a new terminal to restore the last saved files.");
          return;
        }
        if (!response.ok) throw new Error();
        const state = await response.json() as TerminalRead;
        if (controller.signal.aborted) return;
        if (state.truncated) term.current?.writeln("\r\nEarlier terminal output has been shortened.");
        paint(state.chunks); setEnded(state.ended); failures = 0;
        if (!state.chunks.length || document.visibilityState === "hidden") delay = 2300;
      } catch { if (++failures > 2 && !controller.signal.aborted) setMessage("Reconnecting. Your last saved files are retained."); delay = 3000; }
      if (!controller.signal.aborted) timer = setTimeout(() => void poll(), delay);
    };
    timer = setTimeout(() => void poll(), 300);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [session, paint, query]);

  const file = files.find(item => item.name === selected);
  const edit = (text: string) => { setFiles(items => items.map(item => item.name === selected ? { ...item, text } : item)); setDirty(true); };
  const save = () => void act("Saving project files", async () => {
    const data = await api<{ files: WorkspaceFile[] }>({ action: "save", sessionId: session, files });
    loadFiles(data.files); setMessage("Project files saved and copied into the terminal.");
  });
  const capture = () => void act("Saving terminal evidence", async () => {
    const result = await api<Snapshot>({ action: "capture", sessionId: session });
    loadFiles(result.files); if (!preview) onEvidence(result);
    setMessage(preview ? "Test project captured. No learner evidence was recorded." : "Terminal evidence added. Enter your findings and submit it for facilitator review.");
  });
  const ask = (task: "explain" | "suggest" | "tests") => void act("Preparing coding help", async () => {
    if (!file) return;
    const result = await api<{ advice: string; proposedCode: string }>({ action: "ask", task, filename: file.name, code: file.text, consent: share });
    setSuggestion({ ...result, filename: file.name, original: file.text });
  });
  return <section className="coding-terminal-workspace" aria-label="Programming workspace">
    <header><h4>{preview ? "Preview the Linux terminal" : "Programming workspace"}</h4><p>Use a private terminal with Python and JavaScript. Internet access is blocked. Save project files before closing the terminal.</p></header>
    {!status && <button type="button" disabled={Boolean(working)} onClick={check}>Check terminal availability</button>}
    {status && !status.available && <p role="status">The isolated terminal is not configured for this lab. You can continue with the browser exercise below.</p>}
    {status?.available && !session && <><label className="terminal-check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> Use the approved isolated service for this lab. I will use only course material and my code, without personal information or credentials.</label><button type="button" disabled={!consent || Boolean(working)} onClick={start}>Open terminal</button></>}
    {session && <>
      <div className="terminal-session-actions"><b>{ended ? "Shell ended" : "Terminal connected"}</b>{expiry && <small>Ends by {new Date(expiry).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}. Idle limit: 5 minutes.</small>}
        <button type="button" disabled={ended || Boolean(working)} onClick={() => void act("Stopping command", async () => { await api({ action: "input", sessionId: session, data: "\u0003" }); })}>Interrupt (Ctrl+C)</button>
        <button type="button" disabled={Boolean(working)} onClick={() => void act("Closing terminal", async () => {
          if (dirty && !window.confirm("Your editor has unsaved changes. Close the terminal and return to the last saved project?")) return;
          await api({ action: "close", sessionId: session }); setSession(""); setExpiry(null); setSuggestion(null);
        })}>Close terminal</button>
      </div>
      <div className="terminal-screen" ref={mount} aria-label="Interactive Linux terminal" />
      <p className="terminal-tip">Use the prompt to run your saved files. For example, type <code>python3 main.py</code> or <code>node main.mjs</code>. Press Escape then Tab to move to the next control.</p>
      <div className="terminal-file-toolbar"><label>Project file<select value={selected} onChange={e => { setSelected(e.target.value); setSuggestion(null); }}>{files.map(item => <option key={item.name}>{item.name}</option>)}</select></label>
        <label>New file name<input maxLength={60} placeholder="analysis.py" value={newName} onChange={e => setNewName(e.target.value)} /></label>
        <button type="button" disabled={Boolean(working) || files.length >= WORKSPACE_MAX_FILES || !isWorkspaceFileName(newName) || files.some(f => f.name.toLowerCase() === newName.toLowerCase())} onClick={() => { setFiles([...files, { name: newName, text: "" }]); setSelected(newName); setNewName(""); setDirty(true); setSuggestion(null); }}>Add file</button></div>
      {file && <label>Editing {file.name}<textarea rows={9} maxLength={20_000} spellCheck={false} value={file.text} onChange={e => edit(e.target.value)} /></label>}
      <div className="terminal-session-actions"><button type="button" disabled={Boolean(working) || !dirty} onClick={save}>Save project files</button><button type="button" disabled={Boolean(working) || dirty} onClick={capture}>{preview ? "Capture test output" : "Save terminal files and evidence"}</button>{dirty && <small>Save your edits before capturing output.</small>}</div>
      {status?.ai && file && /\.(py|js|mjs|cjs)$/.test(file.name) && <details className="terminal-ai"><summary>Optional AI coding help</summary>
        <label className="terminal-check"><input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} /> Send this file and the lab task to the configured AI service for a suggestion.</label>
        <div className="terminal-session-actions">{([["explain", "Explain code"], ["suggest", "Suggest a fix"], ["tests", "Propose tests"]] as const).map(([key, label]) => <button key={key} type="button" disabled={Boolean(working) || !share || !file.text.trim()} onClick={() => ask(key)}>{label}</button>)}</div>
        {suggestion && suggestion.filename === file.name && <div><p>{suggestion.advice}</p>{suggestion.proposedCode && <><pre>{suggestion.proposedCode}</pre><button type="button" disabled={suggestion.original !== file.text} onClick={() => { edit(suggestion.proposedCode); setSuggestion(null); }}>Use suggestion in editor</button></>}<button type="button" onClick={() => setSuggestion(null)}>Dismiss</button></div>}
      </details>}
    </>}
    {(working || message) && <p role="status">{working || message}</p>}
    {problem && <p role="alert" className="lab-error">{problem}</p>}
  </section>;
}
