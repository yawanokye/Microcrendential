"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import type { AssessmentQuestionRecord } from "@/lib/assessment-policy";
import { publicCourseAiError } from "@/lib/course-ai-display";

type Job = { status: string; error?: string; proposal?: { draft: { assessmentConfig: { questions: AssessmentQuestionRecord[] } } } };
type Outcome = { id: string; statement: string };

export function StudioEssayRubric({ courseCode, title, prompt, points, outcomes, lesson, onApply, activity = false }: {
  courseCode: string; title: string; prompt: string; points: number; outcomes: Outcome[]; lesson?: string;
  onApply: (rubric: string, modelAnswer: string) => void;
  activity?: boolean;
}) {
  const [id, setId] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [proposal, setProposal] = useState<AssessmentQuestionRecord>();
  const [requestPrompt, setRequestPrompt] = useState("");
  const [requestPoints, setRequestPoints] = useState(0);
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const res = await fetch(`/api/course-ai/jobs?id=${encodeURIComponent(id)}`, { signal: controller.signal, cache: "no-store" });
        const data = await res.json() as { jobs?: Job[] };
        if (controller.signal.aborted) return;
        if (!res.ok) throw new Error("The rubric request could not be checked.");
        const job = data.jobs?.[0];
        if (job?.status === "failed") throw new Error(job.error);
        if (job?.status === "completed") {
          const draft = job.proposal?.draft.assessmentConfig.questions[0];
          if (!draft?.scheme) throw new Error("The AI did not return a readable rubric.");
          setProposal(draft); setId(""); setWorking(false);
        } else timer = setTimeout(() => void poll(), 2200);
      } catch (reason) {
        if (!controller.signal.aborted) { setError(publicCourseAiError(reason instanceof Error ? reason.message : null)); setId(""); setWorking(false); }
      }
    }
    void poll();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [id]);
  async function create() {
    setWorking(true); setError(""); setProposal(undefined);
    try {
      const res = await fetch("/api/course-ai/assessment", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ courseCode, title, count: 1, format: "Essay", outcomes, lessonContext: lesson, rubricFor: { prompt: prompt.trim(), points } }) });
      const result = await res.json() as { job?: { id: string }; error?: string };
      if (!res.ok || !result.job) throw new Error(result.error || "Rubric drafting could not start.");
      setRequestPrompt(prompt.trim()); setRequestPoints(points); setId(result.job.id);
    } catch (reason) {
      setWorking(false); setError(publicCourseAiError(reason instanceof Error ? reason.message : null));
    }
  }
  const ready = courseCode.trim() && title.trim() && prompt.trim().length >= 10 && Number.isInteger(points) && points >= 1 && points <= 100 && outcomes.length > 0;
  const current = requestPrompt === prompt.trim() && requestPoints === points;
  return <section className="studio-essay-rubric">
    <button type="button" className="secondary-action" disabled={!ready || working} onClick={() => void create()}>
      <Sparkles /> {working ? "Drafting rubric…" : activity ? "Draft activity rubric with AI" : "Draft essay rubric with AI"}
    </button>
    {!ready && <p>Enter the {activity ? "activity instructions" : "essay prompt"}, set 1 to 100 marks, and link a learning outcome to draft a rubric.</p>}
    {error && <p role="alert">{error}</p>}
    {proposal && <div role="region" aria-label={activity ? "Proposed activity rubric" : "Proposed essay rubric"}>
      <p>Review the criteria and confirm that their marks total {requestPoints} before using this rubric.</p>
      <p className="assessment-rubric-preview">{proposal.scheme}</p>
      {proposal.correctAnswer && <p><b>Expected evidence:</b> {proposal.correctAnswer}</p>}
      <button type="button" className="secondary-action" disabled={!current} onClick={() => { onApply(proposal.scheme!, proposal.correctAnswer || ""); setProposal(undefined); }}>{activity ? "Use this activity rubric" : "Apply rubric for question review"}</button>
      {!current && <p>The prompt or marks changed. Draft a rubric for the updated task.</p>}
    </div>}
  </section>;
}
