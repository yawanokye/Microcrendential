import { safeLibraryUrl, type LibraryResource } from "./open-library-policy";
import type { CourseMaterialRecord } from "./course-design";

/** A search result is only a suggested, optional draft item until the facilitator reviews it. */
export function suggestedResourceMaterial(resource: LibraryResource, section: { id: string; title: string }, outcomeIds: string[]): CourseMaterialRecord | null {
  const url = safeLibraryUrl(resource.url);
  if (!url || !resource.title.trim()) return null;
  const isVideo = resource.type === "video";
  const parsed = new URL(url);
  const archiveId = isVideo && parsed.hostname === "archive.org" ? parsed.pathname.match(/^\/details\/([\w.-]+)\/?$/)?.[1] : undefined;
  const displayUrl = archiveId ? `https://archive.org/embed/${archiveId}` : url;
  return { id: `ai-resource-${crypto.randomUUID()}`, title: resource.title, kind: isVideo ? "Watch" : "Read", source: resource.source || "Open resource", url: displayUrl, externalUrl: url, sectionId: section.id, sectionTitle: section.title, unitTitle: "Suggested resources", estimatedMinutes: 10, outcomeIds: [...outcomeIds], alignmentConfirmed: false, accessibilityChecked: false, license: resource.license || "Check source licence", required: false, displayMode: isVideo && archiveId ? "in_frame" : "new_tab" };
}
