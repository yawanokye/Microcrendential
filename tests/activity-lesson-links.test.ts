import assert from "node:assert/strict";
import test from "node:test";
import { linkActivityToLesson, suggestActivityLessonLinks } from "../src/lib/activity-lesson-links";
import type { CourseMaterialRecord, CourseSection } from "../src/lib/course-design";
import type { StructuredLearningActivity } from "../src/lib/structured-learning-activities";

const revise: CourseSection = { id: "revise", title: "Use feedback to revise your lesson", description: "Improve a lesson after reviewing feedback." };
const teach: CourseSection = { id: "teach", title: "Prepare a live session", description: "Set up and run a live class." };
const lesson = (id: string, section: CourseSection, title = section.title): CourseMaterialRecord => ({ id, title, sectionId: section.id, sectionTitle: section.title, kind: "Read", source: "AI-assisted draft" });
const activity = (values: Partial<StructuredLearningActivity> = {}): StructuredLearningActivity => ({
  id: "revise-task", kind: "inline", title: "Revise an upcoming university lesson", instructions: "Submit the original and revised plans with your rationale.",
  required: true, passMark: 70, attemptsAllowed: 2, responseType: "file", gradingMode: "facilitator", rubric: "Respond to useful feedback: 50 marks. Justify a practical improvement: 50 marks.",
  sectionId: revise.id, sectionTitle: revise.title, materialId: "missing-lesson", ...values,
});

test("an older AI task has its original teaching lesson proposed without changing its rubric, ID or draft", () => {
  const original = lesson("ai-0a1b2c3d-ai-section-2-ai-lesson-1", revise, "Make a defensible revision");
  const other = lesson("another-lesson", revise);
  const task = activity({ materialId: "ai-0a1b2c3d-ai-section-2-ai-activity-1" });
  const before = structuredClone(task);
  const links = suggestActivityLessonLinks([other, original, lesson("different-section", teach, original.title)], [task], [teach, revise]);
  assert.deepEqual(links.map(link => [link.activityId, link.lesson.id]), [[task.id, original.id]]);
  assert.deepEqual(task, before);
  assert.deepEqual(linkActivityToLesson(task, links[0].lesson), { ...before, materialId: original.id });
});

test("a task can recover its section by name and is only suggested to a safe, unoccupied lesson", () => {
  const task = activity({ sectionId: "old-section" });
  const first = lesson("first", revise, "Identify useful feedback");
  const second = lesson("second", revise, "Prepare revision evidence");
  const unrelated = lesson("other", teach, task.title);
  const optional = { ...lesson("open-reading", revise, "Optional reading"), required: false };
  assert.equal(suggestActivityLessonLinks([first, unrelated, optional], [task], [revise, teach])[0]?.lesson.id, first.id);
  assert.deepEqual(suggestActivityLessonLinks([first, second, unrelated, optional], [task], [revise, teach]), []);
  const alreadyLinked = activity({ id: "already-linked", materialId: first.id });
  assert.deepEqual(suggestActivityLessonLinks([first, unrelated], [task, alreadyLinked], [revise, teach]), []);
  assert.deepEqual(suggestActivityLessonLinks([first, unrelated], [task, activity({ id: "second-task" })], [revise, teach]), []);
});
