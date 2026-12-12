import assert from "node:assert/strict";
import test from "node:test";
import { courseDesignForPurpose, normalizeCourseDesign } from "../src/lib/course-design";
import { hasExistingStudioWork } from "../src/lib/ai-draft-merge";
import { readAiJourney } from "../src/lib/ai-design-progress";

test("AI can develop a new private course without treating its preset as existing work or losing privacy on resume", () => {
  const cpd = courseDesignForPurpose("cpd", true);
  assert.equal(hasExistingStudioWork({ design: cpd }), false);
  assert.equal(hasExistingStudioWork({ title: "A saved working title", design: cpd }), true);
  assert.equal(normalizeCourseDesign(JSON.parse(JSON.stringify(cpd))).initialAudience, "private");
  const resumed = readAiJourney({ phase: "outline", separate: true, purpose: "cpd", employeesOnly: true });
  assert.equal(resumed?.purpose, "cpd");
  assert.equal(resumed?.employeesOnly, true);
  const workplace = normalizeCourseDesign(courseDesignForPurpose("workplace"));
  assert.equal(workplace.initialAudience, "private");
  assert.equal(workplace.delivery.markingMode, "human");
});
