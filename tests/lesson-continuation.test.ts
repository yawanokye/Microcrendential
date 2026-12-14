import assert from "node:assert/strict";
import test from "node:test";
import type { CourseMaterialRecord, CourseSection } from "../src/lib/course-design";
import { nextRequiredCourseStep } from "../src/lib/course-outline";

const sections: CourseSection[] = [
  { id: "plan", title: "Plan the lesson", description: "Develop a lesson plan." },
  { id: "revise", title: "Revise the lesson", description: "Use feedback to improve the plan." },
];
const materials: CourseMaterialRecord[] = [
  { id: "plan", sectionId: "plan", title: "Write a plan", kind: "Read", source: "Fixture" },
  { id: "example", sectionId: "plan", title: "Optional example", kind: "Read", source: "Fixture", required: false },
  { id: "revise", sectionId: "revise", title: "Revise with feedback", kind: "Read", source: "Fixture" },
];
const inputs = { materials, sections, completedMaterialIds: new Set(["plan"]), requiredActivities: [], passedActivityIds: new Set<string>(), finalAssessment: "available" as const };

test("after a completed lesson, continue to required work in the next section without forcing optional reading", () => {
  assert.deepEqual(nextRequiredCourseStep(inputs), { kind: "lesson", materialIndex: 2, sectionIndex: 1 });
});

test("ordinary readings cannot bypass a pending grade or a required activity in an earlier section", () => {
  const activity = { id: "rehearse", title: "Rehearse an online lesson", kind: "inline", materialId: "plan" };
  const notebook = { id: "notebook", title: "Review the evidence notebook", kind: "colab", sectionId: "plan" };
  assert.deepEqual(nextRequiredCourseStep({ ...inputs, requiredActivities: [activity, notebook] }), { kind: "lesson", materialIndex: 0, sectionIndex: 0 });
  assert.deepEqual(nextRequiredCourseStep({ ...inputs, requiredActivities: [activity, notebook], passedActivityIds: new Set([activity.id]) }), { kind: "section", sectionIndex: 0, activity: notebook });
});

test("once required work is complete, go to the assessment, recorded grades, or overview according to the award", () => {
  const finished = { ...inputs, completedMaterialIds: new Set(["plan", "revise"]) };
  assert.deepEqual(nextRequiredCourseStep(finished), { kind: "assessment" });
  assert.deepEqual(nextRequiredCourseStep({ ...finished, finalAssessment: "passed" }), { kind: "grades" });
  assert.deepEqual(nextRequiredCourseStep({ ...finished, finalAssessment: "none" }), { kind: "overview" });
});
