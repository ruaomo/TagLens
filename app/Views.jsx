"use client";
import React,{useEffect,useRef,useReducer} from 'react';
import Brush,{MaskPreview} from './Brush.jsx';
import {capture as crop} from './mask.js';
import {openShelf,archiveError} from './archive.js';
import {sections} from './taxonomy.js';
import {imageFormat} from './tagging';
import {grid,detect,dragBox,clamp,same,frameTags} from './frames.js';
import Fusion,{ArtistSearch,Works} from './Fusion.jsx';
import {browsable,lookupArtists,connectionNote,sensitive} from './artist-browser.js';
import {request,detailFit,recognize,closeIndex} from './artist-index.js';
import {reviewSamples,onlineVectors} from './scan.js';
import {isTag} from '../lib/gallery.js';
import studies from './studies.json';
import {signature,axes,compare,profiles} from './similarity.js';
import {artistTerm} from './artists.js';
import {outputOf} from './fusion.js';
import {embeddedArtists} from './embedded-artists.js';
import {rankVisual,pickVisual,visualFit} from './visual-ranking.js';
import Lex from './lexicon.js';

const num=i=>String(i+1).padStart(2,'0');
const top=id=>requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:'start'}));
const whole=im=>({x:0,y:0,w:im.naturalWidth,h:im.naturalHeight});
const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height);
const png=(c,type='image/png')=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('无法生成裁图')),type,.96));
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
}
async function decode(file){
 if(!file?.size||file.size>45*1024*1024)throw Error('请选择 45 MB 以内的图片');
 const type=imageFormat(await file.slice(0,40).arrayBuffer());
 if(!type)throw Error('不支持此图片格式');
 const im=new Image();im.src=URL.createObjectURL(file.slice(0,file.size,type));
 try{
   await im.decode();
   const {w,h}=whole(im);
   if(w*h>65000000||Math.min(w,h)<16)throw Error('图像过大或边长小于 16 像素');
   return im;
 }catch(e){URL.revokeObjectURL(im.src);throw e}
}
const bundled=new WeakSet();
async function example(single){
 if(single){
   const res=await fetch('/illustrations/sakura.webp');
   if(!res.ok)throw Error('示例不可用');
   const file=new File([await res.blob()],'樱花和服.webp',{type:'image/webp'});
   bundled.add(file);return file;
 }
 const c=document.createElement('canvas');c.width=c.height=1256;
 const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
 await Promise.all(['aqua','sakura','fox','sunset'].map(async(name,i)=>{
   const im=new Image();im.src='/illustrations/'+name+'.webp';await im.decode();
   ctx.drawImage(im,i%2*636,Math.floor(i/2)*636,620,620);
 }));
 const blob=await png(c,'image/webp');return new File([blob],'四格示例'+(blob.type==='image/webp'?'.webp':'.png'),{type:blob.type});
}
function Picker({label,onPick,multiple=false,disabled=false}){
 return <label className="primary file-pick">{label}<input type="file" disabled={disabled} multiple={multiple} aria-label={label} className="image-input" accept="image/*" onChange={e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length)onPick(multiple?files:files[0])}}/></label>;
}
function styleVector(im,b=whole(im)){
 const small=pixels(crop(im,b,160));
 return signature(small,small);
}
function visual(t,refs){
 const count=Object.values(t.online).reduce((n,a)=>n+a.length,0);
 const prev=t.visual;
 if(prev&&prev.count===count&&prev.focus===t.focus&&prev.vector===t.vector&&prev.rev===t.refRev)return prev.rows;
 const rows=rankVisual(t,refs,studies,onlineVectors(t));
 t.visual={rows,count,focus:t.focus,vector:t.vector,rev:t.refRev};
 return rows;
}
const indexed=t=>t.filter==='detail'||(t.filter==='auto'&&!!t.index?.items.length&&!t.useVisual);
function candidates(t,refs){
 if(indexed(t))return t.index?.items||[];
 if(t.filter==='visual'||t.filter==='auto')return visual(t,refs);
 if(t.filter==='preset')return compare(t.vector,{},false,t.focus);
 const data=Object.assign(Object.create(null),['auto','online'].includes(t.filter)?onlineVectors(t):{});
 if(['auto','mine'].includes(t.filter))for(const [name,list] of Object.entries(refs))data[name]=[...(data[name]||[]),...list];
 if(['auto','built'].includes(t.filter))for(const [name,items] of Object.entries(studies)){
   data[name]=[...(data[name]||[]),...items.map(i=>i.vector)];
 }
 return compare(t.vector,data,true,t.focus);
}
function optimize(t,refs,selection=false){
 if(t.filter==='auto'&&!selection)t.useVisual=pickVisual(t,visual(t,refs));
 let rows=candidates(t,refs);
 if(selection)rows=rows.filter(r=>t.parts.some(p=>p.name===r.name));
 t.fit=indexed(t)&&t.index?detailFit(t.index,t.limit,selection?new Set(t.parts.map(p=>p.name)):null):visualFit(t,rows,selection);
 t.parts=t.fit.parts.map(p=>({...p}));t.edited=null;t.manual=false;
}
function Style({api,target:t,refs,update}){
 const library=useRef(null);
 function showLibrary(){
   const el=library.current;
   if(!el)return;
   el.open=true;
   if(!t.input&&t.parts.length)t.input=t.parts[0].name;
   update();
   el.scrollIntoView({block:'center'});
 }
 const rows=candidates(t,refs),sampleCount=Object.values(t.online).reduce((n,a)=>n+a.length,0);
 const detail=indexed(t),hybrid=!detail&&['visual','auto'].includes(t.filter),measured=t.vector?visual(t,refs):[];
 const built=hybrid||t.filter==='built',live=hybrid||t.filter==='online',mine=hybrid||t.filter==='mine';
 const shown=rows.filter((r,i)=>i<t.display||t.parts.some(p=>p.name===r.name));
 const auto=(chosen=false)=>{
    if(chosen&&t.parts.some(p=>!rows.some(r=>r.name===p.name))){
      return api.notify('请先用「匹配所选画师」补充画师统计，或切换到有对应参考图的来源。');
    }
    optimize(t,refs,chosen);update();
 };
 const changed=()=>{t.manual=true;t.edited=null;t.fit=null;update()};
 function toggle(name){
   if(t.parts.length>=12&&!t.parts.some(p=>p.name===name))return api.notify('最多同时融合 12 位');
   t.parts=t.parts.some(p=>p.name===name)?t.parts.filter(p=>p.name!==name):[...t.parts,{name,weight:1}];
   changed();
 }
 useEffect(()=>()=>{t.cancelImport=true},[t]);
 function saveRefs(){
   t.refRev=(t.refRev||0)+1;
   if(!api.savePref('styleRefs',refs))api.notify('浏览器未能保存参考库，本次仍可使用');
   if(t.manual||t.parts.length){update();return}
   t.filter='mine';auto();
 }
 async function add(files){
   const name=artistTerm(t.input||'');
   if(!isTag(name)||sensitive(name))return api.notify('请先填写有效的画师 Tag');
   const list=[];
   for(const f of files.slice(0,20)){
     try{const im=await decode(f);try{const v=styleVector(im);if(v)list.push(v)}finally{URL.revokeObjectURL(im.src)}}catch{}
   }
   if(!list.length)return api.notify('没有可用样图，请选择细节清晰的插画');
   refs[name]=[...(refs[name]||[]),...list].slice(-20);delete t.checks;
   saveRefs();api.notify('已加入 '+list.length+' 张有效参考图');
 }
 async function directory(files){
   if(t.importing)return;
   const groups=new Map();
   for(const f of files){
     const path=f.webkitRelativePath?.split('/');
     if(!path||path.length<2||!f.type.startsWith('image/'))continue;
     const name=artistTerm(path.at(-2));
     if(!isTag(name)||sensitive(name))continue;
     if(!groups.has(name))groups.set(name,[]);
     if(groups.get(name).length<20)groups.get(name).push(f);
   }
   if(!groups.size)return api.notify('未找到以画师标签命名的图片文件夹');
   t.importing=true;t.cancelImport=false;let count=0,artists=0;
   try{
     for(const [name,items] of groups){
       if(t.cancelImport)break;
       t.importLabel=name+' · 已导入 '+count+' 张';update();
       const vectors=[];
       for(const f of items){
         if(t.cancelImport)break;
         try{
           const im=await decode(f);
           try{const v=styleVector(im);if(v){vectors.push(v);count++}}
           finally{URL.revokeObjectURL(im.src)}
         }catch{}
       }
       if(vectors.length){artists++;refs[name]=[...(refs[name]||[]),...vectors].slice(-20)}
     }
     if(count){delete t.checks;saveRefs()}
     api.notify('已导入 '+artists+' 位画师的 '+count+' 张参考图');
   }finally{t.importing=false;update()}
 }
 async function check(){
   if(!browsable(api.prefs))return api.notify('当前仅查本机名录');
   const names=[...new Set([...t.parts.map(p=>p.name),...shown.map(t=>t.name)])].slice(0,40);
   t.checking=true;update();
   try{
     const r=await lookupArtists(api.prefs,{mode:'verify',names});
     if(!r.ok||!browsable(api.prefs))return api.notify(connectionNote(r.error)+'，已保留已有核对结果');
     const live=new Set((r.items||[]).filter(q=>q.type===1).map(q=>q.name));
     t.checks={...t.checks,...Object.fromEntries(names.map(n=>[n,live.has(n)?'D 站已核对':'未核实']))};
   }finally{t.checking=false;update()}
 }
 const online=browsable(api.prefs);
 async function start(manual=[],mode='full'){
   if(t.controller||!t.vector)return;
   if(mode!=='live'&&t.features&&t.features.length-t.omit.length<2)return api.notify('请至少保留两项匹配细节');
   const controller=new AbortController(),signal=controller.signal;
   t.controller=controller;
   const notify=msg=>{if(!signal.aborted){t.status=msg;update()}};
   try{
     if(mode!=='live'){
       const preserve=mode==='chosen'||(mode==='full'&&t.manual&&t.parts.length);
       if(!preserve){t.manual=false;t.edited=null;t.parts=[]}
       t.matching=true;t.fit=null;t.index=null;t.filter='auto';t.useVisual=false;t.display=12;t.page=1;t.review=null;
       if(!preserve&&mode==='full'&&!t.tags){
         // A provisional result is available locally even on a slow network.
         optimize(t,refs);t.provisional=true;
         if(bundled.has(t.file)&&!t.region&&t.deep){
           const cached=await fetch('/engine/stages.json?v=eva32s',{signal}).then(r=>r.json()).catch(()=>null);
           signal.throwIfAborted();
           if(cached?.sakura?.model==='eva32s'&&cached.sakura.phases?.length===3){
             t.tags=cached.sakura.phases.flatMap(p=>p.tags);t.cached=true;
           }
         }
       }
       if(!t.tags){
         notify('正在载入 EVA02 Large v3，首次约 218 MB…');
         t.tags=await recognize(t,api,signal,notify);
       }
       signal.throwIfAborted();notify('读取本机画师索引，首次约 37 MB…');
       const result=await request(t,{tags:t.tags,focus:t.focus,vector:t.vector,omit:t.omit,pins:manual},signal,notify);
       signal.throwIfAborted();
       t.features=result.features;
       t.index=result;t.matching=false;t.provisional=false;
       if(mode==='rank'||manual.length)t.filter='detail';
       const missing=manual.filter(name=>!result.items.some(r=>r.name===name&&r.pinned));
       if(mode==='chosen'){
         if(!missing.length)optimize(t,refs,true);
         notify(missing.length?'以下画师缺少可比统计，保留原权重 · '+missing.join(', '):'已按图片细节重新计算所选画师的融合权重。');
         return;
       }
       if(!t.manual)optimize(t,refs);
       notify('本机匹配完成。'+(t.cached?'示例使用 EVA02 预先识别的标签。':'')+(missing.length?'有 '+missing.length+' 位暂无可用统计。':''));
       if(mode==='rank'||!browsable(api.prefs)||!api.loadPref('styleDeep',true))return;
     }
     const progress=message=>{if(!signal.aborted){t.review={state:'running',message};update()}};
     progress('浏览器正在读取 Danbooru 公开样图…');
     const result=await reviewSamples({target:t,manual,prefs:api.prefs,vectorize:styleVector,signal,notify:progress});
     t.review={...result,manual};
     if(result.added>0&&!t.manual&&!signal.aborted&&(manual.length||result.artists>=3)){
       const previous={filter:t.filter,fit:t.fit,parts:t.parts,edited:t.edited,useVisual:t.useVisual};
       t.filter=manual.length?'online':'auto';
       optimize(t,refs);
       if(!t.parts.length&&previous.parts.length)Object.assign(t,previous);
     }
   }catch(e){
     t.status=signal.aborted?'已停止，保留已完成的比对。':'细节匹配中断 · '+e.message+'。可重新匹配。';
     if(!t.index&&t.matching)t.filter='visual';
   }finally{
     t.controller=null;t.matching=false;
     update();
   }
 }
 useEffect(()=>{if(t.autorun){t.autorun=false;start()}},[t]);

 const useRegion=box=>{
   t.masking=false;t.page=1;t.region=box;t.vector=styleVector(t.im,box||whole(t.im));
   t.tags=t.features=t.index=null;t.omit=[];t.filter='auto';t.online=Object.create(null);t.artistPages=Object.create(null);
   t.parts=[];t.manual=false;t.fit=null;t.edited=null;t.status='';t.review=null;t.trials=[];t.regionEpoch=(t.regionEpoch||0)+1;t.visual=null;t.useVisual=false;t.provisional=false;t.cached=false;
   update();if(t.vector)start();
 };
 const working=!!t.controller;
 return <div className="vGrid artistLab">
  {t.masking&&<Brush style im={t.im} initial={t.region} cancel={()=>{t.masking=false;update()}} apply={useRegion}/>}
  <div className="panel vSide">
   {t.region?<div className="selectedStyle"><Preview im={t.im} box={t.region}/></div>:<img className="vTarget" src={t.im.src} alt="待比对画风的图片"/>}
   <div className="vTools"><button className="secondary" onClick={()=>{t.controller?.abort();t.masking=true;update()}}>{t.region?'修改选区':'涂描选取画风'}</button>{t.region&&<button disabled={working} onClick={()=>useRegion(null)}>恢复整图</button>}</div>
   {t.matching&&<p className="artistProgress">{t.status}</p>}
   <div className="detailChoices">
    <div className="row"><h3>参与匹配的细节</h3><button disabled={working||!t.vector} className="secondary" onClick={()=>start([],'rank')}>重新匹配</button></div>
    {t.features?.length?<><p>点选细节后重新匹配。金色标记画法、配色或光影线索。已选项才参与计算。</p>
     <div className="vTools">{t.features.slice(0,t.showAll?undefined:18).map(x=><button key={x.name} title={x.group+' · '+x.name} data-strong={!['题材','构图'].includes(x.group)} disabled={working} aria-pressed={!t.omit.includes(x.name)} onClick={()=>{t.omit=t.omit.includes(x.name)?t.omit.filter(n=>n!==x.name):[...t.omit,x.name];update()}}>{x.cn||x.name}</button>)}</div>
     {t.features.length>18&&<button onClick={()=>{t.showAll=!t.showAll;update()}}>{t.showAll?'收起':'展开全部 '+t.features.length+' 项'}</button>}
    </>:<p>识别角色、服装动作与背景后，在本机逐一比对标签统计。</p>}
   </div>
   <h3>画面特征</h3>
   {t.vector?t.vector.slice(0,8).map((v,i)=><div className="vAxis" key={i}>{axes[i]}<meter min="0" max="100" value={v}/><span>{v}</span></div>):<p>可用的画面细节太少，请重新涂选或换图。</p>}
   <details ref={library} className="vRefs"><summary>自定义画师参考库 · {Object.keys(refs).length}</summary>
    <p>输入画师标签，选择同一画师的多幅代表作。每位保留最近 20 张的特征值，原图不入库。</p>
    {t.parts.length>0&&<div className="vTools">{t.parts.map(({name})=><button key={name} aria-pressed={t.input===name} onClick={()=>{t.input=name;update()}}>{name}</button>)}</div>}
    <input aria-label="参考画师标签" placeholder="画师 Tag" value={t.input||''} onChange={e=>{t.input=e.target.value;update()}}/>
    <Picker label="添加参考图" multiple onPick={add} disabled={!!t.importing}/>
    {Object.keys(refs).length>0&&<button className="secondary" disabled={working||!t.vector} onClick={()=>{t.filter='mine';auto()}}>按我的参考库重新配比</button>}
    <p>批量导入时，每个子文件夹用画师 Tag 命名，如 kantoku、wlop。每个文件夹读取前 20 张图片。</p>
    {t.importing?<div className="row"><span>{t.importLabel}</span><button onClick={()=>{t.cancelImport=true}}>停止导入</button></div>:<label className="secondary file-pick">导入画师文件夹<input type="file" webkitdirectory="" multiple className="image-input" aria-label="导入画师文件夹" onChange={e=>{const files=Array.from(e.target.files);e.target.value='';directory(files)}}/></label>}
    {Object.keys(refs).map(n=><div key={n} className="row"><span>{n} · {refs[n].length} 张</span><button onClick={()=>{delete refs[n];saveRefs()}}>移除</button></div>)}
   </details>
  </div>
  <div className="panel vSide">
   <div className="matchInfo">
    <small>EVA02 Large v3 · 本机比对</small>
    {t.index&&<div className="matchCounts"><span><strong>{t.index.valid.toLocaleString('en-US')}</strong> 位已比对</span><span>名录共 {t.index.total.toLocaleString('en-US')} 位</span></div>}
    <div role="status">{t.status||'请重新选择画面区域'}</div>
    {t.parts.length>0&&<button className="secondary" onClick={()=>api.copy(outputOf(t),'已复制画师串')}>复制当前画师串</button>}
    {t.matching&&working&&<button className="secondary" onClick={()=>t.controller.abort()}>停止比对</button>}
    {t.index&&<details><summary>查看匹配依据</summary>
     <p>来自 Danbooru 公开标签快照的 {t.index.used.toLocaleString('en-US')} 条单画师作品记录，统计涵盖不同分级。每位画师最多提取 48 个特征。在线样图取自 Danbooru 通用级预览。名录中部分画师缺少可比较的记录。</p>
     <a target="_blank" rel="noopener noreferrer" href="https://huggingface.co/datasets/Shio-Koube/danbooru2026-tags-uint32">作品标签来源</a>　<a target="_blank" rel="noopener noreferrer" href="https://huggingface.co/datasets/StoryAura/Danbooru-Dataset-csv">画师名录来源</a>
    </details>}
   </div>
   <div className="row"><h3>画风匹配</h3><small>{t.manual?'手动编辑':t.matching?'分析中':detail?'标签统计匹配':hybrid?'样图特征匹配':rows[0]?.samples?'样图比对':'本地预估'}</small></div>
   <div className="vTools"><button className="primary" disabled={!rows.length||working} onClick={()=>auto()}>自动配比</button><button className="secondary" disabled={working||!t.vector||t.parts.length<2||t.parts.length>12} onClick={()=>start(t.parts.map(p=>p.name),'chosen')}>匹配所选画师</button><button disabled={working||t.parts.length<2||t.parts.length>12} onClick={()=>auto(true)}>仅调所选</button></div>
   <div className="vTools styleTuning">
    {Object.entries({balanced:'综合',lines:'优先线条',color:'优先配色'}).map(([id,label])=><button key={id} disabled={working} aria-pressed={t.focus===id} onClick={()=>{t.focus=id;if(detail)start([],'rank');else auto()}}>{label}</button>)}
    <label>最多 <input type="number" aria-label="最多融合人数" min="1" max="6" value={t.limit} onChange={e=>{t.limit=clamp(Math.round(+e.target.value),1,6);auto()}}/> 位</label>
   </div>
   {t.fit?.trials>0&&<p className="mixResult">试算 {t.fit.trials} 组 · 单人距离 {t.fit.single.toFixed(2)} · 融合距离 {t.fit.gap.toFixed(2)}</p>}
   <p>{detail?'距离反映标签分布差异，可能受题材影响。':'距离越小，图像特征越接近。'}配比是绘图建议，不能证明作者身份或保证出图效果。自动配比会重建提示词。</p>
   {measured.length>0&&<div className="measured">
    <div className="row"><h3>样图近似画师</h3><small>{measured.length} 位有参考图</small></div>
    <p>按多张样图的线条、明暗和配色分布综合排序。可点选画师或自动配比。</p>
    <div className="hitChips">{measured.slice(0,5).map(r=><button key={r.name} aria-pressed={t.parts.some(p=>p.name===r.name)} onClick={()=>toggle(r.name)}>{r.name} <small>{r.samples} 张</small></button>)}</div>
    <div className="vTools"><button className="secondary" disabled={working} onClick={()=>{t.filter='visual';auto()}}>按样图配比</button>
    <button disabled={working||!t.index} onClick={()=>{t.filter='detail';auto()}}>按全库标签配比</button></div>
    {t.index&&!t.index.styleCount&&<p>本图明确的画法标签较少，全库结果可能偏向相似题材。</p>}
   </div>}
   <div className="dScan">
    <div className="row"><h3>在线样图复核</h3><small>{online?'浏览器直连':'仅本机'}</small></div>
    <p>{online?'从 Danbooru 读取通用级样图。自动模式会筛选相近样图，差距较大时沿用全库标签。手动调整的权重会保留。':'联网已关闭或仅查索引，可继续使用本机比对。'}</p>
    {t.review&&<p className="reviewNote" role="status">{t.review.message}</p>}
    {t.review?.state==='unavailable'&&<div className="vTools"><button className="secondary" onClick={showLibrary}>补充本机参考图</button><small>也可点画师旁的「查看作品」自行对照。</small></div>}
    <div className="vTools">
     {working&&!t.matching?<button className="secondary" onClick={()=>t.controller.abort()}>停止样图复核</button>:
       online?<button className="secondary" disabled={working||!t.vector} onClick={()=>start(t.review?.state==='unavailable'?t.review.manual:[],'live')}>{t.review?.state==='unavailable'?'重试样图复核':t.page>1?'继续扩展样本':'复核候选画师'}</button>:
       <button className="secondary" onClick={api.settings}>联网设置</button>}
     {online&&t.parts.length>0&&<button disabled={working||!t.vector} onClick={()=>start(t.parts.map(p=>p.name),'live')}>复核所选画师</button>}
    </div>
    <details><summary>搜索画师名录 · 指定画师</summary>
     <ArtistSearch api={api} t={t} compact selected={(t.request||'').split(/[,，、\n]/).map(artistTerm)} onPick={name=>{
       const entries=new Set((t.request||'').split(/[,，、\n]/).map(artistTerm).filter(Boolean));
       if(entries.has(name))entries.delete(name);else entries.add(name);
       t.request=[...entries].join(', ');update();
     }}/>
     <textarea aria-label="指定画师标签" className="vText" placeholder="可粘贴多位画师，例如 kantoku, wlop" value={t.request||''} onChange={e=>{t.request=e.target.value;update()}}/>
     <button className="secondary" disabled={!t.vector||working} onClick={()=>{
       const names=[...new Set((t.request||'').split(/[,，、\n]/).map(artistTerm).filter(Boolean))];
       if(!names.length||names.length>40)return api.notify('请指定 1 至 40 位画师');
       start(names,'rank');
     }}>加入本机比对</button>
     <button className="secondary" disabled={!online||!t.vector||working} onClick={()=>{
       const names=(t.request||'').split(/[,，、\n]/).map(artistTerm).filter(Boolean);
       if(!names.length||names.length>40||names.some(n=>!isTag(n)||sensitive(n)))return api.notify('请输入 1 至 40 位有效画师名，用逗号分隔');
       start(names,'live');
     }}>采集指定画师样图</button>
    </details>
   </div>
   <div className="row"><h3>相似画风候选</h3><button disabled={!online||!rows.length||t.checking} onClick={check}>{t.checking?'查询中…':'D 站核对画师名'}</button></div>
   <div className="vTools styleTuning">{[['auto','自动'],['visual','样图特征'],['detail','标签候选'],['online','在线样图 '+sampleCount],['built','内置参考'],['mine','我的参考库'],['preset','手工预设']].map(([id,label])=><button key={id} disabled={working||id==='detail'&&!t.index||id==='online'&&!sampleCount||id==='mine'&&!Object.keys(refs).length} aria-pressed={t.filter===id} onClick={()=>{t.filter=id;auto()}}>{label}</button>)}</div>
   <p>{t.matching?'正在逐步分析，请稍候。':detail&&rows.length?'列出 '+rows.length+' 位候选，显示统计作品数和匹配细节。':!rows.length?'当前没有可用参考，试试深度比对或添加样图。':rows[0].samples?'共 '+rows.length+' 位画师。单张样图可能受角色、构图或配色影响。':'当前使用 '+profiles.length+' 组手工风格预设，尚无实测样图。'}</p>
   {built&&<p>内置参考来自公开作品与画集页面，共 {Object.keys(studies).length} 位画师、{Object.values(studies).flat().length} 张，仅保留特征和出处。标签待核对，部分来源为转载。</p>}
   {rows.length>0&&rows[0].gap>29&&<p>没有接近的候选，请补充参考图或手动选择。</p>}
   {shown.map(r=>{
     const part=t.parts.find(p=>p.name===r.name),posts=live&&t.online[r.name],sources=built&&studies[r.name],personal=mine&&refs[r.name];
     const origins=[posts&&'D 站 '+posts.length,sources&&'内置 '+sources.length,personal&&'本机 '+personal.length].filter(Boolean).join(' / ');
     return <div className="vArtist" key={r.name}>
      <button aria-pressed={!!part} onClick={()=>toggle(r.name)}><b>{part?'✓':'＋'} {r.name}</b><small>{detail?(r.pinned?'指定 · ':'')+r.posts+' 条记录 · '+r.styleHits+' 项画风线索':r.samples?origins:'预设'} · {r.reasons.join('、')||'特征差距较大'} · {t.checks?.[r.name]||(posts?'D 站作品标签':'未核实')}</small></button>
      <span>{detail?'匹配分 '+(100*r.score).toFixed(1):r.closest!=null?'最近样图 '+r.closest.toFixed(1)+' 分':'距离 '+r.gap.toFixed(1)}</span>
      <Works name={r.name}/>
      {part&&<label>权重 <input aria-label={r.name+' 权重'} type="number" step=".05" min="0" max="5" value={part.weight} onChange={e=>{part.weight=e.target.value===''?'':clamp(+e.target.value,0,5);changed()}} onBlur={()=>{if(part.weight===''){part.weight=1;update()}}}/></label>}
      {sources&&<details className="vSources"><summary>内置参考出处</summary>{sources.map(({url},i)=><a key={i} target="_blank" rel="noopener noreferrer" href={url}>{i+1} · {new URL(url).hostname.replace(/^www\./,'')}</a>)}</details>}
      {posts&&<details className="vSources"><summary>查看 D 站来源</summary>{posts.map(post=><a key={post.id} target="_blank" rel="noopener noreferrer" href={'https://danbooru.donmai.us/posts/'+post.id}>#{post.id}</a>)}</details>}
     </div>
   })}
   {shown.length<rows.length&&<button className="secondary" onClick={()=>{t.display+=16;update()}}>展开更多画师</button>}
  </div>
 </div>
}
export function Views({bridge}){
 const [,force]=useReducer(x=>x+1,0),holder=useRef({seq:0,mode:'',refs:null,draft:{parts:[],online:Object.create(null)}});
 const s=holder.current,api=bridge.current;
 const update=()=>{if(s.alive)force()};
 const comic=s.mode==='comic',p=s.page;
 function stop(){
   ++s.seq;s.loading=false;
   if(s.page)s.page.drag=null;
   s.brush=null;closeIndex(s.draft);s.style?.controller?.abort();closeIndex(s.style);if(s.style)s.style.indexStop=null;
   if(s.job){s.job.cancel?.();api.kill();s.job=null;s.line='已停止分析，已完成的结果已保留。'}
 }
 function open(mode){
   stop();api.prepare();s.mode=mode;
   s.refs??=Object.assign(Object.create(null),api.loadPref('styleRefs',{}));
   s.styleDeep??=api.loadPref('styleCrops32',true);
   s.autoSearch??=api.loadPref('styleDeep',true);
   s.deep??=api.deep();s.remember=api.remember();
   document.getElementById('top').classList.add('vMode');update();top('vStudio');
 }
 function leave(){
   stop();s.mode='';document.getElementById('top').classList.remove('vMode');update();top('comicOpen');
 }
 function autoBoxes(im){
   const b=whole(im);return detect(pixels(crop(im,b,1350,true)),b.w,b.h);
 }
 async function load(file,history=null,valid=()=>true){
   stop();const seq=s.seq;
   s.loading=true;update();let im;
   try{
     im=await decode(file);
     if(seq!==s.seq||!valid())return;
     if(history)open('comic');
     if(s.mode==='style'){
       const vector=styleVector(im),embedded=await embeddedArtists(file);
       if(seq!==s.seq||!valid())return;
       if(s.style)URL.revokeObjectURL(s.style.im.src);
       const previous=s.style||s.draft;
       const manual=!s.style&&!!previous.manual&&previous.parts.length>0;
       s.style={file,im,vector,embedded,deep:s.styleDeep,prior:s.style&&previous.manual&&previous.parts.length?previous.parts:null,manual,parts:manual?previous.parts.map(p=>({...p})):[],limit:4,focus:'balanced',online:Object.create(null),artistPages:Object.create(null),filter:'auto',display:12,
         autorun:true,omit:[],matching:!!vector};

     }else{
       const frames=history?.state.frames??autoBoxes(im).map(box=>({box}));
       if(s.page)URL.revokeObjectURL(s.page.im.src);
       s.page={file,im,frames,idx:0,undo:[],name:history?.card.name||file.name,spaces:history?.state.spaces??api.prefs.spaces,
         session:history?{card:history.card,sent:true,tick:0}:null};
       s.retry=false;s.saved=history?'已恢复本机历史 · 未重新分析':'原图仅在本机处理。首次使用模型需加载约 218 MB。';
       if(history)s.deep=history.state.deep;
       s.line=history?'已恢复各画面裁图和 Tag':frames.length===1?'没有明确分隔线，可选择等分或手动画框。':'自动检测到 '+frames.length+' 格，请确认裁剪范围。';
     }
     im=null;return true;
   }catch{api.notify('无法读取图片，请选择 45 MB 以内的清晰图片');return false}
   finally{if(im)URL.revokeObjectURL(im.src);if(seq===s.seq||history){s.loading=false;update()}}
 }
 useEffect(()=>{
   s.alive=true;s.db=openShelf();
   api.isOpen=()=>!!s.mode;api.load=load;api.leave=leave;
   api.networkChanged=()=>{
     if(!browsable(api.prefs)&&!s.style?.matching)s.style?.controller?.abort();
     update();
   };
   api.show=mode=>{
     open(mode);const f=api.source();
     if(f&&f!==(mode==='comic'?s.page:s.style)?.file)load(f);
   };
   api.restoreGroup=(data,valid)=>load(data.file,data,valid);
   api.removed=key=>{
     const page=s.page;
     if(!page)return;
     for(const a of [page,...page.undo])if(a.session&&(!key||a.session.card.key===key))a.session.removed=true;
     if(page.session?.removed){s.saved='已删除此历史，不再自动写入。';update()}
   };
   return ()=>{s.alive=false;stop();s.db.close();for(const obj of [s.page,s.style])if(obj)URL.revokeObjectURL(obj.im.src)};
 },[]);
 if(!s.mode)return null;
 const done=p?.frames.filter(f=>f.tags).length||0,locked=!!s.job||s.loading;
 function save(){
   if(!p||!s.remember||!p.frames.some(f=>f.tags))return;
   const {w,h}=whole(p.im);
   const sess=p.session??={card:{key:crypto.randomUUID(),name:p.name,kind:'comic',w,h,thumb:crop(p.im,whole(p.im),180,true).toDataURL('image/jpeg',.8),time:Date.now(),bytes:p.file.size},tick:0};
   if(sess.removed)return;
   const all=p.frames.flatMap(f=>f.tags||[]);
   const card={...sess.card,frames:p.frames.length,finished:p.frames.filter(f=>f.tags).length,total:all.length,picks:all.filter(t=>t.chosen).length,snippet:'漫画 / 多视角 · 点击恢复全部画面'};
   const first=!sess.sent,token=++sess.tick;sess.sent=true;s.retry=false;
   s.saved='正在保存到本机…';
   const state=structuredClone({frames:p.frames,deep:s.deep,spaces:p.spaces});
   const status=text=>{if(sess===s.page?.session&&token===sess.tick&&s.remember&&!sess.removed){s.saved=text;update()}};
   s.db.save(card,state,first?p.file:null).then(()=>status('分格、原图和各格 Tag 已保存到本机'),e=>{if(first)sess.sent=false;if(sess===s.page?.session&&token===sess.tick)s.retry=true;status(archiveError(e))});
 }
 const chain=f=>(f.tags||[]).filter(t=>t.chosen).map(t=>Lex.printTag(t,p.spaces)).join(', ');
 const text=()=>p.frames.map((f,i)=>f.tags?'画面 '+num(i)+'\n'+chain(f):'').filter(Boolean).join('\n\n');
 function layout(frames,idx=0){
   if(frames.length>24||frames.some(f=>f.box.w<16||f.box.h<16))return api.notify('每格宽高至少 16 像素，最多 24 格');
   p.undo.push({frames:p.frames,idx:p.idx,session:p.session});if(p.undo.length>16)p.undo.shift();
   p.frames=frames;p.session=null;p.idx=clamp(idx,0,Math.max(0,frames.length-1));
   s.line='当前 '+frames.length+' 格 · 已保留未改动的结果。';s.saved='新布局分析后将另存一条记录。';update();
 }
 function divide(x,y){
   if(x&&(!Number.isInteger(x)||!Number.isInteger(y)||x*y>24||x<1||y<1))return api.notify('行列请填正整数，合计最多 24 格');
   p.draw=false;
   const boxes=x?grid(p.im.naturalWidth,p.im.naturalHeight,x,y):autoBoxes(p.im);
   layout(boxes.map(box=>p.frames.find(f=>!f.box.mask&&same(f.box,box))||{box}));
   if(!x)s.line=boxes.length>1?'自动检测到 '+boxes.length+' 格。':'未找到清晰分隔，请尝试手动画框。';
 }
 function adjust(box){
   if(same(box,p.frames[p.idx].box))return update();
   layout(p.frames.map((f,i)=>i===p.idx?{box}:f),p.idx);
 }
 function move(d){
   const a=p.frames.slice();a.splice(p.idx+d,0,...a.splice(p.idx,1));layout(a,p.idx+d);save();
 }
 function pos(e){
   const r=e.currentTarget.getBoundingClientRect(),{w,h}=whole(p.im);
   return {x:clamp(Math.round((e.clientX-r.left)*w/r.width),0,w),y:clamp(Math.round((e.clientY-r.top)*h/r.height),0,h)};
 }
 function startDrag(e){
   if(locked||p.drag||e.button!==0)return;
   e.preventDefault();
   const r=e.target.closest('[data-frame]'),start=pos(e),draw=p.draw||!r;
   if(draw&&p.frames.length>=24)return api.notify('每页最多 24 格');
   if(!draw){p.idx=+r.dataset.frame;if(p.frames[p.idx].box.mask){update();return}}
   const box=draw?{...start,w:0,h:0}:p.frames[p.idx].box;
   p.drag={start,box,mode:draw?'draw':e.target.dataset.handle||'move',id:e.pointerId,next:box};
   s.line=draw?'正在绘制新画框…':'正在调整画面 '+num(p.idx);
   e.currentTarget.setPointerCapture(e.pointerId);update();
 }
 function drag(e){
   const d=p.drag;if(d?.id!==e.pointerId)return;
   const {x,y}=pos(e);d.next=dragBox(d.box,d.mode,x-d.start.x,y-d.start.y,p.im.naturalWidth,p.im.naturalHeight);update();
 }
 function finish(e){
   const d=p.drag;if(d?.id!==e.pointerId)return;
   const released=e.nativeEvent.type==='pointerup';
   if(released)drag(e);
   p.drag=null;
   s.line=released?'已选择画面 '+num(p.idx):'已取消本次调整';
   if(released&&d.next.w>=16&&d.next.h>=16){
     if(d.mode==='draw')layout([...p.frames,{box:d.next}],p.frames.length);
     else adjust(d.next);
   }else if(released)s.line='画框过小，请拖出至少 16 × 16 像素的区域。';
   update();
 }
 function score(f,i,job,params){
   const model=api.engine(),c=crop(p.im,f.box,1700,true);
   const {data:pixelsData,width,height}=pixels(c);c.width=c.height=1;
   return new Promise((resolve,reject)=>{
     const tags=[],chars=[];
     job.cancel=()=>reject(Error('停止'));
     model.onerror=()=>{api.kill();reject(Error('识别组件未能启动'))};
     model.onmessage=({data:d})=>{
       if(s.job!==job)return;
       if(d.type==='stage'){
         s.line='画面 '+num(i)+' · '+d.text+' '+(d.detail||'');
         job.percent=(job.done*100+d.progress)/job.total;update();
       }
       if(d.type==='phase'){tags.push(...d.tags);if(d.chars)chars.push(...d.chars)}
       if(d.type==='problem')reject(Error(d.text));
       if(d.type==='done')resolve({tags,chars});
     };
     model.postMessage({type:'analyze',pixels:pixelsData,width,height,...params,deep:s.deep},[pixelsData.buffer]);
   }).finally(()=>{job.cancel=null;model.onmessage=model.onerror=null});
 }
 async function run(list){
   if(s.job||s.loading||p.drag||!list.length)return;
   const job=s.job={done:0,total:list.length,percent:0};
   s.line='准备逐格分析…';update();
   try{
     const params=await api.ready();
     for(const i of list){
       if(job!==s.job)return;
       job.idx=i;const f=p.frames[i];
       const phases=await score(f,i,job,params);
       if(job!==s.job)return;
       f.tags=frameTags(phases,api.lex(),api.prefs);job.done++;save();update();
     }
     s.line='逐格分析完成，可单独编辑或复制。';top('vResult');
   }catch(e){if(job===s.job)s.line='分析中断 · '+e.message+' 已完成的结果已保留。'}
   finally{if(job===s.job){s.job=null;update()}}
 }
 function edit(f,i){
   api.modal('编辑画面 '+num(i),'<p>按逗号分隔，可直接填写 1.2::white hair:: 等权重。</p><textarea class="editor" id="vText" aria-label="本格提示词"></textarea><button class="primary" id="vApply">保存本格</button>',()=>{
     const box=document.getElementById('vText');box.value=chain(f);
     document.getElementById('vApply').onclick=()=>{
       const old=new Map(f.tags.map(t=>[t.name,t])),wanted=new Map(Lex.splitTags(box.value).filter(t=>t.name).map(t=>[t.name,t]));
       f.tags=[...[...wanted.values()].map(t=>({...(old.get(t.name)||api.lex().describe(t.name)),...t,chosen:true,listed:true})),
         ...f.tags.filter(t=>!wanted.has(t.name)).map(t=>({...t,chosen:false}))];
       api.close();save();update();
     };
   });
 }
 const box=p?.frames[p.idx]?.box;
 const orig=p&&whole(p.im);
 const frames=p?.frames.map(f=>f.box)||[];
 if(p?.drag){frames[p.drag.mode==='draw'?frames.length:p.idx]=p.drag.next}
 function alter(fn){fn();save();update()}
 function analyzeAll(){
   const all=p.frames.map((_,i)=>i),todo=all.filter(i=>!p.frames[i].tags);
   if(todo.length)return run(todo);
   api.modal('重新分析全部画面','<p>重跑将替换当前各格的标签和手动调整。</p><button class="primary" id="vAgain">确认重跑</button>',()=>{
     document.getElementById('vAgain').onclick=()=>{api.close();run(all)};
   });
 }
 return <section id="vStudio">
  <div className="row vTitle"><h2>{comic?'漫画 / 多视角':'反推画师串'}</h2><button className="secondary" onClick={leave}>返回单图</button></div>
  <div className="panel vBar">
    <Picker label={comic?'上传整页图片':'上传画风图片'} disabled={locked} onPick={f=>load(f)}/>
    <button disabled={locked} onClick={async()=>{const seq=s.seq;try{const f=await example(!comic);if(s.seq===seq)load(f)}catch{api.notify('示例读取失败，请自行上传')}}}>{comic?'试用四格示例':'试用画风示例'}</button>
    {!comic&&<label title="关闭后仅运行一次全图识别，仍使用 EVA02。修改后可点重新匹配。"><input type="checkbox" disabled={locked||!!s.style?.controller} checked={!!s.styleDeep} onChange={e=>{
      s.styleDeep=e.target.checked;api.savePref('styleCrops32',s.styleDeep);
      if(s.style){s.style.deep=s.styleDeep;s.style.tags=null;s.style.cached=false;s.style.status='识别方式已更改，点「重新匹配」生效。'}
      update()
    }}/> 精细反推</label>}
    {!comic&&<label><input type="checkbox" disabled={!browsable(api.prefs)} checked={browsable(api.prefs)&&!!s.autoSearch} onChange={e=>{s.autoSearch=e.target.checked;api.savePref('styleDeep',s.autoSearch);if(!s.autoSearch&&!s.style?.matching)s.style?.controller?.abort();update()}}/> 自动联网复核样图</label>}
    {comic&&<><button onClick={api.history}>历史记录</button>
    <label><input type="checkbox" disabled={locked} checked={s.deep} onChange={e=>{s.deep=e.target.checked;update()}}/> 精细识别</label>
    <label><input type="checkbox" checked={s.remember} onChange={e=>{s.remember=e.target.checked;api.changeRemember(s.remember);s.saved=s.remember?'将保存分析结果':'已暂停保存';save();update()}}/> 保存图片历史</label></>}
    <button disabled={locked} onClick={()=>open(comic?'style':'comic')}>{comic?'反推画师串':'漫画分格'}</button>
  </div>
  {!comic&&<p className="styleNotice">{s.styleDeep?'精细反推会放大局部，多次运行模型，手机上可能需要几分钟。关闭后只识别全图。':'当前只识别全图。打开精细反推后可复核人物、服饰与背景局部。'}</p>}
  {!comic&&<Fusion api={api} t={s.style||s.draft} refs={s.refs} update={update}/>}
  {s.loading&&<p role="status">正在读取图片…</p>}
  {comic&&!p&&<div className="vEmpty">
    <div className="vGlyph"><i/><i/><i/></div>
    <h3>{comic?'上传漫画、分镜或多视角图':'上传想要比对画风的插画'}</h3>
    <p>{comic?'检查分格后逐格分析，裁图与对应标签会排在一起。':'上传后先按样图初筛，再用 EVA02 Large v3 提取标签，首次约 218 MB。在本机比对 55 万以上画师的作品标签统计。支持涂选局部。可用 Danbooru 样图复核，原图不上传。'}</p>
    <small>可拖入或粘贴图片 · 仅在本机处理 · 最大 45 MB</small>
  </div>}
  {!comic&&s.style&&<Style api={api} target={s.style} refs={s.refs} update={update}/>}
  {comic&&p&&<>
   {s.brush&&<Brush im={p.im} initial={s.brush.initial} canAdd={p.frames.length<24} canReplace={!!box}
     cancel={()=>{s.brush=null;update()}} apply={(next,replace)=>{
       s.brush=null;p.draw=false;
       if(replace)layout(p.frames.map((f,i)=>i===p.idx?{box:next}:f),p.idx);
       else layout([...p.frames,{box:next}],p.frames.length);
     }}/>}
   <div className="vGrid">
    <div className="panel vSide">
     <div className="row"><h3>画面分区</h3><small>{p.name} · {orig.w} × {orig.h}</small></div>
     <div className="vBoard">
      <div className={'vStage '+(p.draw?'draw':'')} style={{width:'min(100%, '+(62*orig.w/orig.h)+'dvh)',touchAction:locked?'auto':'none'}} onPointerDown={startDrag} onPointerMove={drag} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
       <img src={p.im.src} alt="分格原图" draggable={false}/>
       {frames.map((r,i)=><div className={'vRect '+(i===p.idx||i===p.frames.length?'active':'')} data-frame={i} key={i} style={{left:100*r.x/orig.w+'%',top:100*r.y/orig.h+'%',width:100*r.w/orig.w+'%',height:100*r.h/orig.h+'%'}}>
        {r.mask&&<MaskPreview box={r}/>}<b>{num(i)}{r.mask?' · 涂选':''}</b>{!r.mask&&i===p.idx&&['nw','ne','sw','se'].map(d=><i key={d} data-handle={d}/>)}</div>)}
      </div>
     </div>
    </div>
    <div className="panel vSide">
     <fieldset disabled={locked}><h3>分格方式</h3>
     <button className="brushLaunch" onClick={()=>{s.brush={};update()}}>涂描选取 <small>画笔 · 套索 · 橡皮擦</small></button>
     <div className="vPresets">{[['自动分格'],['三列',3,1],['三行',1,3],['四宫格',2,2],['四列',4,1],['四行',1,4]].map(([name,x,y])=><button key={name} onClick={()=>divide(x,y)}>{name}</button>)}</div>
     <div className="vTools"><label>列 <input type="number" min="1" max="24" defaultValue="2" id="vCols"/></label><label>行 <input type="number" min="1" max="24" defaultValue="3" id="vRows"/></label>
      <button className="secondary" onClick={()=>{const x=+document.getElementById('vCols').value;if(!x)return api.notify('请填写列数');divide(x,+document.getElementById('vRows').value)}}>等分</button></div>
     <div className="vTools"><button className="secondary" aria-pressed={!!p.draw} onClick={()=>{p.draw=!p.draw;update()}}>{p.draw?'结束画框':'手动画框'}</button>
      <button onClick={()=>{p.draw=false;const w=Math.max(16,Math.floor(orig.w/2)),h=Math.max(16,Math.floor(orig.h/2));
        layout([...p.frames,{box:{x:Math.floor((orig.w-w)/2),y:Math.floor((orig.h-h)/2),w,h}}],p.frames.length)}}>添加框</button>
      <button onClick={()=>{p.draw=true;layout([])}}>清空框</button><button disabled={!p.undo.length} onClick={()=>{Object.assign(p,p.undo.pop());p.draw=false;s.saved='';s.line='已撤销分格调整';update()}}>撤销</button></div>
     <p>{p.draw?'按住拖动新增画框，可连续绘制。点「结束画框」后可调整。':'拖动框体移动，拖角缩放。可重叠框选，最多 24 格。'}</p>
     {box&&<><div className="row"><h3>画面 {num(p.idx)} · 像素</h3><button onClick={()=>layout(p.frames.filter((_,i)=>i!==p.idx),p.idx)}>删除此格</button></div>
      {box.mask?<button className="secondary" onClick={()=>{s.brush={initial:box};update()}}>修改涂选 · {box.w} × {box.h}</button>:<div className="vCoords">{['x','y','w','h'].map((k,j)=><label key={[p.idx,k,box[k]].join('-')}>{['左边距','上边距','宽度','高度'][j]}<input type="number" defaultValue={box[k]} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{
       const v=clamp(Math.round(+e.target.value),j<2?0:16,[orig.w-box.w,orig.h-box.h,orig.w-box.x,orig.h-box.y][j]);
       e.target.value=v;adjust({...box,[k]:v});
      }}/></label>)}</div>}
      <div className="vTools"><button disabled={!p.idx} onClick={()=>move(-1)}>前移一格</button><button disabled={p.idx===p.frames.length-1} onClick={()=>move(1)}>后移一格</button><button onClick={()=>{layout([...p.frames].sort((a,b)=>a.box.y-b.box.y||b.box.x-a.box.x));save()}}>按行从右到左</button></div></>}
     </fieldset>
     {s.job?<><progress max="100" value={s.job.percent}/><button className="secondary" onClick={()=>{stop();update()}}>停止分析</button></>:<button className="primary" disabled={!p.frames.length||locked} onClick={analyzeAll}>{done&&done===p.frames.length?'重新分析全部 '+done+' 格':(done?'分析剩余 ':'开始分析 ')+(p.frames.length-done)+' 格'}</button>}
     <div role="status">{s.line}</div><small>{s.saved}</small>{s.retry&&s.remember&&<button onClick={()=>{save();update()}}>重试保存</button>}
    </div>
   </div>
   <div className="row vTitle" id="vResult"><h2>分格结果 · {done} / {p.frames.length}</h2><div className="vTools"><button className="secondary" disabled={!done} onClick={()=>api.copy(text(),'已按画面分段复制')}>按格复制全部</button><button className="secondary" disabled={!done} onClick={()=>download(new Blob([text()],{type:'text/plain;charset=utf-8'}),'TagLens-panels.txt')}>导出 TXT</button></div></div>
   {p.frames.map((f,i)=><article key={i} className={'panel vCard '+(s.job?.idx===i?'vBusy':'')}>
    <div className="vShot">
     <button aria-label={'放大画面 '+num(i)} onClick={()=>api.modal('画面 '+num(i),'<div id="vLarge"></div>',()=>document.getElementById('vLarge').append(crop(p.im,f.box,2400)))}><Preview im={p.im} box={f.box}/></button>
     <div className="row"><small>{f.box.w} × {f.box.h}</small><button onClick={async()=>{
      if(f.box.w*f.box.h>33554432||Math.max(f.box.w,f.box.h)>16384)return api.notify('原尺寸裁图过大，请缩小画框');
      try{download(await png(crop(p.im,f.box,Infinity)),'TagLens-'+num(i)+'.png')}catch{api.notify('导出失败，请缩小画框')}
     }}>下载裁图</button></div>
     <button disabled={locked} onClick={async()=>{
       const blob=await png(crop(p.im,f.box,1600));open('style');load(new File([blob],'画面'+num(i)+'.png',{type:'image/png'}));
     }}>本格反推画师串</button>
    </div>
    <div className="vCardBody">
     <div className="row vCardHead"><h3>画面 {num(i)}</h3>
     <div className="vTools"><button disabled={locked} onClick={()=>{p.idx=i;p.draw=false;if(f.box.mask)s.brush={initial:f.box};update();top('vStudio')}}>调整裁剪</button>
     <button disabled={locked} onClick={()=>run([i])}>{f.tags?'重新识别':'单独识别'}</button>
     {f.tags&&<><button disabled={locked} onClick={()=>edit(f,i)}>编辑</button><button className="secondary" disabled={!chain(f)} onClick={()=>api.copy(chain(f),'已复制画面 '+num(i))}>复制本格</button></>}</div></div>
     {!f.tags?<p>{s.job?.idx===i?'正在分析…':'待分析 · 请检查裁图是否完整'}</p>:<>
      <div className="vTools vMeta">已选 {f.tags.filter(t=>t.chosen).length} / {f.tags.length}
       <button onClick={()=>alter(()=>f.tags.forEach(t=>{if(t.listed||f.more)t.chosen=true}))}>全选可见</button>
       <button onClick={()=>alter(()=>f.tags.forEach(t=>t.chosen=false))}>全不选</button>
       <button onClick={()=>alter(()=>f.more=!f.more)}>{f.more?'收起候选':'展开候选'} ({f.tags.filter(t=>!t.listed).length})</button>
      </div>
      {sections.map((name,k)=>{
       const items=f.tags.filter(t=>t.step===k&&(t.listed||t.chosen||f.more));
       return items.length?<div className={'vTags step'+k} key={k}><h4>{name}</h4>{items.map(t=><button key={t.name} aria-pressed={t.chosen} title={[t.cn,t.prob!=null?Math.round(t.prob*100)+'%':'',t.review].filter(Boolean).join(' · ')} onClick={()=>alter(()=>{t.chosen=!t.chosen;t.listed=true})}>{Lex.printTag(t,true)}{api.prefs.cn&&t.cn?' · '+t.cn:''}{api.prefs.scores&&t.prob!=null?' '+Math.round(t.prob*100)+'%':''}</button>)}</div>:null;
      })}
      <div className="vChain" aria-label={'画面 '+num(i)+' 的提示词'}>{chain(f)||'请勾选 Tag 或手动编辑'}</div>
     </>}
    </div>
   </article>)}
  </>}
 </section>
}
function Preview({im,box}){
 const ref=useRef(null);
 useEffect(()=>{const c=crop(im,box,560),el=ref.current;el.width=c.width;el.height=c.height;el.getContext('2d').drawImage(c,0,0)},[im,box]);
 return <canvas ref={ref}/>;
}
