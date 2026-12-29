export type Item = {
  name: string; type:number; prob:number|null; group?:string; kind?:string; cn?:string;
};
export type Character = {
  name:string; series?:string; cn?:string; count?:number; prob?:number;
  similar?:string[]; verified?:boolean; origin?:string; exact?:boolean; byPosts?:number;
};
export type Analysis = {
  tags:Item[]; chars:Character[]; verified:string[]; series:string[];
  exact?:number; source:"danbooru"|"index"|"local"|"posts"; postCount?:number; cached?:boolean;
};
export type Photo = {
  name:string; width:number; height:number; preview:string; thumbnail:string; example?:string;
};
export type Preferences = {
  spaces:boolean; cutoff:number; charCutoff:number; chinese:boolean; confidence:boolean; copyright:boolean;
};
export const defaults:Preferences={spaces:false,cutoff:35,charCutoff:85,chinese:false,confidence:false,copyright:true};
export type Snapshot={
  time:number; order?:string[]|null; photo:Photo; data:Analysis; chosen:Character[]; muted:string[]; added:string[]; prefs:Preferences;
};
export const illustrations=[
  {key:"aqua",name:"蓝天与双马尾"},
  {key:"sakura",name:"樱花与和服"},
  {key:"sunset",name:"暮色骑士"},
  {key:"fox",name:"银发与耳机"},
];
export const unique=(list:string[])=>Array.from(new Set(list.filter(Boolean)));
export const format=(n:string,spaces:boolean)=>spaces&&!/^(?:0_0|\(o\)_\(o\)|\+_\+|\+_-|\._\.|<_<|<\|>_<\|>|=_=|>_<|3_3|6_9|>_o|\^_\^|o_o|u_u|x_x|\|_\||\|\|_\|\|)$/.test(n)?n.replaceAll("_"," "):n;
export function chain(entries:string[],spaces:boolean){
  return unique(entries.map(n=>format(n.replace(/[\n\r，,]+/g," ").replace(/\s+/g," ").trim(),spaces))).join(", ");
}
export function parse(text:string){
  return unique(text.trim().split(/[,，\n\r]+/).map(t=>t.trim().replace(/\s+/g,"_")).filter(t=>t && t.length<=160));
}
export const wiki=(value:string)=>"https://danbooru.donmai.us/wiki_pages/"+encodeURIComponent(value);
export const nameFor=(c:Character)=>c.cn||format(c.name,true);
export const percentage=(p:number)=> Math.round(1000*p)/10+"%";
export const autoPick=(a:Analysis,opts:Preferences)=>a.chars.filter(c=>c.exact||((c.prob||0)*100>=opts.charCutoff));
export function tagDetails(t:Item) {
  const title=t.cn||(t.type===1?"画师":t.type===5?"图片属性":t.type===3?"作品":t.type===4?"角色":"");
  const detail=unique([t.group||"",t.kind||""]).filter(x=>x!==title);
  return [title,detail.join(" · ")].filter(Boolean).join(" · ");
}
export function copyToClipboard(value:string){
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value).catch(()=>legacy(value));
  return Promise.resolve(legacy(value));
}
function legacy(value:string) {
  const el=document.createElement("textarea");
  el.value=value;el.readOnly=true;el.style.cssText="position:fixed;left:-9999px;top:0;";
  (document.querySelector("dialog[open]")||document.body).appendChild(el);el.select();
  const copied=document.execCommand("copy");el.remove();
  if(!copied)throw Error("clipboard");
}
// File providers can return a generic or missing MIME type. Inspect the file
// itself and retain the exact bytes for the original Danbooru fingerprint.
export function imageFormat(bytes:ArrayBuffer){
  const head=new Uint8Array(bytes,0,Math.min(32,bytes.byteLength));
  const ascii=String.fromCharCode(...head);
  if(head[0]===255 && head[1]===216 && head[2]===255)return "image/jpeg";
  if(ascii.startsWith("\x89PNG\r\n\x1a\n"))return "image/png";
  if(ascii.startsWith("GIF87a")||ascii.startsWith("GIF89a"))return "image/gif";
  if(ascii.startsWith("RIFF")&&ascii.slice(8,12)==="WEBP")return "image/webp";
  if(ascii.startsWith("BM"))return "image/bmp";
  if(ascii.slice(4,8)==="ftyp"){
    if(/avif|avis/.test(ascii)) return "image/avif";
    if(/heic|heix|hevc|hevx|mif1|msf1/.test(ascii))return "image/heic";
  }
  return "";
}
async function readBytes(file:File):Promise<ArrayBuffer>{
  if(file.arrayBuffer)try {return await file.arrayBuffer()}catch{}
  return new Promise((resolve,reject)=>{
    const read=new FileReader();
    read.onload=()=>resolve(read.result as ArrayBuffer);
    read.onerror=read.onabort=()=>reject(Error("无法读取这张图片，请先保存到手机再从文件选择。"));
    read.readAsArrayBuffer(file);
  });
}
export async function decode(file: File,example?:string){
  if(!file.size)throw Error("未读到图片内容，请先把图片保存到手机再选择。");
  if(file.size>20*1024*1024)throw Error("图片超过 20 MB，请换一张较小的图片。");
  const bytes=await readBytes(file);
  const type=imageFormat(bytes);
  if(!type)throw Error("请选择 JPG、PNG、WebP 或 GIF 等图片文件。");
  const link=URL.createObjectURL(new Blob([bytes],{type}));
  const img=new Image();
  try {
    try{
      await new Promise<void>((resolve,reject)=>{
        img.onload=()=>resolve();
        img.onerror=()=>reject(Error("decode"));
        img.src=link;
      });
    }catch{
      if(type==="image/heic")throw Error("当前浏览器无法解码 HEIC，请选择 JPG、PNG 或相册截图。");
      throw Error("无法解码图片，请检查文件是否完整或选择其他图片。");
    }

    const width=img.naturalWidth,height=img.naturalHeight;
    if(!width||!height||width*height>70000000) throw Error("图片分辨率过高或尺寸无效，请缩小后再试");
    const canvas=document.createElement("canvas");
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    if(!ctx)throw Error("浏览器无法读取图片像素");
    const max=Math.max(width,height);
    function draw(side:number,square=false){
      const scale=side/max;
      const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
      canvas.width=square?side:w;canvas.height=square?side:h;
      ctx!.imageSmoothingEnabled=true;ctx!.imageSmoothingQuality="high";
      ctx!.fillStyle="#fff";ctx!.fillRect(0,0,canvas.width,canvas.height);
      ctx!.drawImage(img,Math.floor((canvas.width-w)/2),Math.floor((canvas.height-h)/2),w,h);
    }
    draw(448,true);
    const pixels=ctx.getImageData(0,0,448,448).data;
    draw(Math.min(max,1200));
    const preview=canvas.toDataURL("image/jpeg",.91);
    draw(Math.min(max,300));
    const thumbnail=canvas.toDataURL("image/jpeg",.80);
    canvas.width=canvas.height=1;
    return {pixels,bytes,photo:{name:file.name,width,height,preview,thumbnail,example}};
  }finally{img.onload=img.onerror=null;img.removeAttribute("src");URL.revokeObjectURL(link)}
}
