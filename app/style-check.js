import {artistChain} from './similarity.js';
import {parseChain} from './fusion.js';

const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const usable=v=>Array.isArray(v)&&v.length===79&&v.every(x=>Number.isFinite(x)&&x>=0&&x<=100);
// Convert the square-root histogram bins to mass, then compare overlap.
function bins(a,b,i,n){
 const x=a.slice(i,i+n).map(v=>v*v),y=b.slice(i,i+n).map(v=>v*v);
 const l=mean(x)*n,r=mean(y)*n;
 if(!l||!r)return l===r?1:0;
 return Math.min(1,x.reduce((s,v,j)=>s+Math.min(v/l,y[j]/r),0));
}
export function checkStyle(a,b){
 if(!usable(a)||!usable(b))throw Error('没有可比较的画面特征');
 const absolute=ids=>1-mean(ids.map(i=>Math.abs(a[i]-b[i])/100));
 const groups=[
  ['明暗',.75*bins(a,b,8,8)+.25*absolute([0,2,6])],
  ['配色',.4*bins(a,b,16,6)+.45*bins(a,b,22,12)+.15*absolute([1,3,7])],
  ['轮廓',mean([34,49,64].map(i=>.7*bins(a,b,i,6)+.3*bins(a,b,i+6,6)))],
  ['细节',absolute([4,5,46,47,48,61,62,63,76,77,78])]
 ];
 return {score:Math.round(mean(groups.map(g=>g[1]))*1000)/10,
  groups:groups.map(([name,value])=>({name,value:Math.round(value*1000)/10})),duplicate:a.every((v,i)=>v===b[i])};
}
export function recordTrial(history,target,observed,chain,setup,thumb){
 const parts=parseChain(chain);
 if(!parts?.some(p=>p.weight>0))throw Error('请先选择有效的画师串');
 const match=checkStyle(target,observed);
 if(match.duplicate)throw Error('特征与目标图完全相同，请选择单独生成的试画图。');
 const prev=history.filter(t=>t.setup===setup);
 if(prev.some(t=>t.observed.every((v,i)=>v===observed[i])))throw Error('这张试画图已经比较过了。');
 const trial={...match,observed,parts,chain,setup,thumb};
 const best=prev.reduce((a,b)=>a.score>=b.score?a:b,trial);
 const keep=[trial,...prev].slice(0,40);
 if(!keep.includes(best))keep[keep.length-1]=best;
 return keep;
}
// Search around the best actual trial, projecting residuals onto the
// directions supplied by available reference vectors. Never auto-render.
export function nextTrial(target,history,example){
 if(!history.length)return null;
 const best=history.reduce((a,b)=>a.score>=b.score?a:b);
 if(best.score>=90)return null;
 const tried=new Set(history.map(r=>artistChain(r.parts))),candidates=[];
 best.parts.forEach((p,i)=>{
   if(!p.weight)return;
   const refs=example(p.name).filter(usable);
   let change=0,norm=0;
   if(refs.length)for(let j=0;j<79;j++){
     const d=mean(refs.map(v=>v[j]))-best.observed[j];
     change+=d*(target[j]-best.observed[j]);norm+=d*d;
   }
   for(const sign of [1,-1])candidates.push({i,sign,gain:change*sign/Math.max(1,Math.sqrt(norm))});
 });
 candidates.sort((a,b)=>b.gain-a.gain);
 for(const step of [.2,.1,.05,.02,.01])for(const {i,sign,gain} of candidates){
   const weight=Math.round((best.parts[i].weight+step*sign)*100)/100;
   if(weight<=0||weight>5)continue;
   const parts=best.parts.map((p,k)=>k===i?{...p,weight}:{...p});
   if(!tried.has(artistChain(parts)))return {parts,name:parts[i].name,weight,guided:gain>0};
 }
 return null;
}
