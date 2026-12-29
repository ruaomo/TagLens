"use client";
import React,{useEffect,useRef,useState} from 'react';
import {request} from './artist-index.js';
import {browsable,lookupArtists,connectionNote,mergeArtists,searchTerm,directoryLink,worksLink} from './artist-browser.js';
import {capture} from './mask.js';
import {payload,renderAI} from './render-preview.js';
import {estimate,simulate,parseChain,ratios,outputOf} from './fusion.js';
import studies from './studies.json';
import Trial,{readTrial} from './Trial.jsx';

function Preview({t,chain,refs,api,apply,update}){
 const [tab,setTab]=useState('mix'),[sample,setSample]=useState(null),[stats,setStats]=useState({}),[level,setLevel]=useState(85);
 const [waiting,setWaiting]=useState(false),[message,setMessage]=useState('');
 const [subject,setSubject]=useState('1girl, solo, blue eyes, black hair, white dress, flower field, sky, soft lighting, portrait');
 const [seed,setSeed]=useState('20261229'),[shape,setShape]=useState('square'),[result,setResult]=useState(null),[busy,setBusy]=useState(false);
 const token=useRef(),job=useRef(),canvas=useRef(),last=useRef(),current=useRef();
 current.current=t;
 const chosen=t.edited!=null?parseChain(chain)||[]:t.parts;
 const names=chosen.map(p=>p.name);
 const samples=name=>[...(refs[name]||[]),...(t.online?.[name]||[]).map(x=>x.vector),...(studies[name]||[]).map(x=>x.vector)];
 const missing=names.filter(n=>!samples(n).length).sort().join(',');
 useEffect(()=>{
   const im=new Image();im.onload=()=>setSample(im);im.src='/illustrations/sakura.webp';
   const clear=()=>{if(token.current)token.current.value='';job.current?.abort()};
   window.addEventListener('pagehide',clear);
   return ()=>{im.onload=null;clear();window.removeEventListener('pagehide',clear);if(last.current)URL.revokeObjectURL(last.current)};
 },[]);
 useEffect(()=>{
   if(!missing){setWaiting(false);return}
   const c=new AbortController();
   setWaiting(true);
   const id=setTimeout(()=>request(t,{describe:missing.split(',')},c.signal).then(entries=>{
     if(!c.signal.aborted)setStats(Object.fromEntries(entries));
   }).catch(()=>{}).finally(()=>{if(!c.signal.aborted)setWaiting(false)}),140);
   return ()=>{clearTimeout(id);c.abort()};
 },[missing,t]);
 const mix=estimate(chosen,samples,stats),source=t.im||sample;
 useEffect(()=>{
   if(!source||!canvas.current)return;
   const id=requestAnimationFrame(()=>{
    const el=canvas.current;if(!el)return;
    const c=capture(source,t.region||{x:0,y:0,w:source.naturalWidth,h:source.naturalHeight},624);
    el.width=c.width;el.height=c.height;
    const ctx=el.getContext('2d',{willReadFrequently:true});ctx.drawImage(c,0,0);
    const pixels=ctx.getImageData(0,0,c.width,c.height);
    simulate(pixels,mix,level/100);ctx.putImageData(pixels,0,0);
   });return ()=>cancelAnimationFrame(id);
 },[source,t.region,level,tab,mix.l,mix.s,mix.c,mix.h,mix.e,mix.used]);
 const fingerprint=JSON.stringify([subject,chain,seed,shape]);
 async function render(){
   if(job.current)return;
   const target=t.vector,setup=JSON.stringify([subject,seed,shape]);
   const c=job.current=new AbortController();setBusy(true);
   setMessage('正在生成 1 张预览图…');
   try{
     if(!seed.trim())throw Error('请填写种子');
     const body=payload(chain,subject,Number(seed),shape);
     const blob=await renderAI(body,token.current.value.trim(),AbortSignal.any([c.signal,AbortSignal.timeout(120000)]));
     const url=URL.createObjectURL(blob),im=new Image();im.src=url;
     try{await im.decode();c.signal.throwIfAborted()}catch{URL.revokeObjectURL(url);throw Error('生成图片解码失败')}
     if(last.current)URL.revokeObjectURL(last.current);
     last.current=url;setResult({url,fingerprint,source:t.im?.src});setMessage('已生成，可下载 PNG。');
     if(target&&current.current===t&&t.vector===target){
       try{readTrial(t,im,chain,setup);update();setMessage('已生成并对照目标图。')}
       catch(error){setMessage('已生成，无法对照。'+error.message)}
     }
   }catch(e){setMessage(c.signal.aborted?'已停止等待，已提交的请求仍可能扣费。':e.message)}
   finally{setBusy(false);job.current=null}
 }
 return <aside className="panel vSide artPreview">
  <div className="row"><h3>画师串图像预览</h3><small>{tab==='mix'?'本机模拟':'V4.5 Full'}</small></div>
  <div className="previewSwitch">{[['mix','融合效果'],['nai','NovelAI 出图']].map(([k,v])=><button key={k} disabled={busy} aria-pressed={tab===k} onClick={()=>setTab(k)}>{v}</button>)}</div>
  <div className="previewWindow">
   {tab==='nai'&&result&&result.source===t.im?.src?<img src={result.url} alt="NovelAI 实际生成结果"/>:<canvas ref={canvas} aria-label="调色模拟预览"/>}
   <span>{tab==='nai'&&result&&result.source===t.im?.src?'生成结果':(t.im?'上传图':'示例图')+(mix.used&&level?' · 调色模拟':' · 原图')}</span>
  </div>
  {tab==='mix'?<>
   <label className="rangeLine">模拟强度<input aria-label="模拟强度" type="range" value={level} onChange={e=>setLevel(Number(e.target.value))}/><b>{level}%</b></label>
   <p role="status">{waiting?'正在读取画师特征…':!chosen.length?'添加画师即可模拟配色和线条。':mix.used?'使用 '+mix.measured+' 位画师的样图特征和 '+(mix.used-mix.measured)+' 位的标签统计。'+(mix.used<chosen.filter(p=>+p.weight>0).length?'已跳过缺少数据的画师。':''):'没有可用的画师特征，保留原图。'} 模拟只调整原图，实际生成请切换到 NovelAI。</p>
  </>:null}
  <div className="naiBox" hidden={tab!=='nai'}>
   <label>画面提示词<textarea maxLength={5000} className="vText" value={subject} onChange={e=>setSubject(e.target.value)} aria-label="预览画面提示词"/></label>
   {t.tags?.length>0&&<button onClick={()=>setSubject(t.tags.filter(x=>x.prob>.28&&!x.weak).sort((a,b)=>b.prob-a.prob).slice(0,48).map(x=>x.name.replaceAll('_',' ')).join(', '))}>填入识别的画面 Tag</button>}
   <div className="renderSettings"><select aria-label="画面尺寸" value={shape} onChange={e=>setShape(e.target.value)}><option value="square">方图 1024</option><option value="portrait">竖图 832 × 1216</option><option value="landscape">横图 1216 × 832</option></select>
    <input type="number" title="生成种子" aria-label="生成种子" min="0" max="4294967295" value={seed} onChange={e=>setSeed(e.target.value)}/><button onClick={()=>setSeed(String(crypto.getRandomValues(new Uint32Array(1))[0]))}>换种子</button>
   </div>
   <input ref={token} maxLength={512} type="password" aria-label="NovelAI 令牌" autoComplete="off" placeholder="NovelAI 令牌 · pst- 开头"/>
   <p>点击后将画面提示词、画师串和独立令牌直发 NovelAI，生成 1 张图，可能消耗 Anlas。不会发送原图。</p>
   <button className="primary" disabled={!chain.trim()||!chosen.some(p=>Number(p.weight)>0)||busy||!api.prefs.online} onClick={render}>{busy?'正在生成…':'生成 1 张预览图'}</button>
   {!api.prefs.online&&<p>当前仅本地，需先恢复联网。</p>}
   {busy&&<button onClick={()=>job.current?.abort()}>停止等待</button>}
   <p role="status">{message}</p>
   {result&&result.source===t.im?.src&&<>{fingerprint!==result.fingerprint&&<p>配置已改变，上方仍是上一次结果。</p>}<a className="secondary" href={result.url} download="TagLens-Preview.png">下载 PNG</a></>}
  </div>
  {t.vector&&<Trial key={t.im.src+':'+(t.regionEpoch||0)} t={t} chain={chain} apply={apply} update={update} samples={samples} busy={busy} api={api}/>}
 </aside>
}
export function Works({name}){
 const href=worksLink(name);
 return href?<a className="safeSource" aria-label={'查看 '+name+' 的作品'} href={href} target="_blank" rel="noopener noreferrer">查看作品</a>:null;
}

export function ArtistSearch({api,t,selected,onPick,compact=false}){
 const [query,setQuery]=useState(''),[found,setFound]=useState([]),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const job=useRef(),web=browsable(api.prefs);
 const href=directoryLink(query);
 function reset(){
   job.current?.abort();setBusy(false);setStatus('');setFound([]);
 }
 useEffect(()=>{reset();return ()=>job.current?.abort()},[t,web]);
 async function search(){
   const term=searchTerm(query);
   if(!term)return setStatus('请输入一个画师名或别名，最多 80 个字符。');
   if(busy)return;
   const c=job.current=new AbortController();
   setBusy(true);setFound([]);setStatus('正在检索…');
   let local,live;
   function show(){
     if(c.signal.aborted)return;
     const all=mergeArtists(term,local,live);
     setFound(all);
     const pending=!local||(web&&!live);
     setBusy(pending);
     const remote=!web?'':!live?'正在直连 D 站…':live.ok?'D 站命中 '+live.items.length+' 位':connectionNote(live.error);
     const directory=!local?'正在读取本机名录…':local.error?'本机名录加载失败':local.total?'本机命中 '+local.total+' 位':'';
     const tip=all.length?(compact?'点击指定画师':'点击加入融合'):pending?'':'未找到匹配项';
     setStatus([remote,directory,tip].filter(Boolean).join(' · '));
   }
   if(web)lookupArtists(api.prefs,{mode:'search',category:1,term}).then(r=>{live=r;show()}).catch(()=>{live={error:'network'};show()});
   local=await request(t,{term},c.signal).catch(()=>({error:true,hits:[]}));
   show();
 }
 return <div className="artistFinder">
   <div className="fusionSearch"><input type="search" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label={compact?'检索画师名':'搜索画师名或别名'} placeholder="画师名或别名，例如 wlop" value={query} onChange={e=>{reset();setQuery(e.target.value)}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)search()}}/><button className="secondary" disabled={busy} onClick={search}>{compact?'搜索':'搜索画师'}</button></div>
   <div className="artistLinks">
     {!compact&&<span>{web?'免登录 · 不上传原图':'当前仅查本机名录'}</span>}
     {web&&href&&<a className="safeSource" target="_blank" rel="noopener noreferrer" href={href}>在 D 站搜索</a>}
     {!web&&!compact&&<button onClick={api.settings}>联网设置</button>}
   </div>
   {status&&<p role="status">{status}</p>}
   {found.length>0?<div className="hitChips">{found.map(r=><button key={r.name} aria-pressed={selected.includes(r.name)} onClick={()=>onPick(r.name)} title={r.alias||r.name}>{r.name} <small>{r.live?'D 站':'本机'} · {r.count}</small></button>)}</div>:!compact&&!status&&<div className="hitChips">{['mika_pikazo','wlop','kantoku','redjuice'].map(name=><button key={name} aria-pressed={selected.includes(name)} onClick={()=>onPick(name)}>＋ {name}</button>)}</div>}
 </div>
}
export default function Fusion({api,t,refs,update}){
 const chain=outputOf(t),shares=ratios(t.parts);
 function apply(parts){
   t.parts=parts;t.edited=null;t.manual=true;t.fit=null;update();
 }
 function add(name){
   const list=parseChain(chain);
   if(!list)return api.notify('请先检查画师串格式');
   if(list.some(p=>p.name===name))return apply(list.filter(p=>p.name!==name));
   if(list.length>=12)return api.notify('最多同时融合 12 位');
   apply([...list,{name,weight:1}]);
 }
 function edit(e){
   t.edited=e.target.value.replace(/[\r\n]+/g,' ');t.manual=true;t.fit=null;
   const p=parseChain(t.edited);t.parts=p||[];update();
 }
 return <div className="fusionDesk">
  <div className="panel vSide blendEditor">
   <div className="row"><h3>画师搜索与融合</h3><small>{browsable(api.prefs)?'Danbooru · 浏览器直连':'本机名录'}</small></div>
   <ArtistSearch api={api} t={t} selected={t.parts.map(p=>p.name)} onPick={add}/>
   {t.embedded&&!t.region&&<div className="originalChain">
    <h3>原图提示词中的画师串</h3>
    <code>{t.embedded}</code>
    <p>本机从 PNG 正向提示词读取，保留原权重。这条记录不能证明作者身份。</p>
    <div className="vTools"><button className="secondary" onClick={()=>apply(parseChain(t.embedded))}>使用原图画师串</button>
    <button onClick={()=>api.copy(t.embedded,'已复制原图画师串')}>复制原图串</button></div>
   </div>}
   {t.provisional&&!t.manual&&t.parts.length>0&&<p className="artistProgress">样图初筛结果 · {t.matching?'EVA02 识别完成后更新，手动编辑可锁定配比。':'尚未完成全库标签比对。'}</p>}
   {t.prior&&<button onClick={()=>{apply(t.prior.map(p=>({...p})));t.prior=null}}>沿用上一张图的手动配比</button>}
   <div className="row"><h3>融合配比</h3><small>{t.parts.length} / 12 位</small></div>
   {!t.parts.length&&<p>{t.matching?t.status:'搜索并添加画师，或上传图片自动匹配。拖动滑杆调整权重。'}</p>}
   {t.parts.map((p,i)=><div key={p.name} className="mixPart">
    <div className="row"><strong>{p.name}</strong><Works name={p.name}/><span>{Math.round(shares[i]*100)}%</span><button aria-label={'移除 '+p.name} onClick={()=>add(p.name)}>移除</button></div>
    <div className="rangeLine"><input aria-label={'调整 '+p.name+' 权重'} type="range" min={0} max={5} step={.01} value={p.weight} onChange={e=>apply(t.parts.map(a=>a===p?{...a,weight:Number(e.target.value)}:a))}/>
     <input aria-label={'精确权重 '+p.name} type="number" min="0" max="5" step=".05" value={p.weight} onChange={e=>apply(t.parts.map(a=>a===p?{...a,weight:e.target.value===''?'':Math.max(0,Math.min(5,+e.target.value))}:a))} onBlur={()=>{if(p.weight==='')apply(t.parts.map(a=>a===p?{...a,weight:1}:a))}}/></div>
   </div>)}
   <div className="row"><h3>单行画师串</h3><button disabled={!t.parts.length} onClick={()=>apply(t.parts.map(p=>({...p,weight:1})))}>等权融合</button></div>
   <textarea className="vText" aria-label="单行画师串" placeholder="artist:wlop, 0.8::artist:redjuice::" value={chain} onChange={edit}/>
   {t.edited&&!parseChain(chain)&&<p>请输入最多 12 位画师，用逗号分隔，权重范围 0 至 5。</p>}
   <div className="vTools"><button className="primary" disabled={!chain.trim()||!parseChain(chain)?.length} onClick={()=>api.copy(chain,'已复制画师串')}>复制画师串</button><button onClick={()=>apply([])}>清空所选</button></div>
   {t.im&&<p role="status">{t.status} {t.review?.state==='running'?'正在复核样图，可先编辑画师串。':t.review?.state==='unavailable'?'样图复核暂不可用，可继续调权和复制。':''}</p>}
  </div>
  <Preview t={t} refs={refs} chain={chain} api={api} apply={apply} update={update}/>
 </div>
}
