"use client";
import { useEffect, useState } from "react";
import type { CourseAiProposal } from "@/lib/course-ai";
import { isSpecificResourceLink, type LibraryResource } from "@/lib/open-library-policy";
import { educationalVideoEmbed } from "@/lib/lesson-resources";

type Suggestion = CourseAiProposal["sectionSuggestions"][number];
type SearchState = { results: LibraryResource[]; errors: string[]; done: boolean };

export function AiSuggestedResources({ suggestions, includedUrls, onAdd }: { suggestions: Suggestion[]; includedUrls: string[]; onAdd: (sectionId: string, resource: LibraryResource) => void }) {
  const [states, setStates] = useState<Record<string, SearchState>>({});
  const [preview, setPreview] = useState("");
  const [queries, setQueries] = useState<Record<string, string>>({});

  useEffect(() => {
    const controller = new AbortController();
    async function loadLegacy() {
      for (const suggestion of suggestions) {
        if (suggestion.resources) {
          setStates(current => ({ ...current, [suggestion.sectionId]: { results: suggestion.resources!.items, errors: suggestion.resources!.warnings, done: true } }));
        } else {
          await searchSection(suggestion, controller.signal);
        }
      }
    }
    async function searchSection(suggestion: Suggestion, signal: AbortSignal) {
      const state = await findResources(suggestion, signal);
      if (!signal.aborted) setStates(current => ({ ...current, [suggestion.sectionId]: state }));
    }
    void loadLegacy();
    return () => controller.abort();
  }, [suggestions]);

  const searchAgain = async (suggestion: Suggestion) => {
    setStates(current => ({ ...current, [suggestion.sectionId]: { results: [], errors: [], done: false } }));
    const state = await findResources(suggestion, undefined, queries[suggestion.sectionId] ?? suggestion.sectionTitle);
    setStates(current => ({ ...current, [suggestion.sectionId]: state }));
  };
  return <section className="ai-suggested-resources" aria-labelledby="ai-suggested-resources-title">
    <h4 id="ai-suggested-resources-title" tabIndex={-1}>Suggested books, articles and videos</h4>
    <p>Suggestions are specific resources, not general collection pages. Review their content, relevance, licence and accessibility before using them.</p>
    {suggestions.map(suggestion => {
      const state = states[suggestion.sectionId], saved = suggestion.resources;
      const addedVideo = state?.results.some(resource => resource.type === "video" && includedUrls.includes(`${suggestion.sectionId}:${resource.url}`));
      const addedReading = state?.results.some(resource => resource.type !== "video" && includedUrls.includes(`${suggestion.sectionId}:${resource.url}`));
      return <details key={suggestion.sectionId} open={Boolean(saved && (saved.video === "missing" || saved.video === "unavailable" || saved.reading === "missing" || saved.reading === "unavailable"))}>
        <summary>{suggestion.sectionTitle} · {!state?.done ? "Searching…" : `${state.results.length} suggestions`}</summary>
        {!state?.done ? <p role="status">Searching for specific resources…</p> : <>
          {saved && !addedVideo && (saved.video === "missing" || saved.video === "unavailable") && <p className="ai-resource-attention" role="status">Video needs attention: no suitable video was added.</p>}
          {saved && !addedReading && (saved.reading === "missing" || saved.reading === "unavailable") && <p className="ai-resource-attention" role="status">Reading needs attention: no suitable reading was added.</p>}
          {saved && saved.video === "skipped" && saved.reading === "skipped" && <p>Automatic resource search was switched off for this course.</p>}
          {state.errors.map((error, index) => <p key={index} role="status">{error}</p>)}
          {!state.results.length && <p>No specific resources found for this section. Search again or add one in the course editor.</p>}
          <ul>{state.results.map(resource => {
            const key = `${suggestion.sectionId}:${resource.url}`, included = includedUrls.includes(key), embed = resource.type === "video" ? educationalVideoEmbed(resource) : "";
            return <li key={key}>
              <a href={resource.url} target="_blank" rel="noopener noreferrer">{resource.title}</a> · {resource.type}{resource.authors.length && !resource.source.toLowerCase().includes(resource.authors.join(", ").toLowerCase()) ? ` · ${resource.authors.join(", ")}` : ""}{resource.year ? ` · ${resource.year}` : ""} · {resource.source} · {resource.license}
              {included ? <span> Included in course review</span> : <button type="button" onClick={() => onAdd(suggestion.sectionId, resource)}>Add to draft review</button>}
              {embed && <button type="button" onClick={() => setPreview(preview === key ? "" : key)}>{preview === key ? "Hide video preview" : "Preview video"}</button>}
              {embed && preview === key && <iframe src={embed} title={`Preview ${resource.title}`} loading="lazy" allowFullScreen />}
            </li>;
          })}</ul>
          <label>Search keywords for {suggestion.sectionTitle}<input value={queries[suggestion.sectionId] ?? suggestion.sectionTitle} onChange={event => setQueries(current => ({ ...current, [suggestion.sectionId]: event.target.value }))}/></label>
          <button type="button" disabled={(queries[suggestion.sectionId] ?? suggestion.sectionTitle).trim().length < 2} onClick={() => void searchAgain(suggestion)}>Search for other specific resources</button>
        </>}
      </details>;
    })}
  </section>;
}

async function findResources(suggestion: Suggestion, signal?: AbortSignal, queryOverride?: string): Promise<SearchState> {
  const results: LibraryResource[] = [], errors: string[] = [];
  let videoQuery = suggestion.sectionTitle;
  try { videoQuery = new URL(suggestion.youtubeSearchUrl).searchParams.get("search_query") || videoQuery; } catch { /* Older proposals may not include a search URL. */ }
  const searches = [{ type: "book", query: queryOverride || suggestion.openResourceQuery }, { type: "article", query: queryOverride || suggestion.openResourceQuery }, { type: "video", query: queryOverride || videoQuery }];
  for (const item of searches) {
    if (signal?.aborted) break;
    try {
      const response = await fetch("/api/library", { method: "POST", headers: { "content-type": "application/json" }, signal, body: JSON.stringify({ action: "search", query: (item.query || suggestion.sectionTitle).slice(0, 180), type: item.type }) });
      const data = await response.json() as { resources?: LibraryResource[]; warnings?: string[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Search unavailable.");
      for (const resource of (data.resources || []).filter(resource => resource.type === item.type && isSpecificResourceLink(resource.url)).slice(0, 3)) {
        if (!results.some(existing => existing.url === resource.url)) results.push(resource);
      }
      if (data.warnings?.length) errors.push(...data.warnings);
    } catch (error) {
      if (signal?.aborted) break;
      errors.push(`${item.type}: ${error instanceof Error ? error.message : "Search unavailable."}`);
    }
  }
  return { results, errors, done: true };
}
