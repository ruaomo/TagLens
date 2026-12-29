"use client";
import React,{useState,useEffect,useRef} from 'react';
import {drawMask,trimmed,capture} from './mask.js';
import {clamp} from './frames.js';

export function MaskPreview({box}){
 const ref=useRef(null);
 useEffect(()=>{
   const c=ref.current,s=Math.min(1,640/Math.max(box.w,box.h));
   c.width=Math.max(1,Math.round(box.w*s));c.height=Math.max(1,Math.round(box.h*s));
   drawMask(c,box,box.mask,'#ff70b4');
 },[box]);
 return <canvas ref={ref} className="vMask"/>;
}
export default function Brush({im,initial,apply,cancel,style=false,canAdd=true,canReplace=true}){
 const dialog=useRef(),canvas=useRef(),active=useRef(),cursor=useRef(),preview=useRef();
 const w=im.naturalWidth,h=im.naturalHeight,whole={x:0,y:0,w,h};
 const [lines,setLines]=useState(initial?.mask||[]),[redo,setRedo]=useState([]);
 const [tool,setTool]=useState('paint'),[scale,setScale]=useState(1);
 const [width,setWidth]=useState(Math.max(3,Math.round(Math.max(w,h)*.045)));
 const [region,setRegion]=useState(null);
 const [hint,setHint]=useState('');
 const s=Math.min(1,2000/Math.max(w,h));
 function paint(list){drawMask(canvas.current,whole,list,'#ff4b9c')}
 useEffect(()=>{
   const el=dialog.current;el.showModal();
   const old=document.body.style.overflow;document.body.style.overflow='hidden';
   return ()=>{el.close();document.body.style.overflow=old};
 },[]);
 useEffect(()=>{
   paint(lines);
   const box=trimmed(lines,w,h);setRegion(box);
   const el=preview.current;el.replaceChildren();
   if(box)el.append(capture(im,box,350));
   setHint('');
 },[lines]);
 function add(line){
   setLines([...lines,line]);setRedo([]);
 }
 function point(e){
   const r=canvas.current.getBoundingClientRect();
   const x=clamp(e.clientX-r.left,0,r.width),y=clamp(e.clientY-r.top,0,r.height);
   const size=tool==='loop'?7:width*r.width/w;
   Object.assign(cursor.current.style,{left:x+'px',top:y+'px',width:size+'px',height:size+'px',display:'block'});
   return [Math.round(x*w/r.width),Math.round(y*h/r.height)];
 }
 function begin(e){
   if(e.button!==0||active.current||tool==='pan')return;
   e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
   active.current={id:e.pointerId,line:{tool,width,points:point(e)}};
   paint([...lines,active.current.line]);
 }
 function move(e){
   if(tool==='pan')return;
   const a=active.current,[x,y]=point(e);
   if(!a||a.id!==e.pointerId)return;
   const points=a.line.points;
   if(x===points.at(-2)&&y===points.at(-1))return;
   points.push(x,y);paint([...lines,a.line]);
 }
 function end(e){
   const a=active.current;if(!a||a.id!==e.pointerId)return;
   if(e.type==='pointerup')move(e);
   active.current=null;cursor.current.style.display='none';
   if(e.type!=='pointerup'||a.line.tool==='loop'&&a.line.points.length<6){paint(lines);return}
   add(a.line);
 }
 function use(replace){
   if(!region||region.w<16||region.h<16){setHint('请涂选至少 16 × 16 像素的有效区域');return}
   apply(region,replace);
 }
 const modes=[['paint','画笔'],['loop','套索'],['erase','橡皮擦'],['pan','平移']];
 return <dialog className="brushDialog" ref={dialog} aria-label="涂描选取" onCancel={e=>{e.preventDefault();cancel()}}>
   <div className="row"><h2>涂描选取</h2><button onClick={cancel}>取消</button></div>
   <div className="brushTools">{modes.map(([id,label])=><button key={id} aria-pressed={tool===id} onClick={()=>setTool(id)}>{label}</button>)}
    <button disabled={!lines.length} onClick={()=>{setRedo([...redo,lines.at(-1)]);setLines(lines.slice(0,-1))}}>撤回</button>
    <button disabled={!redo.length} onClick={()=>{setLines([...lines,redo.at(-1)]);setRedo(redo.slice(0,-1))}}>重做</button>
    <button disabled={!lines.length} onClick={()=>{setRedo([...lines].reverse());setLines([])}}>清空</button>
   </div>
   <div className="brushSettings">
    <label>笔径 <input aria-label="画笔直径" type="range" min="1" max={Math.ceil(Math.max(w,h)*.25)} value={width} onChange={e=>setWidth(+e.target.value)}/>{width} px</label>
    <label>缩放 <input type="range" min="1" max="5" step=".25" value={scale} onChange={e=>setScale(+e.target.value)}/>{scale}×</label>
   </div>
   <div className="brushScroll">
    <div className="brushSize" style={{width:(scale*100)+'%',minHeight:'100%'}}>
     <div className="brushPaper" style={{width:'min(100%, '+(49*w/h*scale)+'dvh)'}}>
      <img draggable={false} src={im.src} alt="涂描原图"/>
      <canvas ref={canvas} aria-label="涂描画布" width={Math.max(1,Math.round(w*s))} height={Math.max(1,Math.round(h*s))}
       style={{touchAction:tool==='pan'?'auto':'none',cursor:tool==='pan'?'grab':'crosshair'}}
       onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onPointerLeave={()=>cursor.current.style.display='none'}/>
      <i ref={cursor}/>
     </div>
    </div>
   </div>
   <div className="brushSummary"><div ref={preview} className="brushMini"/><div><strong>{region?region.w+' × '+region.h+' px · 已选 '+lines.length+' 笔':'涂满要保留的区域'}</strong>
    <p role="status">{hint||(tool==='loop'?'沿轮廓拖动，松开后自动闭合并填充。':tool==='pan'?'滚动或用手指移动放大后的画布。':tool==='erase'?'擦掉多余区域，可多次修边。':'可分多笔涂选。粉色区域会参与分析，其余像素透明。')}</p></div></div>
   <div className="vTools brushApply">
    {!style&&canReplace&&<button className="secondary" disabled={!region} onClick={()=>use(true)}>替换当前格</button>}
    {(canAdd||style)&&<button className="primary" disabled={!region} onClick={()=>use(false)}>{style?'比对选区画风':'添加为独立一格'}</button>}
   </div>
 </dialog>
}
