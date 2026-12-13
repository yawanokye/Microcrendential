import assert from "node:assert/strict";
import test from "node:test";
import { assessmentPassMark, learnerSafeAssessmentConfig, questionNeedsAi, validateAssessmentForPublication, type AssessmentQuestionRecord } from "../src/lib/assessment-policy";
import { assessmentClipEmbed, assessmentVideo } from "../src/lib/assessment-video";
import { defaultCourseDesign, evaluateCourseQuality, type CourseMaterialRecord } from "../src/lib/course-design";
import { assessmentReleaseIssue, defaultDeliveryPolicy, futureAssessmentRelease } from "../src/lib/delivery-policy";
import { interactiveIssues, plannedLessonPractice, variedLessonPractice } from "../src/lib/interactive-activities";
import { ACTIVITY_PASS_MARK, FINAL_ASSESSMENT_PASS_MARK, MIN_LESSON_QUESTIONS, REQUIRED_ACTIVITY_POLICY } from "../src/lib/learner-progression-policy";
import { applyRequiredActivityPolicy, ensureStructuredLearningActivities } from "../src/lib/structured-learning-activities";
import { assessmentSourceDigest, wholeCourseSourceIssue } from "../src/lib/whole-course-assessment-source";
import { reviewedAssessmentSources, wholeAssessmentBlueprint, wholeCourseFormats } from "../src/lib/whole-course-assessment";

const design = defaultCourseDesign();
const sample = (number: number, extra: Partial<CourseMaterialRecord> = {}): CourseMaterialRecord => ({
  id: `material-${number}`, title: `Reviewed material ${number}`, source: "Instructor", kind: "Read",
  sectionId: design.sections[number % design.sections.length].id, outcomeIds: design.outcomes.map(outcome => outcome.id),
  plainText: "Compare the evidence from a dated document with the original record before deciding how to act.",
  accessibilityChecked: true, alignmentConfirmed: true, ...extra,
});
const materials = [
  ...design.sections.map((section, index) => sample(index, { sectionId: section.id })),
  sample(90, { fileName: "worked-example.docx" }),
  sample(91, { kind: "Watch", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", transcriptPublished: true,
    transcript: "00:15 The speaker compares the two accounts to identify contradictions.\n00:45 The evidence supports the conclusion." }),
];

test("the final blueprint spans saved course sections and source formats at both question limits", () => {
  const digest = assessmentSourceDigest(design, materials);
  const { clips, items } = reviewedAssessmentSources(design, materials);
  assert.ok(items.every(item => item.ready));
  assert.deepEqual(clips.map(clip => [clip.start, clip.end]), [[15, 45]]);
  for (const count of [10, 30]) {
    const blueprint = wholeAssessmentBlueprint(design, materials, count, digest);
    assert.equal(blueprint.slots.length, count);
    assert.deepEqual(new Set(blueprint.slots.map(slot => slot.format)), new Set(wholeCourseFormats));
    assert.deepEqual(new Set(blueprint.evidence.map(item => item.kind)), new Set(["reading", "upload", "video"]));
    assert.deepEqual(new Set(blueprint.evidence.map(item => item.sectionId)), new Set(design.sections.map(section => section.id)));
    assert.deepEqual(new Set(blueprint.slots.flatMap(slot => slot.outcomeIds)), new Set(design.outcomes.map(outcome => outcome.id)));
  }
  assert.throws(() => wholeAssessmentBlueprint(design, materials, 9, digest), /10 to 30/);
  assert.throws(() => wholeAssessmentBlueprint(design, [...materials, sample(92, { accessibilityChecked: false })], 10, digest), /finish the accessibility/i);
  const untimed = materials.map(item => item.kind === "Watch" ? { ...item, transcript: "An accessible untimed video transcript." } : item);
  assert.ok(wholeAssessmentBlueprint(design, untimed, 10, "").slots.every(slot => slot.format !== "Video question"));
  const embedded = new URL(assessmentClipEmbed(clips[0].videoUrl!, clips[0].start, clips[0].end));
  assert.equal(embedded.searchParams.get("start"), "15");
  assert.equal(embedded.searchParams.get("end"), "45");
  assert.equal(assessmentVideo("https://youtube.com.example.test/watch?v=dQw4w9WgXcQ"), null);
});

test("only the approved final set is delivered, and changing source text requires a new review", () => {
  const draft: AssessmentQuestionRecord = { id: "other", type: "Multiple choice", approved: true, previewed: true };
  const essay: AssessmentQuestionRecord = { id: "essay", type: "Essay", scheme: "Award points for analysis and a supported conclusion.",
    essayResponseFormat: "upload", outcomeIds: [design.outcomes[0].id], prompt: "Explain the decision and support your reasoning.", approved: true, previewed: true };
  const wholeCourse = { questionIds: [essay.id], sourceDigest: assessmentSourceDigest(design, materials), sectionIds: [], outcomeIds: [], formats: [] };
  const config = { questions: [draft, essay], wholeCourse, progressionPolicy: REQUIRED_ACTIVITY_POLICY, passMark: 20 };
  const learner = learnerSafeAssessmentConfig(config, 1);
  assert.deepEqual(learner.questions.map(question => question.id), [essay.id]);
  assert.equal(learner.passMark, FINAL_ASSESSMENT_PASS_MARK);
  assert.equal(learner.questions[0].essayResponseFormat, "upload");
  assert.equal("scheme" in learner.questions[0], false);
  assert.equal(questionNeedsAi({ ...essay, gradingMode: "rule" }), true);
  assert.match(validateAssessmentForPublication({ questions: [{ ...essay, scheme: "" }] }).issues.join(" "), /rubric/);
  assert.equal(wholeCourseSourceIssue(design, materials, config), "");
  assert.match(wholeCourseSourceIssue(design, [{ ...materials[0], plainText: "Revised after review." }, ...materials.slice(1)], config), /changed/);
  assert.equal(assessmentPassMark({ passMark: 60 }), 60);
});

test("current drafts require every timed or graded activity and at least five distinct lesson items; old snapshots retain their marks", () => {
  const items = ["Date", "Author", "Evidence", "Purpose", "Reliability"].map((prompt, index) => ({
    id: `q-${index}`, prompt, choices: [prompt, "Not relevant"], answer: prompt, explanation: `${prompt} helps check the source.`,
  }));
  const choice = { kind: "knowledge_check", items };
  assert.equal(interactiveIssues(choice, MIN_LESSON_QUESTIONS).length, 0);
  assert.match(interactiveIssues({ ...choice, items: items.slice(0, 4) }, MIN_LESSON_QUESTIONS)[0], /4\/5/);
  assert.equal(variedLessonPractice(choice, "matching")?.kind, "matching");
  assert.equal(variedLessonPractice(choice, "sequencing")?.kind, "knowledge_check");
  assert.ok(new Set(Array.from({length:4}, (_, i) => plannedLessonPractice(i))).size >= 3);
  const raw = [{ id: "quiz", kind: "inline", required: false, passMark: 60, interactive: { ...choice, items: items.slice(0, 4) } },
    { id: "notebook", kind: "colab", required: false, passMark: 55, gradingTiming: "instant" }];
  const upgraded = applyRequiredActivityPolicy([], raw);
  assert.ok(upgraded.every(activity => activity.required && activity.passMark === ACTIVITY_PASS_MARK));
  assert.equal(upgraded[1].gradingTiming, "instant");
  assert.deepEqual(ensureStructuredLearningActivities([], raw).map(activity => [activity.required, activity.passMark]), [[false, 60], [false, 55]]);
  const quality = evaluateCourseQuality({ design, materials, assessmentConfig: { progressionPolicy: REQUIRED_ACTIVITY_POLICY }, questionCount: 0, activities: upgraded });
  assert.match(quality.checks.find(check => check.id === "lesson-questions")?.detail ?? "", /4\/5/);
});

test("scheduled release cannot precede the assessment deadline", () => {
  const policy = { ...defaultDeliveryPolicy(), assessmentDueAt: "2027-01-15T18:00:00Z", assessmentReleaseMode: "scheduled" as const, assessmentReleaseAt: "2027-01-15T17:59:00Z" };
  assert.match(assessmentReleaseIssue(policy), /deadline or later/);
  assert.equal(futureAssessmentRelease(policy, Date.parse("2027-01-15T17:00:00Z")), "2027-01-15T17:59:00.000Z");
  assert.equal(futureAssessmentRelease(policy, Date.parse("2027-01-15T18:00:00Z")), "");
});
