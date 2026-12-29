// Hand-configured style directions, not per-artist training samples.
// Axes: value, chroma, tonal spread, warm-cool balance, edge density,
// smooth regions, ink coverage and colour variety. User references replace
// the hints for that tag with measurements from their actual images.
export const axes=['明度','色彩浓度','明暗对比','冷暖','轮廓密度','平涂区域','深色占比','色相丰富度'];
export const profiles=[
 ['mika_pikazo',64,76,78,54,68,48,19,92],
 ['lam_(ramdayo)',51,69,86,42,69,54,40,71],
 ['kantoku',75,45,57,62,43,63,8,55],
 ['izumi_tsubasu',80,42,49,56,52,54,4,62],
 ['tsunako',65,52,69,51,63,48,17,60],
 ['tony_taka',69,42,59,65,36,52,12,43],
 ['redjuice',44,44,76,34,52,37,48,52],
 ['lack',39,48,74,50,59,30,54,57],
 ['wlop',42,31,64,41,32,42,50,42],
 ['huke',37,23,84,29,52,40,64,32],
 ['saitou_naoki',70,63,66,60,54,53,12,69],
 ['ask_(askzy)',63,32,65,46,42,43,18,44],
 ['momoco_(momoco_haru)',76,46,52,48,37,53,6,53],
 ['shiromochi_sakura',84,34,43,62,39,64,3,46],
 ['bkub',75,42,89,54,39,86,20,44],
 ['abe_yoshitoshi',54,22,58,57,59,29,28,34],
 ['miura_kentarou',43,3,92,50,91,31,63,4],
 ['itou_junji',61,2,90,50,84,46,46,2],
 ['inoue_takehiko',70,6,80,50,59,62,29,8],
 ['amano_yoshitaka',74,27,58,57,71,40,12,58],
 ['shinkai_makoto',53,63,72,26,45,40,33,66],
 ['kuroboshi_kouhaku',69,42,76,59,67,58,20,53],
 ['dairi',74,45,72,53,49,73,13,51]
].map(([name,...vector])=>({name,vector}));
const pct=x=>Math.min(100,Math.max(0,Math.round(x*100)));
export function measure({width:w,height:h,data}){
  const bins=Array(12).fill(0),lum=new Float32Array(w*h);
  let total=0,sq=0,sat=0,warm=0,edges=0,flat=0,ink=0,n=0,color=0,rendered=0;
  for(let i=0;i<w*h;i++){
    const k=i*4,r=data[k]/255,g=data[k+1]/255,b=data[k+2]/255;
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,v=lum[i]=.299*r+.587*g+.114*b;
    if(data[k+3]<64)continue;
    rendered++;
    // Count white paper in tonal spread, including pure black-and-white ink.
    total+=v;sq+=v*v;sat+=d;warm+=r-b;n++;
    if(v<.22)ink++;
    if(d>.07){
      const hue=hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d;
      bins[Math.floor(((hue+6)%6)*2)%12]+=d;color+=d;
    }
    if(i>=w&&i%w&&data[k-1]>=64&&data[k-4*w+3]>=64){
      const a=Math.abs(v-lum[i-1])+Math.abs(v-lum[i-w]);
      if(a>.15)edges++;if(a<.034)flat++;
    }
  }
  const mean=total/n,dev=Math.sqrt(Math.max(0,sq/n-mean*mean));
  if(!rendered||n<50||dev<.028)return null;
  const entropy=bins.reduce((s,k)=>k?s-(k/color)*Math.log(k/color):s,0)/Math.log(12);
  return [mean,sat/n*1.85,dev*2.95,.5+warm/n*.9,edges/n*2.45,flat/n,ink/n*1.65,entropy*Math.min(1,color/n*8)].map(pct);
}
// Measure histograms at a fixed long edge for comparisons with 180px previews.
// Transparent boundaries never count as ink or texture.
export function signature(big,small){
  const base=measure(big);
  if(!base)return null;
  const {width:w,height:h,data}=small,n=w*h,l=new Float32Array(n).fill(-1);
  const shade=Array(8).fill(0),sat=Array(6).fill(0),hue=Array(12).fill(0);
  const accumulate=(hist,v,weight=1)=>hist[Math.max(0,Math.min(hist.length-1,Math.floor(v*hist.length)))]+=weight;
  for(let i=0;i<n;i++){
    const k=4*i;if(data[k+3]<128)continue;
    const r=data[k]/255,g=data[k+1]/255,b=data[k+2]/255;
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
    l[i]=.299*r+.587*g+.114*b;
    accumulate(shade,l[i]);accumulate(sat,d);
    if(d>.05){
      const a=hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d;
      accumulate(hue,((a+6)%6)/6,d);
    }
  }
  const hist=a=>{
    const sum=a.reduce((s,x)=>s+x,0)||1;
    return a.map(v=>pct(Math.sqrt(v/sum)));
  };
  const out=[...base,...hist(shade),...hist(sat),...hist(hue)];
  for(const d of [1,2,5]){
    const strength=Array(6).fill(0),direction=Array(6).fill(0);
    let cnt=0,peaks=0,edge=0,grain=0;
    for(let y=d;y<h-d;y++)for(let x=d;x<w-d;x++){
      const i=y*w+x,a=l[i-d],b=l[i+d],u=l[i-d*w],v=l[i+d*w],c=l[i];
      if(Math.min(a,b,u,v,c)<0)continue;
      const gx=b-a,gy=v-u,amp=Math.hypot(gx,gy);
      accumulate(strength,Math.sqrt(amp));
      if(amp>.085){
        accumulate(direction,(Math.atan2(gy,gx)/Math.PI+1)%1,amp);
        edge++;
      }
      if((Math.min(a,b)-c>.09)||(Math.min(u,v)-c>.09))peaks++;
      grain+=Math.abs(4*c-a-b-u-v)/4;cnt++;
    }
    out.push(...hist(strength),...hist(direction),pct(peaks*6/(cnt||1)),pct(edge/(cnt||1)),pct(grain*6/(cnt||1)));
  }
  return out;
}
const weights=[1,1.2,1,.65,1.15,1.1,.7,.85];
const isTone=i=>i<4||i===6||i===7||i>=8&&i<34;
function metric(length,focus){
  return Array.from({length},(_,i)=>{
    const base=i<8?weights[i]:i<16?.48:i<22?.42:i<34?.25:(i-34)%15>=12?.61:.27;
    return base*(focus==='lines'&& !isTone(i)||focus==='color'&&isTone(i)?2.8:1);
  });
}
function distance(a,b,focus){
  const w=metric(Math.min(a.length,b.length),focus);
  return Math.sqrt(w.reduce((s,k,i)=>s+k*(a[i]-b[i])**2,0)/w.reduce((x,y)=>x+y,0));
}
// Estimate pooled within-artist variability with shrinkage. The small
// reference sets should not dominate the ranking through a lucky match.
function libraryMetric(groups,focus){
 const base=metric(79,focus),spread=Array(79).fill(0);
 let n=0,df=0;
 for(const list of groups.values()){
  if(list[0].length!==79)continue;
  n+=list.length;
  if(list.length<2)continue;
  df+=list.length-1;
  for(let i=0;i<79;i++){
   const mean=list.reduce((s,v)=>s+v[i],0)/list.length;
   spread[i]+=list.reduce((s,v)=>s+(v[i]-mean)**2,0);
  }
 }
 if(n<12||df<4)return base;
 const adjusted=spread.map((v,i)=>{
  const boost=(focus==='lines'&&!isTone(i)||focus==='color'&&isTone(i))?2.8:1;
  return boost/(1+v/df);
 });
 const mix=Math.min(.75,df/(df+18));
 const scale=base.reduce((s,v)=>s+v)/adjusted.reduce((s,v)=>s+v);
 return base.map((w,i)=>w*(1-mix)+mix*scale*adjusted[i]);
}
function rms(a,b,w){
 let sum=0,norm=0;
 for(let j=0;j<w.length;j++){sum+=w[j]*(a[j]-b[j])**2;norm+=w[j]}
 return Math.sqrt(sum/norm);
}
const summaries=[0,1,2,3,4,5,6,7,46,47,48,61,62,63,76,77,78];
function histogramGap(a,b,focus){
 let d=0;
 for(const i of [8,16,22,34,40,49,55,64,70]){
  const n=i===8?8:i===22?12:6;
  const boost=focus==='lines'&&i>=34||focus==='color'&&i<34?2.8:1;
  for(let j=i;j<i+n;j++){
    const u=(a[j]/100)**2,v=(b[j]/100)**2;
    d+=boost*.25*(u-v)**2/(u+v+.001);
  }
 }
 return d+Math.sqrt(summaries.reduce((s,j)=>s+(a[j]-b[j])**2,0)/170000);
}
function centroidDistance(query,list,focus){
 const scaled=metric(Math.min(query.length,list[0].length),focus);
 const top=list.map(v=>({v,d:rms(query,v,scaled)})).sort((a,b)=>a.d-b.d).slice(0,Math.min(8,Math.max(3,Math.ceil(list.length*.7))));
 const ws=top.map(t=>1/(8+t.d)),sum=ws.reduce((a,b)=>a+b,0);
 const mean=scaled.map((_,i)=>top.reduce((s,t,j)=>s+t.v[i]*ws[j],0)/sum);
 return rms(query,mean,scaled)+(list.length===1?.65:0)+.06*top.reduce((s,r)=>s+rms(r.v,mean,scaled),0)/top.length;
}
function combineRanks(rows){
 if(rows.length<2)return rows;
 const ranks=key=>new Map([...rows].sort((a,b)=>a[key]-b[key]).map((r,i)=>[r,i]));
 const center=ranks('center'),adaptive=ranks('adaptive'),hist=ranks('hist');
 for(const r of rows){
  const vote=1/(3+center.get(r))+.5/(3+adaptive.get(r))+1.5/(3+hist.get(r));
  r.rank=r.nearest===0?-2:center.get(r)===0?-1:3/vote-3;
 }
 return rows.sort((a,b)=>a.rank-b.rank);
}
export function compare(vector,refs={},customOnly=false,focus='balanced'){
 if(!vector)return [];
 const pool=new Map(customOnly?[]:profiles.map(t=>[t.name,t])),groups=new Map();
 for(const [name,list] of Object.entries(refs)){
   if(!Array.isArray(list))continue;
   const unique=new Map();
   for(const v of list)if(Array.isArray(v)&&(v.length===8||v.length===79)&&v.every(Number.isFinite))unique.set(v.join(','),v);
   let all=[...unique.values()];
   if(!all.length)continue;
   if(all.some(v=>v.length===79))all=all.filter(v=>v.length===79);
   groups.set(name,all);
 }
 const w=libraryMetric(groups,focus),short=metric(8,focus),distances=[],histDistances=[],artists=[];
 for(const [name,list] of groups){
   const weights=list[0].length===79&&vector.length===79?w:short;
   const ranked=list.map(v=>({v,d:rms(vector,v,weights)})).sort((a,b)=>a.d-b.d);
   for(const r of ranked)distances.push(r.d);
   const hist=weights===w?list.map(v=>histogramGap(vector,v,focus)):[];
   for(const h of hist)histDistances.push(h);
   artists.push({name,ranked,weights,hist,center:centroidDistance(vector,list,focus)});
 }
 distances.sort((a,b)=>a-b);histDistances.sort((a,b)=>a-b);
 const temp=Math.max(.75,(distances[distances.length>>1]||10)/6);
 const bandwidth=Math.max(.00001,(histDistances[histDistances.length>>1]||.3)/10);
 for(const {name,ranked,weights,hist,center} of artists){
   const near=ranked[0].d,ws=ranked.map(r=>Math.exp((near-r.d)/temp)),mass=ws.reduce((a,b)=>a+b);
   const rank=near-temp*Math.log(mass/ranked.length);
   const avg=ranked[0].v.map((_,i)=>ranked.reduce((s,r,j)=>s+r.v[i]*ws[j],0)/mass);
   const spread=ranked.reduce((s,r)=>s+rms(r.v,avg,weights),0)/ranked.length;
   const closest=hist.length?Math.min(...hist):0;
   const score=hist.length?closest-bandwidth*Math.log(hist.reduce((s,h)=>s+Math.exp((closest-h)/bandwidth),0)/hist.length):Infinity;
   pool.set(name,{name,vector:avg,rank,adaptive:rank,center,hist:score,samples:ranked.length,spread,metric:weights,nearest:near});
 }
 const rows=[...pool.values()].map(t=>{
   const gap=t.metric?rms(vector,t.vector,t.metric):distance(vector,t.vector,focus);
   const reasons=axes.map((label,i)=>({label,delta:Math.abs(t.vector[i]-vector[i])})).sort((a,b)=>a.delta-b.delta);
   return {...t,gap,rank:t.rank??gap,reasons:reasons.filter(r=>r.delta<=13).slice(0,3).map(r=>r.label)};
 }).sort((a,b)=>a.rank-b.rank);
 if(!customOnly||vector.length!==79)return rows;
 return [...combineRanks(rows.filter(t=>t.vector.length===79)),...rows.filter(t=>t.vector.length!==79)];
}
// Optimize a convex mixture. Pairwise mass transfer preserves nonnegative
// weights and a unit sum. Refit ALL active weights after adding a candidate.
function fit(ids,gram){
  const n=ids.length,w=ids.map(()=>1/n),g=ids.map(i=>ids.map(j=>gram[i][j]));
  for(let step=0;step<64;step++){
    let delta=0;
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
      const norm=g[i][i]+g[j][j]-2*g[i][j];if(norm<1e-8)continue;
      let grad=0;
      for(let k=0;k<n;k++)grad+=(g[i][k]-g[j][k])*w[k];
      const a=Math.max(-w[i],Math.min(w[j],-grad/norm));
      w[i]+=a;w[j]-=a;delta=Math.max(delta,Math.abs(a));
    }
    if(delta<1e-6)break;
  }
  const mse=w.reduce((s,a,i)=>s+a*g[i].reduce((r,v,j)=>r+v*w[j],0),0);
  return {ids,w,gap:Math.sqrt(Math.max(0,mse))};
}
export function solve(vector,list,{focus='balanced',limit=4,required=false,uniform=false,rankPrior=false}={}){
  const empty={parts:[],gap:null,single:null,trials:0};
  if(!vector||!list.length)return empty;
  // Older user libraries only contain eight dimensions. Do not let a
  // single legacy sample discard all texture evidence in an automatic fit.
  const full=list.filter(r=>r.vector.length===vector.length);
  if(!required&&full.length)list=full;
  const all=required?list:list.filter(r=>r.gap<=Math.max(26,list[0].gap+12)&&(!r.metric||list.length<=limit||r.adaptive<=list[0].adaptive+Math.max(4,.85*list[0].adaptive))).slice(0,48);
  if(!all.length||!required&&all[0].gap>29)return empty;
  const len=Math.min(vector.length,...all.map(r=>r.vector.length)),weights=uniform?Array(len).fill(1):all[0].metric?.length===len?all[0].metric:metric(len,focus);
  const norm=weights.reduce((a,b)=>a+b);
  const dif=all.map(r=>weights.map((w,i)=>(r.vector[i]-vector[i])*Math.sqrt(w/norm)));
  const gram=dif.map(a=>dif.map(b=>a.reduce((s,v,j)=>s+v*b[j],0)));
  // Regularize toward consensus rank to avoid mixing arbitrarily distant
  // artists solely because their opposing feature errors cancel out.
  const nearest=gram.reduce((best,r,i)=>r[i]<gram[best][best]?i:best,0);
  const single=Math.sqrt(gram[nearest][nearest]);
  let objective=gram;
  if(rankPrior&&!required&&len===79&&limit>1&&all.length>=3){
    const prior=all.map((_,i)=>1/(i+1)),mass=prior.reduce((s,x)=>s+x);
    const norm2=prior.reduce((s,x)=>s+(x/mass)**2,0);
    objective=gram.map((row,i)=>row.map((x,j)=>x+single**2*(Number(i===j)-(prior[i]+prior[j])/mass+norm2)));
  }
  let trials=0;
  const evaluate=ids=>{trials++;return fit(ids,objective)};
  let beam=all.map((_,i)=>evaluate([i])).sort((a,b)=>a.gap-b.gap),best=beam[0];
  if(required)best=evaluate(all.map((_,i)=>i));
  else for(let size=2;size<=Math.min(limit,all.length);size++){
    const next=[],seen=new Set();
    for(const {ids} of beam)for(let i=0;i<all.length;i++){
      if(ids.includes(i))continue;
      const set=[...ids,i].sort((a,b)=>a-b),key=set.join(',');
      if(seen.has(key))continue;
      seen.add(key);const result=evaluate(set);
      if(result.w.every(w=>w>=.06))next.push(result);
    }
    beam=next.sort((a,b)=>a.gap-b.gap).slice(0,36);
    if(!beam.length)break;
    if(beam[0].gap+.12*(size-best.ids.length)<best.gap)best=beam[0];
  }
  if(objective!==gram){
    const {ids,w}=best;
    const mse=ids.reduce((s,i,j)=>s+w[j]*ids.reduce((q,k,l)=>q+gram[i][k]*w[l],0),0);
    best=mse>=single**2?{ids:[nearest],w:[1],gap:single}:{ids,w,gap:Math.sqrt(Math.max(0,mse))};
  }
  const lead=Math.max(...best.w);
  const parts=best.ids.map((idx,i)=>({name:all[idx].name,weight:Math.round(best.w[i]/lead*100)/100})).filter(t=>t.weight>0).sort((a,b)=>b.weight-a.weight);
  return {parts,single,gap:best.gap,trials};
}
export const mix=(vector,list)=>solve(vector,list).parts;
export const artistChain=parts=>parts.map(({name,weight})=>Number(weight)===1?'artist:'+name:Number(weight)+'::artist:'+name+'::').join(', ');
