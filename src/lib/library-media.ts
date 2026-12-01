import {normalizeLibraryResource,safeLibraryUrl,type LibraryResource} from './open-library-policy';
export function openStaxResources(body:{items?:{id:number;title:string;meta?:{html_url?:string}}[]}):LibraryResource[]{return(body.items||[]).flatMap(b=>{const url=safeLibraryUrl(b.meta?.html_url);if(!url||new URL(url).hostname!=='openstax.org')return[];return[normalizeLibraryResource({id:'openstax:'+b.id,title:b.title,url,type:'book',source:'OpenStax',authors:['OpenStax'],license:'See the textbook’s Creative Commons licence'})];});}
export function archiveVideos(body:{response?:{docs?:Record<string,unknown>[]}}):LibraryResource[]{return(body.response?.docs||[]).flatMap(d=>{const licenses=(Array.isArray(d.licenseurl)?d.licenseurl:[d.licenseurl]).map(String);const licence=licenses.find(l=>/^https?:\/\/(?:www\.)?creativecommons\.org\/(licenses\/[a-z-]+\/[\d.]+|publicdomain\/(zero|mark)\/[\d.]+)\/?$/.test(l));if(!licence||!Array.isArray(d.collection)||!d.collection.some(c=>['mit_ocw','khanacademy','nptel','europython'].includes(String(c)))||!/^[-a-zA-Z0-9_.]+$/.test(String(d.identifier)))return[];return[normalizeLibraryResource({id:'archive:'+d.identifier,title:d.title,url:'https://archive.org/details/'+d.identifier,authors:Array.isArray(d.creator)?d.creator:d.creator?[d.creator]:[],year:d.year,type:'video',source:'Internet Archive',license:licence.replace(/^http:/,'https:')})];});}
export function archiveVideoUrl(query:string,year:string){const url=new URL('https://archive.org/advancedsearch.php');const words=query.match(/[\p{L}\p{N}]+/gu)||[];url.searchParams.set('q',words.map(w=>'"'+w+'"').join(' AND ')+' AND mediatype:movies AND (collection:mit_ocw OR collection:khanacademy OR collection:nptel OR collection:europython) AND licenseurl:*creativecommons.org*'+(year?' AND year:'+year:''));url.searchParams.set('output','json');url.searchParams.set('rows','12');for(const f of ['identifier','title','creator','year','licenseurl','collection'])url.searchParams.append('fl[]',f);return url;}

/** Only video IDs returned by the YouTube API are converted to canonical links. */
export function youtubeVideos(body: { items?: Array<{ id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string; publishedAt?: string; description?: string } }> }): LibraryResource[] {
  return (body.items || []).flatMap(item => {
    const id = item.id?.videoId, title = item.snippet?.title?.trim();
    if (!id || !/^[\w-]{11}$/.test(id) || !title) return [];
    const channel = item.snippet?.channelTitle?.trim() || "YouTube";
    return [normalizeLibraryResource({ id: `youtube:${id}`, title, url: `https://www.youtube.com/watch?v=${id}`, authors: [channel], year: Number(item.snippet?.publishedAt?.slice(0, 4)) || null, type: "video", source: `${channel} · YouTube`, license: "YouTube terms; verify reuse and accessibility", abstract: item.snippet?.description || "" })];
  });
}

export function youtubeVideoUrl(query: string, year: string) {
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("q", query);
  url.searchParams.set("maxResults", "12");
  url.searchParams.set("videoEmbeddable", "true");
  url.searchParams.set("videoSyndicated", "true");
  url.searchParams.set("safeSearch", "strict");
  if (year) { url.searchParams.set("publishedAfter", `${year}-01-01T00:00:00Z`); url.searchParams.set("publishedBefore", `${Number(year) + 1}-01-01T00:00:00Z`); }
  return url;
}
