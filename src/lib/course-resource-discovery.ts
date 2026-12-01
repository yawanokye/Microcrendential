import type { CourseAiProposal, GenerateInput } from "./course-ai";
import { suggestedResourceMaterial } from "./ai-suggested-resource";
import { educationalVideoEmbed } from "./lesson-resources";
import { isSpecificResourceLink, type LibraryResource } from "./open-library-policy";

type ResourceSearch = (query: string, type: "video" | "reading" | "book") => Promise<{ resources: LibraryResource[]; warnings: string[] }>;
type SearchState = "found" | "missing" | "unavailable" | "skipped";
const stopWords = new Set(["about", "after", "against", "along", "basic", "course", "create", "design", "develop", "during", "each", "effective", "example", "first", "following", "foundation", "foundations", "from", "guide", "help", "introduction", "learn", "learner", "learners", "learning", "lesson", "lessons", "module", "overview", "practice", "provide", "section", "skills", "student", "students", "their", "these", "through", "using", "video", "what", "when", "with", "your"]);
const readingTypes = new Set(["article", "book", "book-chapter", "dissertation", "preprint", "report", "review", "reading", "text", "journal-article", "proceedings-article"]);
function words(text: string) { return [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []).filter(word => !stopWords.has(word)))]; }
function terms(text: string) { return words(text).map(word => word.length > 5 && /s$/.test(word) && !/(ss|is|us)$/.test(word) ? word.slice(0,-1) : word); }
function queryFor(value: string, fallback: string) {
  const searchWords = words(value).slice(0, 3);
  return (searchWords.length ? searchWords.join(" ") : fallback.trim()).slice(0, 180);
}

/** A title/description match is a lead for a human reviewer, not proof of quality. */
export function rankLessonResources(resources: LibraryResource[], topic: string, isVideo: boolean) {
  const words = terms(topic);
  return resources.flatMap(resource => {
    if (!isSpecificResourceLink(resource.url) || (resource.type === "video") !== isVideo || (isVideo && !educationalVideoEmbed(resource)) || (!isVideo && !readingTypes.has(resource.type.toLowerCase()))) return [];
    const text = `${resource.title} ${resource.subject} ${resource.abstract}`.toLowerCase();
    const score = words.filter(word => text.includes(word)).length;
    const required = words.length > 2 ? 2 : words.length ? 1 : 0;
    return score >= required ? [{ resource, score }] : [];
  }).sort((a, b) => b.score - a.score).map(item => item.resource);
}

/** Add only actual catalogue results to the saved proposal; failed searches do not lose lessons. */
export async function discoverCourseSectionResources(proposal: CourseAiProposal, options: NonNullable<GenerateInput["resourceOptions"]>, search: ResourceSearch, approvedSection?: {title:string;description:string}) {
  const section = proposal.draft.design.sections[0], suggestion = proposal.sectionSuggestions[0];
  if (!section || !suggestion) return proposal;
  const lesson = proposal.draft.materials.find(material => material.kind === "Read" && !material.id?.startsWith("ai-source-"));
  const linkedOutcomes = proposal.draft.design.outcomes.filter(outcome => lesson?.outcomeIds?.includes(outcome.id)).map(outcome => outcome.statement);
  const topic = [approvedSection?.title || section.title, approvedSection?.description || section.description, ...linkedOutcomes].join(" ");
  let videoQuery = section.title;
  try { videoQuery = new URL(suggestion.youtubeSearchUrl).searchParams.get("search_query") || section.title; } catch { /* Older saved proposals can lack a URL. */ }
  const approvedTitle = approvedSection?.title || section.title;
  const queries = { video: queryFor(`${approvedTitle} ${videoQuery}`, approvedTitle), reading: queryFor(`${approvedTitle} ${suggestion.openResourceQuery}`, approvedTitle) };
  const status: { video: SearchState; reading: SearchState; items: LibraryResource[]; warnings: string[] } = { video: "skipped", reading: "skipped", items: [], warnings: [] };
  const run = async (kind: "video" | "reading") => {
    if (!(kind === "video" ? options.videos : options.readings)) return;
    let result: Awaited<ReturnType<ResourceSearch>>;
    try {
      result = await search(queries[kind], kind === "video" ? "video" : "reading");
      let ranked = rankLessonResources(result.resources, topic, kind === "video");
      if (kind === "reading" && !ranked.length) {
        const books = await search(queries.reading, "book");
        result.warnings.push(...books.warnings);
        ranked = rankLessonResources(books.resources, topic, false);
      }
      status.warnings.push(...result.warnings);
      const resource = ranked[0];
      if (!resource) { status[kind] = result.warnings.length ? "unavailable" : "missing"; return; }
      const material = suggestedResourceMaterial(resource, section, lesson?.outcomeIds || []);
      if (!material) { status[kind] = "missing"; return; }
      status[kind] = "found";
      status.items.push(resource);
      proposal.draft.materials.push(material);
    } catch {
      status[kind] = "unavailable";
      status.warnings.push(`${kind === "video" ? "Video" : "Reading"} search is unavailable or its allowance has been reached. Search again during review.`);
    }
  };
  await Promise.all([run("video"), run("reading")]);
  suggestion.resources = { ...status, warnings: [...new Set(status.warnings)] };
  if (status.video === "missing" || status.video === "unavailable") proposal.warnings.push(`${section.title}: no suitable video was added. Find or add a video during review.`);
  if (status.reading === "missing" || status.reading === "unavailable") proposal.warnings.push(`${section.title}: no suitable open reading was added. Find or add a reading during review.`);
  return proposal;
}
