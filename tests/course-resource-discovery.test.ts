import test from "node:test";
import assert from "node:assert/strict";
import { discoverCourseSectionResources, rankLessonResources } from "../src/lib/course-resource-discovery";
import { isSpecificResourceLink, type LibraryResource } from "../src/lib/open-library-policy";
import { youtubeVideoUrl, youtubeVideos } from "../src/lib/library-media";
import { normalizePlan, type GenerateInput, type RawPlan } from "../src/lib/course-ai";
import { isBookCataloguePage } from "../src/lib/lesson-resources";
import { matchesResourceTopic } from "../src/lib/resource-relevance";

const request: GenerateInput = { mode: "idea", stage: "lessons", provider: "openai", sourceText: "Procurement course", sectionCount: 1 };
const raw = {
  title: "Procurement decisions", outcomes: [{ statement: "Evaluate procurement evidence for a decision.", skill: "Appraisal", assessmentMethod: "Case" }, { statement: "Record the decision.", skill: "Documentation", assessmentMethod: "Case" }],
  sections: [{ title: "Procurement evidence", description: "Evaluate evidence for decisions", lessonHtml: "<p>Evidence supports a defensible procurement decision.</p>", conceptsHtml: `<p>${"Evaluate the source, relevance and quality of procurement evidence for a decision. ".repeat(5)}</p>`, exampleHtml: `<p>${"Compare supplier evidence against the decision criteria and record the limitations. ".repeat(3)}</p>`, activityTitle: "Review a case", activityInstructions: "Explain the decision.", videoSearchQuery: "procurement evidence decisions", openResourceQuery: "procurement evidence decisions", outcomeIndexes: [0], alignmentReason: "The lesson develops evidence appraisal.", sourceExcerpt: "", interactive: undefined }], assessmentQuestions: [],
} as unknown as RawPlan;
const proposal = () => normalizePlan({ plan: structuredClone(raw), provider: "openai", model: "test", usage: { inputTokens: 0, outputTokens: 0 } }, request);
const item = (title: string, url: string, type: string): LibraryResource => ({ id: url, title, authors: ["Educator"], year: 2024, type, subject: "", url, doi: "", source: "Open collection", license: "Review terms", abstract: "" });

test("discovery places specific matched resources with the lesson and leaves them for review", async () => {
  const result = proposal(), originalText = result.draft.materials[0].plainText;
  const video = item("Procurement evidence and decision making", "https://archive.org/details/procurement-evidence", "video");
  const book = item("Procurement evidence for decision making", "https://openstax.org/details/books/procurement", "book");
  const seen: string[] = [];
  await discoverCourseSectionResources(result, { videos: true, readings: true }, async (query, type) => {
    seen.push(`${type}:${query}`);
    return { resources: type === "video" ? [item("MIT learning collection", "https://ocw.mit.edu/", "video"), video] : [book], warnings: [] };
  });
  assert.equal(result.draft.materials[0].plainText, originalText);
  const placedVideo = result.draft.materials.find(material => material.externalUrl === video.url);
  const placedBook = result.draft.materials.find(material => material.externalUrl === book.url);
  assert.equal(placedVideo?.url, "https://archive.org/embed/procurement-evidence");
  assert.deepEqual(placedVideo?.outcomeIds, result.draft.materials[0].outcomeIds);
  assert.equal(placedVideo?.accessibilityChecked, false);
  assert.equal(placedVideo?.alignmentConfirmed, false);
  assert.equal(placedVideo?.required, false);
  assert.equal(placedBook?.sectionId, placedVideo?.sectionId);
  assert.deepEqual([result.sectionSuggestions[0].resources?.video, result.sectionSuggestions[0].resources?.reading], ["found", "found"]);
  assert.ok(seen.every(query => /procurement/.test(query)));
});

test("missing or failed searches are visible and do not discard the generated lesson", async () => {
  const result = proposal(), count = result.draft.materials.length;
  await discoverCourseSectionResources(result, { videos: true, readings: true }, async (_query, type) => {
    if (type === "video") throw new Error("provider failure");
    return { resources: [item("Unrelated neural network", "https://example.org/article/neural-network", "article")], warnings: [] };
  });
  assert.equal(result.draft.materials.length, count);
  assert.equal(result.sectionSuggestions[0].resources?.video, "unavailable");
  assert.equal(result.sectionSuggestions[0].resources?.reading, "missing");
  assert.match(result.warnings.join(" "), /no suitable video/i);
  const disabled = proposal();
  await discoverCourseSectionResources(disabled, { videos: false, readings: false }, async () => { throw new Error("must not search"); });
  assert.equal(disabled.sectionSuggestions[0].resources?.video, "skipped");
  assert.equal(disabled.sectionSuggestions[0].resources?.reading, "skipped");
});

test("section-specific search terms are not crowded out by generic section headings", async () => {
  const result = proposal(), searches: string[] = [];
  result.sectionSuggestions[0].youtubeSearchUrl = "https://www.youtube.com/results?search_query=online+facilitation+teachers";
  result.sectionSuggestions[0].openResourceQuery = "online facilitation university teachers";
  await discoverCourseSectionResources(result, { videos: true, readings: true }, async (query, type) => {
    searches.push(`${type}:${query}`);
    return { resources: [], warnings: [] };
  }, { title: "Teach engaging online lessons", description: "Facilitate online university teaching" });
  assert.ok(searches.every(query => query.includes("facilitation")));
  assert.deepEqual(searches.map(query => query.split(":")[0]).sort(), ["reading", "video"]);
});

test("homepages and broad search pages cannot masquerade as specific resources", () => {
  for (const url of ["https://ocw.mit.edu/", "https://example.org/search?q=teaching", "https://example.org/resources", "https://www.youtube.com/results?search_query=teaching"]) assert.equal(isSpecificResourceLink(url), false);
  for (const url of ["https://openstax.org/details/books/biology", "https://archive.org/details/lesson-123", "https://www.youtube.com/watch?v=aircAruvnKk", "https://example.org/article/evidence"]) assert.equal(isSpecificResourceLink(url), true);
  assert.equal(rankLessonResources([item("Course collection", "https://ocw.mit.edu/", "book")], "Procurement evidence", false).length, 0);
});

test("YouTube discovery asks for embeddable videos and accepts only actual video IDs", () => {
  const url = youtubeVideoUrl("online facilitation", "2024");
  assert.equal(url.searchParams.get("videoEmbeddable"), "true");
  assert.equal(url.searchParams.get("videoSyndicated"), "true");
  assert.equal(url.searchParams.has("key"), false);
  const results = youtubeVideos({ items: [{ id: { videoId: "aircAruvnKk" }, snippet: { title: "A real video", channelTitle: "Educator", publishedAt: "2024-01-01" } }, { id: { videoId: "not-a-valid-id" }, snippet: { title: "Invalid" } }] });
  assert.equal(results.length, 1);
  assert.equal(results[0].url, "https://www.youtube.com/watch?v=aircAruvnKk");
});

test("book catalogue records are distinguished from actual chapter pages", () => {
  assert.equal(isBookCataloguePage({ type: "book", url: "https://openlibrary.org/works/OL123W" }), true);
  assert.equal(isBookCataloguePage({ type: "book", url: "https://openstax.org/details/books/biology" }), true);
  assert.equal(isBookCataloguePage({ type: "book", url: "https://openstax.org/books/biology/pages/1-introduction" }), false);
  assert.equal(isBookCataloguePage({ type: "article", url: "https://example.org/article/123" }), false);
});

test("resource ranking recognises common forms of a lesson topic", () => {
  const book=item("Facilitating learning online", "https://openlibrary.org/works/OL123W", "book");
  const unrelated=item("Digital trade agreements", "https://example.org/book/trade", "book");
  assert.deepEqual(rankLessonResources([unrelated,book],"Online facilitation",false).map(resource=>resource.title),[book.title]);
});

test("manual searches keep meaningful course design and learning terms", () => {
  assert.equal(matchesResourceTopic("course design", "Industrial design"), false);
  assert.equal(matchesResourceTopic("course design", "Designing a course"), true);
  assert.equal(matchesResourceTopic("online learning", "Online trade negotiation"), false);
  assert.equal(matchesResourceTopic("online learning", "Learning online"), true);
});
