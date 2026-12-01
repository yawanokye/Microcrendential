import { requireActiveProfile } from "@/lib/accounts";
import { isSpecificResourceLink } from "@/lib/open-library-policy";
import { searchLibrary, LibraryError } from "@/lib/open-library";
import { educationalVideoEmbed } from "@/lib/lesson-resources";

type LearningResource = {
  type: "Watch" | "Read" | "Code";
  title: string;
  source: string;
  license: string;
  url: string;
  externalUrl: string;
};

export async function GET(request: Request) {
  const account = await requireActiveProfile(["facilitator", "admin"]);
  if (account.error) return account.error;
  const url = new URL(request.url);
  const youtubeUrl = url.searchParams.get("youtubeUrl")?.trim();

  if (youtubeUrl) {
    const match = youtubeUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
    if (!match) return Response.json({ error: "Enter a valid YouTube video URL." }, { status: 400 });
    let title = "YouTube learning video";
    let source = "YouTube";
    try {
      const response = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${match[1]}`)}&format=json`);
      if (response.ok) {
        const metadata = await response.json() as { title?: string; author_name?: string };
        title = metadata.title ?? title;
        source = metadata.author_name ? `${metadata.author_name} · YouTube` : source;
      }
    } catch { /* The embed remains usable even when metadata lookup is unavailable. */ }
    return Response.json({ resource: { type: "Watch", title, source, license: "YouTube terms", url: `https://www.youtube-nocookie.com/embed/${match[1]}`, externalUrl: `https://www.youtube.com/watch?v=${match[1]}` } satisfies LearningResource });
  }

  const query = url.searchParams.get("q")?.trim() ?? "";
  if (query.length < 2) return Response.json({ error: "Enter at least two search characters." }, { status: 400 });

  try {
    const result = await searchLibrary(account.profile!, query, "", "");
    const resources: LearningResource[] = result.resources.flatMap(resource => {
      if (!isSpecificResourceLink(resource.url)) return [];
      const video = resource.type === "video";
      const frame = video ? educationalVideoEmbed(resource) : resource.url;
      if (!frame) return [];
      return [{ type: video ? "Watch" : "Read", title: resource.title, source: resource.source, license: resource.license, url: frame, externalUrl: resource.url }];
    });
    return Response.json({ resources, errors: result.warnings, youtubeSearchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}` });
  } catch (error) {
    return Response.json({ error: error instanceof LibraryError ? error.message : "Online search could not be completed." }, { status: error instanceof LibraryError ? error.status : 500 });
  }
}
