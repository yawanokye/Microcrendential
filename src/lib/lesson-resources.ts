import type { LibraryResource } from "./open-library-policy";

/** A catalogue record describes a book but is not the book's chapter text. */
export function isBookCataloguePage(resource: Pick<LibraryResource,"url" | "type">) {
  if (resource.type !== "book") return false;
  try {
    const url = new URL(resource.url), host = url.hostname.replace(/^www\./, "");
    return host === "openlibrary.org" && /^\/(?:works|books)\//.test(url.pathname)
      || host === "openstax.org" && /^\/details\/books\//.test(url.pathname);
  } catch { return false; }
}

/** Recognise only canonical video sites; never frame an arbitrary search result. */
export function educationalVideoEmbed(resource: Pick<LibraryResource,"url">) {
  try {
    const url = new URL(resource.url);
    if (url.protocol !== "https:" || url.username || url.password) return "";
    if (url.hostname === "archive.org") {
      const match = url.pathname.match(/^\/details\/([a-zA-Z0-9_.-]+)\/?$/);
      return match ? `https://archive.org/embed/${match[1]}` : "";
    }
    let id = "";
    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) {
      id = url.pathname === "/watch" ? url.searchParams.get("v") || "" : url.pathname.match(/^\/(?:embed|shorts)\/([\w-]{11})\/?$/)?.[1] || "";
    } else if (url.hostname === "youtu.be") id = url.pathname.match(/^\/([\w-]{11})\/?$/)?.[1] || "";
    return /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : "";
  } catch { return ""; }
}
