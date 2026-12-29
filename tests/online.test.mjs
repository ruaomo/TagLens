import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import Lex from '../app/lexicon.js';
import D from '../lib/danbooru.js';
import {POST} from '../app/api/lookup/route.ts';

const load=f=>readFileSync(new URL('../public/engine/'+f,import.meta.url));
const db=Lex.create(JSON.parse(load('labels.json')),JSON.parse(gunzipSync(load('characters.gzp'))));
const parse=s=>db.parse(s).tags.map(t=>t.name);
const contains=(a,group)=>group.split(' ').forEach(n=>assert(a.includes(n),n));
const row=(name,category=0,post_count=1)=>({name,category,post_count,is_deprecated:false});
const mock=fn=>D.createClient({server:true,request:async (url,options)=>{
  assert(options.headers['User-Agent'].includes('TagLens'));
  const u=new URL(url);assert.equal(u.origin,'https://danbooru.donmai.us');
  const x=fn(u.searchParams,u.pathname);return x instanceof Response?x:Response.json(x);
}});
test('empty initialization and vocabulary',()=>{
  assert.equal(Lex.create([]).db.size,0);
  assert(db.db.size>80000);
  assert.equal(db.matches('百褶裙')[0].name,'pleated_skirt');
  assert.equal(db.matches('初音未来',4)[0].name,'hatsune_miku');
});
test('Chinese text, attributes, actions, weather and composition',()=>{
  const a=parse('一位白色长发、金瞳、狐狸耳朵的少女，穿着白色短袖衬衫和黑色百褶裙，微笑看向镜头，坐在樱花树下，蓝天白云，花瓣飘落。');
  contains(a,'white_hair long_hair yellow_eyes fox_ears animal_ears 1girl white_shirt short_sleeves black_skirt pleated_skirt smile sitting looking_at_viewer cherry_blossoms tree blue_sky cloud falling_petals');
  assert.equal(new Set(a).size,a.length);
  assert(a.indexOf('long_hair')<a.indexOf('smile'));
});
test('English, local characters, mixed Chinese, unknown and negative phrases',()=>{
  contains(parse('a girl with long white hair and blue eyes wearing a red dress standing on a beach at sunset'),'1girl long_hair white_hair blue_eyes red_dress standing beach sunset');
  contains(parse('初音未来，青色双马尾，耳机，唱歌，夜空，星星'),'hatsune_miku aqua_hair twintails headphones singing night_sky');
  const r=db.parse('蓝瞳，不要帽子和眼镜，xyzunknowntoken');
  assert.deepEqual(r.tags.map(t=>t.name),['blue_eyes']);
  assert(r.skipped.includes('xyzunknowntoken'));
  assert(!parse('白色发饰，黑色眼罩，蓝色眼镜').includes('white_hair'));
});
test('NovelAI weights and order',()=>{
  const ts=Lex.splitTags('1.25::blue eyes::，1::fox_ears::\ncustom token; white_hair');
  assert.equal(ts.map(t=>Lex.printTag(t,true)).join(', '),'1.25::blue eyes::, fox ears, custom token, white hair');
  assert.equal(Lex.printTag(ts[0],false),'1.25::blue_eyes::');
});
test('stages cover all model labels & samples',()=>{
  for(const list of ['fox_ears white_hair fox_tail 1girl smile blue_eyes','pleated_skirt shoes holding_book sitting looking_at_viewer thigh_strap','indoors furniture night_sky cloud tree sunset street building'].entries()){
    for(const n of list[1].split(' '))if(db.db.has(n))assert.equal(db.db.get(n).step,list[0],n);
  }
  for(const {phases} of Object.values(JSON.parse(load('stages.json')))){
    assert.deepEqual(phases.map(p=>p.step),[0,1,2]);
    const tags=phases.flatMap(p=>p.tags.map(t=>t.name));
    assert.equal(tags.length,new Set(tags).size);
    assert(phases.every(p=>p.tags.length>0));
  }
});
test('API rejects arbitrary destinations, invalid parameters and excessive batches',async()=>{
  assert(!D.validate({mode:'exact',hash:'123'}));
  assert(!D.validate({mode:'verify',names:Array(41).fill('fox_ears')}));
  assert(!D.validate({mode:'similar',features:['abc','md5:foo']}));
  const r=await POST(new Request('http://localhost/api/lookup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'url',term:'https://example.org'})}));
  assert.equal(r.status,400);
});
test('search general terms, order exact matches first, filter deprecated and empty',async()=>{
  let params;
  const route=mock(p=>{params=p;return [row('pleated_skirt'),row('skirt'),row('red_skirt',0,0),{...row('old_skirt'),is_deprecated:true}]});
  const r=await route({mode:'search',term:'skirt'});
  assert.equal(params.has('search[category]'),false);
  assert.deepEqual(r.items.map(t=>t.name),['skirt','pleated_skirt']);
});
test('character filter and alias resolution',async()=>{
  const route=mock((p,url)=>{
    if(url==='/tag_aliases.json')return [{status:'active',antecedent_name:'miku',consequent_name:'hatsune_miku'}];
    if(p.get('search[name]')==='hatsune_miku')return [row('hatsune_miku',4)];
    return p.has('search[name_matches]')?[row('miku_banner'),row('miku_(test)',4)]:[];
  });
  const r=await route({mode:'search',term:'miku',category:4});
  assert.equal(r.items[0].alias,'miku');assert(r.items.every(t=>t.type===4));
});
test('exact image requires matching fingerprint; post id must match requested id',async()=>{
  const hash='e'.repeat(32);
  const route=mock(p=>{
    assert(['md5:'+hash,'id:7','id:8'].includes(p.get('tags')));
    return [{id:7,md5:hash,tag_string_general:'blue_eyes fox_ears',tag_string_character:'example'}];
  });
  const a=await route({mode:'exact',hash});
  assert.deepEqual(a.hit.general,['blue_eyes','fox_ears']);
  assert.equal((await route({mode:'post',id:8})).error,'mismatch');
  const x=await mock(()=>[{id:8,md5:'f'.repeat(32)}])({mode:'exact',hash});assert.equal(x.error,'mismatch');
});
test('verification handles ignored filters, rate limit, 403 & unexpected HTML',async()=>{
  const q={mode:'verify',names:['blue_eyes','white_hair']};
  const client=mock(p=>p.has('search[name][]')?[row('white_hair')]:[row('wrong')]);
  assert.deepEqual((await client(q)).items.map(r=>r.name),['white_hair']);
  assert.equal((await mock(()=>new Response('',{status:403}))(q)).error,'http403');
  assert.equal((await mock(()=>new Response('html'))(q)).error,'format');
  const busy=mock(()=>new Response('',{status:429}));
  assert.equal((await busy(q)).error,'rate');
  assert.equal((await busy(q)).error,'rate');
});
test('offline single post JSON is deduplicated and never marked as online proof',()=>{
  const data=D.importMetadata(JSON.stringify({tag_string_general:'sky moon moon',tag_string_character:'example',tag_string_meta:'highres'}));
  assert.deepEqual(data.map(t=>t.name),['example','sky','moon','highres']);
  assert(data.every(t=>!t.verified));
  assert.throws(()=>D.importMetadata('[{},{}]'));assert.throws(()=>D.importMetadata('null'));
});
test('API distinguishes live hits, snapshot categories and unverified results when upstream is down',async (t)=>{
  const request=body=>POST(new Request('https://example.org/api/lookup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));
  t.mock.method(globalThis,'fetch',async url=>{
    const u=new URL(url);
    if(u.hostname==='raw.githubusercontent.com')return new Response('blue_skirt,0,40,\nskirt_character,4,23,\nskirt,0,12,\ndress,0,22,');
    if(u.searchParams.get('search[name]')==='1girl')return Response.json([row('1girl')]);
    return new Response('Unavailable',{status:503});
  });
  assert.deepEqual(await (await request({mode:'ping'})).json(),{ok:true,via:'server'});
  const result=await (await request({mode:'search',term:'skirt'})).json();
  assert.equal(result.ok,false);assert.equal(result.error,'http503');assert(!result.items);
  assert(result.snapshot.some(i=>i.type===0));assert(result.snapshot.every(i=>i.indexed&&!i.verified));
  const chars=await (await request({mode:'search',term:'skirt',category:4})).json();
  assert.deepEqual(chars.snapshot.map(i=>i.name),['skirt_character']);
  assert.equal((await request({mode:'search',term:'z'.repeat(8192)})).status,413);
});
test('index-only uses exact tag spelling, deduplicates, surfaces aliases separately and never sends word lists upstream',async t=>{
  const {POST:post}=await import('../app/api/lookup/route.ts?index');
  const call=async body=>(await post(new Request('https://example.org/api/lookup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...body,indexOnly:true})}))).json();
  let calls=[];
  t.mock.method(globalThis,'fetch',async url=>{
    calls.push(url);
    return new Response(['1girl,0,25,',...Array.from({length:41},(_,i)=>'some_skirt_'+i+',0,5,'),'skirt,0,1,','red_skirt,0,12,"crimson_skirt,scarlet_skirt"','miku,4,19,'].join('\n'));
  });
  const check=await call({mode:'verify',names:['skirt','red_skirt','miku','1girl','crimson_skirt','skirt','not_known']});
  assert.deepEqual(check.snapshot.map(i=>i.name),['skirt','red_skirt','miku','1girl']);
  assert(!check.ok&&!check.items);
  assert.equal((await call({mode:'search',term:'skirt'})).snapshot[0].name,'skirt');
  assert.equal((await call({mode:'search',term:'crimson_skirt'})).snapshot[0].alias,'crimson_skirt');
  assert.equal((await call({mode:'ping'})).snapshot[0].name,'1girl');
  assert.equal(calls.length,1);assert.equal(new URL(calls[0]).hostname,'raw.githubusercontent.com');
});
test('a rejected posts request does not disable tag lookup or turn a snapshot match into a live one',async t=>{
  const {POST:post}=await import('../app/api/lookup/route.ts?refused');
  const call=async body=>(await post(new Request('https://example.org/api/lookup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}))).json();
  let calls=0;
  t.mock.method(globalThis,'fetch',async url=>{
    if(new URL(url).hostname==='raw.githubusercontent.com')return new Response('sky,0,5,\nwater,0,7,');
    calls++;
    return new Response('',{status:403});
  });
  assert.equal((await call({mode:'exact',hash:'a'.repeat(32)})).error,'http403');
  const a=await call({mode:'verify',names:['water','sky','red']});
  const b=await call({mode:'verify',names:['sky']});
  assert.equal(calls,2);
  assert.equal(a.snapshot.length,2);assert(!a.ok);assert(!b.ok);assert.equal(b.snapshot.length,1);
});
