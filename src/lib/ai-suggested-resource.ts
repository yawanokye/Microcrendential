import { isSpecificResourceLink, safeLibraryUrl, type LibraryResource } from "./open-library-policy";
import type { CourseMaterialRecord } from "./course-design";
import { educationalVideoEmbed } from "./lesson-resources";

/** A search result is only a suggested, optional draft item until the facilitator reviews it. */
export function suggestedResourceMaterial(resource: LibraryResource, section: { id: string; title: string }, outcomeIds: string[]): CourseMaterialRecord | null {
  const url = safeLibraryUrl(resource.url);
  if (!url || !isSpecificResourceLink(url) || !resource.title.trim()) return null;
  const isVideo = resource.type === "video";
  const embed = isVideo ? educationalVideoEmbed({ url }) : "";
  const creator = resource.authors.slice(0,3).join(", "), source = resource.source || "Open resource";
  const credit = creator && !source.toLowerCase().includes(creator.toLowerCase()) ? `${creator} · ${source}` : source;
  return { id: `ai-resource-${crypto.randomUUID()}`, title: resource.title, kind: isVideo ? "Watch" : "Read", source: credit, url: embed || url, externalUrl: url, sectionId: section.id, sectionTitle: section.title, unitTitle: "Suggested resources", estimatedMinutes: 10, outcomeIds: [...outcomeIds], alignmentReason: "Suggested for this lesson by topic. Review the original resource and confirm its relevance to these outcomes.", alignmentConfirmed: false, accessibilityChecked: false, license: resource.license || "Check source licence", required: false, displayMode: isVideo && embed ? "in_frame" : "new_tab" };
}
