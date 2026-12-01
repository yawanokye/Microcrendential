const commonWords = new Set(["about", "after", "against", "along", "during", "each", "first", "following", "from", "their", "these", "through", "using", "what", "when", "with", "your"]);
const genericWords = new Set(["basic", "course", "create", "design", "develop", "effective", "example", "foundation", "foundations", "guide", "help", "introduction", "learner", "learners", "learning", "lesson", "lessons", "module", "overview", "practice", "provide", "section", "skills", "student", "students", "video"]);

function root(word: string) {
  let value = word.toLowerCase();
  if (value.length > 5 && /s$/.test(value) && !/(ss|is|us)$/.test(value)) value = value.slice(0, -1);
  for (let i = 0; i < 2; i++) {
    const shorter = value.length >= 7 ? value.replace(/(?:ing|ion|or|er|ed|al)$/, "") : value;
    if (shorter === value || shorter.length < 4) break;
    value = shorter;
  }
  return value;
}

/** This is only a metadata match; facilitators still review the source itself. */
export function relevanceTerms(text: string, ignoreGeneric = false) {
  return [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
    .filter(word => (word.length >= 4 || word === "ai") && !commonWords.has(word) && !(ignoreGeneric && genericWords.has(word)))
    .map(root))];
}

export function matchingTerms(query: string[], text: string) {
  const candidates = new Set(relevanceTerms(text));
  return query.filter(word => candidates.has(word)).length;
}

export function matchesResourceTopic(query: string, text: string) {
  const terms = relevanceTerms(query);
  return !terms.length || matchingTerms(terms, text) >= Math.min(2, terms.length);
}
