"use client";

import { useRef, useState } from "react";
import { CirclePlay } from "lucide-react";
import type { AssessmentQuestionRecord } from "@/lib/assessment-policy";
import { assessmentClipEmbed, assessmentVideo } from "@/lib/assessment-video";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export function VideoQuestionGate({ question, onReady }: { question: AssessmentQuestionRecord; onReady: () => void }) {
  const video = assessmentVideo(question.videoUrl);
  const [started, setStarted] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState(false);
  const unlocked = useRef(false);
  const start = Math.max(0, Number(question.videoStart) || 0);
  const end = question.videoMode !== "whole" && Number(question.videoEnd) > start ? Number(question.videoEnd) : undefined;
  const unlock = () => { if (unlocked.current) return; unlocked.current = true; setCompleted(true); onReady(); };
  let otherUrl = "";
  if (!video && question.videoUrl) {
    try { const parsed = new URL(question.videoUrl); if (parsed.protocol === "https:" && !parsed.username && !parsed.password) otherUrl = parsed.href; } catch { /* No usable public link. */ }
  }
  return <section className="video-question-gate" aria-label="Assessment video checkpoint">
    {video?.kind === "file" ? <video controls playsInline preload="none" src={video.url} aria-label="Video for this assessment question"
      onLoadedMetadata={event => { const player = event.currentTarget; if (start > 0 && start < player.duration) player.currentTime = start; }}
      onPlay={event => { const player = event.currentTarget; if (player.currentTime < start || end !== undefined && player.currentTime >= end) player.currentTime = start; }}
      onTimeUpdate={event => { if (end !== undefined && event.currentTarget.currentTime >= end) { event.currentTarget.pause(); unlock(); } }}
      onEnded={unlock} onError={() => setError(true)} />
      : video?.kind === "youtube" && started ? <iframe src={assessmentClipEmbed(video.url, start, end)} title="Video for this assessment question"
        allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" /> : null}
    <div>
      <b>{end === undefined ? "Watch the assessment video" : `Watch the clip from ${clock(start)} to ${clock(end)}`}</b>
      {video?.kind === "file" && <span>{error ? "The video could not play. Use the transcript or try opening the file directly." : completed ? "Question is open." : end === undefined ? "The question opens when the video ends." : "The video pauses and opens the question at the checkpoint."}</span>}
      {video?.kind === "file" && error && <a href={video.url} target="_blank" rel="noopener noreferrer" onClick={() => setStarted(true)}>Open video file</a>}
      {video?.kind === "youtube" && !started && <button type="button" onClick={() => setStarted(true)}><CirclePlay /> Open video clip</button>}
      {video?.kind === "youtube" && started && !completed && <span>When the clip stops, continue to the question.</span>}
      {otherUrl && <a href={otherUrl} target="_blank" rel="noopener noreferrer" onClick={() => setStarted(true)}>Open video in a new tab</a>}
      {started && !completed && (video?.kind !== "file" || error) && <button type="button" onClick={unlock}>Show question after viewing</button>}
      {question.videoTranscript && <details className="assessment-clip-transcript">
        <summary>Read the reviewed clip transcript</summary><p>{question.videoTranscript}</p>
        {!completed && <button type="button" onClick={unlock}>Answer using the transcript</button>}
      </details>}
      {completed && <p role="status">The question is ready to answer.</p>}
    </div>
  </section>;
}
