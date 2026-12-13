/** Missing text and the old AI placeholder are not usable marking guides. */
export function reviewedRubric(value: unknown) {
  if (typeof value !== "string") return "";
  const rubric = value.trim();
  return rubric.length >= 20 && !/^award marks for accurate explanation, application and evidence\.?$/i.test(rubric) ? rubric : "";
}
