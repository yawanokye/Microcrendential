"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { friendlyAgentError, summarizeCourseForAgent, type AgentMessage, type AgentReply } from "@/lib/course-ai-agent";

type AgentJob = {
  id: string; status: string; createdAt: string; error?: string; mode: string;
  agentMessages?: AgentMessage[];
  agentSourceName?: string;
  proposal?: { mode: "agent"; provider: string; model: string; reply: AgentReply };
};

export function AiCourseAgent({ currentDraft, provider, available, onUseBrief, onReplyReady, onFindResources, resumeRequest, onResumed }: {
  currentDraft: Record<string, unknown>; provider: string; available?: boolean;
  onUseBrief: (reply: AgentReply, mode: "idea" | "improve", source?: {jobId:string;name:string}) => void;
  onReplyReady: (id: string) => void;
  onFindResources: () => void;
  resumeRequest?: { token: number; id: string; applyBrief: boolean; mode: "idea" | "improve" } | null;
  onResumed?: () => void;
}) {
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [input, setInput] = useState("");
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [sourceJobId, setSourceJobId] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [reply, setReply] = useState<AgentReply | null>(null);
  const [jobs, setJobs] = useState<AgentJob[]>([]);
  const [pendingId, setPendingId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [jobsLoaded, setJobsLoaded] = useState(false);
  const replyCallback = useRef(onReplyReady), lastResume = useRef<number | null>(null), mounted = useRef(false), fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => { replyCallback.current = onReplyReady; }, [onReplyReady]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const loadJobs = useCallback(async () => {
    try {
      const response = await fetch("/api/course-ai/jobs?view=agent");
      if (!response.ok) return;
      const data = await response.json() as { jobs?: AgentJob[] };
      if (!mounted.current) return;
      const agentJobs = (data.jobs || []).filter(job => job.mode === "agent");
      setJobs(agentJobs); setJobsLoaded(true);
      if (!pendingId) return;
      const job = agentJobs.find(item => item.id === pendingId);
      if (job?.status === "completed" && job.proposal?.reply) {
        setMessages([...(job.agentMessages || []), { role: "assistant", content: job.proposal.reply.reply }]);
        setReply(job.proposal.reply);
        setSourceJobId(job.agentSourceName ? job.id : ""); setSourceName(job.agentSourceName || ""); setDocumentFile(null); if (fileInput.current) fileInput.current.value = "";
        replyCallback.current(job.id);
        setPendingId("");
      } else if (job?.status === "failed") {
        setMessages(job.agentMessages || []);
        setError(friendlyAgentError(job.error));
        setPendingId("");
      }
    } catch { if (mounted.current) setJobsLoaded(true); /* A saved request can be reopened after the connection returns. */ }
  }, [pendingId]);

  useEffect(() => {
    void loadJobs();
    if (!pendingId) return;
    const timer = window.setInterval(() => void loadJobs(), 3000);
    return () => window.clearInterval(timer);
  }, [loadJobs, pendingId]);

  const busy = submitting || Boolean(pendingId);
  const send = async () => {
    const content = input.trim() || (documentFile ? "Please use this document to help me design a course." : "");
    if (!content || busy) return;
    const next: AgentMessage[] = [...messages, { role: "user" as const, content }].slice(-12);
    setMessages(next); setInput(""); setReply(null); setError(""); setSubmitting(true);
    try {
      const payload = JSON.stringify({ provider, messages: next, summary: summarizeCourseForAgent(currentDraft) });
      let response: Response;
      if (documentFile || sourceJobId) {
        const form = new FormData(); form.append("payload",payload);
        if (documentFile) form.append("file",documentFile); else form.append("sourceJobId",sourceJobId);
        response = await fetch("/api/course-ai/agent", {method:"POST",body:form});
      } else response = await fetch("/api/course-ai/agent", {method:"POST",headers:{"content-type":"application/json"},body:payload});
      const data = await response.json() as { job?: { id: string }; error?: string };
      if (!response.ok || !data.job) throw new Error(data.error || "The request could not be saved.");
      setPendingId(data.job.id);
    } catch (e) {
      setInput(content);
      setMessages(messages);
      setError(friendlyAgentError(e instanceof Error ? e.message : "The request could not be saved."));
    } finally { setSubmitting(false); }
  };

  const openJob = (job: AgentJob, report = true) => {
    setError(""); setReply(null);
    setMessages(job.agentMessages || []);
    setSourceJobId(job.agentSourceName ? job.id : ""); setSourceName(job.agentSourceName || ""); setDocumentFile(null); if (fileInput.current) fileInput.current.value = "";
    if (job.status === "completed" && job.proposal?.reply) {
      setMessages([...(job.agentMessages || []), { role: "assistant", content: job.proposal.reply.reply }]);
      setReply(job.proposal.reply);
      if (report) replyCallback.current(job.id);
    } else if (job.status === "queued" || job.status === "running") setPendingId(job.id);
    else if (job.status === "failed") setError(friendlyAgentError(job.error));
  };

  useEffect(() => {
    if (!resumeRequest || lastResume.current === resumeRequest.token || !jobsLoaded) return;
    lastResume.current = resumeRequest.token;
    const job=jobs.find(item=>item.id===resumeRequest.id);
    if (!job) setError("This saved conversation could not be found. Open another saved agent request or start a new conversation.");
    else {
      openJob(job,!resumeRequest.applyBrief);
      if (resumeRequest.applyBrief && job.status === "completed" && job.proposal?.reply) onUseBrief(job.proposal.reply,resumeRequest.mode,job.agentSourceName ? {jobId:job.id,name:job.agentSourceName} : undefined);
      requestAnimationFrame(() => document.getElementById(resumeRequest.applyBrief ? "ai-course-brief" : "ai-agent-brief")?.scrollIntoView({behavior:"smooth",block:"start"}));
    }
    onResumed?.();
  }, [resumeRequest,jobs,jobsLoaded,onUseBrief,onResumed]);

  const retry = async (id: string) => {
    setSubmitting(true); setError("");
    try {
      const response = await fetch("/api/course-ai/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
      const data = await response.json() as { job?: { id: string }; error?: string };
      if (!response.ok || !data.job) throw new Error(data.error || "The request could not be retried.");
      setPendingId(data.job.id);
    } catch (e) { setError(friendlyAgentError(e instanceof Error ? e.message : "The request could not be retried.")); }
    finally { setSubmitting(false); }
  };

  return <section className="course-agent" aria-labelledby="course-agent-title">
    <header><span className="course-agent-icon"><Sparkles aria-hidden="true" /></span><div><p className="eyebrow">OPTIONAL DESIGN ASSISTANT</p><h3 id="course-agent-title">AI Course Design Agent</h3><p>Tell the agent what you want to teach. It can ask questions, suggest a structure and prepare a brief for your review. To start a separate course, choose New course above first.</p></div></header>
    <p className="course-agent-notice">Your messages, any attached document and a summary of the open course are sent to the configured AI service. The summary includes the course title, description, audience, outcomes, section names and content counts. Avoid including learner personal information. Requests are saved to your facilitator account.</p>
    <div className="studio-inline-actions"><button type="button" disabled={!Array.isArray(currentDraft.materials)||currentDraft.materials.length===0} onClick={onFindResources}>Find videos and open readings for a lesson</button></div>
    {available === false && <p className="course-agent-notice" role="status">An AI provider needs to be configured before the agent can respond. Manual course design is still available.</p>}
    <div className="course-agent-conversation" aria-live="polite" aria-relevant="additions text">
      {messages.length === 0 && <div className="course-agent-message assistant"><b>Course Design Agent</b><p>What course would you like to create or improve? Include the learners, purpose and any requirements you already know.</p></div>}
      {messages.map((message, index) => <div className={`course-agent-message ${message.role}`} key={`${index}-${message.role}`}><b>{message.role === "user" ? "You" : "Course Design Agent"}</b><p>{message.content}</p></div>)}
      {busy && <p role="status">The agent is preparing a saved response…</p>}
    </div>
    {error && <p className="course-agent-error" role="alert">{error}</p>}
    <form onSubmit={event => { event.preventDefault(); void send(); }}>
      <label htmlFor="course-agent-message">Your message</label>
      <textarea id="course-agent-message" maxLength={3000} value={input} onChange={event => setInput(event.target.value)} placeholder="For example: Help me plan a six-week CPD course for procurement officers in Ghana." />
      <label>Attach a module, notes or slides<input ref={fileInput} type="file" accept=".pdf,.ppt,.pptx,.docx,.txt,.md,.html,.htm,.rtf" disabled={busy} onChange={event => { setDocumentFile(event.target.files?.[0] || null); setReply(null); }} /></label>
      <small>{documentFile ? `Selected: ${documentFile.name}` : sourceName ? `Using saved document: ${sourceName}` : "Optional. PDF, PowerPoint, Word or text, up to 25 MB. The agent reads extracted text and can use the document to develop the course."}</small>
      <div className="studio-inline-actions"><button type="submit" disabled={busy || (!input.trim() && !documentFile) || available === false}>{busy ? "Waiting for the agent…" : "Ask the agent"}</button><button type="button" disabled={busy} onClick={() => { setMessages([]); setReply(null); setInput(""); setError(""); setDocumentFile(null); setSourceJobId(""); setSourceName(""); if (fileInput.current) fileInput.current.value = ""; }}>Start a new conversation</button></div>
    </form>
    {reply && <div className="course-agent-brief" id="ai-agent-brief">
      <h4>Suggested course brief</h4>
      <dl><div><dt>Course</dt><dd>{reply.title || "To be decided"}</dd></div><div><dt>Audience</dt><dd>{reply.audience || "To be decided"}</dd></div><div><dt>Learning goals</dt><dd>{reply.goals || "To be decided"}</dd></div><div><dt>Level and duration</dt><dd>{reply.level || "To be decided"}{reply.durationHours ? ` · ${reply.durationHours} hours` : ""}</dd></div><div><dt>Delivery and award</dt><dd>{reply.deliveryMode || "To be decided"}{reply.awardType ? ` · ${reply.awardType}` : ""}</dd></div></dl>
      {reply.recommendations.length > 0 && <><h4>Recommendations to review</h4><ul>{reply.recommendations.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
      <p>Check and edit the brief below. Nothing is added to the course until you review and apply a separate proposal.</p>
      <div className="studio-inline-actions"><button type="button" onClick={() => onUseBrief(reply, "idea",sourceJobId && sourceName ? {jobId:sourceJobId,name:sourceName} : undefined)}>Use brief to plan an outline</button><button type="button" onClick={() => onUseBrief(reply, "improve")}>Use suggestions to improve this draft</button></div>
      {reply.awardType === "Programme course" && <p>Programme structure, credits and awards remain subject to academic approval in programme governance.</p>}
    </div>}
    {jobs.length > 0 && <details className="course-agent-saved"><summary>Saved agent requests</summary>{jobs.slice(0, 8).map(job => <div className="course-agent-saved-row" key={job.id}><span>{new Date(`${job.createdAt.replace(" ", "T")}Z`).toLocaleString()} · {job.status}</span><button type="button" disabled={busy} onClick={() => openJob(job)}>Open</button>{job.status === "failed" && <button type="button" disabled={busy} onClick={() => void retry(job.id)}>Retry</button>}</div>)}</details>}
  </section>;
}
