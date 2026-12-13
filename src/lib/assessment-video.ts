const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com"]);

export function assessmentVideo(value?: string): { kind: "youtube" | "file"; url: string } | null {
  if (!value) return null;
  if (value.startsWith("/api/course-materials?key=")) {
    const key = new URLSearchParams(value.split("?")[1]).get("key") || "";
    if (/^course-materials\/[a-zA-Z0-9/_.-]+$/.test(key)) return { kind: "file", url: `/api/course-materials?key=${encodeURIComponent(key)}` };
    return null;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (youtubeHosts.has(url.hostname)) {
      const id = url.hostname === "youtu.be" ? url.pathname.split("/")[1] : url.searchParams.get("v") || url.pathname.match(/^\/(?:embed|shorts)\/([a-zA-Z0-9_-]+)/)?.[1];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? { kind: "youtube", url: `https://www.youtube-nocookie.com/embed/${id}` } : null;
    }
    if (/\.(mp4|webm|ogv)$/i.test(url.pathname)) return { kind: "file", url: url.toString() };
  } catch { /* An unusable source can still be reviewed as text. */ }
  return null;
}

export function assessmentClipEmbed(url: string, start?: number, end?: number) {
  const clip = new URL(url);
  if (Number.isFinite(start) && Number(start) > 0) clip.searchParams.set("start", String(Math.floor(Number(start))));
  if (Number.isFinite(end) && Number(end) > Number(start || 0)) clip.searchParams.set("end", String(Math.ceil(Number(end))));
  clip.searchParams.set("rel", "0");
  return clip.toString();
}
