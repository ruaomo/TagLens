"use client";
import React,{useMemo,useRef,useState} from 'react';
import {imageFormat} from './tagging';
import {parseChain} from './fusion.js';
import {embeddedArtists} from './embedded-artists.js';
import {capture} from './mask.js';
import {signature,artistChain} from './similarity.js';
import {nextTrial,recordTrial} from './style-check.js';

function cropLike(t,im){
 const box=t.region;
 if(!box)return {x:0,y:0,w:im.naturalWidth,h:im.naturalHeight};
 const sx=im.naturalWidth/t.im.naturalWidth,sy=im.naturalHeight/t.im.naturalHeight;
 const mask=box.mask?.map(s=>({...s,width:s.width*Math.sqrt(sx*sy),points:s.points.map((n,i)=>n*(i%2?sy:sx))}));
 return {x:box.x*sx,y:box.y*sy,w:box.w*sx,h:box.h*sy,mask};
}
export function readTrial(t,im,chain,setup){
 if(!im.naturalWidth||im.naturalWidth*im.naturalHeight>65000000)throw Error('试画图过大或无法读取');
 const c=capture(im,cropLike(t,im),160),p=c.getContext('2d').getImageData(0,0,c.width,c.height);
 const v=signature(p,p);
 if(!v)throw Error('试画图的有效细节太少');
 t.trials=recordTrial(t.trials||[],t.vector,v,chain,setup,c.toDataURL('image/webp',.88));
 if(artistChain(t.parts)===artistChain(t.trials[0].parts))t.manual=true;
}
export default function Trial({t,chain,apply,update,samples,busy,api}){
 const [message,setMessage]=useState(''),[loading,setLoading]=useState(false);
 const picker=useRef();
 const history=t.trials||[],current=history[0];
 const best=history.reduce((a,b)=>a.score>=b.score?a:b,current);
 const next=current?nextTrial(t.vector,history,samples):null;
 const preview=useMemo(()=>current?capture(t.im,cropLike(t,t.im),160).toDataURL('image/webp',.88):null,[t,t.region,!!current]);
 async function choose(e){
   const file=e.target.files?.[0];e.target.value='';
   if(!file)return;
   let url;
   const target=t.vector;
   setMessage('');setLoading(true);
   try{
     const type=imageFormat(await file.slice(0,40).arrayBuffer());
     if(!type||file.size>45*1024*1024)throw Error('请选择 45 MB 内的有效图片。');
     const im=new Image();url=URL.createObjectURL(file.slice(0,file.size,type));im.src=url;
     try{await im.decode()}catch{throw Error('无法解码试画图')}
     const prompt=await embeddedArtists(file);
     if(t.vector!==target||!picker.current)return;
     readTrial(t,im,prompt||chain,'file');update();
     if(prompt&&prompt!==artistChain(parseChain(chain)))setMessage('文件记录的画师串与当前配比不同，本次按文件中的画师串计分。');
   }catch(err){setMessage(err.message)}
   finally{if(url)URL.revokeObjectURL(url);setLoading(false)}
 }
 const disabled=busy||loading||!parseChain(chain)?.some(p=>p.weight>0);
 return <section className="trialBox">
   <div className="row"><h3>试画对照</h3><small>特征目标 90 分</small></div>
   <p>导入当前画师串生成的图片，若 PNG 含画师串则优先采用文件记录。每轮固定画面词、种子和尺寸。</p>
   <div className="vTools"><button className="secondary" onClick={()=>picker.current?.click()} disabled={disabled}>{loading?'正在比较…':'导入试画图'}</button>
    <input ref={picker} type="file" hidden accept="image/*" aria-label="导入本机试画图" onChange={choose}/>
    {current&&<button disabled={busy||loading} onClick={()=>{t.trials=[];setMessage('');update()}}>清空对照</button>}
   </div>
   {message&&<p role="status">{message}</p>}
   {current&&<>
    <div className="trialPair"><figure><img alt="目标图缩略图" src={preview}/><figcaption>目标图</figcaption></figure>
    <figure><img alt="本次试画缩略图" src={current.thumb}/><figcaption>{current.setup==='file'?'导入试画':'NovelAI 出图'}</figcaption></figure></div>
    <div className="row"><strong className="trialScore">{current.score.toFixed(1)} 分</strong><span>本组最佳 {best.score.toFixed(1)}</span></div>
    {current.groups.map(g=><div className="vAxis" key={g.name}>{g.name}<meter min="0" max="100" value={g.value}/><span>{g.value.toFixed(1)}</span></div>)}
    <p>本次试画串</p><code>{current.chain}</code>
    <div className="vTools"><button disabled={busy} onClick={()=>{apply(best.parts.map(p=>({...p})));setMessage('已恢复本组最佳配比。')}}>恢复最佳配比</button>
    <button disabled={busy} onClick={()=>api.copy(best.chain,'已复制最佳画师串')}>复制最佳串</button></div>
    {next?<><p>{next.guided?'参考样图与本次偏差，建议试调':'下一轮只改变一项，建议试调'} {next.name} 至 {next.weight}。</p>
      <button className="secondary" disabled={busy||loading} onClick={()=>{apply(next.parts);setMessage('已填入下一组权重。请再生成一张图比较，未自动扣费。')}}>填入下一组权重</button></>:
    <p>{best.score>=90?'本组已有试画达到特征分目标，请再目视检查。':'当前步长已尝试完毕，可改选画师再试。'}</p>}
   </>}
   <details><summary>分数怎么算</summary><p>明暗、配色、轮廓和细节各占四分之一。比较画面分布和多尺度边缘。构图或同色背景也会影响结果，分数不代表复刻百分比或作者身份。</p>
   <p>仅比较导入的试画图或实际出图，调色模拟不计分。更换目标图、选区、出图方式或站内生成参数后另起一组。本页保留最近试画和本组最佳记录，最多 40 条。</p></details>
 </section>
}
