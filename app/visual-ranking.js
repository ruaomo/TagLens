import {compare,solve} from './similarity.js';
import {checkStyle} from './style-check.js';
export function rankVisual(t,refs,studies,online={}){
 const sources=Object.create(null);
 for(const [key,items] of Object.entries(studies))sources[key]=items.map(i=>i.vector);
 for(const dict of [refs,online])for(const [name,items] of Object.entries(dict)){
   if(Array.isArray(items))(sources[name]??=[]).push(...items);
 }
 const rows=compare(t.vector,sources,true,t.focus).filter(r=>r.vector.length===79);
 for(const r of rows){
   const points=sources[r.name].filter(v=>v?.length===79);
   r.closest=Math.max(...points.map(v=>checkStyle(t.vector,v).score));
 }
 return rows;
}
export function pickVisual(t,rows){
 if(!rows.length)return false;
 const first=rows[0];
 return first.nearest===0||first.closest>=85||
   (first.closest>=79&&(first.samples>=2||t.index?.items?.some(r=>r.name===first.name)))||
   (first.closest>=74&&Object.keys(t.online||{}).length>=3);
}
export function visualFit(t,rows,selection=false){
 if(!selection)rows=rows.slice(0,Math.max(5,t.limit||4));
 return solve(t.vector,rows,{focus:t.focus,limit:t.limit,required:selection,rankPrior:true});
}
