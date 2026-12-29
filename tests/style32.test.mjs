import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {checkStyle,nextTrial,recordTrial} from '../app/style-check.js';
import {artistChain} from '../app/similarity.js';
import {rankVisual,pickVisual,visualFit} from '../app/visual-ranking.js';
import {channel,prepare} from '../public/engine/artist-match32.mjs';
import {embeddedArtists,artistPrompt} from '../app/embedded-artists.js';

if(!existsSync('public/engine/eva32s.js'))await import('../scripts/pack-eva.mjs');
const library=JSON.parse(readFileSync('app/studies.json'));
const [a,b]=[library.mika_pikazo[0].vector,library.bkub[0].vector];
const chain='artist:wlop, 0.85::artist:redjuice::';
test('all EVA02 weight shards reproduce the validated ONNX and sample results use the matching version',()=>{
 const hash=createHash('sha256');
 let size=0;
 for(let i=0;i<26;i++){
   const buf=gunzipSync(readFileSync('public/engine/eva32s-'+String(i).padStart(2,'0')+'.gzp'));
   if(i<25)assert.equal(buf.length,12500000);
   hash.update(buf);size+=buf.length;
 }
 assert.equal(size,322466377);
 assert.equal(hash.digest('hex'),'ae62265d18ecc82289ce81f4d18606143d66fff9134ad18846e917347b64034d');
 const labels=JSON.parse(readFileSync('public/engine/labels.json'));
 assert.equal(labels.length,10861);
 const data=JSON.parse(readFileSync('public/engine/stages.json'));
 for(const [name,tag] of Object.entries({aqua:'twintails',sakura:'cherry_blossoms',fox:'headphones',sunset:'armor'})){
   const {model,phases}=data[name];
   assert.equal(model,'eva32s');assert.deepEqual(phases.map(p=>p.step),[0,1,2]);
   assert(phases.flatMap(p=>p.tags).some(t=>t.name===tag&&t.prob>.5));
 }
});
test('separates style evidence from misleading object names and omits on both sides',()=>{
 for(const tag of ['lighthouse','light_blush','eyeshadow','paintbrush','black_hair'])assert.equal(channel(tag),'题材');
 for(const tag of ['lineart','monochrome','backlighting','portrait'])assert.notEqual(channel(tag),'题材');
 const m={posts:1000,terms:['black_hair','lineart','monochrome','blurry_background','portrait'].map(n=>[n,n,1,50])};
 const q=prepare(m,{tags:m.terms.map(([name])=>({name,prob:.9})),omit:['monochrome'],vector:a});
 assert.equal(q.styleCount,2);assert.equal(q.weights[2],0);assert.equal(q.target[2],0);assert.equal(q.monochrome.size,0);
 assert(q.weights[1]>q.weights[0]);assert(q.features.find(f=>f.name==='lineart').group==='线条与画法');
});
test('merges named references once and limits automatic blends to relevant neighbours',()=>{
 const t={vector:a,focus:'balanced',limit:4};
 const result=rankVisual(t,{mika_pikazo:[a],test:[b,b]},library,{test:[b]});
 assert.equal(result[0].name,'mika_pikazo');assert.equal(result[0].closest,100);
 assert.equal(result.find(r=>r.name==='test').samples,1);
 assert(pickVisual(t,result));assert(!pickVisual(t,[]));assert(!pickVisual(t,[{nearest:10,closest:59,samples:4}]));
 const fit=visualFit(t,result);
 assert(fit.gap<=fit.single);assert(fit.parts.length<=4&&fit.parts.length>=1);
 for(const x of fit.parts)assert(result.slice(0,5).some(y=>y.name===x.name));
});
test('trial scores use only actual vectors, reject duplicates and reset when the setup changes',()=>{
 assert.throws(()=>checkStyle(null,b));
 assert.equal(checkStyle(a,a).score,100);
 const measured=checkStyle(a,b);
 assert.equal(measured.score,checkStyle(b,a).score);assert(measured.score<90);
 assert.deepEqual(measured.groups.map(g=>g.name),['明暗','配色','轮廓','细节']);
 assert.throws(()=>recordTrial([],a,a,chain,'file'));
 const trial=recordTrial([],a,b,chain,'file');
 assert.throws(()=>recordTrial(trial,a,b,chain,'file'));
 assert.equal(recordTrial(trial,a,b,chain,'other').length,1);
 assert.throws(()=>recordTrial([],a,b,'0::artist:wlop::','file'));
 const near=a.slice();near[0]++;
 const best=recordTrial(trial,a,near,chain,'file');
 assert.equal(nextTrial(a,best,()=>[]),null);
 const note=nextTrial(a,trial,name=>name==='redjuice'?[a]:[]);
 assert(note.guided);assert.equal(note.name,'redjuice');assert.equal(note.weight,1.05);
 assert.equal(artistChain(trial[0].parts),chain);assert.equal(note.parts[0].weight,1);
 const again=recordTrial(trial,a,library.wlop[0].vector,artistChain(note.parts),'file');
 assert(!again.map(r=>r.chain).includes(artistChain(nextTrial(a,again,()=>[]).parts)));
});
test('retains the best of many comparables even after it leaves the recent window',()=>{
 let rows=[];
 const near=[...a];near[0]--;
 rows=recordTrial(rows,a,near,chain,'file');
 for(let i=0;i<55;i++){const v=b.slice();v[0]=i;rows=recordTrial(rows,a,v,chain,'file')}
 assert.equal(rows.length,40);assert(rows.some(r=>r.observed===near));
});
const chunk=(type,data='')=>{
 const body=Buffer.from(data),block=Buffer.alloc(12+body.length);
 block.writeUInt32BE(body.length);block.write(type,4);body.copy(block,8);return block;
};
const file=(...meta)=>new Blob([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IDAT','artist:fake'),...meta,chunk('IEND')]);
test('reads only positive, explicit, unambiguous PNG artist tokens and their weights',async()=>{
 const text='solo, artist:wlop, 0.85::artist:redjuice::, blue sky\nNegative prompt: artist:ignore\nSteps: 22';
 assert.equal(artistPrompt(text),chain);
 for(const value of ['artist:alpha, artist:alpha','artist:https://example.com','8::artist:wlop::','artist:constructor','artist:small, -1::artist:large::'])assert.equal(artistPrompt(value),null);
 const description=chunk('tEXt','Description\0'+text);
 const comment=chunk('iTXt','Comment\0\0\0\0\0'+JSON.stringify({v4_prompt:{caption:{base_caption:text}},uc:'artist:other'}));
 assert.equal(await embeddedArtists(file(comment)),chain);assert.equal(await embeddedArtists(file(description)),chain);
 assert.equal(await embeddedArtists(file(chunk('tEXt','parameters\0'+text))),chain);
 assert.equal(await embeddedArtists(file(description,chunk('tEXt','Description\0artist:other'))),null);
 assert.equal(await embeddedArtists(file(chunk('tEXt','Author\0artist:name'))),null);
 assert.equal(await embeddedArtists(file(comment).slice(0,-3)),null);
 assert.equal(await embeddedArtists(new Blob([text])),null);
});
