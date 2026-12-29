import {solve} from './similarity.js';
import {capture} from './mask.js';
let seq=0;
export function request(t,d,signal,notify){
 const worker=t.matcher??=new Worker('/engine/artist-match32.mjs',{type:'module'}),key=++seq;
 return new Promise((resolve,reject)=>{
   function done(err,result){
     worker.removeEventListener('message',receive);worker.removeEventListener('error',fail);
     signal?.removeEventListener('abort',cancel);
     if(err)reject(Error(err));else resolve(result);
   }
   function cancel(){done('已停止')}
   function fail(){done('无法启动画师索引')}
   function receive({data}){if(data.key===key){if(data.status)notify?.(data.status);else done(data.error,data.result)}}
   if(signal?.aborted)return cancel();
   worker.addEventListener('message',receive);worker.addEventListener('error',fail);
   signal?.addEventListener('abort',cancel,{once:true});
   worker.postMessage({key,...d});
 });
}
export function closeIndex(t){t?.indexStop?.abort();if(t?.matcher){t.matcher.terminate();t.matcher=null}}
export async function recognize(t,api,signal,notify){
 const params=await api.ready();signal.throwIfAborted();
 const c=capture(t.im,t.region||{x:0,y:0,w:t.im.naturalWidth,h:t.im.naturalHeight},1700,true);
 const {data,width,height}=c.getContext('2d').getImageData(0,0,c.width,c.height);c.width=c.height=1;
 const model=api.engine(),tags=[];
 return new Promise((resolve,reject)=>{
   function end(error){
     signal.removeEventListener('abort',cancel);
     model.onmessage=model.onerror=null;
     if(error){api.kill();reject(Error(error))}else resolve(tags);
   }
   const cancel=()=>end('已停止');
   signal.addEventListener('abort',cancel,{once:true});
   model.onerror=()=>end('细节模型启动失败');
   model.onmessage=({data:d})=>{
     if(d.type==='stage')notify(d.text+' '+(d.detail||''));
     if(d.type==='phase')tags.push(...d.tags);
     if(d.type==='problem')end(d.text);
     if(d.type==='done')end();
   };
   model.postMessage({type:'analyze',pixels:data,width,height,...params,deep:t.deep!==false},[data.buffer]);
 });
}
// Use the exact union of candidate features. Penalize tiny sample sizes.
export function detailFit(index,limit,chosen){
 const rows=chosen?index.items.filter(i=>chosen.has(i.name)):index.items.filter(i=>i.score>0).slice(0,48);
 const axes=new Map(index.target.map(([k],j)=>[k,j]));
 for(const r of rows)for(const [k] of r.profile)if(!axes.has(k))axes.set(k,axes.size);
 const dim=axes.size+1,scale=14*Math.sqrt(dim);
 function vector(pairs,penalty=0){
   const v=Array(dim).fill(0);
   for(const [k,a] of pairs)v[axes.get(k)]=a*scale;
   v[dim-1]=penalty*scale;
   return v;
 }
 const data=rows.map(r=>({name:r.name,gap:14*Math.sqrt(Math.max(0,2-2*r.score)),vector:vector(r.profile,.96*Math.sqrt(6/(6+r.posts)))}));
 return solve(vector(index.target),data,{limit,uniform:true,required:!!chosen});
}
