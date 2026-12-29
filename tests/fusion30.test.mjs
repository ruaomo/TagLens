import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync,deflateRawSync} from 'node:zlib';
import {match} from '../public/engine/artist-match32.mjs';
import {estimate,ratios,parseChain,simulate,outputOf} from '../app/fusion.js';
import {payload,extract,renderAI} from '../app/render-preview.js';
import {sourceURL} from '../lib/gallery.js';
import {direct} from '../app/artist-browser.js';
test('artist search, composition and local rendering use the requested names',async()=>{
 const load=f=>{
   const b=readFileSync('public/engine/'+f);
   return f.endsWith('json')?JSON.parse(b):f.includes('names')?gunzipSync(b).toString().trimEnd().split('\n'):gunzipSync(b);
 };
 const terms=Object.fromEntries(await match({describe:['wlop','dairi']},()=>{},load));
 assert(Object.keys(terms.dairi).length>8&&Object.keys(terms.wlop).length>8);
 const parts=parseChain('artist:dairi, 0.25::artist:wlop::');
 assert.deepEqual(ratios(parts),[.8,.2]);
 assert.equal(outputOf({parts}),'artist:dairi, 0.25::artist:wlop::');
 const mix=estimate(parts,()=>[],terms);assert.equal(mix.used,2);
 assert.notDeepEqual(mix,estimate(parts.slice(0,1),()=>[],terms));
 const data=new Uint8ClampedArray([100,190,90,255]);
 simulate({data,width:1,height:1},mix,.9);
 assert.notEqual(data[0],100);assert.equal(data[3],255);
 assert.equal(parseChain('8::artist:wlop::'),null);
});
test('all Danbooru queries target its primary origin only',async()=>{
 assert.equal(new URL(sourceURL('wlop',1)).hostname,'danbooru.donmai.us');
 await assert.rejects(direct('https://not.donmai.us/profile.json'));
});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
test('preview parses provider PNG and a deflated ZIP, rejects broken content',async()=>{
 const name=Buffer.from('image_0.png'),body=deflateRawSync(png);
 const local=Buffer.alloc(30),entry=Buffer.alloc(46),end=Buffer.alloc(22);
 local.writeUInt32LE(0x04034b50);local.writeUInt16LE(name.length,26);
 entry.writeUInt32LE(0x02014b50);entry.writeUInt16LE(8,10);entry.writeUInt32LE(body.length,20);
 entry.writeUInt32LE(png.length,24);entry.writeUInt16LE(name.length,28);
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,10);end.writeUInt32LE(30+body.length+name.length,16);
 const z=Buffer.concat([local,name,body,entry,name,end]);
 assert.deepEqual(Buffer.from(await (await extract(z)).arrayBuffer()),png);
 assert.equal((await extract(png)).type,'image/png');
 await assert.rejects(extract(Buffer.from('bad')));
});
test('generation is an isolated explicit request with no uploaded image or D credentials',async t=>{
 const body=payload('artist:dairi','a blue flower',42,'portrait');
 assert.equal(body.input,body.parameters.v4_prompt.caption.base_caption);
 assert.equal(body.parameters.n_samples,1);assert.equal(body.parameters.width,832);
 let count=0;
 t.mock.method(globalThis,'fetch',async(url,options)=>{
   count++;
   assert.equal(url,'https://image.novelai.net/ai/generate-image');
   assert.equal(options.redirect,'error');assert(!options.body.includes('pst-'));
   assert.equal(options.credentials,'omit');return new Response(png);
 });
 await assert.rejects(renderAI(body,'wrong-provider'));assert.equal(count,0);
 await renderAI(body,'pst-simulated-token');assert.equal(count,1);
});
test('Danbooru artist search distinguishes permission and rate errors from connectivity issues',async t=>{
 const client=(await import('../lib/danbooru.js')).default;
 let code=403;
 t.mock.method(globalThis,'fetch',async()=>new Response('',{status:code}));
 for(const [http,reason] of [[403,'http403'],[401,'http401'],[429,'rate']]){
   code=http;
   const search=client.createClient({request:(url,opts)=>direct(url,opts.signal)});
   const result=await search({mode:'search',category:1,term:'wlop'});
   assert.equal(result.error,reason);
 }
});
