"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CourseMaterialRecord, LearningOutcome } from "@/lib/course-design";
import { interactiveLabels, interactiveIssues, learnerInteractive, gradeInteractive, type InteractiveActivity, type InteractiveKind, type InteractiveItem } from "@/lib/interactive-activities";
import { ACTIVITY_PASS_MARK, MIN_LESSON_QUESTIONS } from "@/lib/learner-progression-policy";
import type { StructuredLearningActivity } from "@/lib/structured-learning-activities";
import { MAX_LESSON_ITEMS } from "@/lib/lesson-question-ai";
import { AiLessonQuestionDraft } from "./ai-lesson-question-draft";
import { InteractivePlayer } from "./interactive-player";

const defaultInstructions = "Complete each item and review the feedback.";
const initialItems = (): InteractiveItem[] => [1, 2].map(number => ({ id: `item-${number}`, prompt: "", choices: ["", ""], answer: "", explanation: "" }));

function itemsForEditing(activity: InteractiveActivity) {
  const ordered = activity.kind === "sequencing" && activity.order?.length === activity.items.length && new Set(activity.order).size === activity.items.length
    ? activity.order.map(id => activity.items.find(item => item.id === id)) : null;
  return structuredClone(ordered?.every(item => item !== undefined) ? ordered : activity.items);
}

export function LessonAssessmentEditor({ lesson, existing, courseCode, outcomes, proposalReview = false, onApply, onCancel }: {
  lesson?: CourseMaterialRecord;
  existing?: StructuredLearningActivity;
  courseCode?: string;
  outcomes?: Pick<LearningOutcome, "id" | "statement">[];
  proposalReview?: boolean;
  onApply: (activity: StructuredLearningActivity) => void;
  onCancel?: () => void;
}) {
  const [kind, setKind] = useState<InteractiveKind>(existing?.interactive?.kind ?? "knowledge_check");
  const [items, setItems] = useState(() => existing?.interactive ? itemsForEditing(existing.interactive) : initialItems());
  const [title, setTitle] = useState(existing?.interactive ? existing.title : "Lesson assessment");
  const [instructions, setInstructions] = useState(existing?.interactive ? existing.instructions : defaultInstructions);
  const [attempts, setAttempts] = useState(existing?.attemptsAllowed ?? 3);
  const [preview, setPreview] = useState(false), [response, setResponse] = useState(""), [testFeedback, setTestFeedback] = useState("");
  const [templates, setTemplates] = useState<{ id: string; title: string; interactive: InteractiveActivity }[]>([]);
  const loadLibrary = () => fetch("/api/course-ai/activity-library").then(r => r.json()).then(d => setTemplates(d.items || [])).catch(() => toast.error("The activity library could not load."));
  useEffect(() => { if (!onCancel && !proposalReview) void loadLibrary(); }, [onCancel, proposalReview]);
  useEffect(() => {
    setKind(existing?.interactive?.kind ?? "knowledge_check");
    setItems(existing?.interactive ? itemsForEditing(existing.interactive) : initialItems());
    setTitle(existing?.interactive ? existing.title : "Lesson assessment");
    setInstructions(existing?.interactive ? existing.instructions : defaultInstructions);
    setAttempts(existing?.attemptsAllowed ?? 3);
  }, [existing]);

  const config: InteractiveActivity = { kind, items: items.map(item => ({ ...item, prompt: item.prompt.trim(), answer: item.answer?.trim(), choices: item.choices.map(choice => choice.trim()).filter(Boolean), explanation: item.explanation?.trim() })), ...(kind === "sequencing" ? { order: items.map(item => item.id) } : {}) };
  const issues = [
    ...interactiveIssues(config, MIN_LESSON_QUESTIONS),
    ...(!title.trim() ? ["Add an activity title."] : []),
    ...(!instructions.trim() ? ["Add learner instructions."] : []),
    ...(!Number.isInteger(attempts) || attempts < 1 || attempts > 20 ? ["Allow between 1 and 20 attempts."] : []),
  ];
  const load = (name: string, activity: InteractiveActivity) => { setTitle(name); setKind(activity.kind); setItems(itemsForEditing(activity)); };
  const apply = () => {
    if (!lesson?.id || issues.length) return;
    onApply({ ...existing, id: existing?.id ?? crypto.randomUUID(), kind: "inline", title: title.trim(), instructions: instructions.trim(), materialId: lesson.id, sectionId: lesson.sectionId, sectionTitle: lesson.sectionTitle, required: true, passMark: ACTIVITY_PASS_MARK, attemptsAllowed: attempts, maxMark: existing?.maxMark ?? 100, gradingMode: "rule", responseType: "long_text", lti: undefined, lab: undefined, interactive: config });
    if (!proposalReview) toast.success("Lesson assessment updated", { description: "Select Save draft to keep your changes." });
  };

  return <>
    <div className={onCancel ? "ai-proposal-body" : undefined}>
      <div className="ai-review-guide"><b>{lesson ? `Assessment for ${lesson.title}` : "Choose a learning block first"}</b>
        <p>Review at least {MIN_LESSON_QUESTIONS} distinct items and their answer key. Learners must score {ACTIVITY_PASS_MARK}% to pass.</p>
        {existing?.interactive && <p>Your existing items are loaded. Review them or use AI to complete the set.</p>}
        {existing && !existing.interactive && <p>Applying this assessment replaces the activity currently linked to this lesson. You can undo that change before saving.</p>}
      </div>
      {lesson?.id && <AiLessonQuestionDraft key={`${courseCode || "new"}:${lesson.id}`} courseCode={courseCode} lesson={lesson} outcomes={outcomes} assessment={config}
        onLoad={draft => { setKind(draft.kind); setItems(itemsForEditing(draft)); }} />}
      <label>Activity title<input value={title} onChange={e => setTitle(e.target.value)} /></label>
      <label>Learner instructions<textarea value={instructions} onChange={e => setInstructions(e.target.value)} /></label>
      <div className="studio-brief-grid"><label>Format<select value={kind} onChange={e => setKind(e.target.value as InteractiveKind)}>{Object.entries(interactiveLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><label>Permitted attempts<input type="number" min="1" max="20" value={attempts || ""} onChange={e => setAttempts(Number(e.target.value))} /></label></div>
      <p aria-live="polite">{items.length} items · minimum {MIN_LESSON_QUESTIONS}</p>
      <ActivityItemEditor kind={kind} items={items} onChange={setItems} />
      {!onCancel && !proposalReview && <details><summary>Your activity library</summary>
        <button type="button" disabled={issues.length > 0} onClick={async () => { const r = await fetch("/api/course-ai/activity-library", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, interactive: config }) }); const d = await r.json(); if (!r.ok) return toast.error(d.error); toast.success("Activity saved for reuse"); void loadLibrary(); }}>Save reusable activity</button>
        {templates.map(template => <div className="studio-library-item" key={template.id}><b>{template.title}</b><span>{interactiveLabels[template.interactive.kind]}</span><button type="button" onClick={() => load(template.title, template.interactive)}>Load for editing</button><button type="button" onClick={async () => { await fetch("/api/course-ai/activity-library", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: template.id }) }); void loadLibrary(); }}>Delete template</button></div>)}
      </details>}
    </div>
    <div className={onCancel ? "ai-proposal-actions" : "studio-inline-actions"}>
      {issues.length > 0 ? <p role="status">{issues.join(" ")}</p> : onCancel && <p role="status">Ready to test and apply.</p>}
      <div>{onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
        <button type="button" disabled={issues.length > 0} onClick={() => { setResponse(""); setTestFeedback(""); setPreview(true); }}>Test as learner</button>
        <button type="button" disabled={issues.length > 0 || !lesson?.id} onClick={apply}>{proposalReview ? "Keep changes in AI proposal" : "Apply assessment to lesson"}</button>
      </div>
    </div>
    <Dialog open={preview} onOpenChange={setPreview}><DialogContent><DialogHeader><DialogTitle>Test {title}</DialogTitle><DialogDescription>Try the learner controls and check the answer feedback. This preview creates no learner record.</DialogDescription></DialogHeader><InteractivePlayer activity={learnerInteractive(config)} value={response} onChange={setResponse} /><button type="button" onClick={() => { const result = gradeInteractive(config, JSON.parse(response || "{}"), 100); setTestFeedback(`${result.mark}/100. ${result.feedback} ${result.criteria.map(criterion => criterion.feedback).join(" ")}`); }}>Check preview response</button><p role="status">{testFeedback}</p></DialogContent></Dialog>
  </>;
}

function ActivityItemEditor({kind,items,onChange}:{kind:InteractiveKind;items:InteractiveItem[];onChange:(items:InteractiveItem[])=>void}) {
  const question=kind==='knowledge_check'||kind==='scenario';
  const noun=kind==='sequencing'?'Step':kind==='flashcards'?'Card':kind==='matching'?'Pair':kind==='scenario'?'Decision':'Question';
  const update=(id:string,change:Partial<InteractiveItem>)=>onChange(items.map(i=>i.id===id?{...i,...change}:i));
  const move=(index:number,delta:number)=>{const next=[...items];const target=index+delta;if(target<0||target>=next.length)return;[next[index],next[target]]=[next[target],next[index]];onChange(next);};
  return <div className="studio-activity-editor">
    <p>{kind==='sequencing'?'Arrange the steps in the correct order. Learners will put them back in order.':kind==='flashcards'?'Write the front and back of each card, then explain the answer.':kind==='matching'?'Write each prompt and its matching answer. Use a different answer for each pair.':'Write each prompt, add choices, choose the correct answer and explain it.'}</p>
    {items.map((item,index)=><fieldset className="studio-activity-item" key={item.id}>
      <legend>{noun} {index+1}</legend>
      <label>{kind==='flashcards'?'Card front':kind==='sequencing'?'Step text':'Prompt'}<textarea aria-label={`${noun} ${index+1} prompt`} rows={2} maxLength={1500} value={item.prompt} onChange={e=>update(item.id,{prompt:e.target.value})}/></label>
      {question?<>
        <div className="studio-brief-grid">{item.choices.map((choice,c)=><div className="studio-choice-editor" key={c}>
          <label>Choice {c+1}<input aria-label={`Choice ${c+1} for item ${index+1}`} maxLength={600} value={choice} onChange={e=>{const choices=[...item.choices];choices[c]=e.target.value;update(item.id,{choices,answer:item.answer===choice?e.target.value:item.answer});}}/></label>
          <button type="button" aria-label={`Remove choice ${c+1} from item ${index+1}`} disabled={item.choices.length<=2} onClick={()=>update(item.id,{choices:item.choices.filter((_,n)=>n!==c),answer:item.answer===choice?'':item.answer})}>Remove</button>
        </div>)}</div>
        <button type="button" disabled={item.choices.length>=8} onClick={()=>update(item.id,{choices:[...item.choices,'']})}>Add choice to item {index+1}</button>
        <label>Correct answer<select aria-label={`Correct answer for item ${index+1}`} value={item.answer||''} onChange={e=>update(item.id,{answer:e.target.value})}><option value="">Choose the correct answer</option>{item.choices.filter(c=>c.trim()).map((c,n)=><option key={n} value={c}>{c}</option>)}</select></label>
      </>:kind!=='sequencing'&&<label>{kind==='flashcards'?'Card back':'Matching answer'}<textarea aria-label={`${noun} ${index+1} answer`} rows={2} maxLength={2000} value={item.answer||''} onChange={e=>update(item.id,{answer:e.target.value})}/></label>}
      <label>{kind==='sequencing'?'Feedback (optional)':'Explanatory feedback'}<textarea aria-label={`Feedback for item ${index+1}`} rows={2} maxLength={2000} value={item.explanation||''} onChange={e=>update(item.id,{explanation:e.target.value})}/></label>
      <div className="studio-inline-actions"><button type="button" aria-label={`Move item ${index+1} up`} disabled={index===0} onClick={()=>move(index,-1)}>Move up</button><button type="button" aria-label={`Move item ${index+1} down`} disabled={index===items.length-1} onClick={()=>move(index,1)}>Move down</button><button type="button" aria-label={`Remove item ${index+1}`} disabled={items.length<=2} onClick={()=>onChange(items.filter(i=>i.id!==item.id))}>Remove {noun.toLowerCase()}</button></div>
    </fieldset>)}
    <button type="button" disabled={items.length>=MAX_LESSON_ITEMS} onClick={()=>onChange([...items,{id:crypto.randomUUID(),prompt:'',answer:'',choices:question?['','']:[],explanation:''}])}>Add {noun.toLowerCase()}</button>
    <p>{items.length} of {MAX_LESSON_ITEMS} items. Test the activity before applying it to the lesson.</p>
  </div>;
}
