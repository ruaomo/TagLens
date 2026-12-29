import {artistTerm} from './artists.js';
import {artistChain} from './similarity.js';
export function parseChain(value){
 const result=new Map();
 for(const raw of value.split(/[,，、\n]/)){
   if(!raw.trim())continue;
   const pair=raw.trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+))::(.+)::$/);
   const name=artistTerm(pair?pair[2]:raw),weight=pair?Number(pair[1]):1;
   if(!name||Object.hasOwn(Object.prototype,name)||name.length>120||/::|[<>\s]|dbru_|pst-|https?:/i.test(name)||weight<0||weight>5)return null;
   result.set(name,{name,weight});
 }
 return result.size>12?null:[...result.values()];
}
export function ratios(parts){
 const total=parts.reduce((s,p)=>s+Number(p.weight),0);
 return parts.map(p=>total?Number(p.weight)/total:0);
}
export const outputOf=t=>t.edited??artistChain(t.parts);
export function estimate(parts,examples,stats){
 const out=[0,0,0,0,0],shares=ratios(parts);
 let coverage=0,measured=0,used=0;
 parts.forEach(({name},i)=>{
   const samples=examples(name).filter(v=>v?.length>=8),f=stats[name];
   const a=shares[i];if(!a)return;
   let settings;
   if(samples.length){
     const mean=k=>samples.reduce((r,v)=>r+v[k],0)/samples.length;
     settings=[(mean(0)-55)*.78,mean(1)/45,mean(2)/68,(mean(3)-50)*.76,mean(4)/70];
     measured++;
   }else if(f){
     const term=(...keys)=>Math.max(0,...keys.map(k=>f[k]||0));
     const grey=term('monochrome','greyscale','sketch','lineart'),light=term('white_background','pastel_colors','sunlight'),dark=term('night','dark','black_background');
     const warm=term('orange_theme','pink_theme','red_theme','orange_sky','sunset','autumn_leaves','red_hair','pink_hair'),cool=term('blue_theme','blue_sky','ocean','blue_hair','snow');
     settings=[(light-dark)*36,(1-.96*grey)*(1+.54*term('colorful','glowing','sparkle')-.46*term('pastel_colors')),1+.33*term('shadow','backlighting','ink','spot_color')-.28*light,(warm-cool)*27,.44+term('comic','sketch','lineart','outline','greyscale')-.38*term('blurry','watercolor_(medium)')];
   }else return;
   coverage+=a;used++;settings.forEach((v,k)=>out[k]+=v*a);
 });
 const [l,s,c,h,e]=out.map(v=>v/(coverage||1));
 return {measured,used,l,s:Math.min(2,s),c:Math.max(.6,Math.min(1.6,c)),h,e};
}
export function simulate({data,width:w,height:h},mix,level){
 if(!level||!mix.used)return;
 const lum=new Float32Array(w*h);
 for(let i=0;i<lum.length;i++)lum[i]=.299*data[i*4]+.587*data[i*4+1]+.114*data[i*4+2];
 for(let i=0;i<lum.length;i++){
   const y=lum[i],j=4*i;
   const edges=i>w&&i%w&&i%w<w-1&&i+w<lum.length?Math.min(65,Math.hypot(lum[i-1]-lum[i+1],lum[i-w]-lum[i+w])):0;
   const value=128+(y-128)*mix.c+mix.l-mix.e*edges*.62;
   for(let k=0;k<3;k++){
     const v=data[j+k],color=value+(v-y)*mix.s+(1-k)*mix.h;
     data[j+k]=v+(color-v)*level;
   }
 }
}
