import {sensitive} from './artist-browser.js';
import {imageTools} from './image-tools.js';
import {createArchive} from './archive.js';
import {promptTools,reviewFrames} from './prompt-tools.js';
import {reviseChain} from './refinement.js';
import {narrate} from './narrative.js';
import {artistMatches,artistTerm} from './artists.js';
import {refine,regionAllowed} from './precision.js';
import {sections as steps, topics, byId} from './taxonomy.js';
import {channelFor,choices,visibleTags,chooseBatch} from './picking.js';
import Danbooru from '../lib/danbooru.js';
import Lex from './lexicon.js';
import { imageFormat } from './tagging';

export function initialize(views={}){
const lifetime=new AbortController();
const edition=document.documentElement.dataset.edition||'web';
const portable=edition==='text';
const listen=(target,event,handler)=>target.addEventListener(event,handler,{signal:lifetime.signal});
const active=()=>!lifetime.signal.aborted;
const $=id=>document.getElementById(id);
const icons={
 panels:'M3 3h18v18H3zM3 11h18M12 11v10',
 enlarge:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M11 7l1.4 3.6L16 12l-3.6 1.4L11 17l-1.4-3.6L6 12l3.6-1.4zM17 6v4m-2-2h4',
 erase:'M3 15l11-11q1-1 2 0l5 5q1 1 0 2l-9 9H8zM8 10l8 7m-6 3h11',
 palette:'M12 3a9 9 0 1 0 0 18q3 0 2-3t3-3q5 0 4-5a9 9 0 0 0-9-7M7 12h.5M9 8h.5M14 7h.5M17 10h.5',
 crop:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M8 8h8v8H8z',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01',
 settings:'M4 6h6m4 0h6M4 12h11m4 0h1M4 18h1m4 0h11M12 4a2 2 0 1 1 0 4 2 2 0 1 1 0-4m5 6a2 2 0 1 1 0 4 2 2 0 1 1 0-4M7 16a2 2 0 1 1 0 4 2 2 0 1 1 0-4',
 photo:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 17l5-5 4 4 4-5 5 5M9 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
 paste:'M8 5H6q-2 0-2 2v13q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-2M9 2h6l1 1v4H8V3Z M9 12h6m-6 4h4',
 upload:'M12 16V3m-6 6 6-6 6 6M3 15v4q0 2 2 2h14q2 0 2-2v-4',
 refresh:'M3 11a9 9 0 0 1 15-6l3 3m0-6v6h-6m6 5a9 9 0 0 1-15 6l-3-3m0 6v-6h6',
 x:'M5 5l14 14M5 19 19 5',shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 12l3 3 5-6',
 type:'M4 7V4h16v3M12 4v16m-4 0h8',magic:'M3 18 16 5l3 3L6 21zM13 8l3 3M6 3v6M3 6h6m10 8v6m-3-3h6',
 tag:'M3 3h9l9 9q1 1 0 2l-7 7q-1 1-2 0l-9-9zM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',chevron:'m9 6 6 6-6 6',plus:'M12 4v16M4 12h16',down:'m6 9 6 6 6-6',
 sliders:'M3 7h5m4 0h9M3 17h10m4 0h4M10 4v6m5 4v6',
 trash:'M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7',
 pen:'m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4',
 copy:'M9 8h10q2 0 2 2v9q0 2-2 2H9q-2 0-2-2v-9q0-2 2-2M16 5V4q0-1-2-1H5Q3 3 3 5v10q0 1 1 1',
 download:'M12 3v13m-6-6 6 6 6-6M3 16v3q0 2 2 2h14q2 0 2-2v-3',
 external:'M10 4H5Q3 4 3 6v13q0 2 2 2h13q2 0 2-2v-5M14 3h7v7m0-7L10 14',
 person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 1 1 16 0v2',
 shirt:'M8 3a4 4 0 0 0 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z',
 mountains:'M2 20 10 6l5 9 3-5 5 10zM7 12l3 2 2-2M20 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
};
const icon=n=>'<i data-i="'+n+'"></i>';
function paintIcons(node=document){
  node.querySelectorAll('i[data-i]:empty').forEach(el=>el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[el.dataset.i]+'"/></svg>');
}
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uni=xs=>[...new Set(xs)];
const link=(url,text)=>'<a target="_blank" rel="noopener noreferrer" class="link" href="'+esc(url)+'">'+esc(text)+icon('external')+'</a>';
const nameLabel=t=>Lex.printTag(t,true);
const pct=p=>Math.round(p*100)+'%';
const cats={0:'通用',1:'画师',3:'作品',4:'角色',5:'元数据'};

const localClient=Danbooru.createClient();
const read=async file=>{
  if(portable){
    const data=$('bundle-'+file)?.textContent;
    if(!data)throw Error('没有内置资源');
    return Uint8Array.from(atob(data),ch=>ch.charCodeAt(0)).buffer;
  }
  const url=file.endsWith('.webp')?'/illustrations/'+file:'/engine/'+file+(file==='stages.json'?'?v=eva32s':'');
  const res=await fetch(url,{signal:lifetime.signal});if(!res.ok)throw Error('资源缺失');return res.arrayBuffer();
};
const json=async file=>JSON.parse(new TextDecoder().decode(await read(file)));
function loadPref(key,fallback,store='localStorage'){
  try{return JSON.parse(window[store].getItem('tl2:'+key))??fallback}catch{return fallback}
}
function savePref(key,val,store='localStorage'){
  try{window[store].setItem('tl2:'+key,JSON.stringify(val));return true}catch{return false}
}
let old={};
try{old=JSON.parse(localStorage.getItem('taglens.settings.v1'))||{}}catch{}
const storedPrefs=loadPref("prefs",{})||{};
let prefs={detail:10,spaces:old.spaces??true,cn:old.chinese??false,scores:old.confidence??false,online:true,order:false,plusSeries:old.copyright??true,roleMin:old.charCutoff||72,...storedPrefs,channel:channelFor(storedPrefs),channelVersion:1};
if(portable||edition==='local'&&storedPrefs.online==null)prefs.online=false;
let history=loadPref('history',null,'sessionStorage');
if(!Array.isArray(history)){
  history=[];
  try{
    for(const prior of JSON.parse(sessionStorage.getItem('taglens.recent.v1')||'[]')){
      const names=[...prior.chosen.map(c=>c.name),...(prior.prefs.copyright?prior.chosen.map(c=>c.series):[]),...prior.data.tags.filter(t=>t.prob==null||t.prob*100>=prior.prefs.cutoff).map(t=>t.name),...prior.added];
      const selected=uni(names.filter(n=>n&&!prior.muted.includes(n)));
      const tags=uni([...(prior.order||[]).filter(n=>selected.includes(n)),...selected]).map(name=>({name}));
      history.push({time:prior.time,label:prior.photo.name,names:tags,text:tags.map(t=>Lex.printTag(t,prior.prefs.spaces)).join(', ')});
    }
  }catch{}
  savePref('history',history,'sessionStorage');
}
let lex=Lex.create([]),ready=false,labels=[],examples=null;
let id=0,verifyID=0,suggestID=0,worker=null,running=false,lastFile=null,photoURL='',currentStep=-1;
let manualOnly=false;
let rows=[],selected=[],expanded=[null,null,null,null],more=new Set(),verified=new Map(),indexed=new Map();
let qTimer,parseTimer,toastTimer,historyTimer,networkTimer,netError='',netVia='',netState='',busy=false,serverMissing=false;
let textParsed={tags:[],skipped:[],excluded:[]},composing=false;
const freshImage=()=>({hash:'',tags:[],chars:[],features:[],source:[],post:0,cache:false,completed:[],filename:'',picked:[],postChecked:false});
let img=freshImage(),manual=[],overrides=new Map(),weights=new Map(),order=[];
function notify(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2700)}
function warn(text=''){$('warning').hidden=!text;$('warning').textContent=text}
function modal(title,html,setup){
  $('dialogTitle').textContent=title;$('content').innerHTML=html;paintIcons($('content'));
  if(!$('dialog').open)$('dialog').showModal();$('dialog').scrollTop=0;
  setup?.();
}
function close(){$('dialog').close()}
$('close').onclick=close;
$('dialog').onclick=e=>{if(e.target===$('dialog')){const r=$('dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}};
function mobileResult(){if(matchMedia('(max-width:780px)').matches)$('result').scrollIntoView({behavior:'smooth'})}
const errorLabel=code=>({rate:'D 站限流，请稍后重试',timeout:'D 站响应超时',format:'未收到有效的 D 站数据',network:'网络无法连接 D 站',indexOnly:'仅使用备用索引',mismatch:'返回内容与查询条件不符',http403:'D 站拒绝实时请求（403）',http401:'D 站要求登录',input:'查询内容不符合接口格式',busy:'查询较多，请稍后再试',offline:'当前设备离线',disabled:'已关闭联网',server:'网站服务器不可用'})[code]||'D 站查询失败 '+(code||'');
function status(state='',err='',via=''){
  netState=state;netError=err;netVia=via;
  $('network').className='quiet '+(prefs.online?state:'');
  $('netLabel').textContent=!prefs.online?'仅本地':({good:'D 站已连接',index:'D 站备用索引',fail:'本地词库',wait:'D 站查询中'})[state]||(prefs.channel==='index'?'D 站备用索引':'D 站核对');
  $('network').title=err?errorLabel(err):'连接状态与设置';
}
let cooldown=0;
async function lookup(q,force=false){
  if(!active()||!prefs.online)return {ok:false,error:'disabled'};
  if(!navigator.onLine)return {ok:false,error:'offline'};
  if(!Danbooru.validate(q))return {ok:false,error:'input'};
  const canIndex=['search','verify','ping'].includes(q.mode);
  const indexOnly=prefs.channel==='index';
  if(indexOnly&&!canIndex)return {ok:false,error:'indexOnly'};
  if(!force&&!canIndex&&cooldown>Date.now())return {ok:false,error:netError||'network'};
  let direct;
  if(prefs.channel==='browser'){
    direct=await localClient(q);
    const emptyArtist=q.mode==='search'&&q.category===1&&direct.ok&&!direct.items?.length;
    if((direct.ok&&!emptyArtist)||!canIndex||!active()||!prefs.online)return direct;
  }
  if(!serverMissing){
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),15000);
    try{
      const body=JSON.stringify(indexOnly||direct?{...q,indexOnly:true}:q);
      const res=await fetch('/api/lookup',{method:'POST',headers:{'Content-Type':'application/json'},body,signal:abort.signal,redirect:'error'});
      if([404,405,501].includes(res.status)||res.headers.get('content-type')?.includes('text/html'))serverMissing=true;
      else if(res.headers.get('content-type')?.includes('application/json')){
        const data=await res.json();
        if(direct?.ok&&data.snapshot?.length)return data;
        if(direct)return {...direct,snapshot:data.snapshot};
        if(data.error==='indexOnly'&&!data.snapshot)return {ok:false,error:'server'};
        return data;
      }else return direct||{ok:false,error:'server'};
    }catch{return direct||{ok:false,error:abort.signal.aborted?'timeout':'server'}}
    finally{clearTimeout(timer)}
  }
  return direct||{ok:false,error:'server'};
}
function markNet(resp){
  if(!active()||!prefs.online)return;
  if(resp.ok){cooldown=0;status('good','',resp.via)}
  else if(Array.isArray(resp.snapshot)){
    cooldown=0;status('index',resp.error==='indexOnly'?'':resp.error,resp.via);
    for(const t of resp.snapshot)indexed.set(t.name,{type:t.type,count:t.count});
  }
  else {if(!['input','mismatch'].includes(resp.error))cooldown=Date.now()+15000;status('fail',resp.error,resp.via)}
}
function rememberVerified(items){
  for(const t of items||[])verified.set(t.name,{type:t.type,count:t.count});
}
function dbRow(t,source){
  const proof=verified.get(t.name),backup=indexed.get(t.name);
  const live=!!proof||source==='post';
  return lex.describe(t.name,{...t,...(proof||backup),source,verified:live,indexed:!live&&!!backup});
}
function combine(){
  const map=new Map();
  const put=(t,source)=>{
    if(!t.name)return;
    const prev=map.get(t.name),entry=dbRow(t,source);
    if(!prev)map.set(t.name,entry);
    else if(source==='manual'||source==='text'){
      prev.keep=true;
      if(entry.recheck)prev.recheck=entry.recheck;
      if(entry.type===1){prev.type=1;prev.topic='artist';prev.step=3}
      if(source==='manual'||(t.weight!=null&&t.weight!==1))prev.weight=t.weight;
      if(prev.step===3&&entry.step<3)prev.step=entry.step;
    }
  };
  img.source.forEach(t=>put(t,'post'));
  img.picked.forEach(n=>{
    const candidate=img.chars.find(t=>t.name===n)||lex.db.get(n);
    put({name:n,type:4,prob:candidate?.prob||null},'character');
    if(candidate?.series&&prefs.plusSeries)put({name:candidate.series,type:3},'series');
  });
  img.tags.forEach(t=>put(t,'image'));
  textParsed.tags.forEach(t=>put(t,'text'));
  manual.forEach(t=>put(t,'manual'));
  let all=[...map.values()];
  for(const t of all){
    if(weights.has(t.name))t.weight=weights.get(t.name);
    const correction=byId.get(customGroup.get(t.name));
    if(correction){t.topic=correction.id;t.step=correction.step}
  }
  if(order.length){
    const positions=new Map(order.map((n,i)=>[n,i]));
    all.sort((a,b)=>(positions.get(a.name)??Infinity)-(positions.get(b.name)??Infinity));
  }
  if(prefs.order)all.sort((a,b)=>a.step-b.step);
  rows=all;rows.forEach((t,i)=>t.position=i);selected=choices(all,overrides,prefs.detail,manualOnly);
}
const chain=(tags=selected)=>tags.map(t=>Lex.printTag(t,prefs.spaces)).join(', ');
const sub=['人数、发型、五官、表情与身体特征','衣服、配件、动作、视线与装备','场景、物件、天气、光影与构图','画风、画师、文字和待归类的词'];
const kinds=['person','shirt','mountains','tag'];
function chip(t){
  const pos=t.position;
  const hint=[t.cn,t.region,t.review,t.prob!=null?'模型分数 '+pct(t.prob):'',t.verified?'D 站已收录':t.indexed?'备用索引匹配':'','点击选中或取消'].filter(Boolean).join(' · ');
  const mark=t.verified?'<sup title="D 站实时核对">✓</sup>':t.indexed?'<sup class="indexed" title="备用索引匹配">◇</sup>':'';
  const label=esc(nameLabel(t)),cn=prefs.cn&&t.cn?'<small>'+esc(t.cn)+'</small>':'';
  const score=(prefs.scores&&t.prob!=null?'<small>'+pct(t.prob)+'</small>':'')+(t.review&&!t.chosen&&!overrides.has(t.name)?'<small class="pending">待确认</small>':'');
  return '<span class="chip'+(t.chosen?'':' dim')+'">'+
    '<button class="tagPick" data-toggle="'+pos+'" aria-pressed="'+!!t.chosen+'" aria-label="'+label+'" title="'+esc(hint)+'">'+
    '<span class="tick" aria-hidden="true"></span><span>'+label+mark+cn+score+'</span></button>'+
    '<button class="tagEdit" aria-label="编辑 '+label+'" data-info="'+pos+'" title="释义、分类与权重" aria-haspopup="dialog">⋯</button></span>';
}
function topicBlock(topic,list){
  const n=list.filter(t=>t.chosen).length;
  const state=n===0?'false':n===list.length?'true':'mixed';
  return '<div class="topic"><button class="topicHead" data-topicpick="'+topic.id+'" aria-pressed="'+state+'" title="选择或取消本类全部标签">'+
    '<span class="tick" aria-hidden="true"></span>'+topic.label+'<small>'+n+' / '+list.length+'</small></button>'+
    '<div class="chips">'+list.map(chip).join('')+'</div></div>';
}
function characterBlock(){
  if(!img.completed.includes(0)&&!img.post)return '';
  const exact=img.source.filter(t=>t.type===4).map(t=>t.name);
  let line='';
  if(exact.length)line='<strong>原帖角色 · '+esc(exact.join(', '))+'</strong>';
  else if(img.picked.some(n=>selected.some(t=>t.name===n)))line='<strong>已选角色 · '+esc(img.picked.filter(n=>selected.some(t=>t.name===n)).map(n=>lex.db.get(n)?.cn||n).join('、'))+'</strong>';
  else if(img.chars.length){
    const c=img.chars[0];line='<div class="small">相似角色，需确认</div><button data-pick="0">＋ '+esc(c.cn||c.name)+'</button>';
  } else line='<span class="small">没有可靠的角色匹配</span>';
  return '<div class="candidates"><div class="row"><div>'+line+'</div><button id="pickChar">查找角色 '+icon('chevron')+'</button></div></div>';
}
function renderGroups(){
  const root=$('groups');
  const focused=root.contains(document.activeElement)?document.activeElement:null;
  const focusKey=focused?['toggle','topicpick','step','more','batch','copy','info'].find(k=>focused.hasAttribute('data-'+k)):null;
  const name=focusKey==='toggle'||focusKey==='info'?focused.closest('.chip')?.querySelector('.tagPick')?.getAttribute('aria-label'):null;
  const visible=visibleTags(rows,more);
  root.innerHTML=steps.map((title,i)=>{
    const items=rows.filter(t=>t.step===i),list=visible.filter(t=>t.step===i);
    const count=list.filter(t=>t.chosen).length,extra=items.filter(t=>!t.listed).length;
    const working=running&&currentStep===i,done=img.completed.includes(i),filled=items.length||done||working;
    if(i===3&&!filled)return '';
    const open=expanded[i]??!!filled;
    let html='<div class="step s'+i+(open?' expanded':'')+(working?' active':'')+'"><button class="summary'+(!filled?' empty':'')+'" data-step="'+i+'" aria-expanded="'+open+'"><span class="badge">'+icon(kinds[i])+'</span><span class="title"><b>'+(i===3?'+':'0'+(i+1))+'</b>'+title+(!filled?'<small>'+sub[i]+'</small>':'')+'</span><span class="total">'+(working?'···':filled?count+' / '+list.length:'')+'</span>'+icon('down')+'</button>';
    if(open){
      html+='<div class="body">'+(i===0?characterBlock():'');
      if(list.length){
        html+='<div class="row tools"><button data-batch="'+i+'">'+(count===list.length?'取消本组':'全选本组')+'</button>'+
          '<button data-copy="'+i+'" '+(!count?'disabled':'')+'>'+icon('copy')+'复制本组</button></div>';
        for(const topic of topics){
          if(topic.step!==i)continue;
          const subset=list.filter(t=>t.topic===topic.id);
          if(subset.length)html+=topicBlock(topic,subset);
        }
      }else html+='<div class="small">'+(working?'分析中…':done?'这一组暂无推荐词，可查看候选或手动补充。':'输入描述或选择图片后，匹配到的词会显示在这里。')+'</div>';
      if(extra)html+='<button class="moreTags" data-more="'+i+'" aria-expanded="'+more.has(i)+'">'+(more.has(i)?'收起':'展开')+'低分候选 ('+extra+')'+icon('down')+'</button>';
      html+='</div>';
    }
    return html+'</div>';
  }).join('');
  paintIcons(root);
  if(focusKey){
    const next=name?[...root.querySelectorAll('.tagPick')].find(b=>b.getAttribute('aria-label')===name)?.closest('.chip')?.querySelector('[data-'+focusKey+']'):root.querySelector('[data-'+focusKey+'="'+focused.dataset[focusKey]+'"]');
    next?.focus({preventScroll:true});
  }
}
function render(savedRows){
  if(!active())return;
  if(Array.isArray(savedRows)){
    // Show the original classifications and scores immediately, even if the
    // dictionary is still loading on a fresh visit.
    rows=savedRows;selected=rows.filter(t=>t.chosen);
  }else combine();
  renderGroups();updateProse();
  $('inspectRegion').hidden=running||img.completed.length!==3;
  $('deep').disabled=running;
  $('deepHint').hidden=!$('inspectRegion').hidden;
  $('deepHint').textContent=$('deep').checked?'自动放大局部复核':'快速模式 · 仅全图';
  $('count').textContent=selected.length;
  const visible=visibleTags(rows,more);
  $('quick').hidden=$('pickHelp').hidden=!rows.length;
  $('pickedCount').textContent='已选 '+selected.length;
  $('quickCopy').disabled=$('pickNone').disabled=!selected.length;
  $('pickAll').disabled=visible.length===selected.length;
  $('pickAll').title='选择所有已列出的标签，展开候选后可一并选择';
  $('chain').classList.toggle('unpicked',!!rows.length&&!selected.length);
  $('textHold').hidden=!(img.filename||manual.length);
  $('textHold').textContent=[img.filename?'图片 '+img.filename:'',manual.length?'手填 '+manual.length+' 词':''].filter(Boolean).join(' · ')+' 将与文字结果合并';
  $('chain').textContent=chain();
  $('copy').disabled=$('download').disabled=!selected.length;
  $('clear').disabled=!rows.length&&!img.hash&&!$('description').value&&!running;
  $('weightsOpen').disabled=$('reverseOpen').disabled=running||!selected.length;
  if(undoTool&&undoTool.after!==toolState())undoTool=null;
  $('undoTool').hidden=!undoTool;
  $('verify').disabled=busy||running||(!selected.length&&!img.hash)||!prefs.online;
  $('spaces').checked=prefs.spaces;
  $('levelName').textContent=({10:'更多细节',22:'详细模式',40:'精简模式'})[prefs.detail]||'阈值 '+prefs.detail+'%';
  renderNotice();
  clearTimeout(historyTimer);
  if(!running&&selected.length&&!lastFile)historyTimer=setTimeout(record,1100);
  archive?.save();
}
let message='';
function renderNotice(){
  const pieces=[];
  const pending=rows.filter(t=>t.listed&&t.review&&!t.chosen&&!overrides.has(t.name)).length;
  if(pending)pieces.push(pending+' 个词待确认，可点 ⋯ 查看原因');
  if(restoredAt)pieces.push('本机历史 · '+esc(new Date(restoredAt).toLocaleString('zh-CN'))+(img.completed.length===3?' · 核对状态为保存时的结果':' · 部分结果，可点重新识别'));
  if(img.cache)pieces.push('示例使用预计算的三步结果');
  if(img.post)pieces.push(link('https://danbooru.donmai.us/posts/'+img.post,'D 站原帖 #'+img.post));
  else if(img.postChecked)pieces.push('未命中同一文件');
  if(message)pieces.push(esc(message));
  if(selected.some(t=>t.verified)||img.post)pieces.push('✓ 已收录 '+selected.filter(t=>t.verified).length+' / '+selected.length+' 词');
  const count=selected.filter(t=>t.indexed).length;
  if(count)pieces.push('◇ 备用索引匹配 '+count+' / '+selected.length+' 词');
  if(netState==='index'&&prefs.online&&!busy){
    if(!count)pieces.push('正在使用 D 站备用索引');
    if(netError)pieces.push('实时查询不可用');
  }else if(netError&&prefs.online&&!busy)pieces.push(esc(errorLabel(netError))+'，保留本地结果');
  if(!prefs.online)pieces.push('仅本地模式');
  $('notice').innerHTML=pieces.join('　·　');$('notice').hidden=!pieces.length;
}
function applyPrefs(){
  savePref('prefs',prefs);render();
}
function record(){
  if(lastFile){archive?.save();return}
  if(running||!selected.length||selected.length>2000)return;
  const text=chain();
  if(history[0]?.text===text)return;
  history=[{text,time:Date.now(),names:selected.map(t=>({name:t.name,weight:t.weight,type:t.type,step:t.step})),label:img.filename||$('description').value.slice(0,33)||'手动填写'},...history.filter(r=>r.text!==text)].slice(0,12);
  savePref('history',history,'sessionStorage');
}
function toggle(t){
  overrides.set(t.name,!t.chosen);
  render();
}
$('groups').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(d.step!=null)expanded[+d.step]=b.getAttribute('aria-expanded')!=='true';
  if(d.info!=null)return tagInfo(rows[d.info]);
  if(d.toggle!=null)return toggle(rows[d.toggle]);
  if(d.copy!=null)return copy(chain(selected.filter(t=>t.step===+d.copy)));
  if(d.batch!=null||d.topicpick!=null){
    const list=visibleTags(rows,more).filter(t=>d.topicpick!=null?t.topic===d.topicpick:t.step===+d.batch);
    chooseBatch(list,overrides,!list.every(t=>t.chosen));
  }
  if(d.more!=null){const k=+d.more;if(more.has(k))more.delete(k);else more.add(k)}
  if(b.id==='pickChar')return charDialog();
  if(d.pick!=null)return pick(img.chars[+d.pick]);
  render();
};
$('pickAll').onclick=()=>{
  manualOnly=false;chooseBatch(visibleTags(rows,more),overrides,true);render();
};
$('pickNone').onclick=()=>{
  manualOnly=true;
  chooseBatch(rows.filter(t=>t.listed||t.chosen),overrides,false);
  render();
};
function parseText(){
  clearTimeout(parseTimer);
  const s=$('description').value;
  $('counter').textContent=s.length+' / 5000';
  if(!ready){$('textStatus').textContent='正在读取词库…';return}
  const prev=textParsed.tags;
  textParsed=lex.parse(s);
  for(const t of prev)if(!textParsed.tags.some(k=>k.name===t.name)&&!img.tags.some(k=>k.name===t.name)&&!manual.some(k=>k.name===t.name)){
    overrides.delete(t.name);weights.delete(t.name);
  }
  paintTextStatus(s);render();
}
function paintTextStatus(s){
  let html=s.trim()?'已识别 '+textParsed.tags.length+' 个 Tag':'';
  if(textParsed.excluded.length)html+=' · 已排除 '+esc(textParsed.excluded.join('、'));
  if(textParsed.skipped.length)html+='<br>未匹配 '+esc(textParsed.skipped.slice(0,12).join('、'))+(textParsed.skipped.length>12?' 等':'');
  if(s.trim())html+='　<button id="jump">查看结果</button>';
  $('textStatus').innerHTML=html;
  const evidence=textParsed.evidence||[];
  $('explainText').hidden=!evidence.length;
  $('extracted').innerHTML=evidence.map(([phrase,tags])=>'<div class="evidence">'+esc(phrase)+'<small>'+esc(tags.join(', '))+'</small></div>').join('');
  if($('jump'))$('jump').onclick=()=> $('result').scrollIntoView({behavior:'smooth'});
}
$('description').oncompositionstart=()=>composing=true;
$('description').oncompositionend=()=>{composing=false;parseText()};
$('description').oninput=()=>{
  $('counter').textContent=$('description').value.length+' / 5000';
  clearTimeout(parseTimer);if(!composing)parseTimer=setTimeout(parseText,260);
};
$('parse').onclick=()=>{if(!$('description').value.trim()){$('description').focus();notify('请先输入画面描述');return}parseText();mobileResult()};
$('clearText').onclick=()=>{$('description').value='';parseText()};
$('exampleText').onclick=()=>{$('description').value='一位白发金瞳的女孩，扎着高马尾，穿白色衬衫和黑色百褶裙，坐在樱花树下，微笑看向镜头。背景是蓝天白云，花瓣飘落。';parseText()};
function manualTokens(raw){
  return Lex.splitTags(raw).flatMap(t=>{
    if(lex.db.has(t.name))return [t];
    const trimmed=t.name.replace(/_/g,' ');
    if(/[\u3400-\u9fff]/.test(trimmed)){
      const out=lex.parse(trimmed);
      if(out.tags.length&&!out.skipped.length)return out.tags.map(row=>({name:row.name,weight:t.weight}));
    }
    return [t];
  });
}
function addTokens(tokens,retainInput=false){
  if(!tokens.length)return;
  const before=selected.length;
  if(tokens.length>2000){notify('单次最多加入 2000 个词，请分批输入。');return}
  for(const t of tokens){
    const i=manual.findIndex(m=>m.name===t.name);
    if(i<0)manual.push(t);else manual[i]={...manual[i],...t};
    overrides.set(t.name,true);
    if(t.weight!=null)weights.set(t.name,t.weight);
    expanded[byId.get(customGroup.get(t.name))?.step??lex.describe(t.name,t).step]=true;
  }
  if(!retainInput)resetInput();
  render();
  notify(selected.length>before?'已加入 '+(selected.length-before)+' 个 Tag':'已更新，重复词已合并');
}
function addTyped(){
  const raw=$('manual').value.trim();if(!raw){$('manual').focus();return}
  addTokens(manualTokens(raw));
}
let suggestions=[],focus=-1;
function dismiss(){
  clearTimeout(qTimer);suggestID++;$('suggest').hidden=true;focus=-1;
}
function resetInput(){$('manual').value='';$('emptyInput').hidden=true;dismiss()}
$('emptyInput').onclick=()=>{resetInput();$('manual').focus()};
$('add').onclick=addTyped;
listen(document,'pointerdown',e=>{if(!e.target.closest('.entry'))dismiss()});
function showSuggestions(data,tip){
  suggestions=data;focus=-1;
  $('suggest').innerHTML='<div class="small">'+esc(tip)+'</div>'+data.map((t,i)=>'<button data-sug="'+i+'"><span>'+esc(t.name)+(t.cn?' · '+esc(t.cn):'')+'</span><small>'+(t.alias?'别名 → ':'')+(t.verified?'✓ D 站':t.indexed?'备用索引':'本地')+' · '+(cats[t.type]||'通用')+'</small></button>').join('');
  $('suggest').hidden=false;
}
function combineResults(local,remote,term){
  const all=new Map();
  for(const t of [...local,...remote])all.set(t.name,dbRow(t,'manual'));
  const priority=t=>t.name===term||t.cn===term?-2:t.alias?-1:t.name.startsWith(term)?0:t.verified?1:2;
  return [...all.values()].sort((a,b)=>priority(a)-priority(b)).slice(0,30);
}
async function searchTags(raw,category,display,isCurrent){
  const term=Lex.normalize(raw);if(!term)return;
  const local=lex.matches(term,category);
  const translated=/[\u3400-\u9fff]/.test(term);
  const key=translated?local[0]?.name:term;
  const online=prefs.online&&key&&key.length>=2&&key.length<=80&&!/[,;*%\\]/.test(key);
  display(combineResults(local,[],term),online?'本地匹配 · 正在查询 D 站…':local.length?'本地匹配 · 点击添加':'词库未匹配，可直接添加自定义词');
  if(!online)return;
  const resp=await lookup({mode:'search',term:key,...(category!=null?{category}:{})});
  if(!isCurrent()||!prefs.online)return;
  markNet(resp);
  rememberVerified(resp.items);render();
  const all=combineResults(local,resp.items||resp.snapshot||[],term);
  const label=resp.snapshot?(resp.snapshot.length?'◇ 备用索引与本地匹配 · 未实时核对':'备用索引未命中 · 显示本地匹配'):!resp.ok?errorLabel(resp.error)+' · 显示本地匹配':(translated?'按 '+key+' 查询 · ':'')+(resp.items.length?'✓ 表示 D 站已收录':'D 站未找到相符的有效词');
  display(all,label);
}
function autosuggest(){
  dismiss();
  const raw=$('manual').value.trim(),seq=suggestID;
  $('emptyInput').hidden=!raw;
  if(!raw||/[,，;；、]|::/.test(raw)||raw.length>160)return;
  const term=Lex.normalize(raw);
  showSuggestions(lex.matches(term).map(t=>dbRow(t,'manual')),'本地词库 · 回车添加输入内容');
  if(!prefs.online)return;
  qTimer=setTimeout(()=>searchTags(raw,null,showSuggestions,()=>seq===suggestID),470);
}
$('manual').oninput=e=>{if(!e.isComposing)autosuggest()};
$('manual').onfocus=()=>{if($('manual').value)autosuggest()};
$('manual').onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Escape')dismiss();
  if(e.key==='Enter'){e.preventDefault();if(focus>=0)addTokens([suggestions[focus]]);else addTyped();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key)||$('suggest').hidden||!suggestions.length)return;
  e.preventDefault();
  focus=(focus+(e.key==='ArrowDown'?1:-1)+suggestions.length)%suggestions.length;
  $('suggest').querySelectorAll('button').forEach((b,i)=>{b.classList.toggle('focus',i===focus);if(i===focus)b.scrollIntoView({block:'nearest'})});
};
$('suggest').onclick=e=>{const b=e.target.closest('[data-sug]');if(b)addTokens([suggestions[b.dataset.sug]])};
function pick(t){
  if(!t)return;
  if(!img.chars.some(c=>c.name===t.name))img.chars.unshift(t);
  const removed=img.picked.includes(t.name)&&selected.some(s=>s.name===t.name);
  img.picked=img.picked.filter(n=>n!==t.name);
  if(!removed){img.picked.push(t.name);overrides.set(t.name,true)}
  else overrides.set(t.name,false);
  render();close();
}
let charSeq=0;
function charDialog(){
  modal('查找与确认角色','<input id="role" class="field" placeholder="输入中文名或英文角色 Tag" aria-label="搜索角色"><div id="roleTip" class="small"></div><div id="roleList"></div><div class="note">相似外观和同标签帖子仅供比对。点击候选可加入或移除角色，多个角色可同时保留。确认后可在工作台移除不需要的作品名。</div>',()=>{
    let current=[],timer;
    const show=(data,tip)=>{
      current=data;$('roleTip').textContent=tip;
      $('roleList').innerHTML=data.map((t,i)=>{
        const label=t.cn?t.cn+' · '+t.name:t.name;
        const hint=[t.prob?'模型 '+pct(t.prob):'',t.byPosts?'相关帖 '+t.byPosts:'',t.verified?'D 站收录':t.indexed?'备用索引':'',t.series].filter(Boolean).join(' · ');
        return '<button class="suggestion" data-role="'+i+'"><span>'+(img.picked.includes(t.name)?'− ':'＋ ')+esc(label)+'<small style="display:block;text-align:left;max-width:100%">'+esc(t.similar?.slice(0,4).map(n=>lex.db.get(n)?.cn||n).join(' / '))+'</small></span><small>'+esc(hint)+'</small></button>';
      }).join('');
    };
    const reset=()=>show(img.chars.map(t=>dbRow(t,'character')),'外观相似候选 · '+img.chars.length);
    reset();
    $('roleList').onclick=e=>{const b=e.target.closest('[data-role]');if(b)pick(current[b.dataset.role])};
    $('role').oninput=()=>{
      const seq=++charSeq,term=$('role').value;clearTimeout(timer);
      if(!term.trim())return reset();
      const valid=()=>seq===charSeq&&$('dialog').open&&!!$('role');
      timer=setTimeout(()=>{if(valid())searchTags(term,4,show,valid)},350);
    };
  });
}
const reasons=['用于描述人物数量、外貌、身体特征或角色身份。','用于描述穿搭层次、配件、姿势、视线或角色与物品的互动。','用于描述画面环境、场景物件、光线、构图或画面信息。','按输入内容加入提示词，可手动指定分组和权重。'];
const descriptions={发色:'指定头发的颜色。若出现相近色候选，可对照原图选取。',发长:'描述发丝长度，可与发色和发型一起使用。',瞳色:'描述眼睛的颜色。出现多个颜色时可检查是否为异色瞳或光影影响。',发型:'描述头发的造型和扎法。',姿势:'描述身体姿态及重心。',持物:'描述手与道具的接触关系。',裙子:'指定裙装的颜色、长度或款式。',天空:'描述时间、天空或自然光。',视角:'描述镜头角度、人物朝向或视线。',耳朵:'标明耳部形态或动物特征。',尾巴:'标明尾巴的种类或外观。',纯色背景:'指定背景的颜色或简洁程度。'};
function tagInfo(t){
  const assigned=customGroup.get(t.name);
  const auto=lex.describe(t.name,t);
  const options=steps.map((step,i)=>'<optgroup label="'+step+'">'+topics.filter(c=>c.step===i).map(c=>'<option value="'+c.id+'" '+(assigned===c.id?'selected':'')+'>'+c.label+'</option>').join('')+'</optgroup>').join('');
  const why=t.type===1?'画师名标签，用于指定画风参考，无法据此判断原图作者。':t.type===4?'角色名标签，影响角色身份和标志性外观。':t.type===3?'作品名标签，指定角色所属的系列。':(!assigned&&descriptions[t.kind])||reasons[t.step];
  const info=uni([t.cn,byId.get(t.topic)?.label,cats[t.type]]).filter(Boolean).join(' · ');
  const source=t.region==='手动框选'?'本地模型':({post:'原帖标签',image:'本地模型',text:'文字解析',manual:'手动添加',series:'角色所属作品',character:'角色候选'})[t.source];
  const known=t.verified?'D 站已收录':t.indexed?'备用索引，未经实时核对':lex.db.has(t.name)?'本地词库，未经在线核对':'自定义，未经核对';
  modal(t.name,'<p>'+esc(info||'暂无中文释义')+'</p><p>'+esc(why)+'</p><div class="note">'+esc([source,t.region?'局部复核 · '+t.region:'',t.review,t.recheck?'二次反推 · '+t.recheck:'',t.base!=null?'全图 '+pct(t.base)+' / 局部 '+pct(t.local):'',t.prob!=null?'模型分数 '+pct(t.prob):'',known,t.count?'收录量 '+t.count.toLocaleString():''].filter(Boolean).join(' · '))+'</div><label>NovelAI 权重<input class="field" type="number" step="0.05" id="weight" value="'+esc(t.weight??1)+'"></label><label>分组<select class="field" id="assign"><option value="">自动分类 · '+byId.get(auto.topic).label+'</option>'+options+'</select></label><p class="small">分组调整会在当前标签页记住。选择自动分类可还原。</p><p id="sampleWeight"></p>'+link('https://danbooru.donmai.us/wiki_pages/'+encodeURIComponent(t.name),'查看 D 站词条')+'<div class="actions row"><button class="secondary" id="flip">'+(t.chosen?'移出提示词':'加入提示词')+'</button><button id="saveTag" class="primary">保存</button></div>',()=>{
    const preview=()=>{$('sampleWeight').textContent=Lex.printTag({...t,weight:+$('weight').value},prefs.spaces)};
    preview();$('weight').oninput=preview;
    $('flip').onclick=()=>{toggle(t);close()};
    $('saveTag').onclick=()=>{
      const w=$('weight').valueAsNumber;
      if(!Number.isFinite(w)){$('weight').focus();return}
      const id=$('assign').value;
      if(byId.has(id))customGroup.set(t.name,id);else customGroup.delete(t.name);
      savePref('tagGroups',[...customGroup],'sessionStorage');
      weights.set(t.name,w);
      const target=byId.get(id)||byId.get(auto.topic);
      expanded[target.step]=true;
      if(!t.listed)more.add(target.step);
      close();render();
      notify(id!== (assigned||'')?'已移至「'+target.label+'」':'已保存设置');
    };
  });
}
const savedGroups=loadPref('tagGroups',[],'sessionStorage');
let customGroup=new Map((Array.isArray(savedGroups)?savedGroups:[]).filter(p=>Array.isArray(p)&&typeof p[0]==='string'&&byId.has(p[1])));
function attachPost(hit){
  img.post=hit.id;img.postChecked=true;
  const parts=[['characters',4],['series',3],['general',0],['artists',1],['meta',5]];
  img.source=parts.flatMap(([k,type])=>hit[k].map(name=>({name,type,step:lex.describe(name,{type}).step})));
  if(hit.characters.length)img.picked=img.picked.filter(n=>manual.some(t=>t.name===n)||overrides.has(n));
  // Preserve edited choices and threshold-qualified model details alongside the source.
  rememberVerified(img.source);
}
function similarPosts(posts){
  const current=new Map(img.tags.filter(t=>t.prob>.23&&t.step<2).map(t=>[t.name,t.prob]));
  const found=new Map();
  for(const p of posts){
    const overlap=p.general.filter(n=>current.has(n)&&!['solo','1girl','1boy','smile','breasts','looking_at_viewer','long_hair','short_hair'].includes(n));
    if(overlap.length<4)continue;
    const name=p.characters[0],old=found.get(name)||lex.describe(name,{similar:overlap,byPosts:0,series:p.series[0]||'',rank:0,prob:0});
    old.byPosts++;found.set(name,old);
  }
  for(const c of found.values()){
    const prev=img.chars.find(t=>t.name===c.name);
    if(prev)prev.byPosts=c.byPosts;
    else if(c.byPosts>=2)img.chars.push(c);
  }
  img.chars.sort((a,b)=>(b.rank||0)+Math.log2(1+(b.byPosts||0))*2-(a.rank||0)-Math.log2(1+(a.byPosts||0))*2);
}
function batches(names){
  const chunks=[];let part=[];
  for(const name of names){
    if(!Danbooru.validate({mode:'verify',names:[name]}))continue;
    if(!Danbooru.validate({mode:'verify',names:[...part,name]})){chunks.push(part);part=[]}
    part.push(name);
  }
  if(part.length)chunks.push(part);return chunks;
}
async function verify(force=false){
  if(!active()||!prefs.online||busy||running)return;
  const seq=++verifyID,valid=()=>seq===verifyID&&prefs.online;
  busy=true;message='正在核对，可继续编辑';status('wait');render();
  let failed=false,proof=0;
  const request=async q=>{
    const r=await lookup(q,force);
    if(!valid())return null;
    markNet(r);
    if(!r.ok&&!r.snapshot){failed=true;return null}
    return r;
  };
  try{
    if(prefs.channel!=='index'&&img.hash&&!img.post&&(!img.postChecked||force)){
      const r=await request({mode:'exact',hash:img.hash});
      if(!r&&(!valid()||['offline','disabled','input'].includes(netError)))return;
      if(!r){failed=false;cooldown=0;message='原帖查询未完成，改为核对词条'}
      else img.postChecked=true;
      if(r?.hit){attachPost(r.hit);if(!force)return;combine()}
    }
    const names=uni([...selected.filter(t=>t.source!=='post'&&(force||['image','character','series'].includes(t.source))).map(t=>t.name),...img.chars.slice(0,8).map(t=>t.name)]);
    const chunks=batches(names);
    for(let i=0;i<chunks.length;i++){
      if(!valid())return;
      message='核对词条 '+(i+1)+' / '+chunks.length;renderNotice();
      const r=await request({mode:'verify',names:chunks[i]});
      if(!r)return;
      if(r.ok){
        for(const n of chunks[i]){verified.delete(n);indexed.delete(n)}
        proof+=r.items.length;rememberVerified(r.items);
      }else{
        proof+=r.snapshot.length;
        const listed=new Set(r.snapshot.map(t=>t.name));
        for(const n of chunks[i])if(!listed.has(n))indexed.delete(n);
      }
    }
    if(netState==='good'&&prefs.channel!=='index'&&img.postChecked&&!img.post&&img.features.length===2&&img.chars.every(t=>t.prob<.75)){
      message='比对角色相关帖子';renderNotice();
      const r=await request({mode:'similar',features:img.features});
      if(r)similarPosts(r.posts);
    }
    if(names.length&&!proof&&!failed)message='本批未找到有效同名词，已保留原词';
    else message='';
  }catch{if(valid()){failed=true;status('fail','network')}}
  finally{
    if(valid()){
      if(failed||img.post)message='';
      busy=false;render();
    }
  }
}
$('verify').onclick=()=>verify(true);
function cancelNetwork(){
  verifyID++;busy=false;message='';clearTimeout(networkTimer);
  if(netState==='wait')status();
}
function halt(){
  id++;cancelNetwork();
  if(running){worker?.terminate();worker=null}
  running=false;currentStep=-1;$('progress').hidden=true;
}
function progress(text,p,detail=''){
  $('progress').hidden=false;$('task').textContent=text;$('meter').value=p;$('detail').textContent=detail;
}
function clearImage(){
  archive?.detach();
  if(restoredAt){
    const groups=loadPref('tagGroups',[],'sessionStorage');
    customGroup=new Map((Array.isArray(groups)?groups:[]).filter(p=>Array.isArray(p)&&typeof p[0]==='string'&&byId.has(p[1])));
    restoredAt=0;
  }
  halt();
  manual=manual.filter(t=>{
    if(!t.fromReviewImage)return true;
    if(!textParsed.tags.some(v=>v.name===t.name)){overrides.delete(t.name);weights.delete(t.name)}
    return false;
  });
  for(const t of [...img.tags,...img.source,...img.picked.map(name=>({name}))]){
    if(!manual.some(m=>m.name===t.name)&&!textParsed.tags.some(m=>m.name===t.name)){
      overrides.delete(t.name);weights.delete(t.name);
    }
  }
  img=freshImage();
  if(photoURL)URL.revokeObjectURL(photoURL);
  photoURL='';lastFile=null;$('preview').removeAttribute('src');
  $('photo').hidden=true;$('drop').hidden=false;$('paste').hidden=false;
  $('samples').querySelectorAll('button').forEach(el=>el.classList.remove('on'));
  warn();render();
}
function problem(msg){
  halt();warn(msg);render();$('retry').disabled=false;
}
function handleAnalysis(d,seq){
  if(!active()||seq!==id||!running)return;
  if(d.type==='stage'){
    progress(d.text,d.progress,d.detail);
    const step=d.progress<72?0:d.progress<82?1:2;
    if(currentStep!==step){currentStep=step;renderGroups()}
  }else if(d.type==='fingerprint'){
    img.hash=d.hash;
  }else if(d.type==='phase'){
    img.completed.push(d.step);
    // Use current group names even for bundled samples.
    img.tags.push(...d.tags.map(t=>({...t,step:lex.db.get(t.name)?.step??d.step})));
    refine(img.tags);
    if(d.step===0){
      img.chars=d.chars;img.features=d.features;
      img.picked=d.chars.filter(c=>c.prob*100>=prefs.roleMin).map(c=>c.name);
    }
    render();
  }else if(d.type==='done'){
    running=false;currentStep=-1;$('progress').hidden=true;$('retry').disabled=false;render();
    if(prefs.online)networkTimer=setTimeout(()=>{if(seq===id)verify()},150);
  }else if(d.type==='problem')problem(d.text);
}
async function decode(file){
  if(!file||file.size>45*1024**2||!file.size)throw Error('请选择 45 MB 以内的 JPG、PNG、WebP、AVIF、GIF 或 BMP 图片。');
  const type=imageFormat(await file.slice(0,40).arrayBuffer());
  if(!type)throw Error('请选择 JPG、PNG、WebP、GIF、AVIF 或 BMP 图片。');
  const url=URL.createObjectURL(file.slice(0,file.size,type)),picture=new Image();picture.src=url;
  try{
    await picture.decode();const w=picture.naturalWidth,h=picture.naturalHeight;
    if(!w||!h||w*h>65000000)throw Error('large');
    const scale=Math.min(1,1700/Math.max(w,h));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingQuality='high';ctx.drawImage(picture,0,0,canvas.width,canvas.height);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const thumb=document.createElement('canvas');
    thumb.width=thumb.height=160;
    const side=Math.min(canvas.width,canvas.height);
    thumb.getContext('2d').drawImage(canvas,(canvas.width-side)/2,(canvas.height-side)/2,side,side,0,0,160,160);
    return {url,w,h,pixels,width:canvas.width,height:canvas.height,thumb:thumb.toDataURL('image/jpeg',.82)};
  }catch(e){URL.revokeObjectURL(url);if(type==='image/heic')throw Error('此浏览器无法读取 HEIC，请选择相册截图或 JPG。');throw Error(e.message==='large'?'图片像素过高，请先缩小到 6500 万像素内。':'浏览器无法读取这张图片，请换用 JPG 或 PNG。')}
}
async function openFile(file,sample=''){
  if(views.isOpen?.()&&file&&!sample)return views.load(file);
  if($('dialog').open){$('dialog').close();worker?.terminate();worker=null}
  if(portable){notify('请使用网页版或本地完整版识别图片');return}
  choosePane('image');record();clearImage();img.deep=$('deep').checked;manualOnly=false;expanded=[null,null,null,null];more.clear();order=[];
  const seq=id;running=true;currentStep=0;
  progress('正在读取图片',2);render();
  try{
    if(sample){
      const data=await read(sample+'.webp');if(!active()||seq!==id)return;
      file=new File([data],sample+'.webp',{type:'image/webp'});
    }
    const {url,w,h,pixels,width,height,thumb}=await decode(file);
    if(seq!==id){URL.revokeObjectURL(url);return}
    lastFile=file;photoURL=url;img.filename=file.name;
    archive.begin(file,thumb,w,h);
    $('preview').src=url;$('filename').textContent=file.name+' · '+w+' × '+h;
    $('drop').hidden=true;$('photo').hidden=false;$('retry').disabled=true;
    if(sample)$('samples').querySelector('[data-image="'+sample+'"]')?.classList.add('on');
    mobileResult();
    const bytes=await file.arrayBuffer();
    await initialization;
    if(!active()||seq!==id)return;
    if(sample&&examples&&img.deep){
      const {hash:key,phases:cached}=examples[sample]||{};
      if(examples[sample]?.model==='eva32s'&&cached?.length===3&&cached[0]?.type==='phase'){
        img.cache=true;img.hash=key;
        for(const phase of cached)handleAnalysis(structuredClone(phase),seq);
        handleAnalysis({type:'done'},seq);return;
      }
    }
    engine();
    worker.onmessage=e=>handleAnalysis(e.data,seq);
    worker.onerror=e=>{if(seq===id)problem('识别组件未启动，请刷新网页或使用最新版浏览器。')};
    const groups=Uint8Array.from(labels,([n,t,,g,k])=>Math.min(2,Lex.groupFor(n,g,k,t)));
    const visualTopics=labels.map(([n])=>lex.db.get(n)?.topic||'other');
    worker.postMessage({type:'analyze',pixels,bytes,width,height,groups,topics:visualTopics,deep:img.deep},[pixels.buffer,bytes]);
  }catch(e){if(seq===id)problem(/[\u4e00-\u9fff]/.test(e.message)?e.message:'图片加载失败，请检查浏览器或本地文件。')}
}
$('stop').onclick=()=>{halt();$('retry').disabled=false;warn('已停止识别，已完成的步骤仍可编辑。');render()};
$('retry').onclick=()=>{if(lastFile)openFile(lastFile)};
$('remove').onclick=clearImage;
$('zoom').onclick=()=>modal('图片预览','<img src="'+esc(photoURL)+'" alt="图片预览">');
function choosePane(pane){
  $('layout').dataset.pane=pane;
  for(const b of document.querySelectorAll('.mobile-tabs button'))b.setAttribute('aria-pressed',String(b.dataset.pane===pane));
  if(pane==='manual')$('manual').focus({preventScroll:true});
}
document.querySelectorAll('.mobile-tabs button').forEach(b=>b.onclick=()=>choosePane(b.dataset.pane));
$('quickCopy').onclick=()=>copy(chain());
$('toChain').onclick=()=>$('output').scrollIntoView({behavior:'smooth',block:'center'});
function uploadHelp(){
  modal('手机上传帮助','<p>可从相册选择原图、从文件管理器选图，或长按下方输入框粘贴图片。</p><div class="row"><label class="file-pick primary">选择图片<input aria-label="从相册选择" type="file" accept="image/*" class="image-input" id="albumAlt"></label><label class="file-pick secondary">从文件选择<input aria-label="从文件浏览" type="file" class="image-input" id="fileAlt"></label></div><textarea id="pasteAlt" class="field" placeholder="长按此处粘贴图片"></textarea><p>内置浏览器没有弹出相册时，复制网址到 Chrome 或 Safari 中打开。</p><input class="field" readonly id="siteURL"><div class="row actions"><button class="secondary" id="copyURL">复制网址</button></div>',()=>{
    for(const key of ['albumAlt','fileAlt'])$(key).onchange=e=>{const f=e.target.files[0];if(f){close();openFile(f)}};
    $('pasteAlt').onpaste=e=>{e.preventDefault();const file=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));if(file){close();openFile(file)}else $('pasteAlt').placeholder='没有读到图片，请复制图片本身'};
    $('siteURL').value=location.origin+'/';
    $('siteURL').onclick=e=>e.target.select();
    $('copyURL').onclick=async()=>{try{await navigator.clipboard.writeText($('siteURL').value);$('copyURL').textContent='网址已复制'}catch{$('siteURL').select()}};
  });
}
$('uploadHelp').onclick=uploadHelp;
$('samples').innerHTML=[['aqua','晴空双马尾'],['sakura','樱花和服'],['fox','兽耳与耳机'],['sunset','落日骑士']].map(([name,label])=>'<button data-image="'+name+'" aria-label="示例 · '+label+'" title="'+label+'"><img alt="" src="'+('/illustrations/'+name+'.webp')+'"></button>').join('');
$('samples').onclick=e=>{const b=e.target.closest('button');if(b)openFile(null,b.dataset.image)};
listen(window,'dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('dropArea').classList.add('drag')}});
listen(window,'dragleave',e=>{if(!e.relatedTarget)$('dropArea').classList.remove('drag')});
listen(window,'drop',e=>{e.preventDefault();$('dropArea').classList.remove('drag');if(!document.querySelector('dialog[open]')&&e.dataTransfer.files[0])openFile(e.dataTransfer.files[0])});
listen(document,'paste',e=>{
  if(document.querySelector('dialog[open]'))return;
  const f=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
  if(f){e.preventDefault();openFile(f)}
});
$('paste').onclick=async()=>{
  try{
    const data=await navigator.clipboard.read();
    for(const item of data){const type=item.types.find(t=>t.startsWith('image/'));if(type){const blob=await item.getType(type);openFile(new File([blob],'粘贴图片.'+type.slice(6),{type}));return}}
    notify('剪贴板中没有图片');
  }catch{if(matchMedia('(max-width:780px), (pointer:coarse)').matches)uploadHelp();else notify('浏览器未授权读取剪贴板，可用 Ctrl + V 或选择图片')}
};
async function copy(text,label='已复制所选标签'){
  if(!text)return;
  record();
  try{await navigator.clipboard.writeText(text);notify(label)}
  catch{
    const box=document.createElement('textarea');box.style.cssText='position:fixed;left:-9999px;top:0';box.value=text;($('dialog').open?$('dialog'):document.body).append(box);box.select();
    let ok=false;try{ok=document.execCommand('copy')}catch{}
    box.remove();
    if(ok)notify(label);
    else modal('请手动复制','<textarea readonly class="editor" id="plain">'+esc(text)+'</textarea>',()=>$('plain').select());
  }
}
$('copy').onclick=()=>copy(chain());
$('spaces').onchange=()=>{prefs.spaces=$('spaces').checked;applyPrefs()};
$('download').onclick=()=>{
  record();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([chain()],{type:'text/plain;charset=utf-8'}));
  a.download='TagLens-'+new Date().toISOString().slice(0,10)+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
function replaceChain(tags){
  // Keep every detected term accessible even after editing the output.
  const wanted=new Map(tags.map(t=>[t.name,t]));
  overrides.clear();weights.clear();
  for(const t of rows)overrides.set(t.name,wanted.has(t.name));
  manual=manual.filter(t=>wanted.has(t.name));
  for(const t of wanted.values()){
    overrides.set(t.name,true);weights.set(t.name,t.weight??1);
    if(!rows.some(row=>row.name===t.name))manual.push(t);
  }
  order=[...wanted.keys()];prefs.order=false;applyPrefs();
}
$('edit').onclick=()=>{
  modal('编辑单行提示词','<p>用逗号分隔，按输入顺序去重。支持 1.2::white hair:: 等 NovelAI 权重。</p><textarea id="editor" class="editor" aria-label="编辑整条提示词" placeholder="1girl, long hair, blue eyes">'+esc(chain())+'</textarea><div class="actions row"><button class="secondary" id="cancel">取消</button><button class="primary" id="save">保存提示词</button></div>',()=>{
    $('cancel').onclick=close;$('save').onclick=()=>{replaceChain(Lex.splitTags($('editor').value));close()};
  });
};
function resetAll(){
  record();clearImage();manual=[];overrides.clear();weights.clear();order=[];manualOnly=false;verified.clear();indexed.clear();
  expanded=[null,null,null,null];more.clear();$('description').value='';textParsed={tags:[],skipped:[],excluded:[]};parseText();resetInput();render();
}
$('clear').onclick=()=>modal('清空工作台','<p>将移除当前图片、文字和所有 Tag。已保存的图片历史不会被清除。</p><div class="actions row"><button class="secondary" id="cancel">取消</button><button id="confirm" class="primary">确认清空</button></div>',()=>{
  $('cancel').onclick=close;$('confirm').onclick=()=>{resetAll();close()};
});
function showHistory(){
  modal('历史记录',(portable?'':'<div class="memoryTabs"><button id="imageHistory">图片分析</button><button aria-pressed="true">近期提示词</button></div>')+'<p>本标签页最近的 12 条文字提示词，点选即可继续编辑。</p>'+history.map((r,i)=>'<div class="row sep"><button class="history" data-restore="'+i+'">'+esc(r.text)+'<small>'+esc(r.label)+' · '+new Date(r.time).toLocaleTimeString()+' · '+r.names.length+' 词</small></button><button data-delete="'+i+'" aria-label="移除记录">'+icon('x')+'</button></div>').join('')+(!history.length?'<div class="note">暂无记录</div>':''),()=>{
    if($('imageHistory'))$('imageHistory').onclick=archive.show;
    $('content').querySelectorAll('[data-restore]').forEach(b=>b.onclick=()=>{
      const r=history[b.dataset.restore];resetAll();manual=r.names.map(t=>({...t}));order=manual.map(t=>t.name);prefs.order=false;applyPrefs();close();mobileResult();
    });
    $('content').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{
      history.splice(+b.dataset.delete,1);savePref('history',history,'sessionStorage');showHistory();
    });
  });
}
$('history').onclick=$('openShelf').onclick=()=>{record();if(archive)archive.show();else showHistory()};
const switchUI=(name,label)=>'<label class="row toggle"><input type="checkbox" id="'+name+'" '+(prefs[name]?'checked':'')+'><span></span>'+label+'</label>';
function settings(){
  modal('识别与输出设置','<h3>图片标签阈值 <span id="threshold">'+prefs.detail+'%</span></h3><input id="slider" type="range" min="5" max="85" step="1" value="'+prefs.detail+'" aria-label="图片标签阈值"><div class="row">'+[[10,'更多细节'],[22,'详细'],[40,'精简']].map(([n,t])=>'<button class="switch '+(prefs.detail===n?'on':'')+'" data-min="'+n+'">'+t+' '+n+'%</button>').join('')+'</div><p style="margin-top:12px">分数越低，候选越多，也更容易出现误判。阈值只影响模型标签，手动选择优先。</p>'+switchUI('cn','标签旁显示中文释义')+switchUI('scores','显示模型分数')+switchUI('order','按三步分组输出（默认保留输入顺序）')+switchUI('plusSeries','选择角色时附加作品名')+'<h3>角色自动选择阈值 <span id="roleThreshold">'+prefs.roleMin+'%</span></h3><input id="roleSlider" type="range" min="35" max="100" value="'+prefs.roleMin+'" aria-label="角色自动选择阈值"><p>用于下一张图片。分数较低的角色仍可手动选择。</p><div class="sep">'+switchUI('online','自动联网核对 Danbooru')+'<label class="routeLabel" for="channel">查询方式</label><select class="field" id="channel"><option value="browser">浏览器直连 · 默认</option><option value="server">网站服务器</option><option value="index">仅查备用索引 · 不查询图片指纹</option></select><p>浏览器直连会将文件指纹、候选词或搜索词发给 D 站。普通标签直连受限时，可通过网站备用索引查词。反推画师串只用浏览器直连，选择仅查备用索引或关闭联网后，画师串仅查本机名录。</p></div><div class="actions row"><button id="save" class="primary">保存设置</button></div>',()=>{
    if(portable)$('online').disabled=true;
    $('channel').value=prefs.channel;
    $('channel').disabled=!prefs.online;
    $('online').onchange=()=>{$('channel').disabled=!$('online').checked};
    const slider=$('slider');$('roleSlider').oninput=()=>{$('roleThreshold').textContent=$('roleSlider').value+'%'};
    slider.oninput=()=>{$('threshold').textContent=slider.value+'%';$('content').querySelectorAll('[data-min]').forEach(b=>b.classList.toggle('on',b.dataset.min===slider.value))};
    $('content').querySelectorAll('[data-min]').forEach(b=>b.onclick=()=>{slider.value=b.dataset.min;slider.oninput()});
    $('save').onclick=()=>{
      const wasOnline=prefs.online,oldChannel=prefs.channel;
      for(const k of ['cn','scores','order','plusSeries','online'])prefs[k]=$(k).checked;
      prefs.detail=+slider.value;prefs.roleMin=+$('roleSlider').value;
      prefs.channel=$('channel').value;
      if(wasOnline!==prefs.online||oldChannel!==prefs.channel){
        cancelNetwork();dismiss();charSeq++;cooldown=0;serverMissing=false;status();views.networkChanged?.()
      }
      applyPrefs();close();
    };
  });
}
$('settings').onclick=$('level').onclick=settings;
function offlineImport(){
  modal('从原帖 JSON 导入','<p>粘贴一个 Danbooru 原帖的 JSON 内容，或选择保存的 JSON 文件。仅在本机解析标签，不联网验证。</p><input id="jsonFile" type="file" accept=".json,application/json"><textarea class="editor" id="jsonText" aria-label="原帖 JSON" placeholder=\'{"tag_string_general":"white_hair blue_eyes"}\'></textarea><div class="small" id="jsonFeedback"></div><div class="row actions"><button class="secondary" id="back">返回</button><button class="primary" id="appendData">预览标签</button></div>',()=>{
    $('back').onclick=networkDialog;
    const box=$('jsonText'),note=$('jsonFeedback');
    $('jsonFile').onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      if(file.size>1500000){note.textContent='请选择 1.5 MB 内的单条帖子数据。';return}
      try{box.value=await file.text();note.textContent='文件已读取。'}catch{note.textContent='读取失败，请粘贴文本。'}
    };
    $('appendData').onclick=()=>{
      let tags;try{tags=Danbooru.importMetadata(box.value)}catch{note.textContent='没有读到有效标签，请检查是否为单条帖子数据，最多 2000 个词。';return}
      modal('追加 '+tags.length+' 个词','<p>来自本地 JSON，尚未联网核对。</p><div class="note">'+esc(chain(tags))+'</div><div class="row actions"><button class="secondary" id="cancel">取消</button><button id="import" class="primary">追加到工作台</button></div>',()=>{
        $('cancel').onclick=close;$('import').onclick=()=>{addTokens(tags);close()};
      });
    };
  });
}
function networkDialog(){
  const info=!prefs.online?'已关闭联网':netState==='index'?'备用索引可用'+(netError?' · '+errorLabel(netError):''):netError?errorLabel(netError):netState==='good'?'已通过'+(netVia==='server'?'网站服务器':'浏览器')+'连接 D 站':'尚未完成连接检测';
  const channel={server:'网站服务器',browser:'浏览器直连',index:'仅查备用索引'}[prefs.channel]||'浏览器直连';
  modal('Danbooru 查询','<div class="note" id="connection">'+esc(info)+'</div><p>输入框可查普通词、角色、作品和画师。✓ 只表示 D 站有这个词，不能证明它一定出现在图中。</p><p>'+('当前方式为'+channel+'。◇ 表示匹配到 Danbooru 词表快照，更新可能滞后。查找原帖需要实时连接。')+'</p><div class="row"><button class="secondary" id="ping" '+(!prefs.online?'disabled':'')+'>测试连接</button><button class="quiet" id="netSettings">联网设置 '+icon('chevron')+'</button></div><h3>导入原帖 Tag</h3><p>图片经过压缩或裁剪时，文件指纹会改变。可粘贴已知的 Danbooru 帖子链接或编号，核对后追加原帖标签。</p><input id="postID" class="field" placeholder="帖子编号或 https://danbooru.donmai.us/posts/…" aria-label="原帖地址或编号"><div id="postStatus" class="small"></div><div class="row actions"><button id="loadPost" class="primary" '+(!prefs.online||prefs.channel==='index'?'disabled':'')+'>查找原帖</button></div><div class="sep"><button class="link" id="importData">无法连接？从原帖 JSON 导入</button></div>',()=>{
    $('importData').onclick=offlineImport;
    const target=$('connection');
    $('netSettings').onclick=settings;
    $('ping').onclick=async e=>{
      const button=e.currentTarget;button.disabled=true;target.textContent='查询标准词 1girl…';
      const r=await lookup({mode:'ping'},true);button.disabled=false;
      markNet(r);renderNotice();target.textContent=r.ok?'连接成功 · '+(r.via==='server'?'网站服务器':'浏览器直连'):r.snapshot?.length?'备用索引可用'+(r.error==='indexOnly'?'':' · '+errorLabel(r.error)):errorLabel(r.error);
    };
    $('loadPost').onclick=async e=>{
      const m=$('postID').value.trim().match(/^(?:https?:\/\/danbooru\.donmai\.us\/posts\/)?([1-9]\d{0,9})(?:[?#].*)?$/i);
      const target=$('postStatus'),button=e.currentTarget;
      if(!m){target.textContent='请输入有效的帖子编号或 D 站链接。';return}
      target.textContent='查询中…';button.disabled=true;
      const r=await lookup({mode:'post',id:+m[1]},true);button.disabled=false;
      if(!target.isConnected||!prefs.online)return;
      markNet(r);renderNotice();
      if(!r.hit){
        target.innerHTML=esc(r.ok?'没有找到可访问的帖子':errorLabel(r.error))+' '+link('https://danbooru.donmai.us/posts/'+Number(m[1])+'.json','查看原帖 JSON');
        paintIcons(target);return
      }
      const tags=[['characters',4],['series',3],['general',0],['artists',1],['meta',5]].flatMap(([field,type])=>r.hit[field].map(name=>({name,type})));
      modal('导入 #'+r.hit.id,'<p>将追加 '+tags.length+' 个原帖标签。现有 Tag 会保留。</p><div class="note">'+esc(chain(tags))+'</div><div class="row actions"><button class="secondary" id="cancel">取消</button><button class="primary" id="import">追加到工作台</button></div>',()=>{
        $('cancel').onclick=close;$('import').onclick=()=>{rememberVerified(tags);addTokens(tags);close()};
      });
    };
  });
}
$('network').onclick=networkDialog;
$('help').onclick=()=>modal('使用说明',(portable?'':'<h3>漫画分格</h3><p>先点漫画分格再上传整页，或使用当前图片。检查自动分格，拖动角点或手动画框。点击「涂描选取」用画笔、套索和橡皮擦勾出不规则区域，可替换当前格或单独添加。点击开始分析，各格分别识别和保存。更改裁剪只需补跑改动的画面。</p><h3>反推画师串</h3><p>上传目标图，或从漫画某一格进入。浏览器直接查询 Danbooru 公开画师名和通用级样图，无需账号和密钥。遇到访问限制时可打开 D 站网页查看作品，继续用本机名录匹配，或自行添加画师参考图。只比较画面统计特征，候选不代表作者身份。</p><h3>图像超分与清除元数据</h3><p>在图片下方选择 2× 或 4× 超分，也可只导出干净副本。工具里的「选图」不会触发分析或保存历史。原图不变，导出的静态图不带原文件元数据。</p><h3>保存图片历史</h3><p>默认把分析原图和结果保存在当前浏览器。点图片缩略图恢复全部分组，可继续编辑。无痕模式、清除网站数据或设备空间不足可能导致记录丢失。</p>')+'<h3>本地转换和权重</h3><p>切换仅本地可停止 D 站核对。选好标签后进入自定义权重，按分类筛选、逐个填写或批量设定。点击应用才会更新提示词，权重为 1 时省略标记。</p><h3>二次反推</h3><p>可选取已勾选词中的一部分进行复查。有图片时可重新分析原图，没有图片时使用本地词库。勾选建议后才会写入，提示词不变时可以撤销上次调整。</p><h3>自然语言生成</h3><p>勾选画面词后，点击工作台上方的「自然语言生成」即可切换中英文和详细程度，复制整段描述。描述由本地规则整理，可能省略同义词和部分细节。</p><h3>画师 Tag 搜索</h3><p>输入画师名或账号。只有实时查询到的画师标签才会标 ✓，◇ 是备用索引。核对画师名不能证明原图作者。</p><h3>图片识别</h3><p>默认打开精细识别。可在图片下方选择框选精查，手动补充细节。模型分数仅供参考，遇到冲突或局部证据较弱的词会标记待确认。选择、拖入或粘贴图片后自动运行三步。先看全图与人物特征，再检查穿搭和动作，最后从两侧区域补充环境与光影。画面没有明显人物时会跳过人物局部复核。示例读取预计算结果，点图片下方的刷新按钮可重新推理。</p><h3>文字和手填 Tag</h3><p>输入中文或英文描述会自动匹配本地词库。具体颜色、物品、动作分句写更容易匹配。未识别的短语可在工作台逐个搜索或手动补入。输入英文词并按回车可保留自定义 Tag。</p><h3>组合与导出</h3><p>图片、文字和手填词会合并去重。换图保留文字与手填词。点标签可选中或取消，点小类标题可整类切换。「全不选」保留所有词，方便从零挑选。「全选」包括已展开的候选。点击「复制所选」会按输出顺序复制一行文字。标签右侧的「⋯」可以查看解释、调整权重和分类。若结果不够细，可在设置中调低阈值。</p><h3>角色与原帖</h3><p>模型分数较高的角色会预选，其余候选需手动确认。点击“D 站核对”可测试连接或输入帖子链接。仅当文件指纹完全一致时自动导入原帖标签，其余识别结果按原阈值保留。</p><p>文字提示词历史仅在本标签页内保留。首次启动模型约需 218 MB，手机建议使用新版浏览器。</p>');
$('license').onclick=()=>modal('数据与许可','<p>识别模型 '+link('https://huggingface.co/SmilingWolf/wd-eva02-large-tagger-v3','WD EVA02 Large Tagger v3')+' · Apache 2.0，8 位权重分档压缩，保留浮点计算。浏览器使用 ONNX Runtime Web 运行。</p><p>标签、角色与画师索引 '+link('https://huggingface.co/datasets/StoryAura/Danbooru-Dataset-csv','StoryAura')+' · MIT。在线词条和帖子由 '+link('https://danbooru.donmai.us','Danbooru')+' 提供。备用索引来自 '+link('https://github.com/DominikDoom/a1111-sd-webui-tagcomplete','TagComplete')+'。中文释义包含本地整理与原词库翻译，可能有误。</p><p>'+['notice.txt','ThirdPartyNotices.txt','outfit.txt','spark-md5.txt','storyaura.txt','onnxruntime.txt','wd-eva02-v3.txt'].map(f=>link('/licenses/'+f,f)).join('<br>')+'</p>');
function updateProse(){
  if($('prosePanel').hidden)return;
  const text=narrate(selected,$('language').value,$('length').value);
  $('draft').value=text;
  $('draft').placeholder=selected.length?'当前没有可描述的画面词，请勾选人物、动作或场景等标签。':'上传图片、识别文字或添加 Tag，即可生成画面描述。';
  $('copyProse').disabled=!text;
}
$('proseOpen').onclick=()=>{
  const box=$('prosePanel');
  box.hidden=!box.hidden;
  $('proseOpen').setAttribute('aria-expanded',String(!box.hidden));
  updateProse();archive?.save();
};
$('language').onchange=$('length').onchange=()=>{updateProse();archive?.save()};
$('copyProse').onclick=()=>copy($('draft').value,'已复制自然语言描述');
$('artistOpen').onclick=()=>{
  dismiss();
  modal('画师 Tag 搜索','<p>输入画师名、别名或账号，只显示画师类别。点击加入后可在工作台调权重。</p>'+
    '<input class="field" type="search" id="artistQuery" aria-label="画师名或别名" placeholder="例如 dairi 或 tony taka" maxlength="100" autocomplete="off">'+
    '<div class="artistPresets"><button>dairi</button><button>tony_taka</button><button>tsunako</button></div>'+
    '<div id="artistStatus" class="small" role="status"></div><div id="artistResults"></div>',()=>{
    const query=$('artistQuery'),results=$('artistResults'),statusLine=$('artistStatus');
    let timer,seq=0,current=[];
    const stored=loadPref('recentArtists',[]);
    const recent=Array.isArray(stored)?stored.filter(t=>t?.type===1&&typeof t.name==='string').slice(0,16):[];
    const draw=(list,line)=>{
      current=list;statusLine.textContent=line;
      results.innerHTML=list.map((t,i)=>'<div class="row artistRow"><div>'+
        link('https://danbooru.donmai.us/artists?search%5Bname%5D='+encodeURIComponent(t.name),t.name)+
        '<small>'+esc(uni([t.cn,t.alias,t.origin,t.count?t.count.toLocaleString()+' 篇':''].filter(Boolean)).join(' · '))+'</small></div>'+
        '<button data-copyartist="'+i+'" aria-label="复制 '+esc(t.name)+'">复制</button>'+
        '<button data-artist="'+i+'" aria-label="加入 '+esc(t.name)+'">'+(selected.some(r=>r.type===1&&r.name===t.name)?'已选':'加入')+'</button></div>').join('');
      paintIcons(results);
    };
    const search=()=>{
      clearTimeout(timer);
      const rev=++seq,term=artistTerm(query.value);
      const valid=()=>rev===seq&&query.isConnected&&$('dialog').open&&active();
      if(!term){draw(recent.map(t=>({...t,origin:'本地记录'})),recent.length?'最近使用':'试试上方示例，或输入画师名搜索。');return}
      const q={mode:'search',category:1,term};
      if(sensitive(term)||!Danbooru.validate(q)){draw([],'请输入单个画师名，最多 80 个字符，无需通配符。');return}
      const local=artistMatches(term,[],recent);
      draw(local,prefs.online?'正在核对画师名和别名…':local.length?'仅显示本地结果':'本地没有匹配。开启联网核对可查更多画师。');
      if(!prefs.online)return;
      timer=setTimeout(async()=>{
        if(!valid())return;
        const r=await lookup(q);
        if(!valid())return;
        markNet(r);
        if(r.ok)rememberVerified(r.items);
        const hits=artistMatches(term,r.ok?r.items:r.snapshot||[],recent);
        draw(hits,(r.ok?'D 站实时查询':r.snapshot?'备用索引 · 未实时核对':'网络不可用 · 仅本地')+(hits.length?' · '+hits.length+' 条结果':' · 没有匹配，试试其他拼写或账号'));
        render();
      },360);
    };
    results.onclick=async e=>{
      const b=e.target.closest('button');if(!b)return;
      const t=current[+(b.dataset.artist??b.dataset.copyartist)];if(!t)return;
      if(b.dataset.copyartist!=null){await copy(t.name,'已复制画师 Tag');if(b.isConnected)b.textContent='已复制';return}
      const entry={name:t.name,type:1,cn:t.cn||'',alias:t.alias||''};
      savePref('recentArtists',[entry,...recent.filter(r=>r.name!==t.name)].slice(0,16));
      close();addTokens([entry],true);
    };
    query.oninput=e=>{if(!e.isComposing)search()};
    query.oncompositionend=search;
    $('content').querySelectorAll('.artistPresets button').forEach(b=>b.onclick=()=>{query.value=b.textContent;search()});
    search();query.focus();
  });
};
function engine(){
  if(!worker)worker=new Worker('/engine/recognize.js?v=eva32s',{name:'TagLens'});
  return worker;
}
$('deep').onchange=()=>{
  if(lastFile&&!running)openFile(lastFile);
  else render();
};
$('inspectRegion').onclick=()=>{
  const image=$('preview');
  if(!image.naturalWidth||running||img.completed.length!==3)return;
  modal('框选精查','<p>在原图上拖动框出细节，或使用预设区域。局部结果只作候选，请勾选需要的词。</p>'+
    '<canvas id="regionCanvas" aria-label="拖动画出识别区域"></canvas>'+
    '<div class="artistPresets"><button data-y="0">上方</button><button data-y=".25">中间</button><button data-y=".5">下方</button></div>'+
    '<div class="small" role="status" id="regionState">首次精查需要加载本地模型。原图不会上传。</div>'+
    '<div id="regionResults"></div><div class="row regionActions"><button class="secondary" id="runRegion">开始精查</button>'+
    '<button class="primary" id="addRegion" disabled>加入所选</button></div>',()=>{
    const canvas=$('regionCanvas'),c=canvas.getContext('2d'),state=$('regionState'),go=$('runRegion'),add=$('addRegion'),list=$('regionResults'),seq=id;
    const w=image.naturalWidth,h=image.naturalHeight,scale=Math.min(1,1100/Math.max(w,h));
    const W=canvas.width=Math.max(1,Math.round(w*scale)),H=canvas.height=Math.max(1,Math.round(h*scale));
    const checked=new Set();
    let rect=[.15,0,.7,.5],anchor=null,prior=rect,working=false,hits=[];
    function paint(){
      const [x,y,width,height]=rect;
      c.drawImage(image,0,0,W,H);
      c.fillStyle='rgba(9,9,24,.58)';c.beginPath();c.rect(0,0,W,H);c.rect(x*W,y*H,width*W,height*H);c.fill('evenodd');
      c.strokeStyle='#ff9fc6';c.lineWidth=Math.max(1,W*.006);c.strokeRect(x*W,y*H,width*W,height*H);
    }
    function reset(){
      list.replaceChildren();checked.clear();hits=[];add.disabled=true;add.textContent='加入所选';
      state.textContent='已选区域 '+Math.round(rect[2]*w)+' × '+Math.round(rect[3]*h)+' 像素';
      paint();
    }
    const point=e=>{
      const b=canvas.getBoundingClientRect(),clamp=v=>Math.min(1,Math.max(0,v));
      return [clamp((e.clientX-b.left)/b.width),clamp((e.clientY-b.top)/b.height)];
    };
    canvas.onpointerdown=e=>{
      if(working||!e.isPrimary)return;
      canvas.setPointerCapture(e.pointerId);prior=rect;anchor=point(e);
    };
    canvas.onpointermove=e=>{
      if(!anchor||!e.isPrimary)return;
      const [x,y]=point(e),[u,v]=anchor;
      rect=[Math.min(x,u),Math.min(y,v),Math.abs(x-u),Math.abs(y-v)];paint();
    };
    canvas.onpointerup=canvas.onpointercancel=e=>{
      if(!anchor||!e.isPrimary)return;
      if(rect[2]*w<12||rect[3]*h<12||e.type==='pointercancel')rect=prior;
      anchor=null;reset();
    };
    $('content').querySelectorAll('[data-y]').forEach(b=>b.onclick=()=>{
      if(!working){rect=[.15,+b.dataset.y,.7,.5];reset()}
    });
    const finish=(msg)=>{go.disabled=working=false;state.textContent=msg};
    const valid=()=>active()&&seq===id&&canvas.isConnected&&$('dialog').open;
    go.onclick=()=>{
      if(!valid()||working||anchor)return;
      reset();go.disabled=working=true;state.textContent='正在放大选区…';
      const [x,y,rw,rh]=rect,sw=rw*w,sh=rh*h,k=448/Math.max(sw,sh);
      const scratch=document.createElement('canvas');scratch.width=scratch.height=448;
      const ctx=scratch.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,448,448);
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,x*w,y*h,sw,sh,(448-sw*k)/2,(448-sh*k)/2,sw*k,sh*k);
      const pixels=ctx.getImageData(0,0,448,448).data;
      const allow=Uint8Array.from(labels,([n])=>+regionAllowed(lex.db.get(n)?.topic));
      try{
        const model=engine();
        model.onerror=()=>{if(valid()){model.terminate();worker=null;finish('模型未能启动，请重试。')}};
        model.onmessage=({data:d})=>{
          if(!valid())return;
          if(d.type==='stage'){state.textContent=d.text+' '+(d.detail||'');return}
          if(d.type!=='region')return;
          if(d.error){finish(d.error);return}
          hits=d.hits;
          finish(hits.length?'识别到 '+hits.length+' 个候选 · 分数仅供参考，✓ 表示已选':'未找到明确的局部细节，试试框大一点。');
          list.innerHTML=hits.map((t,i)=>{
            const picked=selected.some(row=>row.name===t.name);
            const cn=lex.db.get(t.name)?.cn;
            return '<button data-hit="'+i+'" aria-pressed="'+picked+'" '+(picked?'disabled':'')+'>'+esc((picked?'✓ ':'')+nameLabel(t)+(cn?' · '+cn:'')+' '+pct(t.prob))+'</button>';
          }).join('');
        };
        model.postMessage({type:'region',pixels,allow},[pixels.buffer,allow.buffer]);
      }catch{finish('无法启动识别，请刷新网页后重试。')}
    };
    list.onclick=e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      const i=+b.dataset.hit;
      if(checked.has(i))checked.delete(i);else checked.add(i);
      b.setAttribute('aria-pressed',String(checked.has(i)));
      add.disabled=!checked.size;add.textContent='加入所选'+(checked.size?' · '+checked.size:'');
    };
    add.onclick=()=>{
      if(!valid())return;
      const picked=hits.filter((_,i)=>checked.has(i)).map(t=>({...t,crop:true,region:'手动框选'}));
      close();addTokens(picked,true);
    };
    $('dialog').addEventListener('close',()=>{
      if(seq!==id||!worker)return;
      if(working){worker.terminate();worker=null}
      else worker.onmessage=worker.onerror=null;
    },{once:true});
    paint();
  });
};

let undoTool=null;
const toolState=()=>JSON.stringify([img.filename,$('description').value,manual.map(t=>t.name),selected.map(t=>[t.name,t.weight??1]),id]);
function runChange(fn){
  const snapshot={manual:manual.slice(),overrides:new Map(overrides),weights:new Map(weights),order:order.slice()};
  fn();combine();undoTool={...snapshot,after:toolState()};render();
}
$('undoTool').onclick=()=>{
  if(!undoTool||undoTool.after!==toolState())return;
  ({manual,overrides,weights,order}=undoTool);undoTool=null;render();notify('已撤销上次调整');
};
const openTool=promptTools({$,esc,modal,close,notify,savePref,loadPref,print:chain,
  applyWeights(tags){
    runChange(()=>{for(const t of tags)weights.set(t.name,t.weight)});
    notify('已更新权重');
  },
  applyReview(changes,items){
    runChange(()=>{
      const revised=reviseChain(items,changes);
      const originals=new Set(items.map(t=>t.name));
      for(const r of changes)if(r.replace)overrides.set(r.from,false);
      for(const t of revised){
        if(originals.has(t.name))continue;
        const change=changes.find(r=>r.name===t.name);
        const recheck=change?.best?change.label+' '+pct(change.best):change?.reason;
        const previous=manual.findIndex(r=>r.name===t.name);
        if(previous<0)manual.push({name:t.name,recheck,fromReviewImage:!!change?.best});
        else manual[previous]={...manual[previous],recheck};
        weights.set(t.name,t.weight??1);overrides.set(t.name,true);
        expanded[lex.describe(t.name).step]=true;
      }
      order=revised.map(t=>t.name);
    });
    notify('已应用 '+changes.length+' 项建议');
  },
  analyze(targets,info,valid){
    return new Promise((resolve,reject)=>{
      const image=$('preview');
      if(!image.naturalWidth||!photoURL||running)return reject(Error('没有可用原图，请使用本地词库反推。'));
      const data=reviewFrames(image,targets,labels,lex);
      if(!data.frames.length)return reject(Error('所选词不在图像模型范围内，请使用本地词库。'));
      const model=engine(),seq=id;
      const cleanup=()=>{
        $('dialog').removeEventListener('close',cancel);
        if(worker===model&&id===seq)model.onmessage=model.onerror=null;
      };
      const cancel=()=>{
        cleanup();
        if(worker===model&&id===seq){worker.terminate();worker=null}
        reject(Error('已停止反推'));
      };
      $('dialog').addEventListener('close',cancel,{once:true});
      model.onerror=()=>{cleanup();model.terminate();if(worker===model)worker=null;reject(Error('本机模型启动失败，请使用词库反推。'))};
      model.onmessage=({data:d})=>{
        if(!valid()||seq!==id)return cancel();
        if(d.type==='stage')info([d.text,d.detail].filter(Boolean).join(' · '));
        if(d.type==='review'){
          cleanup();
          if(d.error)reject(Error(d.error));else resolve(d.views);
        }
      };
      info('准备本机模型…');
      model.postMessage(data,data.frames.map(f=>f.pixels.buffer));
    });
  }
});
$('weightsOpen').onclick=()=>openTool('weight',selected,lex,textParsed,false);
$('reverseOpen').onclick=()=>openTool('review',selected,lex,textParsed,!!photoURL&&img.completed.length===3);
$('localOpen').onclick=()=>{
  modal('本地 Tag 转换','<p>输入文字、整理权重、生成描述和图片分析都在浏览器内完成。仅本地模式会停用 D 站查询和联网核对，网页版仍需加载本站资源。</p>'+
    '<button class="secondary" id="localToggle">'+(prefs.online?'切换到仅本地':'恢复联网核对')+'</button>'+
    '<h3>离线文字版</h3><p>保存单个 HTML 文件，断网后用浏览器打开即可。包含中文和英文词库、角色搜索、权重、词库反推与描述生成，不含图片模型。</p>'+
    '<a class="primary" download="TagLens-Text-3.0.html" href="/TagLens-Text-3.0.html">下载离线文字版</a>',()=>{
    $('localToggle').onclick=()=>{
      cancelNetwork();dismiss();charSeq++;cooldown=0;serverMissing=false;
      prefs.online=!prefs.online;status();applyPrefs();close();notify(prefs.online?'已恢复联网核对':'已切换到仅本地');
    };
  });
};

if(portable){
  choosePane('writing');
  $('localOpen').textContent='离线文字版';
  $('localOpen').onclick=()=>modal('离线文字版','<p>文字识别、权重和词库反推均在本机完成。使用完整版可以识别图片。</p>');
  $('network').onclick=$('localOpen').onclick;
}
let restoredAt=0;
function imageState(){
  if(!lastFile||!img.completed.length)return null;
  const display={prose:!$('prosePanel').hidden,language:$('language').value,length:$('length').value};
  return {img,manual,overrides,weights,order,verified,indexed,customGroup,more,manualOnly,prefs,rows,selected,display,
    description:$('description').value,textParsed};
}
async function restoreImage({card,file,state},valid){
  // No decoding, model, or D-site lookup is needed to restore the tag UI.
  if(!state.rows&&!ready)await initialization;
  if(!valid())return;
  const original=new File([file],card.name,{type:file.type,lastModified:file.lastModified||card.time});
  const url=URL.createObjectURL(original);
  clearTimeout(parseTimer);clearTimeout(historyTimer);charSeq++;resetInput();
  archive.detach();halt();warn();undoTool=null;status();
  if(photoURL)URL.revokeObjectURL(photoURL);
  lastFile=original;photoURL=url;
  ({img,manual,overrides,weights,order,verified,indexed,manualOnly,more,textParsed}=state);
  restoredAt=card.time;
  Object.assign(prefs,state.prefs);
  expanded=[true,true,true,true];
  // Restore per-image corrections without changing saved preferences for other pictures.
  customGroup=new Map(state.customGroup);
  $('preview').src=url;
  $('filename').textContent=card.name+' · '+card.w+' × '+card.h;
  $('drop').hidden=true;$('photo').hidden=false;$('paste').hidden=true;$('retry').disabled=false;
  $('deep').checked=img.deep!==false;
  $('description').value=state.description;
  $('counter').textContent=state.description.length+' / 5000';
  paintTextStatus(state.description);
  $('language').value=state.display.language;$('length').value=state.display.length;
  $('prosePanel').hidden=!state.display.prose;
  $('proseOpen').setAttribute('aria-expanded',String(state.display.prose));
  for(const b of $('samples').querySelectorAll('button'))b.classList.toggle('on',img.cache&&b.dataset.image+'.webp'===card.name);
  choosePane('image');render(state.rows);
  requestAnimationFrame(()=>{if(lastFile===original)$('result').scrollIntoView({block:'start'})});
  return original;
}
const archive=portable?null:createArchive({$,modal,icon,esc,close,notify,loadPref,savePref,
  readState:imageState,restore:restoreImage,showText:showHistory,active,views});
Object.assign(views,{modal,close,notify,copy,prefs,engine,loadPref,savePref,settings,
  history:()=>archive.show(),source:()=>lastFile,lex:()=>lex,
  deep:()=>$('deep').checked,remember:()=>$('rememberImages').checked,
  changeRemember:v=>{$('rememberImages').checked=v;$('rememberImages').dispatchEvent(new Event('change'))},
  prepare:()=>{if(running){halt();$('retry').disabled=false;render()}cancelNetwork()},
  kill:()=>{worker?.terminate();worker=null},
  ready:async()=>{
    await initialization;
    if(!labels.length)throw Error('无法读取词库，请刷新网页');
    return {groups:Uint8Array.from(labels,([n,t,,g,k])=>Math.min(2,Lex.groupFor(n,g,k,t))),
      topics:labels.map(([n])=>lex.db.get(n)?.topic||'other')};
  }
});
$('comicOpen').onclick=()=>views.show('comic');
$('styleOpen').onclick=()=>views.show('style');
if(!portable)imageTools({$,modal,icon,close,accept:openFile,current:()=>lastFile});

paintIcons();status();render();
const sampleData=json('stages.json').catch(()=>null);
const initialization=(async()=>{
  try{
    labels=await json('labels.json');
    if(!active())return;
    lex=Lex.create(labels);ready=true;if(!restoredAt)parseText();
    let catalog=[];
    try{
      const data=await read('characters.gzp');
      const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
      catalog=await new Response(stream).json();
    }catch{if(active())warn('角色扩展词库未能加载，已启用基础词库。')}
    if(!active())return;
    if(catalog.length)lex=Lex.create(labels,catalog);
    ready=true;if(!restoredAt)parseText();else renderGroups();
    examples=await sampleData;
  }catch{
    ready=true;
    if(active())warn('词库读取失败，请检查网络并刷新页面。');
  }
})();
return {
 accept:file=>openFile(file),
 dispose(){
   lifetime.abort();halt();worker?.terminate();worker=null;archive?.dispose();
   for(const timer of [qTimer,parseTimer,toastTimer,historyTimer,networkTimer])clearTimeout(timer);
   if(photoURL)URL.revokeObjectURL(photoURL);
 }
};
}
