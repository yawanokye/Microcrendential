import type { CourseDesign, CourseMaterialRecord } from "./course-design";
import type { SourceSpan } from "./course-source";

type RedesignCourse = {
  title: string; code: string; description: string; discipline: string;
  design: CourseDesign; materials: CourseMaterialRecord[];
};

/** Prepare only teaching information. Learner records, fees and assessment keys are not sent. */
export function prepareCourseRedesign(course: RedesignCourse, sectionIds: string[], outcomeIds: string[]) {
  const sections = course.design.sections.filter(section => sectionIds.includes(section.id));
  const outcomes = course.design.outcomes.filter(outcome => outcomeIds.includes(outcome.id));
  if (!course.code.trim() || !course.title.trim()) throw new Error("Open a saved course with a title and course code first.");
  if (!sections.length || sections.length > 12) throw new Error("Select between 1 and 12 sections to redesign.");
  if (!outcomes.length || outcomes.length > 8) throw new Error("Select between 1 and 8 learning outcomes for this request.");
  const original = course.design;
  const design = {
    category: original.category, level: original.level,
    deliveryPattern: original.deliveryPattern, language: original.language,
    expectedHours: original.expectedHours, intendedAudience: original.intendedAudience,
    prerequisites: original.prerequisites, accessibilityStatement: original.accessibilityStatement,
    objectives: original.objectives, skills: original.skills, sections, outcomes,
  };
  const approvedOutline = { title: course.title, description: course.description, discipline: course.discipline, design };
  // Keep the whole outline valid within the generation limit, even for unusually long courses.
  if (JSON.stringify(approvedOutline).length > 23_000) {
    approvedOutline.description = course.description.slice(0, 1000);
    design.prerequisites = original.prerequisites.slice(0, 300);
    design.accessibilityStatement = original.accessibilityStatement.slice(0, 300);
    design.intendedAudience = original.intendedAudience.slice(0, 500);
    design.objectives = original.objectives.slice(0, 4).map(value => value.slice(0, 300));
    design.skills = original.skills.slice(0, 8).map(value => value.slice(0, 100));
    design.sections = sections.map(section => ({...section,description:section.description.slice(0,200)}));
  }
  let sourceText = "";
  const sourceSpans: SourceSpan[] = [];
  const add = (label: string, value: string) => {
    if (sourceText.length >= 500_000) return;
    if (sourceText) sourceText += "\n\n";
    const start = sourceText.length;
    sourceText += value.trim().slice(0, 500_000 - start).trimEnd();
    sourceSpans.push({ label: label.slice(0, 200), start, end: sourceText.length });
  };
  add("Course overview and selected outcomes", `Course: ${course.title}\nDescription: ${course.description}\nAudience: ${original.intendedAudience}\nSelected outcomes:\n${outcomes.map(outcome => `- ${outcome.statement}`).join("\n")}`);
  for (const section of sections) {
    const blocks = course.materials.filter(material => material.sectionId === section.id);
    const teaching = blocks.map(material => {
      const text = material.plainText || (material.readableHtml || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      return `${material.kind}: ${material.title}${text ? `\n${text.slice(0, 20_000)}` : "\nNo stored lesson text available."}`;
    }).join("\n\n");
    add(`Existing section: ${section.title}`, `Section: ${section.title}\nPurpose: ${section.description}\n${teaching || "No existing lesson text available."}`);
  }
  return { approvedOutline, sourceText, sourceSpans };
}

/** A redesign belongs to its originating course, even after a refresh or a course switch. */
export function assertRedesignTarget(targetCode: string | undefined, currentCode: string) {
  if (targetCode && targetCode.trim().toUpperCase() !== currentCode.trim().toUpperCase()) {
    throw new Error(`This redesign belongs to ${targetCode}. Open that course before applying it.`);
  }
}

/** Do not attach an old proposal to sections or outcomes that changed in the meantime. */
export function assertRedesignOutline(proposed: CourseDesign, current: CourseDesign) {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  if (proposed.sections.some(section => !current.sections.some(item => item.id === section.id && same(item.title,section.title))) ||
      proposed.outcomes.some(outcome => !current.outcomes.some(item => item.id === outcome.id && same(item.statement,outcome.statement)))) {
    throw new Error("The selected sections or outcomes have changed since this request. Review the course and start a new redesign.");
  }
}
