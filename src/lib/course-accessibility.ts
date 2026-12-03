import type { CourseMaterialRecord, CourseSection } from "./course-design";

export type AccessibilityIssue = { code: "review" | "transcript" | "publish"; message: string };

/** The same requirements drive the studio guidance and the publication check. */
export function materialAccessibilityIssues(material: CourseMaterialRecord): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  if (!material.accessibilityChecked) issues.push({code:"review",message:"Review readability, keyboard access and any images or captions, then confirm the review."});
  if (material.kind === "Watch") {
    const hasTranscript = Boolean(material.transcript?.trim());
    if (!hasTranscript) issues.push({code:"transcript",message:"Add a reviewed transcript for this video or audio."});
    else if (!material.transcriptPublished) issues.push({code:"publish",message:"Select ‘Publish reviewed transcript’ for this video or audio."});
  }
  return issues;
}

export function accessibilityReviewItems(materials: CourseMaterialRecord[], sections: CourseSection[]) {
  return materials.flatMap((material,index) => {
    const issues=materialAccessibilityIssues(material);
    if (!issues.length) return [];
    const sectionIndex=sections.findIndex(section=>section.id===material.sectionId);
    const sectionTitle=sectionIndex>=0 ? `Section ${sectionIndex+1}: ${sections[sectionIndex].title}` : "Section not assigned";
    const position=materials.slice(0,index+1).filter(item=>item.sectionId===material.sectionId).length;
    const total=materials.filter(item=>item.sectionId===material.sectionId).length;
    return [{index,material,sectionTitle,position,total,issues}];
  });
}
