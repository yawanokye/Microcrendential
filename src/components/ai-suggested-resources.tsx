"use client";
import { useEffect, useState } from "react";
import type { CourseAiProposal } from "@/lib/course-ai";
import { safeLibraryUrl, type LibraryResource } from "@/lib/open-library-policy";

type Suggestion = CourseAiProposal["sectionSuggestions"][number];
type SearchState = { results: LibraryResource[]; errors: string[]; done: boolean };

/** Search real catalogues, never manufacture links or add a result without the author's choice. */
export function AiSuggestedResources({ suggestions, onAdd }: { suggestions: Suggestion[]; onAdd: (sectionId: string, resource: LibraryResource) => void }) {
  const [states, setStates] = useState<Record<string, SearchState>>({});
  const [added, setAdded] = useState<string[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    async function search() {
      for (const suggestion of suggestions) {
        const results: LibraryResource[] = [], errors: string[] = [];
        let videoQuery = suggestion.sectionTitle;
        try { videoQuery = new URL(suggestion.youtubeSearchUrl).searchParams.get("search_query") || videoQuery; } catch { /* Older proposals may not include a search URL. */ }
        const searches = [{ type: "book", query: suggestion.openResourceQuery }, { type: "article", query: suggestion.openResourceQuery }, { type: "video", query: videoQuery }];
        for (const item of searches) {
          if (controller.signal.aborted) return;
          try {
            const response = await fetch("/api/library", { method: "POST", headers: { "content-type": "application/json" }, signal: controller.signal, body: JSON.stringify({ action: "search", query: (item.query || suggestion.sectionTitle).slice(0, 180), type: item.type }) });
            const data = await response.json() as { resources?: LibraryResource[]; warnings?: string[]; error?: string };
            if (!response.ok) throw new Error(data.error || "Search unavailable.");
            for (const resource of (data.resources || []).filter(resource => resource.type === item.type && safeLibraryUrl(resource.url)).slice(0, 3)) {
              if (!results.some(existing => existing.url === resource.url)) results.push(resource);
            }
            if (data.warnings?.length) errors.push(...data.warnings);
          } catch (error) {
            if (controller.signal.aborted) return;
            errors.push(`${item.type}: ${error instanceof Error ? error.message : "Search unavailable."}`);
          }
        }
        if (!controller.signal.aborted) setStates(current => ({ ...current, [suggestion.sectionId]: { results, errors, done: true } }));
      }
    }
    void search();
    return () => controller.abort();
  }, [suggestions]);
  return <section className="ai-suggested-resources" aria-labelledby="ai-suggested-resources-title">
    <h4 id="ai-suggested-resources-title" tabIndex={-1}>Suggested books, articles and videos</h4>
    <p>Searching open catalogues for each section. Open each result and check its relevance, licence and accessibility. Add only resources you want in the draft.</p>
    {suggestions.map(suggestion => {
      const state = states[suggestion.sectionId];
      return <details key={suggestion.sectionId}><summary>{suggestion.sectionTitle} · {!state?.done ? "Searching…" : `${state.results.length} suggestions`}</summary>
        {!state?.done ? <p role="status">Searching for open resources…</p> : <>
          {state.errors.map((error, index) => <p key={index} role="status">{error}</p>)}
          {!state.results.length && <p>No resources found. Try the library search in the course editor.</p>}
          <ul>{state.results.map(resource => { const key = `${suggestion.sectionId}:${resource.url}`; return <li key={key}>
            <a href={resource.url} target="_blank" rel="noopener noreferrer">{resource.title}</a> · {resource.type} · {resource.source} · {resource.license}
            <button type="button" disabled={added.includes(key)} onClick={() => { onAdd(suggestion.sectionId, resource); setAdded(current => [...current, key]); }}>{added.includes(key) ? "Added to review" : "Add to draft review"}</button>
          </li>; })}</ul>
        </>}
      </details>;
    })}
  </section>;
}
