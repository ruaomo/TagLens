// Store only the original per-channel Q8 source in Git. Compact the 169
// linear weight tensors on build. Leave all scales, activations, graph,
// biases and the convolution alone. Validate both complete model digests.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const spans=JSON.parse(readFileSync('model-source/tensors.json','utf8'));
const before=createHash('sha256'),after=createHash('sha256');
const parts=[],block=12500000,output='public/engine/';
// Round to multiples of four with unbiased ties to even.
const map=Uint8Array.from({length:256},(_,x)=>{
  const v=x>127?x-256:x;
  const q=Math.floor(v/4),r=v-q*4;
  return Math.max(-127,Math.min(127,4*(q+Number(r>2||r===2&&(q&1)))));
});
for(let i=0;i<26;i++){
 const idx=String(i).padStart(2,'0'),start=i*block;
 const b=readFileSync('model-source/eva32-'+idx+'.bin');
 before.update(b);
 for(const [p,n] of spans){
   const lo=Math.max(0,p-start),hi=Math.min(b.length,p+n-start);
   for(let j=lo;j<hi;j++)b[j]=map[b[j]];
 }
 after.update(b);
 const compressed=gzipSync(b,{level:6});
 parts.push([compressed.length,b.length,createHash('sha256').update(b).digest('hex')]);
 writeFileSync(output+'eva32s-'+idx+'.gzp',compressed);
}
if(before.digest('hex')!=='2433dd813b81aee3ae91f41f96fb730939e49099fbf7f7ee28a02406950f1092'||
   after.digest('hex')!=='ae62265d18ecc82289ce81f4d18606143d66fff9134ad18846e917347b64034d')throw Error('EVA02 weight conversion mismatch');
writeFileSync(output+'eva32s.js','self.evaParts='+JSON.stringify(parts)+';\n');
console.log('EVA02 compressed model',parts.reduce((n,[size])=>n+size,0),'bytes');
