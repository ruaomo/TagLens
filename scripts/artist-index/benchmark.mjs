// Exclude the query's source URL and every copy of its feature vector.
import {readFileSync} from 'node:fs';
import {visualFit} from '../../app/visual-ranking.js';
import {compare,solve} from '../../app/similarity.js';
const library=JSON.parse(readFileSync(new URL('../../app/studies.json',import.meta.url)));
const artists=Object.keys(library).sort(),reserved=new Set(artists.filter((_,i)=>i%3===0));
const base=[1,1.2,1,.65,1.15,1.1,.7,.85];
const w=Array.from({length:79},(_,i)=>i<8?base[i]:i<16?.48:i<22?.42:i<34?.25:(i-34)%15>=12?.61:.27);
const dist=(a,b)=>Math.sqrt(w.reduce((s,k,i)=>s+k*(a[i]-b[i])**2,0)/w.reduce((x,y)=>x+y,0));
function previous(q,refs){
 return Object.entries(refs).map(([name,rows])=>{
  const top=rows.map(v=>({v,d:dist(q,v)})).sort((a,b)=>a.d-b.d).slice(0,Math.min(8,Math.max(3,Math.ceil(rows.length*.7))));
  const ws=top.map(t=>1/(8+t.d)),sum=ws.reduce((a,b)=>a+b,0);
  const avg=q.map((_,i)=>top.reduce((s,t,j)=>s+t.v[i]*ws[j],0)/sum);
  const spread=top.reduce((s,t)=>s+dist(t.v,avg),0)/top.length;
  return {name,vector:avg,gap:dist(q,avg),rank:dist(q,avg)+(rows.length===1?.65:0)+spread*.06};
 }).sort((a,b)=>a.rank-b.rank);
}
const rows=[];
for(const [key,items] of Object.entries(library))for(const pic of items){
 const refs=Object.fromEntries(Object.entries(library).map(([artist,pics])=>[artist,pics
  .filter(other=>other.url!==pic.url&&other.vector.some((v,i)=>v!==pic.vector[i])).map(p=>p.vector)]).filter(([,v])=>v.length));
 if(!refs[key])continue;
 const lists=[previous(pic.vector,refs),compare(pic.vector,refs,true)];
 const ranks=lists.map(a=>a.findIndex(r=>r.name===key)+1);
 if(ranks.some(i=>i<1))throw Error('eligible artist missing');
 const chains=[solve(pic.vector,lists[0]),visualFit({vector:pic.vector,limit:4},lists[1])].map(r=>r.parts.map(p=>p.name));
 rows.push({key,reserved:reserved.has(key),ranks,chains});
}
function report(label,subset){
 for(let j=0;j<2;j++){
  const ranks=subset.map(x=>x.ranks[j]);
  console.log(label,j?'3.2':'3.1',JSON.stringify({n:ranks.length,artists:new Set(subset.map(x=>x.key)).size,
   top1:ranks.filter(r=>r===1).length,top3:ranks.filter(r=>r<=3).length,top5:ranks.filter(r=>r<=5).length,
   chainHits:subset.filter(x=>x.chains[j].includes(x.key)).length,
   meanArtists:+(subset.reduce((n,x)=>n+x.chains[j].length,0)/subset.length).toFixed(2),
   mrr:+(ranks.reduce((s,r)=>s+1/r,0)/ranks.length).toFixed(4)}));
 }
}
report('dev',rows.filter(x=>!x.reserved));
report('reserved',rows.filter(x=>x.reserved));
report('all',rows);
