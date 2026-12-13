import { createHash } from "node:crypto";
import type { CourseDesign, CourseMaterialRecord } from "./course-design";
import type { AssessmentConfigRecord } from "./assessment-policy";
import { assessmentSourceSnapshot } from "./whole-course-assessment";

export function assessmentSourceDigest(design: CourseDesign, materials: CourseMaterialRecord[]) {
  return createHash("sha256").update(assessmentSourceSnapshot(design, materials)).digest("hex");
}

export function wholeCourseSourceIssue(design: CourseDesign, materials: CourseMaterialRecord[], config: AssessmentConfigRecord) {
  if (!config.wholeCourse) return "";
  if (config.wholeCourse.sourceDigest !== assessmentSourceDigest(design, materials)) {
    return "The course materials or outcomes changed after the whole-course assessment was drafted. Review the latest content and generate the assessment again.";
  }
  return "";
}
