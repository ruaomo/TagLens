import {direct,browsable,connectionNote,sensitive} from './artist-browser.js';
import {galleryRows,queries,preview,sourceURL,isTag} from '../lib/gallery.js';
import {compare} from './similarity.js';

const delay=ms=>new Promise(r=>setTimeout(r,ms));
const failure=code=>Object.assign(Error(connectionNote(code)),{code});
const validTag=name=>isTag(name)&&!sensitive(name);

async function read(tag,page,artist,signal){
 const timed=ms=>AbortSignal.any([signal,AbortSignal.timeout(ms)]);
 const res=await direct(sourceURL(tag,page),timed(12000));
 if([421,429].includes(res.status))throw failure('rate');
 if(!res.ok)throw failure('http'+res.status);
 const data=await res.json().catch(()=>null);
 if(!Array.isArray(data))throw failure('format');
 const rows=galleryRows(data,tag,artist),samples=[];
 for(let i=0;i<rows.length;i+=3){
   signal.throwIfAborted();
   const group=await Promise.all(rows.slice(i,i+3).map(async r=>{
     try{return {...r,blob:await preview(r.url,timed(6000))}}
     catch(e){
       if(['rate','http401','http403'].includes(e.code))throw e;
       return null;
     }
   }));
   samples.push(...group.filter(Boolean));
 }
 signal.throwIfAborted();
 if(rows.length&&!samples.length)throw failure('preview');
 return samples;
}

// Local ranking is already complete. Online review only appends verified
// reference features and never clears the chain or advances a failed request.
export async function scan({target:t,vectorize,prefs,manual=[],signal,notify}){
 if(!browsable(prefs))throw failure('disabled');
 if(globalThis.navigator?.onLine===false)throw failure('offline');
 const names=[...new Set(manual)];
 if(names.length>40||!names.every(validTag))throw failure('input');
 const page=t.page||1;
 const ids=new Set(Object.values(t.online||{}).flatMap(a=>a.map(s=>s.id)));
 const before=ids.size;
 let recent=0;
 async function collect(tag,artist,number){
   if(Date.now()-recent<750)await delay(750-(Date.now()-recent));
   signal.throwIfAborted();
   if(!browsable(prefs))throw failure('disabled');
   recent=Date.now();
   const list=await read(tag,number,artist,signal);
   for(const row of list){
     signal.throwIfAborted();
     if(ids.has(row.id)||!validTag(row.name))continue;
     const url=URL.createObjectURL(row.blob);
     try{
       const im=new Image();im.src=url;await im.decode();
       signal.throwIfAborted();
       if(im.naturalWidth>400||im.naturalHeight>400)continue;
       const vector=vectorize(im);if(!vector)continue;
       (t.online[row.name]??=[]).push({id:row.id,vector});ids.add(row.id);
     }catch{signal.throwIfAborted()}finally{URL.revokeObjectURL(url)}
   }
   signal.throwIfAborted();
 }
 const suggested=t.index?.items.map(r=>r.name).filter(validTag).slice((page-1)*12,page*12)||[];
 const artists=names.length?names:suggested;
 const plan=artists.length?artists:queries(t.vector).slice(0,10);
 for(const [i,tag] of plan.entries()){
   notify('采样 '+(i+1)+' / '+plan.length+' · '+tag+' · '+ids.size+' 张');
   await collect(tag,!!artists.length,artists.length?(t.artistPages[tag]||1):page);
   if(artists.length)t.artistPages[tag]=(t.artistPages[tag]||1)+1;
 }
 if(!names.length){
   const ranked=compare(t.vector,onlineVectors(t),true,t.focus);
   const final=ranked.filter(r=>r.samples<5).slice(0,8);
   for(const [i,row] of final.entries()){
     notify('复核 '+(i+1)+' / '+final.length+' · '+row.name+' · '+ids.size+' 张');
     await collect(row.name,true,t.artistPages[row.name]||1);
     t.artistPages[row.name]=(t.artistPages[row.name]||1)+1;
   }
   t.page=page+1;
 }
 return {added:ids.size-before,total:ids.size,artists:Object.keys(t.online).length};
}

export async function reviewSamples(options){
 try{
   const result=await scan(options);
   const {added,total,artists}=result;
   return {...result,state:'done',message:added?'新增 '+added+' 张通用级样图，累计 '+artists+' 位画师、'+total+' 张。':'没有新增可用样图，保留已有结果。'};
 }catch(e){
   if(options.signal.aborted)return {state:'stopped',message:'已停止样图复核，保留已有结果。'};
   const code=e.name==='TimeoutError'?'timeout':e.code||'network';
   return {state:'unavailable',code,message:connectionNote(code)+'。本轮未完成样图复核，已保留原有画师串和权重。'};
 }
}
export const onlineVectors=t=>Object.fromEntries(Object.entries(t.online||{}).map(([name,rows])=>[name,rows.map(r=>r.vector)]));
