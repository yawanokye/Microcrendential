import {normalizeLibraryResource,safeLibraryUrl,type LibraryResource} from './open-library-policy';
import {matchingTerms,matchesResourceTopic,relevanceTerms} from './resource-relevance';
export function openStaxResources(body:{items?:{id:number;title:string;meta?:{html_url?:string}}[]}):LibraryResource[]{return(body.items||[]).flatMap(b=>{const url=safeLibraryUrl(b.meta?.html_url);if(!url||new URL(url).hostname!=='openstax.org')return[];return[normalizeLibraryResource({id:'openstax:'+b.id,title:b.title,url,type:'book',source:'OpenStax',authors:['OpenStax'],license:'See the textbook’s Creative Commons licence'})];});}
export function archiveVideos(body:{response?:{docs?:Record<string,unknown>[]}}, query = ''):LibraryResource[]{
  const words=relevanceTerms(query);
  return (body.response?.docs||[]).flatMap(d=>{
    const licenses=(Array.isArray(d.licenseurl)?d.licenseurl:[d.licenseurl]).map(String);
    const licence=licenses.find(l=>/^https?:\/\/(?:www\.)?creativecommons\.org\/(licenses\/[a-z-]+\/[\d.]+|publicdomain\/(zero|mark)\/[\d.]+)\/?$/.test(l));
    if(!licence||!/^[-a-zA-Z0-9_.]+$/.test(String(d.identifier))||typeof d.title!=='string'||!d.title.trim())return[];
    const description=(Array.isArray(d.description)?d.description.join(' '):String(d.description||'')).replace(/<[^>]*>/g,' ').slice(0,4000);
    const resource=normalizeLibraryResource({id:'archive:'+d.identifier,title:d.title,url:'https://archive.org/details/'+d.identifier,authors:Array.isArray(d.creator)?d.creator:d.creator?[d.creator]:[],year:d.year,type:'video',source:'Internet Archive',license:licence.replace(/^http:/,'https:'),abstract:description});
    const titleMatches=matchingTerms(words,resource.title);
    if((words.length&&!titleMatches)||!matchesResourceTopic(query,`${resource.title} ${resource.abstract}`))return[];
    const score=titleMatches*3+matchingTerms(words,resource.abstract);
    return [{resource,score}];
  }).sort((a,b)=>b.score-a.score).map(item=>item.resource);
}
export function archiveVideoUrl(query:string,year:string){const url=new URL('https://archive.org/advancedsearch.php');const words=query.match(/[\p{L}\p{N}]+/gu)||[];url.searchParams.set('q',words.map(w=>'"'+w+'"').join(' AND ')+' AND mediatype:movies AND licenseurl:*creativecommons.org*'+(year?' AND year:'+year:''));url.searchParams.set('output','json');url.searchParams.set('rows','12');for(const f of ['identifier','title','creator','year','licenseurl','description'])url.searchParams.append('fl[]',f);return url;}

/** Public-readable is availability, not a grant of reuse rights. Link to each work itself. */
export function openLibraryBooks(body:{docs?:Record<string,unknown>[]},query=''):LibraryResource[]{return(body.docs||[]).flatMap(d=>{
  const key=String(d.key||'').replace(/^\/?works\//,'');
  if(d.ebook_access!=='public'||!/^OL\d+W$/.test(key)||typeof d.title!=='string'||!d.title.trim())return[];
  const subjects=Array.isArray(d.subject)?d.subject.slice(0,50).join(' '):'';
  const words=relevanceTerms(query);
  if((words.length&&!matchingTerms(words,d.title))||!matchesResourceTopic(query,`${d.title} ${subjects}`))return[];
  return [normalizeLibraryResource({id:'openlibrary:'+key,title:d.title,url:'https://openlibrary.org/works/'+key,authors:Array.isArray(d.author_name)?d.author_name:[],year:d.first_publish_year,type:'book',source:'Open Library',license:'Publicly readable according to Open Library; check reuse rights',subject:Array.isArray(d.subject)?d.subject.slice(0,5).join(', '):''})];
});}
export function openLibraryBookUrl(query:string,year:string,page:number){const url=new URL('https://openlibrary.org/search.json');const words=query.match(/[\p{L}\p{N}]+/gu)||[];url.searchParams.set('q',words.map(w=>'"'+w+'"').join(' ')+' ebook_access:public'+(year?' first_publish_year:'+year:''));url.searchParams.set('fields','key,title,author_name,first_publish_year,ebook_access,subject');url.searchParams.set('limit','12');url.searchParams.set('page',String(page));return url;}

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
