import type { AssessmentQuestionRecord } from "@/lib/assessment-policy";
import type { StructuredLearningActivity } from "@/lib/structured-learning-activities";
import { ActivityMarkingGuide, QuestionMarkingGuide } from "./staff-marking-guide";

export function StudioMarkingReview<Q extends AssessmentQuestionRecord>({ activities, questions, onActivity, onQuestion }: {
  activities: StructuredLearningActivity[];
  questions: Q[];
  onActivity?: (activity: StructuredLearningActivity) => void;
  onQuestion?: (question: Q) => void;
}) {
  return <section className="course-development-review studio-marking-review" aria-label="Marking guides for course review">
    <h3>Marking guides for course review</h3><p>Open an item to check the rubric or answer key staff will use to grade it.</p>
    <section><h4>Learning activities ({activities.length})</h4>
      {!activities.length && <p>No graded activities are in this draft.</p>}
      {activities.map(activity => <details key={activity.id}><summary>{activity.title}{activity.sectionTitle ? ` · ${activity.sectionTitle}` : ""}</summary>
        <p>{activity.instructions}</p><ActivityMarkingGuide activity={activity}/>
        {onActivity && <button type="button" onClick={()=>onActivity(activity)}>Review this activity’s grading</button>}
      </details>)}
    </section>
    <section><h4>Assessment questions ({questions.length})</h4>
      {!questions.length && <p>No assessment questions are in this draft.</p>}
      {questions.map((question,index) => <details key={question.id}><summary>{index+1}. {question.type} · {question.prompt} · {question.approved&&question.previewed ? "Approved" : "Draft"}</summary>
        <QuestionMarkingGuide question={question}/>
        {question.correctAnswer && <p><b>Model answer or answer key:</b> {question.correctAnswer}</p>}
        {onQuestion && <button type="button" onClick={()=>onQuestion(question)}>Preview or edit this question</button>}
      </details>)}
    </section>
  </section>;
}
