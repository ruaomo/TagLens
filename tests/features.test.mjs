import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import Lex from '../app/lexicon.js';
import D from '../lib/danbooru.js';
import {artistTerm,artistMatches} from '../app/artists.js';
import {refine,regionAllowed} from '../app/precision.js';
import {choices} from '../app/picking.js';
import {narrate} from '../app/narrative.js';
const load=name=>JSON.parse(fs.readFileSync('public/engine/'+name+'.json'));
const lex=Lex.create(load('labels'));
const rows=s=>s.split(' ').map(name=>lex.describe(name));
test('descriptions follow the picked visual details without weights, metadata or attribution',()=>{
  const tags=rows('1girl white_hair high_ponytail ponytail yellow_eyes smile looking_at_viewer white_shirt black_skirt skirt pleated_skirt falling_petals petals watermark');
  tags.push(lex.describe('dairi',{type:1}),lex.describe('red_eyes',{weight:-1}));
  const zh=narrate(tags),en=narrate(tags,'en');
  assert.match(zh,/白色头发和黄色眼睛/);assert.match(zh,/微笑着望向镜头/);
  assert.match(zh,/黑色百褶裙/);assert.equal(zh.match(/花瓣/g).length,1);
  assert.match(en,/white hair and yellow eyes/);assert.match(en,/black pleated skirt/);
  assert.doesNotMatch(en,/red eyes|dairi|watermark|::|_/);
  assert.doesNotMatch(narrate(tags.filter(t=>t.name!=='white_hair')),/白色头发/);
  assert.equal(narrate([lex.describe('dairi',{type:1})]),'');
  assert(narrate(rows('1girl yellow_eyes white_hair smile mouth blush outdoors blue_sky white_shirt high_ponytail')).length>0);
});
test('no invented person for a scene and no merging individuals in a group',()=>{
  assert.doesNotMatch(narrate(rows('sunset mountain ocean sky')),/人|女孩/);
  assert.doesNotMatch(narrate(rows('2girls blue_hair red_eyes')),/有着/);
});
const predicted=names=>names.split(' ').map((name,i)=>({name,prob:.9-.05*i,source:'image'}));
test('contradictory model tags remain selectable, multicolored and group pictures keep all colors',()=>{
  for(const prefix of ['1girl heterochromia','2girls','1girl 1boy']){
    const rows=refine(predicted(prefix+' red_eyes blue_eyes'));
    assert.equal(choices(rows,new Map(),10).length,rows.length);
  }
  const tags=refine(predicted('solo blue_eyes red_eyes outdoors indoors animal_ears cat_ears fox_ears fox_girl'));
  assert.deepEqual(choices(tags,new Map(),10).map(t=>t.name),['solo','blue_eyes','outdoors','animal_ears']);
  assert(tags.every(t=>t.listed));
  assert(choices(tags,new Map([['fox_ears',true]]),10).some(t=>t.name==='fox_ears'));
});
test('actual examples contain region evidence and one instance per tag',()=>{
  for(const example of Object.values(load('stages'))){
    const tags=example.phases.flatMap(p=>p.tags);
    assert.equal(example.phases.length,3);
    assert.equal(new Set(tags.map(t=>t.name)).size,tags.length);
    assert(tags.some(t=>t.region&&t.local>t.base));
    assert(tags.every(t=>!t.region||!['people','camera','identity','artist'].includes(lex.describe(t.name).topic)));
  }
  assert(regionAllowed('accessory')&&!regionAllowed('camera')&&!regionAllowed('identity'));
});
test('artist input strips weights and prefixes, exact matches rank first and general tags never leak',()=>{
  assert.equal(artistTerm('1.3::artist: Tony Taka::'),'tony_taka');
  assert.equal(artistTerm('@画師'),'画師');
  const results=artistMatches('tony',[{name:'tony',type:1,count:12},{name:'tony_2',type:0,count:42}]);
  assert.equal(results[0].name,'tony');assert(results.every(t=>t.type===1));
});
test('alternate names need an active category-1 tag',async()=>{
  const mock=D.createClient({server:true,request:async url=>{
    const u=new URL(url);
    if(u.pathname.endsWith('/artists.json'))return Response.json([{name:'author_x',other_names:['别名']},{name:'not_author',other_names:['别名']}]);
    if(u.searchParams.has('search[name_comma]'))return Response.json([{name:'author_x',category:1,post_count:1,is_deprecated:false},{name:'not_author',category:0,post_count:500,is_deprecated:false}]);
    return Response.json([]);
  }});
  const res=await mock({mode:'search',term:'别名',category:1});
  assert(res.ok);assert.deepEqual(res.items.map(t=>[t.name,t.alias]),[['author_x','别名']]);
});
test('artist snapshot supports translated names when the standard tag list fails',async t=>{
  const {POST}=await import('../app/api/lookup/route.ts?artist');
  t.mock.method(globalThis,'fetch',async url=>String(url).includes('danbooru_artist_tags.csv')?new Response('画师,译名,数据量\nexample_name,测试别名,123\n'):new Response('',{status:503}));
  const res=await (await POST(new Request('https://example.org/api/lookup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'search',term:'测试',category:1,indexOnly:true})}))).json();
  assert(!res.ok);assert.equal(res.snapshot[0].name,'example_name');assert.equal(res.snapshot[0].type,1);assert(res.snapshot[0].indexed);
});
