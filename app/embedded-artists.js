import {isTag} from '../lib/gallery.js';
import {parseChain} from './fusion.js';
import {artistChain} from './similarity.js';

// Only explicit artist tags in a positive prompt. Never persist or return
// the rest of the prompt, attribution, seed, negative text or arbitrary data.
export function artistPrompt(text){
 if(typeof text!=='string'||text.length>65536)return null;
 const positive=text.split(/(?:^|[\r\n,，])\s*(?:negative prompt|undesired content|steps|uc)\s*:/i,1)[0];
 const tokens=positive.split(/[,，、\r\n]/).map(s=>s.trim()).filter(s=>/artist\s*:/i.test(s));
 if(!tokens.length||tokens.length>12)return null;
 const list=[];
 for(const token of tokens){
   if(!/^(?:(?:\d{1,2}(?:\.\d+)?|\.\d+)::artist\s*:[^:]+::|artist\s*:[^:]+)$/i.test(token))return null;
   const p=parseChain(token)?.[0];
   if(!p||!isTag(p.name)||list.some(a=>a.name===p.name))return null;
   list.push(p);
 }
 return list.some(p=>p.weight>0)?artistChain(list):null;
}
const signature=[137,80,78,71,13,10,26,10];
const decoder=new TextDecoder('utf-8',{fatal:true});
function decode(bytes,itxt){
 const end=bytes.indexOf(0);
 if(end<1||end>79)return null;
 const key=decoder.decode(bytes.subarray(0,end));
 if(!['Comment','Description','parameters'].includes(key))return null;
 let offset=end+1;
 if(itxt){
   if(bytes[offset]!==0||bytes[offset+1]!==0)return null;
   offset+=2;
   for(let i=0;i<2;i++){
     const next=bytes.indexOf(0,offset);
     if(next<0)return null;
     offset=next+1;
   }
 }
 const text=decoder.decode(bytes.subarray(offset));
 if(key==='Comment'){
   const obj=JSON.parse(text);
   return artistPrompt(obj?.v4_prompt?.caption?.base_caption)||artistPrompt(obj?.prompt);
 }
 return artistPrompt(text);
}
// Only parse bounded, uncompressed text chunks. Never decompress pixel data.
export async function embeddedArtists(file){
 try{
   if(!file||file.size<32||file.size>45*1024*1024)return null;
   const header=new Uint8Array(await file.slice(0,8).arrayBuffer());
   if(!signature.every((n,i)=>n===header[i]))return null;
   const data=new Uint8Array(await file.arrayBuffer()),view=new DataView(data.buffer);
   let remaining=384*1024,found=null;
   for(let i=8,count=0;i+12<=data.length&&count++<8192;){
     const n=view.getUint32(i),type=view.getUint32(i+4),start=i+8;
     if(n>data.length-i-12)return null;
     if(type===0x49454e44)return n===0?found:null;
     if((type===0x74455874||type===0x69545874)&&n<=128*1024){
       if((remaining-=n)<0)return null;
       let chain;
       try{chain=decode(data.subarray(start,start+n),type===0x69545874)}catch{}
       if(chain&&found&&chain!==found)return null;
       if(chain)found=chain;
     }
     i+=n+12;
   }
 }catch{}
 return null;
}
