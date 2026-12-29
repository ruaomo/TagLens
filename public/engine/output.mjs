// The exporter accepts only newly rendered pixels. It never reads or copies
// any of the input file's container blocks. The PNG has exactly three chunks.
const crcTable=Uint32Array.from({length:256},(_,b)=>{
  for(let i=0;i<8;i++)b=b&1?(b>>>1)^0xedb88320:b>>>1;
  return b>>>0;
});
function u32(n){
  const data=new Uint8Array(4);
  new DataView(data.buffer).setUint32(0,n);
  return data;
}
function chunk(name,bytes){
  const type=Uint8Array.from(name,s=>s.charCodeAt(0));
  let crc=0xffffffff;
  for(const part of [type,bytes])for(let i=0;i<part.length;i++)crc=(crc>>>8)^crcTable[(crc^part[i])&255];
  return [u32(bytes.length),type,bytes,u32(crc^0xffffffff)];
}
const signature=Uint8Array.of(137,80,78,71,13,10,26,10);
export async function encodePNG(pixels,w,h,progress=()=>{}){
  if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||pixels.length!==4*w*h)throw Error('导出尺寸无效');
  const header=Uint8Array.of(...u32(w),...u32(h),8,6,0,0,0);
  const stream=new CompressionStream('deflate'),writer=stream.writable.getWriter();
  const pending=new Response(stream.readable).arrayBuffer();
  const stride=w*4;
  // PNG Sub filter in bounded stripes avoids a second output-sized canvas.
  for(let y=0;y<h;y+=48){
    const lines=Math.min(48,h-y),out=new Uint8Array((stride+1)*lines);
    for(let r=0;r<lines;r++){
      const s=(y+r)*stride,d=(stride+1)*r+1;
      out[d-1]=1;
      out.set(pixels.subarray(s,s+4),d);
      for(let j=4;j<stride;j++)out[d+j]=pixels[s+j]-pixels[s+j-4];
    }
    await writer.write(out);progress((y+lines)/h);
  }
  await writer.close();
  const compressed=new Uint8Array(await pending);
  return new Blob([signature,...chunk('IHDR',header),...chunk('IDAT',compressed),...chunk('IEND',new Uint8Array())],{type:'image/png'});
}
// Remove encoder-created auxiliary records too. Input is a fresh canvas
// encoding, never the original. Keep scan data including escaped FF and RSTs.
export function cleanJPEG(b){
  const parts=[b.subarray(0,2)];
  if(b[0]!==255||b[1]!==216)throw Error('JPEG 编码失败');
  let p=2;
  while(p<b.length){
    const start=p;
    if(b[p++]!==255)break;
    while(b[p]===255)p++;
    const kind=b[p++];
    if(kind===217)return new Blob([...parts,b.subarray(start,p)],{type:'image/jpeg'});
    const len=(b[p]<<8)|b[p+1];
    if(len<2||p+len>b.length)break;
    p+=len;
    if(kind===218){
      while(p<b.length){
        if(b[p]!==255){p++;continue}
        const k=b[p+1];
        if(k===0||(k>=208&&k<=215)){p+=2;continue}
        break;
      }
    }
    if(kind!==254&&(kind<224||kind>239))parts.push(b.subarray(start,p));
  }
  throw Error('JPEG 文件不完整');
}
export function stripPNG(b){
  if(!signature.every((v,i)=>v===b[i]))throw Error('PNG 编码失败');
  const parts=[signature],view=new DataView(b.buffer,b.byteOffset,b.byteLength);
  for(let p=8;p+12<=b.length;){
    const end=p+12+view.getUint32(p);
    if(end>b.length)break;
    const kind=String.fromCharCode(...b.subarray(p+4,p+8));
    if(['IHDR','PLTE','tRNS','IDAT','IEND'].includes(kind))parts.push(b.subarray(p,end));
    if(kind==='IEND')return new Blob(parts,{type:'image/png'});
    p=end;
  }
  throw Error('PNG 文件不完整');
}
