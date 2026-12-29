import {doubleImage} from './scale.mjs';
import {encodePNG,stripPNG,cleanJPEG} from './output.mjs';

let tick=0;
function update(text,fraction){
  const pct=Math.round(100*fraction);
  if(pct>tick){tick=pct;postMessage({type:'progress',text,pct})}
}
async function exportPixels({pixels,width,height,scale,format}){
  if(![1,2,4].includes(scale)||width*height*scale*scale>33554432||pixels.length!==width*height*4)throw Error('输出太大，请减小倍率或图片尺寸。');
  update('正在准备像素',.02);
  if(scale!==1){
    const request=await fetch(new URL('./illustration-x2.bin',import.meta.url));
    if(!request.ok)throw Error('超分参数加载失败，请检查本站资源后重试。');
    const model=new Float32Array(await request.arrayBuffer());
    const steps=scale===4?2:1;
    for(let i=0;i<steps;i++){
      pixels=doubleImage(pixels,width,height,model,v=>update('正在重建细节 · '+(i+1)+' / '+steps,.04+.61*(v+i)/steps));
      width*=2;height*=2;
    }
  }
  const start=scale===1?.06:.67;
  update('正在生成无元数据副本',start);
  if(format==='png'&&typeof CompressionStream==='function')
    return encodePNG(pixels,width,height,v=>update('正在压缩 PNG',start+(.96-start)*v));
  // JPEG and older PNG encoders only see a new canvas of rendered pixels.
  const canvas=new OffscreenCanvas(width,height),c=canvas.getContext('2d');
  if(format==='jpeg')for(let i=0;i<pixels.length;i+=4){
    const alpha=pixels[i+3]/255;
    for(let j=0;j<3;j++)pixels[i+j]=255+(pixels[i+j]-255)*alpha;
    pixels[i+3]=255;
  }
  c.putImageData(new ImageData(pixels,width,height),0,0);
  const blob=await canvas.convertToBlob({type:'image/'+format,quality:.96});
  const bytes=new Uint8Array(await blob.arrayBuffer());
  return format==='jpeg'?cleanJPEG(bytes):stripPNG(bytes);
}
self.onmessage=async({data})=>{
  try{
    const blob=await exportPixels(data);
    postMessage({type:'done',blob});
  }catch(e){postMessage({type:'error',message:/[\u4e00-\u9fff]/.test(e.message)?e.message:'处理失败，请尝试 PNG、较小倍率或较小的原图。'})}
};
