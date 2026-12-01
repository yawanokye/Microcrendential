"use client";

import { useEffect, useState } from "react";
import type { CourseMaterialRecord } from "@/lib/course-design";
import { isSpecificResourceLink, type LibraryResource } from "@/lib/open-library-policy";

import { educationalVideoEmbed, isBookCataloguePage } from "@/lib/lesson-resources";

export function LessonResourceAssistant({lesson,busy,onVideo,onReading,onBookLink}:{
  lesson?:CourseMaterialRecord; busy:boolean;
  onVideo:(resource:LibraryResource,embedUrl:string)=>void;
  onReading:(resource:LibraryResource)=>void;
  onBookLink:(resource:LibraryResource)=>void;
}) {
  const [query,setQuery]=useState(""),[searching,setSearching]=useState(false),[searched,setSearched]=useState(false);
  const [resources,setResources]=useState<LibraryResource[]>([]),[warnings,setWarnings]=useState<string[]>([]),[error,setError]=useState("");
  const [reviewed,setReviewed]=useState<string[]>([]),[videoPreview,setVideoPreview]=useState("");
  useEffect(()=>{setQuery((lesson?.sectionTitle || lesson?.title || "").replace(/^\s*\d+[.)]\s*/,"").slice(0,150));setResources([]);setReviewed([]);setSearched(false);setWarnings([]);setError("");setVideoPreview("");},[lesson?.id,lesson?.sectionTitle,lesson?.title]);
  const search=async()=>{
    if(query.trim().length<2)return;
    setSearching(true);setError("");setWarnings([]);setReviewed([]);setVideoPreview("");
    try {
      const response=await fetch("/api/library",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"search",query:query.trim(),page:1})});
      const result=await response.json() as {resources?:LibraryResource[];warnings?:string[];error?:string};
      if(!response.ok)throw new Error(result.error || "The resource search could not be completed.");
      setResources((result.resources || []).filter(item=>isSpecificResourceLink(item.url)));setWarnings(result.warnings||[]);setSearched(true);
    } catch(e) {setError(e instanceof Error?e.message:"The resource search could not be completed.");}
    finally {setSearching(false);}
  };
  return <section className="lesson-resource-assistant" aria-labelledby="lesson-resource-title">
    <h4 id="lesson-resource-title">Find videos and open readings for this lesson</h4>
    <p>Search educational collections using the lesson topic. Review each original source and its reuse terms before adding it. A source-based reading is drafted by AI and remains editable.</p>
    <div className="lesson-resource-search"><label>Search terms<input value={query} maxLength={150} onChange={e=>setQuery(e.target.value)} /></label><button type="button" disabled={!lesson||searching||busy||query.trim().length<2} onClick={()=>void search()}>{searching?"Searching…":"Find learning resources"}</button></div>
    {error&&<p role="alert">{error}</p>}{warnings.map(w=><p role="status" key={w}>{w}</p>)}
    {searched&&!resources.length&&<p>No resources found. Try a broader topic.</p>}
    <div className="lesson-resource-results">{resources.map(resource=>{
      const video=resource.type==="video",embed=video?educationalVideoEmbed(resource):"",isReviewed=reviewed.includes(resource.id),catalogue=isBookCataloguePage(resource);
      return <article key={resource.id}><h5>{resource.title}</h5><p>{video?"Video":resource.type.replaceAll("-"," ")} · {resource.source}{resource.year?` · ${resource.year}`:""}</p><p>{resource.authors.join(", ")||"Author information at source"}</p><p>Licence or reuse terms: {resource.license}. Check the original source.</p>
        <div className="studio-inline-actions"><a href={resource.url} target="_blank" rel="noopener noreferrer">Open original source</a>{embed&&<button type="button" onClick={()=>setVideoPreview(videoPreview===resource.id?"":resource.id)}>{videoPreview===resource.id?"Hide video preview":"Preview video"}</button>}</div>
        {embed&&videoPreview===resource.id&&<iframe src={embed} title={`Preview ${resource.title}`} loading="lazy" allowFullScreen />}
        <label className="lesson-resource-confirm"><input type="checkbox" checked={isReviewed} onChange={e=>setReviewed(current=>e.target.checked?[...current,resource.id]:current.filter(id=>id!==resource.id))}/>I reviewed the source, its relevance and the terms for this educational use.</label>
        {video ? <button type="button" disabled={!isReviewed||!embed||busy} onClick={()=>onVideo(resource,embed)}>Add video to this section</button> : catalogue ? <><p>This link opens a book record. To create notes from a chapter, open the book and upload or paste the chapter text.</p><button type="button" disabled={!isReviewed||busy} onClick={()=>onBookLink(resource)}>Add book link to this section</button></> : <button type="button" disabled={!isReviewed||busy} onClick={()=>onReading(resource)}>Create a source-based reading</button>}
        {video&&!embed&&<p>This video cannot be embedded automatically. Open the original source to review it.</p>}
      </article>;
    })}</div>
  </section>;
}
