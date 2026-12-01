import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {safeLibraryUrl,resourceFromOpenAlex,normalizeLibraryResource,libraryCitation} from '../src/lib/open-library-policy';
process.env.DATA_DIR=mkdtempSync(join(tmpdir(),'ucc-library-unit-'));process.env.SQLITE_PATH=join(process.env.DATA_DIR,'test.sqlite');
test('Open library rejects executable and local reading URLs',()=>{for(const url of ['javascript:alert(1)','http://example.org','https://127.0.0.1/x','https://localhost/x','https://user:secret@example.org'])assert.equal(safeLibraryUrl(url),'');assert.ok(safeLibraryUrl('https://example.org/reading'));});
test('Only OA works with a reading link become catalogue results',()=>{assert.equal(resourceFromOpenAlex({open_access:{is_oa:false}}),null);assert.equal(resourceFromOpenAlex({open_access:{is_oa:true}}),null);const r=resourceFromOpenAlex({id:'https://openalex.org/W1',display_name:'A source',open_access:{is_oa:true,oa_url:'https://example.org/paper'},publication_year:2025});assert.equal(r?.year,2025);assert.ok(libraryCitation(r!).includes('2025'));});
test('Bookmarks, course readings, search cache and usage controls enforce account permissions',async()=>{const {getRawDb}=await import('../src/db/raw');const {libraryMutation,libraryData,searchLibrary}=await import('../src/lib/open-library');const db=getRawDb();db.exec("INSERT INTO users(email,full_name,role,status) VALUES('l@test','Learner','learner','active'),('f@test','Teacher','facilitator','active'),('x@test','Other','learner','active'),('a@test','Admin','admin','active');INSERT INTO course_drafts(code,title,created_by_email,status) VALUES('LIB1','Private course','f@test','active');INSERT INTO enrollments(user_email,course_code) VALUES('l@test','LIB1')");const learner={email:'l@test',role:'learner' as const},teacher={email:'f@test',role:'facilitator' as const},other={email:'x@test',role:'learner' as const},admin={email:'a@test',role:'admin' as const};const resource=normalizeLibraryResource({id:'r1',title:'Open reading',url:'https://example.org/paper',license:'CC BY'});await libraryMutation(learner,{action:'save',resource});assert.equal((await libraryData(learner)).bookmarks.length,1);assert.equal((await libraryData(other)).bookmarks.length,0);await assert.rejects(libraryMutation(learner,{action:'add_reading',courseCode:'LIB1',resource}));await libraryMutation(teacher,{action:'add_reading',courseCode:'LIB1',resource,note:'Read first'});assert.equal((await libraryData(learner)).readings.length,1);assert.equal((await libraryData(other)).readings.length,0);db.exec("INSERT INTO offering_access(offering_kind,offering_code,visibility,updated_by) VALUES('course','LIB1','private','a@test')");assert.equal((await libraryData(learner)).readings.length,0);await assert.rejects(libraryMutation(teacher,{action:'settings',enabled:false,dailyLimit:10}));await libraryMutation(admin,{action:'settings',enabled:false,dailyLimit:10});await assert.rejects(searchLibrary(learner,'education','',''),/disabled/);await libraryMutation(admin,{action:'settings',enabled:true,dailyLimit:10});const original=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;return Response.json({results:[{id:'https://openalex.org/W1',display_name:'Research',open_access:{is_oa:true,oa_url:'https://example.org/paper'}}]});};try{assert.equal((await searchLibrary(learner,'education','','')).resources.length,1);assert.equal((await searchLibrary(other,'education','','')).cached,true);assert.equal(calls,5);await libraryMutation(admin,{action:'settings',enabled:true,dailyLimit:1});await assert.rejects(searchLibrary(learner,'another term','',''),/allowance/);await libraryMutation(admin,{action:'settings',enabled:true,dailyLimit:80});globalThis.fetch=async input=>{if(String(input).includes('openstax.org'))throw Error('Source down');return Response.json({results:[{id:'https://openalex.org/W2',display_name:'Available source',open_access:{is_oa:true,oa_url:'https://example.org/available'}}]});};const partial=await searchLibrary(learner,'partial source','','');assert.equal(partial.resources.length,1);assert.ok(partial.warnings.some((w:string)=>w.includes('OpenStax')));}finally{globalThis.fetch=original;}});

test('Book and video adapters preserve formats and reject unlicensed videos',async()=>{const {openStaxResources,archiveVideos,archiveVideoUrl}=await import('../src/lib/library-media');assert.equal(openStaxResources({items:[{id:1,title:'Python book',meta:{html_url:'https://openstax.org/details/books/python'}}]})[0].type,'book');assert.equal(archiveVideos({response:{docs:[{identifier:'test-video',collection:['mit_ocw'],title:'Lecture',licenseurl:'https://creativecommons.org/licenses/by/4.0/'}]}})[0].type,'video');assert.equal(archiveVideos({response:{docs:[{identifier:'test-video',title:'Lecture'}]}}).length,0);assert.ok(archiveVideoUrl('python OR *:*','2024').searchParams.get('q')?.includes('year:2024'));});

test('Discovery returns specific publicly readable books, not borrow-only records or collection pages',async()=>{
  const {openLibraryBooks,openLibraryBookUrl}=await import('../src/lib/library-media');
  const books=openLibraryBooks({docs:[
    {key:'/works/OL123W',title:'A public teaching book',ebook_access:'public',author_name:['Author']},
    {key:'/works/OL124W',title:'A borrowed book',ebook_access:'borrowable'},
    {key:'/search',title:'A search page',ebook_access:'public'},
    {key:'/works/OL125W',title:'',ebook_access:'public'}
  ]});
  assert.equal(books.length,1);
  assert.equal(books[0].url,'https://openlibrary.org/works/OL123W');
  assert.match(books[0].license,/check reuse rights/i);
  const query=openLibraryBookUrl('online education','2024',2);
  assert.match(query.searchParams.get('q')||'',/ebook_access:public/);
  assert.match(query.searchParams.get('q')||'',/first_publish_year:2024/);
  assert.equal(query.searchParams.get('page'),'2');
});

test('Video discovery includes declared open videos outside selected collections and ranks titles',async()=>{
  const {archiveVideos,archiveVideoUrl}=await import('../src/lib/library-media');
  const videos=archiveVideos({response:{docs:[
    {identifier:'other',title:'A general video',description:'Online facilitation',licenseurl:'https://creativecommons.org/licenses/by/4.0/'},
    {identifier:'lesson',title:'Online facilitation for teachers',licenseurl:'https://creativecommons.org/licenses/by-sa/4.0/'},
    {identifier:'private',title:'Online facilitation',licenseurl:'https://example.com/licence'},
    {identifier:'../evil',title:'Online facilitation',licenseurl:'https://creativecommons.org/licenses/by/4.0/'}
  ]}},'online facilitation');
  assert.deepEqual(videos.map(v=>v.id),['archive:lesson','archive:other']);
  assert.equal(videos[0].url,'https://archive.org/details/lesson');
  assert.doesNotMatch(archiveVideoUrl('online facilitation','').searchParams.get('q')||'',/collection:/);
});

test('Specific topic searches reject unrelated catalogue and video results',async()=>{
  const {openLibraryBooks,archiveVideos}=await import('../src/lib/library-media');
  const books=openLibraryBooks({docs:[
    {key:'/works/OL1W',title:'Facilitating learning online',ebook_access:'public'},
    {key:'/works/OL2W',title:'Opera',subject:['Latin poetry'],ebook_access:'public'}
  ]},'online facilitation');
  assert.deepEqual(books.map(book=>book.title),['Facilitating learning online']);
  const videos=archiveVideos({response:{docs:[
    {identifier:'teaching',title:'Online facilitation for teachers',licenseurl:'https://creativecommons.org/licenses/by/4.0/'},
    {identifier:'trade',title:'Digital trade agreements',description:'An online discussion about international trade',licenseurl:'https://creativecommons.org/licenses/by/4.0/'}
  ]}},'online facilitation');
  assert.deepEqual(videos.map(video=>video.id),['archive:teaching']);
});

test('Public book results remain available when the research provider rejects a request',async()=>{
  const {searchLibrary}=await import('../src/lib/open-library');
  const original=globalThis.fetch;
  globalThis.fetch=async input=>{
    if(String(input).includes('api.openalex.org'))return new Response('',{status:429});
    if(String(input).includes('openlibrary.org'))return Response.json({docs:[{key:'/works/OL77W',title:'Online teaching practice',ebook_access:'public'}]});
    throw new Error('Unexpected provider');
  };
  try {
    const result=await searchLibrary({email:'l@test',role:'learner'},'online teaching practice','','reading');
    assert.equal(result.resources[0]?.url,'https://openlibrary.org/works/OL77W');
    assert.ok(result.warnings.some(w=>/allowance was reached/.test(w)));
  } finally { globalThis.fetch=original; }
});
