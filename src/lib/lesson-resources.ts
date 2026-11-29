import type { LibraryResource } from "./open-library-policy";

/** Only Internet Archive item URLs are converted to an embeddable player. */
export function educationalVideoEmbed(resource: Pick<LibraryResource,"url">) {
  try {
    const url = new URL(resource.url);
    if (url.protocol !== "https:" || url.hostname !== "archive.org" || url.username || url.password) return "";
    const match = url.pathname.match(/^\/details\/([a-zA-Z0-9_.-]+)\/?$/);
    return match ? `https://archive.org/embed/${match[1]}` : "";
  } catch { return ""; }
}
