// Cached inside a dedicated worker; no user data leaves the browser.
const cache=new Map();
async function read(file){
 if(!cache.has(file))cache.set(file,fetch('/engine/'+file).then(async r=>{
   if(!r.ok)throw Error('索引下载失败');
   if(file.endsWith('json'))return r.json();
   const raw=new Response(r.body.pipeThrough(new DecompressionStream('gzip')));
   return file.startsWith('artist-names')?(await raw.text()).trimEnd().split('\n'):new Uint8Array(await raw.arrayBuffer());
 }).catch(e=>{cache.delete(file);throw e}));
 return cache.get(file);
}
// Match complete terms. Words like light_blush or eyeshadow are not lighting.
const line=/^(?:sketch|lineart|no_lineart|hatching_\(texture\)|linear_hatching|jaggy_lines|(?:white_|blue_|black_)?outline|anime_coloring|flat_color|retro_artstyle|chibi(?:_only)?|painterly|realistic|photorealistic|faux_traditional_media|color_trace|pixelated|pixel_art|ink|art_nouveau|halftone_background|\d{4}s_\(style\)|western_comics_\(style\)|traditional_media|\w+_\(medium\))$/;
const color=/^(?:monochrome|greyscale|sepia|limited_palette|spot_color|colorful|pastel_colors|dark|colored_shadow|(?:black|grey|white|green|brown|purple|yellow|orange|blue|red|aqua|pink)_theme|gradient_background|two-tone_background)$/;
const light=/^(?:backlighting|sunlight|moonlight|dappled_sunlight|sidelighting|shadow|shade|silhouette|shaded_face|blurry|depth_of_field|blurry_background|blurry_foreground|bloom|chromatic_aberration|motion_blur|bokeh|lens_flare|reflection|sparkle|light_particles|glowing|light_rays|light_trail|glitter|drop_shadow|rim_lighting|neon_lights|spotlight|afterglow|twilight|sunset)$/;
const frame=/^(?:simple_background|white_background|black_background|transparent_background|close-up|portrait|full_body|upper_body|wide_shot|cowboy_shot|from_above|from_below|dutch_angle|profile|foreshortening|comic|[1-5]koma|abstract_background|scenery)$/;
export const channel=name=>line.test(name)?'线条与画法':color.test(name)?'色调':light.test(name)?'光影':frame.test(name)?'构图':'题材';
export function prepare(m,{tags,vector,focus,omit=[]}){
 const target=new Float32Array(m.terms.length),weights=target.slice(),features=[],channels=[];
 const scores=new Map(),removed=new Set(omit);
 const add=(n,p)=>scores.set(n,Math.max(scores.get(n)||0,p));
 for(const t of tags)if(!t.weak&&Number.isFinite(t.prob)&&t.prob>=.065)add(t.name,t.prob*(t.crop&&!t.corroborated?.72:1));
 if(vector){
   if(vector[1]<6){add('monochrome',.97);add('greyscale',.84)}
   if(vector[1]>60&&vector[7]>74)add('colorful',.45);
   if(vector[0]<32&&vector[6]>53)add('dark',.54);
   if(vector[0]>74&&vector[1]>10&&vector[1]<33&&vector[2]<52)add('pastel_colors',.46);
 }
 let norm=0,styleCount=0;
 for(const [name] of m.terms){
   const kind=channel(name);channels.push(kind);
   if(!['题材','构图'].includes(kind)&&!removed.has(name)&&scores.get(name)>=.16)styleCount++;
 }
 const styleGain=styleCount>=2?1:styleCount===1?.78:.55;
 m.terms.forEach(([name,cn,kind,n],i)=>{
   const group=channels[i],lines=group==='线条与画法',palette=group==='色调'||group==='光影';
   const boost=focus==='lines'&&lines||focus==='color'&&palette?1.85:1;
   const subject=[0,.32,.39,.39,.51,.37][kind]*(styleCount?.76:1);
   const weight=lines?2.55*styleGain:palette?2.15*styleGain:group==='构图'?.92:subject;
   const freq=Math.min(1.75,.52+.18*Math.log(m.posts/n));
   weights[i]=removed.has(name)?0:weight*freq*boost;
   const p=scores.get(name);if(!p)return;
   const strength=Math.min(p,1)**.72*weight*freq*boost;
   features.push({name,cn,strength,group});
   if(!removed.has(name)){target[i]=strength;norm+=strength**2}
 });
 features.sort((a,b)=>b.strength-a.strength);
 if(norm)for(let i=0;i<target.length;i++)target[i]/=Math.sqrt(norm);
 const monochrome=new Set(m.terms.flatMap(([name],i)=>['monochrome','greyscale'].includes(name)&&!removed.has(name)?[i]:[]));
 return {weights,target,features,terms:m.terms,channels,styleCount,monochrome,rich:vector?.[1]>=28&&(!scores.has('monochrome')||removed.has('monochrome'))};
}
export function rank(data,start,end,q,pool,pins=new Set()){
 const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
 let at=0;
 for(let i=start;i<end;i++){
   const posts=v.getUint16(at,true),n=data[at+2];at+=3;
   if(n>48||at+2*n>data.length)throw Error('索引不完整');
   const off=at,pinned=pins.has(i);
   let dot=0,size=0,hits=0,styleHits=0,opposite=0;
   for(let j=0;j<n;j++,at+=2){
     const code=v.getUint16(at,true),k=code&4095,a=(code>>>12)*q.weights[k];
     size+=a*a;
     if(q.target[k]){
       dot+=q.target[k]*a;hits++;
       if(q.channels[k]!=='题材'&&q.channels[k]!=='构图')styleHits++;
     }
     if(q.rich&&q.monochrome.has(k))opposite=Math.max(opposite,(code>>>12)/15);
   }
   if(!size||!pinned&&hits<2)continue;
   const agreement=q.styleCount&&!styleHits?.65:1;
   const score=dot/Math.sqrt(size)*(.28+.72*posts/(posts+9))*(.6+.4*hits/(hits+3))*agreement*(1-.6*opposite**2);
   if(!pinned&&pool.length>=120&&score<=pool.at(-1).score)continue;
   const profile=[];
   for(let j=0;j<n;j++){
     const code=v.getUint16(off+j*2,true),k=code&4095;
     profile.push([k,(code>>>12)*q.weights[k]/Math.sqrt(size)]);
   }
   const reasons=profile.filter(([j])=>q.target[j]).sort(([a,x],[b,y])=>q.target[b]*y-q.target[a]*x).slice(0,5).map(([j])=>q.terms[j][1]||q.terms[j][0]);
   const pos=pool.findIndex(x=>pinned&&!x.pinned||pinned===x.pinned&&score>x.score);
   pool.splice(pos<0?pool.length:pos,0,{i,score,profile,pinned,reasons,posts,styleHits});
   if(pool.length>120)pool.pop();
 }
 if(at!==data.length)throw Error('索引版本不一致');
}
export async function match(d,notify,load=read){
 const names=await load('artist-names29.gzp');
 if(d.term){
   const hits=[];
   for(const line of names){
     const tab=line.indexOf('\t'),pos=line.indexOf(d.term);
     if(pos<0||pos>=tab)continue;
     const name=line.slice(0,tab);
     hits.push({name,count:+line.slice(tab+1),order:name===d.term?0:pos===0?1:2});
   }
   return {hits:hits.sort((a,b)=>a.order-b.order||b.count-a.count).slice(0,24),total:hits.length};
 }
 const m=await load('artist29.json');
 if(names.length!==m.total)throw Error('名录不完整');
 if(d.describe){
   const wanted=new Set(d.describe),out=[],ids=[];
   names.forEach((line,i)=>{const name=line.slice(0,line.indexOf('\t'));if(wanted.has(name))ids.push([i,name])});
   let start=0;
   for(const [k,[end]] of m.shards.entries()){
     const group=ids.filter(([i])=>i>=start&&i<end);
     let at=0,idx=start;start=end;if(!group.length)continue;
     const data=await load('artist29-'+k+'.gzp');
     for(const [i,name] of group){
       while(idx<i){at+=3+2*data[at+2];idx++}
       const terms={};
       for(let j=0;j<data[at+2];j++){
         const v=data[at+3+j*2]+256*data[at+4+j*2];
         terms[m.terms[v&4095][0]]=(v>>>12)/15;
       }
       if(data[at+2])out.push([name,terms]);
     }
   }
   return out;
 }
 const q=prepare(m,d),target=Array.from(q.target.entries()).filter(([,v])=>v>0);
 if(target.length<2)throw Error('请至少保留两项可识别的细节');
 const pins=new Set(),wanted=new Set(d.pins||[]),items=[];
 if(wanted.size)names.forEach((x,i)=>{if(wanted.has(x.split('\t')[0]))pins.add(i)});
 let start=0;
 for(const [k,[end]] of m.shards.entries()){
   notify('比对画师标签 · '+start.toLocaleString('en-US')+' / '+m.total.toLocaleString('en-US'));
   rank(await load('artist29-'+k+'.gzp'),start,end,q,items,pins);start=end;
 }
 if(start!==m.total)throw Error('索引比对中断');
 for(const row of items)row.name=names[row.i].split('\t')[0];
 return {target,items,features:q.features,styleCount:q.styleCount,total:m.total,valid:m.valid,used:m.used};
}
if(typeof self!=='undefined'&&typeof document==='undefined')self.onmessage=async({data:d})=>{
 const send=x=>self.postMessage({key:d.key,...x});
 try{send({result:await match(d,status=>send({status}))})}catch(e){send({error:e.message})}
};
