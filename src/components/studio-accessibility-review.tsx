"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { materialAccessibilityIssues, type AccessibilityIssue } from "@/lib/course-accessibility";
import type { CourseMaterialRecord } from "@/lib/course-design";

type ReviewItem = { index: number; material: CourseMaterialRecord; sectionTitle: string; position: number; total: number; issues: AccessibilityIssue[] };

export function AccessibilityReviewList({ items, onReview }: { items: ReviewItem[]; onReview: (item: ReviewItem) => void }) {
  return <div className="accessibility-review-list">
    <p><strong>{items.length} learning {items.length === 1 ? "block needs" : "blocks need"} attention.</strong> Blocks with the same title must each be reviewed.</p>
    <p>After making changes, select <strong>Save draft</strong>. A recovery copy is separate from the saved course.</p>
    <ul>{items.map(item => <li key={item.index}>
      <div><b>{item.material.title || "Untitled learning block"}</b><small>{item.sectionTitle} · Block {item.position} of {item.total} · {item.material.kind}</small>
        <ul>{item.issues.map(issue => <li key={issue.code}>{issue.message}</li>)}</ul>
      </div>
      <button type="button" onClick={() => onReview(item)} aria-label={`Review accessibility for ${item.material.title}, ${item.sectionTitle}, block ${item.position}`}>Review this block</button>
    </li>)}</ul>
  </div>;
}

export function AccessibilityReviewDialog({ item, onClose, onSave }: {
  item: ReviewItem;
  onClose: () => void;
  onSave: (change: { accessibilityChecked: boolean; transcript?: string; transcriptPublished?: boolean }) => void;
}) {
  const [checked,setChecked]=useState(Boolean(item.material.accessibilityChecked));
  const [transcript,setTranscript]=useState(item.material.transcript || "");
  const [published,setPublished]=useState(Boolean(item.material.transcriptPublished));
  const video=item.material.kind === "Watch";
  const remaining=materialAccessibilityIssues({...item.material,accessibilityChecked:checked,...(video?{transcript,transcriptPublished:published}:{})});
  return <Dialog open onOpenChange={open => {if(!open) onClose();}}><DialogContent className="accessibility-review-dialog">
    <DialogHeader><DialogTitle>Review accessibility</DialogTitle><DialogDescription>{item.material.title} · {item.sectionTitle} · Block {item.position} of {item.total}</DialogDescription></DialogHeader>
    <div className="accessibility-review-body">
      <p>Use the section’s Preview button or Preview as student to check the learning block. Review readable text, keyboard access, image descriptions and any captions before confirming.</p>
      {video && <><label>Reviewed transcript<textarea value={transcript} onChange={event=>{setTranscript(event.target.value);setPublished(false);}} placeholder="Paste or type the reviewed words spoken in the recording." /></label>
        <label><input type="checkbox" checked={published} disabled={!transcript.trim()} onChange={event=>setPublished(event.target.checked)} /> Publish reviewed transcript</label>
        <p>If you change the transcript, review it and select the publish checkbox again.</p></>}
      <label><input type="checkbox" checked={checked} onChange={event=>setChecked(event.target.checked)} /> I reviewed keyboard access, readable content and any captions or transcript</label>
      <div className="accessibility-review-remaining" role="status">{remaining.length ? <><strong>Still needed for this block</strong><ul>{remaining.map(issue=><li key={issue.code}>{issue.message}</li>)}</ul></> : "This block has the required review information."}</div>
      <p>Saving updates the open course editor. Select <strong>Save draft</strong> to keep the changes.</p>
    </div>
    <footer><button type="button" onClick={onClose}>Cancel</button><button type="button" className="dialog-primary" onClick={()=>onSave({accessibilityChecked:checked,...(video?{transcript,transcriptPublished:published}: {})})}>Save accessibility review</button></footer>
  </DialogContent></Dialog>;
}
