// NovelAI requests are opt-in, use their own credential, and carry no source image.
const endpoint='https://image.novelai.net/ai/generate-image';
export function payload(chain,subject,seed,shape){
 const sizes={portrait:[832,1216],square:[1024,1024],landscape:[1216,832]};
 const [width,height]=sizes[shape]||sizes.square;
 const input=[subject.trim(),chain.trim()].filter(Boolean).join(', ');
 if(!chain.trim()||!subject.trim())throw Error('请填写画师串和画面提示词');
 if(/dbru_|pst-|sk-[a-z0-9]{12}/i.test(input))throw Error('提示词中疑似含有密钥，请先删除');
 if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('种子应为 0 至 4294967295 的整数');
 const neg='lowres, bad anatomy, bad hands, text, watermark, blurry, worst quality, low quality, nsfw, explicit, nudity';
 const caption=base_caption=>({base_caption,char_captions:[]});
 return {input,model:'nai-diffusion-4-5-full',action:'generate',parameters:{
   params_version:3,width,height,scale:5,sampler:'k_euler_ancestral',steps:25,n_samples:1,
   seed,noise_schedule:'karras',cfg_rescale:0,negative_prompt:neg,
   v4_prompt:{caption:caption(input),use_coords:false,use_order:true},
   v4_negative_prompt:{caption:caption(neg),legacy_uc:false},characterPrompts:[],use_coords:false,
   qualityToggle:false,ucPreset:0,sm:false,sm_dyn:false,dynamic_thresholding:false
 }};
}
const maxBytes=18*1024*1024;
async function bounded(stream){
 const reader=stream.getReader(),data=[];let n=0;
 while(true){
  const {value,done}=await reader.read();if(done)break;
  n+=value.byteLength;if(n>maxBytes){await reader.cancel();throw Error('返回图片过大')}
  data.push(value);
 }
 return new Uint8Array(await new Blob(data).arrayBuffer());
}
function png(b){
 return b.length>32&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);
}
export async function extract(bytes){
 if(png(bytes))return new Blob([bytes],{type:'image/png'});
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u32=i=>view.getUint32(i,true),u16=i=>view.getUint16(i,true);
 const bad=Error('生成服务未返回有效的 PNG 图片');
 let i=bytes.length-22;
 while(i>=Math.max(0,bytes.length-65557)&&u32(i)!==0x06054b50)i--;
 if(i<0||u32(i)!==0x06054b50)throw bad;
 const count=u16(i+10);let at=u32(i+16);
 for(let j=0;j<Math.min(count,16);j++){
   if(at+46>bytes.length||u32(at)!==0x02014b50)throw bad;
   const offset=u32(at+42),packed=u32(at+20),size=u32(at+24),method=u16(at+10),len=u16(at+28);
   const name=new TextDecoder().decode(bytes.subarray(at+46,at+46+len));
   at+=46+len+u16(at+30)+u16(at+32);
   if(!/\.png$/i.test(name))continue;
   if(size>maxBytes||offset+30>bytes.length||u32(offset)!==0x04034b50)throw bad;
   const start=offset+30+u16(offset+26)+u16(offset+28);
   if(start+packed>bytes.length)throw bad;
   let content=bytes.slice(start,start+packed);
   if(method===8)content=await bounded(new Blob([content]).stream().pipeThrough(new DecompressionStream('deflate-raw')));
   if(!png(content)||size!==content.length)throw bad;
   return new Blob([content],{type:'image/png'});
 }
 throw bad;
}
export async function renderAI(body,token,signal){
 if(!/^pst-[a-zA-Z0-9_.~-]{12,}$/.test(token))throw Error('请使用 NovelAI 的 pst- 开头的持久令牌，不能使用 D 站密钥。');
 let r;
 try{
   r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify(body),referrerPolicy:'no-referrer',redirect:'error',credentials:'omit',cache:'no-store',signal});
 }catch{throw Error('连接中断，请检查网络或跨域权限，并在重试前核对额度。')}
 if(!r.ok)throw Error(({400:'提示词或参数未被接受',401:'NovelAI 令牌未通过验证',402:'NovelAI 额度不足',403:'NovelAI 拒绝请求，请检查权限',429:'生成请求过于频繁'})[r.status]||'生成失败，HTTP '+r.status);
 return extract(await bounded(r.body));
}
