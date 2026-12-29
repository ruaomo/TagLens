// Re-run the actual self-hosted recognition worker against the four site
// samples. Node supplies package files in place of browser network requests.
import fs from 'node:fs';
import vm from 'node:vm';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import sharp from 'sharp';
import Lex from '../app/lexicon.js';
const engine=resolve('public/engine');
if(!fs.existsSync(engine+'/eva32s.js'))await import('./pack-eva.mjs');
const origin=pathToFileURL(resolve('public')).href;
const labels=JSON.parse(fs.readFileSync(engine+'/labels.json'));
const lex=Lex.create(labels);
const groups=Uint8Array.from(labels,([n,t,,g,k])=>Math.min(2,Lex.groupFor(n,g,k,t)));
const topics=labels.map(([n])=>lex.db.get(n)?.topic||'other');
let phases=[],failure,hash;
globalThis.self=globalThis;
globalThis.location={origin,href:origin+'/engine/recognize.js'};
globalThis.postMessage=d=>{
  if(d.type==='stage'&&d.progress>=56)console.log(new Date().toISOString(),d.text);
  if(d.type==='phase')phases.push(d);
  if(d.type==='problem'||d.type==='region'&&d.error)failure=d;
  if(d.type==='fingerprint')hash=d.hash;
};
globalThis.fetch=async url=>{
  if(!String(url).startsWith(origin+'/engine/'))throw Error('Only packaged engine data is allowed');
  return new Response(fs.readFileSync(fileURLToPath(url)));
};
globalThis.importScripts=file=>vm.runInThisContext(fs.readFileSync(engine+'/'+file,'utf8'),{filename:file,importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
importScripts('recognize.js');
const smoke=process.argv.includes('--smoke');
const results={};
for(const name of ['aqua','sakura','fox','sunset']){
  const buffer=fs.readFileSync('public/illustrations/'+name+'.webp');
  const {data,info}=await sharp(buffer).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  phases=[];
  await self.onmessage({data:{type:'analyze',pixels:data,width:info.width,height:info.height,bytes:buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),groups,topics,deep:!smoke}});
  if(failure||phases.length!==3)throw Error(JSON.stringify(failure));
  results[name]={model:'eva32s',hash,phases};
  console.log(name,phases.map(p=>p.tags.length),phases.flatMap(p=>p.tags.filter(t=>t.crop&&t.prob>.1).map(t=>t.name)).join(' '));
}
if(smoke){
 for(const [name,item] of Object.entries(results)){
  const terms=item.phases.flatMap(p=>p.tags).sort((a,b)=>b.prob-a.prob);
  console.log(name,terms.slice(0,8).map(x=>x.name).join(','));
  if(!terms.some(x=>x.name===({aqua:'twintails',sakura:'cherry_blossoms',fox:'headphones',sunset:'armor'})[name]&&x.prob>.5))throw Error('Unexpected EVA02 prediction for '+name);
 }
}else fs.writeFileSync(engine+'/stages.json',JSON.stringify(results));
