// Strokes are kept in original image coordinates, not as a screen-resolution bitmap.
export function trace(ctx,{tool,points,width}){
  if(!points.length)return;
  ctx.globalCompositeOperation=tool==='erase'?'destination-out':'source-over';
  ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();
  ctx.moveTo(points[0],points[1]);
  for(let k=2;k<points.length;k+=2)ctx.lineTo(points[k],points[k+1]);
  if(tool==='loop'){ctx.closePath();ctx.fill('evenodd')}
  else if(points.length===2){ctx.arc(points[0],points[1],width/2,0,2*Math.PI);ctx.fill()}
  else ctx.stroke();
}
export function drawMask(canvas,box,strokes,color='#fff'){
  const c=canvas.getContext('2d');
  c.save();
  c.clearRect(0,0,canvas.width,canvas.height);
  c.scale(canvas.width/box.w,canvas.height/box.h);
  c.translate(-box.x,-box.y);c.fillStyle=c.strokeStyle=color;
  for(const line of strokes)trace(c,line);
  c.restore();
}
export function capture(im,box,max=512,white=false){
  const {x,y,w,h,mask}=box,c=document.createElement('canvas'),s=Math.min(1,max/Math.max(w,h));
  c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));
  const ctx=c.getContext('2d',{willReadFrequently:true});
  if(mask){drawMask(c,box,mask);ctx.globalCompositeOperation='source-in'}
  ctx.imageSmoothingQuality='high';ctx.drawImage(im,x,y,w,h,0,0,c.width,c.height);
  if(white){
    ctx.globalCompositeOperation='destination-over';
    ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  }
  ctx.globalCompositeOperation='source-over';
  return c;
}
export function bounds(strokes,W,H){
  let x=W,y=H,r=0,b=0;
  for(const {tool,width,points} of strokes){
    if(tool==='erase')continue;
    const pad=tool==='loop'?0:width/2;
    for(let k=0;k<points.length;k+=2){
      x=Math.min(x,points[k]-pad);r=Math.max(r,points[k]+pad);
      y=Math.min(y,points[k+1]-pad);b=Math.max(b,points[k+1]+pad);
    }
  }
  x=Math.max(0,Math.floor(x));y=Math.max(0,Math.floor(y));
  const w=Math.min(W,Math.ceil(r))-x,h=Math.min(H,Math.ceil(b))-y;
  return w>0&&h>0?{x,y,w,h}:null;
}
export function trimmed(strokes,W,H){
  const box=bounds(strokes,W,H);if(!box)return null;
  const s=Math.min(1,2400/Math.max(box.w,box.h)),c=document.createElement('canvas');
  c.width=Math.ceil(box.w*s);c.height=Math.ceil(box.h*s);
  drawMask(c,box,strokes);
  const {width:w,height:h,data}=c.getContext('2d').getImageData(0,0,c.width,c.height);
  let l=w,t=h,r=-1,b=-1;
  for(let y=0,k=3;y<h;y++)for(let x=0;x<w;x++,k+=4){
    if(data[k]<8)continue;
    l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=y;
  }
  if(r<0)return null;
  const x=Math.floor(l*box.w/w),y=Math.floor(t*box.h/h);
  return {x:box.x+x,y:box.y+y,w:Math.ceil((r+1)*box.w/w)-x,h:Math.ceil((b+1)*box.h/h)-y,mask:strokes};
}
