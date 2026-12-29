// Train only on the site's bundled art. No client uploads or network input.
// Ridge regression predicts offsets from the centre, preserving constant tones.
import sharp from 'sharp';
import {writeFileSync} from 'node:fs';
import {classes,taps,bucket,doubleImage} from '../public/engine/scale.mjs';
const bank=Array.from({length:classes},()=>new Float64Array(25*29));
const patch=new Float64Array(25);
async function pair(name,kernel){
  const file='public/illustrations/'+name+'.webp';
  const {data:hi,info}=await sharp(file).removeAlpha().greyscale().raw().toBuffer({resolveWithObject:true});
  const w=info.width/2,h=info.height/2;
  const lo=await sharp(hi,{raw:{width:w*2,height:h*2,channels:1}}).resize(w,h,{kernel,fastShrinkOnLoad:false}).greyscale().raw().toBuffer();
  return {lo,hi,w,h};
}
function observe({lo,hi,w,h}){
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
    const center=lo[y*w+x],index=y*4*w+x*2;
    let k=0;
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)patch[k++]=lo[(y+i)*w+x+j]-center;
    const m=bank[bucket(patch)];
    for(let i=0;i<25;i++){
      const v=patch[i],a=i*29;
      for(let j=0;j<25;j++)m[a+j]+=v*patch[j];
      m[a+25]+=v*(hi[index]-center);m[a+26]+=v*(hi[index+1]-center);
      m[a+27]+=v*(hi[index+w*2]-center);m[a+28]+=v*(hi[index+w*2+1]-center);
    }
  }
}
function solve(m){
  let trace=0;
  for(let i=0;i<25;i++)trace+=m[i*30];
  for(let i=0;i<25;i++)m[i*30]+=trace*.000015+200;
  for(let i=0;i<25;i++){
    const v=m[i*30];
    for(let j=i;j<29;j++)m[i*29+j]/=v;
    for(let k=0;k<25;k++)if(k!==i){
      const a=m[k*29+i];
      for(let j=i;j<29;j++)m[k*29+j]-=a*m[i*29+j];
    }
  }
  const result=[];
  for(let p=0;p<4;p++){
    const f=Array.from({length:25},(_,i)=>m[i*29+25+p]);
    f[12]=1-f.reduce((s,v)=>s+v,0);
    result.push(...f);
  }
  return result;
}
for(const name of ['aqua','fox','sunset','lens','cover']){
  for(const kernel of ['mitchell','lanczos3','cubic'])observe(await pair(name,kernel));
}
const model=Float32Array.from(bank.flatMap(solve));
if(!model.every(Number.isFinite))throw Error('Non-finite filter');
writeFileSync('public/engine/illustration-x2.bin',new Uint8Array(model.buffer));
for(const kernel of ['mitchell','lanczos3','cubic']){
  const {lo,hi,w,h}=await pair('sakura',kernel);
  const input=new Uint8ClampedArray(w*h*4);
  for(let i=0;i<w*h;i++)input.set([lo[i],lo[i],lo[i],255],i*4);
  const ours=doubleImage(input,w,h,model);
  const bicubic=await sharp(lo,{raw:{width:w,height:h,channels:1}}).resize(w*2,h*2,{kernel:'cubic'}).greyscale().raw().toBuffer();
  const psnr=(data,stride)=>10*Math.log10(255*255*hi.length/hi.reduce((s,v,i)=>s+(v-data[i*stride])**2,0));
  console.log(kernel,'bicubic',psnr(bicubic,1).toFixed(2),'learned',psnr(ours,4).toFixed(2));
}
