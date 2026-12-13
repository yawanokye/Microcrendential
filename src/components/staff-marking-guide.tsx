import { questionNeedsAi, type AssessmentQuestionRecord } from "@/lib/assessment-policy";
import { interactiveLabels } from "@/lib/interactive-activities";
import { proposedActivityMarkingIssue } from "@/lib/marking-review";
import { reviewedRubric } from "@/lib/rubric-text";
import { activityGradingLabel, type StructuredLearningActivity } from "@/lib/structured-learning-activities";

export function ActivityMarkingGuide({ activity, onRubricChange }: { activity: StructuredLearningActivity; onRubricChange?: (rubric: string) => void }) {
  const maximum = activity.maxMark ?? 100;
  const issue = proposedActivityMarkingIssue(activity);
  if (activity.lti) return <div className="staff-marking-guide"><b>Marking in the connected tool</b><p>Review the answer key or rubric in the tool. The returned score is used for the {activity.passMark}% pass mark.</p></div>;
  if (activity.interactive) {
    const interactive = activity.interactive;
    const count = interactive.items.length;
    const criterion = interactive.kind === "flashcards" ? "card reviewed" : interactive.kind === "sequencing" ? "step in the correct position" : "correct response";
    return <div className="staff-marking-guide"><b>Answer key and marking scheme</b>
      <p>{interactiveLabels[interactive.kind]} · {count} {count === 1 ? "item" : "items"} · {maximum} marks total. Each {criterion} earns an equal share. Pass mark: {activity.passMark}%.</p>
      {issue && <p className="course-review-error">{issue}</p>}
      {interactive.kind === "sequencing" && interactive.order?.length ? <ol>{interactive.order.map((id, index) => <li key={index}>{interactive.items.find(item => item.id === id)?.prompt ?? "Missing step"}</li>)}</ol> :
        <ol>{interactive.items.map((item, index) => <li key={`${item.id}-${index}`}><b>{item.prompt}</b><p>Answer: {item.answer?.trim() || "Missing answer"}</p>{item.explanation && <p>{item.explanation}</p>}</li>)}</ol>}
    </div>;
  }
  if (activity.gradingMode === "rule") return <div className="staff-marking-guide"><b>Answer key and marking scheme</b><p>{maximum} marks for an accepted response. Pass mark: {activity.passMark}%.</p>
    <p className={issue ? "course-review-error" : "course-review-text"}>{activity.correctAnswer?.trim() || issue}</p></div>;
  return <div className="staff-marking-guide"><b>Marking rubric</b><p>{activityGradingLabel(activity)} · {maximum} marks total · pass at {activity.passMark}%.</p>
    {onRubricChange ? <label>Marking rubric for {activity.title}<textarea rows={5} maxLength={3000} value={activity.rubric ?? ""} onChange={event => onRubricChange(event.target.value)} placeholder="List the criteria, marks for each criterion and what earns full or partial credit." /></label> : activity.rubric?.trim() && <p className="course-review-text staff-marking-text">{activity.rubric}</p>}
    {issue && <p className="course-review-error">{issue}</p>}
  </div>;
}

export function QuestionMarkingGuide({ question, onRubricChange }: { question: AssessmentQuestionRecord; onRubricChange?: (rubric: string) => void }) {
  const maximum = Number(question.points) || 1;
  const written = questionNeedsAi(question);
  if (written) return <div className="staff-marking-guide"><b>Marking rubric · {maximum} {maximum === 1 ? "mark" : "marks"}</b>
    {onRubricChange ? <label>Marking rubric for this question<textarea rows={5} maxLength={3000} value={question.scheme ?? ""} onChange={event => onRubricChange(event.target.value)} placeholder={`Allocate ${maximum} marks across the criteria and describe full, partial and zero credit.`} /></label> : question.scheme?.trim() && <p className="course-review-text staff-marking-text">{question.scheme}</p>}
    {!reviewedRubric(question.scheme) && <p className="course-review-error">This response needs a marking rubric with criteria and marks before approval.</p>}
  </div>;
  return <div className="staff-marking-guide"><b>Answer key and marking scheme</b>
    {question.pairs?.length ? <ul>{question.pairs.map((pair, index) => <li key={index}>{pair.left} → {pair.right}</li>)}</ul> : <p>{question.correctAnswer?.trim() || "Select or enter the correct answer."}</p>}
    <p>{maximum} {maximum === 1 ? "mark" : "marks"} for {question.pairs?.length ? "matching every pair correctly" : "the correct answer"}.</p>
    {question.scheme && <p className="course-review-text staff-marking-text">{question.scheme}</p>}
  </div>;
}
