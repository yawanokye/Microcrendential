import assert from "node:assert/strict";
import test from "node:test";
import { suggestedResourceMaterial } from "../src/lib/ai-suggested-resource";
import type { LibraryResource } from "../src/lib/open-library-policy";

const resource: LibraryResource = { id: "open-book", title: "Open course book", authors: ["Author"], year: 2024, type: "book", subject: "Teaching", url: "https://example.org/book", doi: "", source: "Open collection", license: "CC BY", abstract: "" };
const section = { id: "section-1", title: "Teaching practice" };

test("selected open resources become optional, reviewable draft material in the correct section", () => {
  const material = suggestedResourceMaterial(resource, section, ["outcome-1"]);
  assert.equal(material?.externalUrl, resource.url);
  assert.equal(material?.sectionId, section.id);
  assert.deepEqual(material?.outcomeIds, ["outcome-1"]);
  assert.equal(material?.required, false);
  assert.equal(material?.accessibilityChecked, false);
  assert.equal(material?.alignmentConfirmed, false);
});

test("recognised Archive and YouTube video links become embedded players", () => {
  const video = suggestedResourceMaterial({ ...resource, type: "video", url: "https://archive.org/details/lesson-123" }, section, []);
  assert.equal(video?.url, "https://archive.org/embed/lesson-123");
  assert.equal(video?.externalUrl, "https://archive.org/details/lesson-123");
  assert.equal(video?.displayMode, "in_frame");
  const youtube = suggestedResourceMaterial({ ...resource, type: "video", url: "https://www.youtube.com/watch?v=aircAruvnKk" }, section, []);
  assert.equal(youtube?.url, "https://www.youtube-nocookie.com/embed/aircAruvnKk");
  assert.equal(youtube?.displayMode, "in_frame");
  assert.equal(suggestedResourceMaterial({ ...resource, url: "https://ocw.mit.edu/" }, section, []), null);
  assert.equal(suggestedResourceMaterial({ ...resource, url: "javascript:alert(1)" }, section, []), null);
});
