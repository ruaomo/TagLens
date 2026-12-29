import {refine} from './precision.js';
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export const same=(a,b)=>['x','y','w','h'].every(k=>a[k]===b[k]);
export function grid(w,h,X,Y){
  const col=k=>Math.round(k*w/X),row=k=>Math.round(k*h/Y);
  return Array.from({length:X*Y},(_,i)=>{
    const x=i%X,y=Math.floor(i/X);
    return {x:col(x),y:row(y),w:col(x+1)-col(x),h:row(y+1)-row(y)};
  });
}
export function dragBox(b,mode,x,y,w,h){
  if(mode==='move')return {...b,x:clamp(b.x+x,0,w-b.w),y:clamp(b.y+y,0,h-b.h)};
  let l=b.x,t=b.y,r=l+b.w,d=t+b.h;
  if(mode==='draw'){
    r=clamp(l+x,0,w);d=clamp(t+y,0,h);
    return {x:Math.min(l,r),y:Math.min(t,d),w:Math.abs(r-l),h:Math.abs(d-t)};
  }
  if(mode.includes('w'))l=clamp(l+x,0,r-16);
  if(mode.includes('e'))r=clamp(r+x,l+16,w);
  if(mode.includes('n'))t=clamp(t+y,0,d-16);
  if(mode.includes('s'))d=clamp(d+y,t+16,h);
  return {x:l,y:t,w:r-l,h:d-t};
}
// Recursive whitespace and seam cuts, in preview pixels. Project shared
// boundaries back onto the original once so odd dimensions lose no rows.
export function detect({data,width:w,height:h},W=w,H=h){
  const light=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++)light[i]=(77*data[4*i]+150*data[4*i+1]+29*data[4*i+2])>>8;
  function find({x,y,w:b,h:c},vertical){
    const n=vertical?b:c,m=vertical?c:b,step=vertical?1:w,along=vertical?w:1;
    const min=Math.max(16,Math.round((vertical?w:h)*.066),Math.round(n*.12));
    if(n<2*min)return;
    const lines=[],ink=[0];
    for(let i=0;i<n;i++){
      let dark=0,pale=0,jump=0,strong=0,sum=0,sq=0;
      for(let j=0,k=y*w+x+i*step;j<m;j++,k+=along){
        const v=light[k];sum+=v;sq+=v*v;
        if(v<24)dark++;if(v>234)pale++;
        if(i){const d=Math.abs(v-light[k-step]);jump+=d;if(d>28)strong++}
      }
      const variance=sq/m-(sum/m)**2;
      lines.push({flat:Math.max(pale,dark)>.984*m||variance<25,jump:jump/m,strong:strong/m});
      ink.push(ink[i]+(variance>190?1:0));
    }
    let best;
    function offer(a,b,score){
      if(a<min||n-b<min||ink[a]<Math.max(5,a*.13)||ink[n]-ink[b]<Math.max(5,(n-b)*.13))return;
      score+=.15*(1-Math.abs((a+b)/n-1));
      if(!best||score>best.score)best={a,b,score,vertical};
    }
    for(let i=1;i<n;i++){
      const line=lines[i];
      if(line.flat){
        const first=i;
        while(i+1<n&&lines[i+1].flat)i++;
        const gap=i+1-first,pad=gap>n*.05?Math.floor(gap*.3):0;
        if(gap>=2&&gap<n*.32)offer(first+pad,i+1-pad,2+Math.min(.25,3*gap/n));
      }else if(line.strong>.72&&line.jump>46&&line.jump>1.8*(lines[i-1].jump+(lines[i+1]?.jump||0)))offer(i,i,1+line.strong*.25);
    }
    return best;
  }
  const boxes=grid(w,h,1,1);
  for(let i=0;i<boxes.length&&boxes.length<24;){
    const r=boxes[i],{x,y,w:b,h:c}=r;
    const cut=[find(r,false),find(r,true)].filter(Boolean).sort((a,b)=>b.score-a.score)[0];
    if(!cut){i++;continue}
    const {a,b:d}=cut;
    boxes.splice(i,1,...(cut.vertical?[{...r,w:a},{...r,x:x+d,w:b-d}]:[{...r,h:a},{...r,y:y+d,h:c-d}]));
  }
  const X=x=>Math.round(x*W/w),Y=y=>Math.round(y*H/h);
  return boxes.sort((a,b)=>a.y-b.y||a.x-b.x).map(b=>({x:X(b.x),y:Y(b.y),w:X(b.x+b.w)-X(b.x),h:Y(b.y+b.h)-Y(b.y)}));
}
export function frameTags({tags,chars},lex,prefs){
  const rows=new Map();
  const put=(t,chosen,listed)=>{if(!rows.has(t.name))rows.set(t.name,lex.describe(t.name,{...t,chosen,listed}))};
  for(const c of chars){
    const chosen=c.prob*100>=prefs.roleMin;
    put({...c,type:4},chosen,chosen);
    if(chosen&&prefs.plusSeries&&c.series)put({name:c.series,type:3},true,true);
  }
  for(const t of refine(tags)){
    const listed=t.prob*100>=prefs.detail;
    put(t,listed&&!t.review,listed);
  }
  const result=[...rows.values()];
  return prefs.order?result.sort((a,b)=>a.step-b.step):result;
}
