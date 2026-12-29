import test from 'node:test';
import assert from 'node:assert/strict';
import {directoryLink,worksLink,lookupArtists,mergeArtists,searchTerm,browsable} from '../app/artist-browser.js';
import {reviewSamples} from '../app/scan.js';
import {outputOf} from '../app/fusion.js';

const cdn='https://cdn.donmai.us/180x180/ab/ff/'+'a'.repeat(32)+'.jpg';
const post={id:91,rating:'g',preview_file_url:cdn,tag_string_artist:'kantoku',tag_string_general:'portrait'};
const prefs={online:true,channel:'server'}; // a page upgraded from v3.0
const vector=Array(79).fill(30);
const setup=()=>({
  notify(){},vectorize:()=>vector,prefs,manual:[],signal:new AbortController().signal,
  target:{index:{valid:556096,items:[{name:'kantoku'},{name:'wlop'}]},page:1,artistPages:{},vector,
    parts:[{name:'wlop',weight:.65},{name:'kantoku',weight:1}],online:{existing:[{id:10,vector}]}}
});
const checkPublic=(url,opts)=>{
  assert(['https://danbooru.donmai.us','https://cdn.donmai.us'].includes(new URL(url).origin));
  assert.equal(opts.credentials,'omit');assert(!opts.headers?.Authorization);
  assert.equal(opts.redirect,'error');assert.equal(opts.referrerPolicy,'no-referrer');
  assert(!opts.body);
};

test('artist links use a regular Danbooru web page, never include private material',()=>{
 const alias=new URL(directoryLink('画师: TONY Taka'));
 assert.equal(alias.origin,'https://danbooru.donmai.us');assert.equal(alias.pathname,'/artists');
 assert.equal(alias.searchParams.get('search[any_name_matches]'),'*tony_taka*');
 const works=new URL(worksLink('test_(artist)'));
 assert.equal(works.pathname,'/posts');assert.equal(works.searchParams.get('tags'),'rating:g test_(artist)');
 assert.equal(searchTerm('artist:監督'),'監督');
 for(const input of ['pst-invalid','dbru_invalid','https://other.example','abc?api_key=none']){
   assert(!directoryLink(input));assert(!worksLink(input));
 }
});

test('artist lookup ignores a legacy server setting and checks only public tags',async t=>{
 const calls=[];
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
   calls.push(new URL(url));checkPublic(url,opts);
   return Response.json([{name:'kantoku',category:1,post_count:765}]);
 });
 const search=await lookupArtists(prefs,{mode:'search',category:1,term:'kantoku'});
 const check=await lookupArtists(prefs,{mode:'verify',names:['kantoku']});
 assert(search.ok&&check.ok);
 assert.equal(calls.length,2);assert(calls.every(u=>u.pathname==='/tags.json'));
 assert.equal(calls[0].searchParams.get('search[category]'),'1');
 const local={hits:[{name:'kantoku',count:120},{name:'kantoku_1',count:6}]};
 const both=mergeArtists('kantoku',local,search);
 assert.equal(both.length,2);assert.equal(both[0].count,765);assert.equal(both[0].live,true);
 assert(!both[1].live);assert.deepEqual(mergeArtists('kantoku',local,{ok:false,error:'http403'}),local.hits);
});

test('offline and index-only modes never contact Danbooru',async t=>{
 let count=0;
 t.mock.method(globalThis,'fetch',async()=>{count++;return Response.json([])});
 for(const pref of [{online:false,channel:'browser'},{online:true,channel:'index'}]){
   assert.equal(browsable(pref),false);
   assert.equal((await lookupArtists(pref,{mode:'verify',names:['kantoku']})).error,'disabled');
   assert.equal((await reviewSamples({...setup(),prefs:pref})).code,'disabled');
 }
 assert.equal(count,0);
});

for(const [kind,code] of [[403,'http403'],[429,'rate'],['network','network'],['invalid','format']]){
 test('review '+kind+' keeps local matches, weights, existing samples and page without proxy retries',async t=>{
   const calls=[],options=setup(),snapshot=structuredClone(options.target);
   t.mock.method(globalThis,'fetch',async(url,opts)=>{
     calls.push(url);checkPublic(url,opts);
     if(kind==='network')throw TypeError('Failed to fetch');
     return kind==='invalid'?new Response('<html>'):new Response('',{status:kind});
   });
   const r=await reviewSamples(options);
   assert.equal(r.state,'unavailable');assert.equal(r.code,code);
   assert.deepEqual(options.target,snapshot);
   assert.equal(outputOf(options.target),'0.65::artist:wlop::, artist:kantoku');
   assert.equal(calls.length,1);assert.equal(new URL(calls[0]).pathname,'/posts.json');
 });
}

test('public direct review loads an allowed thumbnail and appends only its vector',async t=>{
 const options=setup();options.manual=['kantoku'];
 const calls=[];
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
   checkPublic(url,opts);calls.push(url);
   if(url===cdn)return new Response('fake',{headers:{'Content-Type':'image/jpeg'}});
   return Response.json([post,{...post,rating:'e',id:94},{...post,id:95,tag_string_artist:'other_artist'}]);
 });
 const saved=globalThis.Image;
 globalThis.Image=class{naturalWidth=180;naturalHeight=180;decode(){return Promise.resolve()}};
 t.after(()=>{if(saved)globalThis.Image=saved;else delete globalThis.Image});
 const r=await reviewSamples(options);
 assert.equal(r.state,'done');assert.equal(r.added,1);
 assert.equal(calls.length,2);assert.equal(calls[1],cdn);
 assert.deepEqual(options.target.online.kantoku,[{id:91,vector}]);
 assert.equal(options.target.artistPages.kantoku,2);
 assert.equal(outputOf(options.target),'0.65::artist:wlop::, artist:kantoku');
});

test('an inaccessible thumbnail and a stopped review are distinct',async t=>{
 const options=setup();let count=0;
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
   checkPublic(url,opts);count++;
   if(url===cdn)throw TypeError('Failed to fetch');
   return Response.json([post]);
 });
 assert.equal((await reviewSamples(options)).code,'preview');
 assert.equal((await reviewSamples({...options,signal:AbortSignal.abort()})).state,'stopped');
 assert.equal(count,2);assert.equal(options.target.page,1);
});

test('manual sample request never forwards a pasted credential or falls back to another artist',async t=>{
 let count=0;
 t.mock.method(globalThis,'fetch',async()=>{count++;return Response.json([])});
 const r=await reviewSamples({...setup(),manual:['dbru_invalid']});
 assert.equal(r.code,'input');assert.equal(count,0);
});
