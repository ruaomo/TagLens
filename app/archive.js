// Small thumbnail cards and full-resolution files have different lifetimes
// in memory. Listing history never reads a full image or model output.
// A separate small-record fallback for browsers that cannot allocate a
// database transaction. Store only completed comic data under our prefix,
// and keep the original bytes independent of subsequent selection edits.
const prefix='tl2:comic-v1:';
function localGet(key){
  try{return localStorage.getItem(prefix+key)}catch{return null}
}
function localKeys(){
  const keys=[];
  try{
    for(let i=0;i<localStorage.length;i++){
      const name=localStorage.key(i);
      if(name?.startsWith(prefix+'state:'))keys.push(name.slice(prefix.length+6));
    }
  }catch{}
  return keys;
}
function smallRead(key){
  try{return JSON.parse(localGet('state:'+key))}catch{return null}
}
async function smallWrite(card,state,file){
  const key=card.key;
  if(file){
    if(file.size>3*1024*1024)throw new DOMException('large','QuotaExceededError');
    const bytes=new Uint8Array(await file.arrayBuffer());
    let s='';
    for(let i=0;i<bytes.length;i+=24576)s+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
    localStorage.setItem(prefix+'file:'+key,s);
  }else if(!localGet('state:'+key))throw Error('removed');
  try{localStorage.setItem(prefix+'state:'+key,JSON.stringify({card:{...card,small:true},state}))}
  catch(e){if(file)localStorage.removeItem(prefix+'file:'+key);throw e}
}
function smallRemove(key){
  for(const part of ['file:','state:'])localStorage.removeItem(prefix+part+key);
}
let lastWrite=Promise.resolve();
function enqueue(action){
  const written=lastWrite.then(action);
  lastWrite=written.catch(()=>{});
  return written;
}

const stores=['cards','files','results'];
export function openShelf(){
  let connection;
  let freeing=null;
  function open(){
    if(!connection)connection=new Promise((resolve,reject)=>{
      const request=indexedDB.open('taglens-image-history',1);
      request.onupgradeneeded=()=>{
        for(const name of stores)request.result.createObjectStore(name);
      };
      request.onsuccess=()=>{
        const db=request.result;
        db.onversionchange=()=>{db.close();connection=null};
        resolve(db);
      };
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(Error('blocked'));
    }).catch(e=>{connection=null;throw e});
    return connection;
  }
  async function transact(names,mode,work){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(names,mode);
      let result,error;
      tx.oncomplete=()=>resolve(result?.());
      tx.onabort=()=>reject(error||tx.error||Error('abort'));
      try{
        result=work(name=>tx.objectStore(name),e=>{error=e;tx.abort()});
      }catch(e){error=e;tx.abort()}
    });
  }
  return {
    ready:open,
    save(card,state,file){
      return enqueue(async()=>{
        if(card.kind==='comic'&&localGet('state:'+card.key))return smallWrite(card,state,null);
        try{await this.writeDB(card,state,file)}
        catch(e){
          if(e.name!=='QuotaExceededError'||!file||card.kind!=='comic')throw e;
          await smallWrite(card,state,file);
        }
      });
    },
    writeDB(card,state,file){
      const write=()=>transact(stores,'readwrite',(store,fail)=>{
        const key=card.key;
        const put=()=>{
          store('cards').put(card,key);
          store('results').put(state,key);
        };
        if(file){
          // Keep the exact bytes, including orientation, for later analysis.
          store('files').add(file,key);
          put();
        }else{
          const existing=store('files').getKey(key);
          existing.onsuccess=()=>{
            if(existing.result==null){fail(Error('removed'));return}
            try{put()}catch(e){fail(e)}
          };
        }
      });
      return write().catch(async error=>{
        if(error?.name!=='QuotaExceededError'||!globalThis.caches)throw error;
        // Only the replaceable recognition weights are expendable. Never
        // evict artwork, saved analysis or custom style references.
        freeing??=Promise.all(['taglens-wd3-int8-1','taglens-eva32s-1'].map(k=>caches.delete(k))).then(a=>a.some(Boolean)).catch(()=>false).finally(()=>{freeing=null});
        if(!await freeing)throw error;
        return write();
      });
    },
    async list(){
      await lastWrite;
      const small=localKeys().map(k=>smallRead(k)?.card).filter(Boolean);
      const cards=await transact(['cards'],'readonly',store=>{
        const req=store('cards').getAll();
        return ()=>req.result;
      });
      return cards.concat(small).sort((a,b)=>b.time-a.time);
    },
    async read(key){
      await lastWrite;
      const data=smallRead(key);
      if(data){
        const source=localGet('file:'+key);
        if(!source)return null;
        data.file=new File([Uint8Array.from(atob(source),c=>c.charCodeAt(0))],data.card.name);
        return data;
      }
      return transact(stores,'readonly',store=>{
        const [card,file,state]=stores.map(name=>store(name).get(key));
        return ()=>card.result&&file.result&&state.result?{card:card.result,file:file.result,state:state.result}:null;
      });
    },
    async remove(key){
      await lastWrite;
      if(key!=null&&smallRead(key)){smallRemove(key);return}
      if(key==null)for(const k of localKeys())smallRemove(k);
      return transact(stores,'readwrite',store=>{
        for(const name of stores)key==null?store(name).clear():store(name).delete(key);
      });
    },
    close(){connection?.then(db=>db.close(),()=>{});connection=null}
  };
}
const viewPrefs=['detail','spaces','cn','scores','order','plusSeries','roleMin'];
export function snapshot(source){
  // Maps unrelated to this analysis (including arbitrary online searches)
  // must never be reintroduced by opening a different image.
  const {img,manual,overrides,weights,order,verified,indexed,customGroup,more,manualOnly,prefs,description,textParsed,rows,display}=source;
  const keep=new Set([...rows,...img.chars].map(t=>t.name));
  const relevant=map=>new Map([...map].filter(([name])=>keep.has(name)));
  const outputPrefs=Object.fromEntries(viewPrefs.map(key=>[key,prefs[key]]));
  return structuredClone({rows,img,manual,overrides:relevant(overrides),weights:relevant(weights),order,
    verified:relevant(verified),indexed:relevant(indexed),customGroup:relevant(customGroup),more,manualOnly,
    prefs:outputPrefs,description,textParsed,display});
}
export function archiveError(err){
  if(err?.name==='QuotaExceededError')return '浏览器空间不足，未能保存本次分析。请删除不需要的历史后重试。';
  if(err?.message==='removed')return '记录已删除，本次更改未写入历史。';
  return '无法读写图片历史，请检查浏览器存储权限、可用空间或无痕模式。';
}
export function createArchive({$,modal,icon,esc,close,notify,loadPref,savePref,readState,restore,showText,active,views}){
  const db=openShelf();
  let current=null,enabled=loadPref('rememberImages',true)!==false;
  const toggle=$('rememberImages'),status=$('archiveStatus');
  toggle.checked=enabled;
  const report=(line,bad=false)=>{
    if(!active())return;
    status.textContent=line;status.classList.toggle('saveError',bad);
    $('retrySave').hidden=!bad||!current||!enabled;
  };
  const idle=()=>report(enabled?'原图和结果仅存在此浏览器':'已暂停保存新分析');
  idle();
  if(enabled)db.ready().catch(e=>report(archiveError(e),true));
  // Submit a transaction on the same turn as the change. No exit-only
  // callback or debounce window that could lose the last checkbox edit.
  function save(){
    const session=current;
    if(!session||!enabled||session.removed||session.failed)return;
    const source=readState();
    if(!source)return;
    const state=snapshot(source);
    const fingerprint=JSON.stringify(state,(_,v)=>v instanceof Map||v instanceof Set?[...v]:v);
    if(fingerprint===session.previous)return;
    session.previous=fingerprint;
    const first=!session.sent;
    session.sent=true;
    const seq=++session.seq;
    const card={...session.card,picks:source.selected.length,total:source.rows.length,steps:source.img.completed.length,
      snippet:source.selected.slice(0,5).map(t=>t.name.replaceAll('_',' ')).join(', ')};
    report('正在保存到本机…');
    const pending=db.save(card,state,first?session.file:null);
    session.pending=pending.then(()=>{
      session.saved=true;
      if(enabled&&session===current&&session.seq===seq)report('原图和分析已保存到本机');
    },e=>{
      if(session.seq!==seq)return;
      session.failed=true;
      if(session===current)report(archiveError(e),true);
      else if(active())notify(archiveError(e));
    });
  }
  function begin(file,thumb,w,h){
    current={card:{key:globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2),name:file.name,time:Date.now(),thumb,w,h,bytes:file.size},file,seq:0};
    idle();
  }
  function detach(){current=null;idle()}
  toggle.onchange=()=>{
    enabled=toggle.checked;idle();
    if(enabled){
      if(current?.failed)report('上次未保存，请重试。',true);
      else if(current?.saved&&!current.removed)report('原图和分析已保存到本机');
      save();
    }
    if(!savePref('rememberImages',enabled))notify('仅本次更改，浏览器无法存储偏好。');
  };
  $('retrySave').onclick=()=>{
    if(!current)return;
    current.sent=!!current.saved;current.previous=null;current.failed=false;save();
  };
  async function show(){
    save();
    modal('历史记录',`
      <div class="historyPanel">
        <div class="memoryTabs"><button aria-pressed="true">图片分析</button><button id="promptHistory">近期提示词</button></div>
        <p>点缩略图直接恢复三步结果、候选、勾选和权重。原图含原始元数据，仅保存在当前浏览器，清除网站数据会移除历史。</p>
        <div class="row shelfBar"><span id="shelfInfo" role="status">正在读取…</span><button class="quiet" id="eraseImages" hidden>清空图片历史</button></div>
        <div id="shelfConfirm" hidden></div>
        <div id="shelfList"></div>
        <div class="row keepBar"><small id="diskInfo">不同设备和浏览器之间不共享历史。</small><button class="quiet" id="keepStorage" hidden>申请持久存储</button></div>
      </div>`);
    const list=$('shelfList'),info=$('shelfInfo'),box=$('shelfConfirm'),erase=$('eraseImages'),keep=$('keepStorage'),disk=$('diskInfo');
    const valid=()=>active()&&list.isConnected&&$('dialog').open;
    $('promptHistory').onclick=showText;
    let busy=false,cards=[];
    const describe=()=>{
      const bytes=cards.reduce((n,c)=>n+c.bytes,0);
      info.textContent=cards.length+' 张 · 原图 '+(bytes/1048576).toFixed(1)+' MB';
      erase.hidden=!cards.length;
    };
    function paint(){
      describe();
      list.innerHTML=cards.map((c,i)=>`<div class="shelfRow">
        <button data-openimage="${i}" class="shelfOpen" aria-label="恢复 ${esc(c.name)} 的分析">
          <img width="78" height="78" alt="" loading="lazy" src="${esc(c.thumb)}">
          <span><strong>${esc(c.name)}</strong><small>${esc(new Date(c.time).toLocaleString('zh-CN',{hour12:false}))} · ${c.w} × ${c.h}</small>
          <span class="shelfCount">${c.kind==='comic'?'漫画 '+c.finished+' / '+c.frames+' 格':c.steps===3?'三步完成':c.steps+' / 3 步'} · 已选 ${c.picks} / ${c.total}</span>
          <small>${esc(c.snippet||'未勾选标签')}</small></span>
        </button><button class="quiet" data-erase="${i}" aria-label="删除 ${esc(c.name)} 的记录">删除</button></div>`).join('')||
        '<div class="shelfEmpty">暂无图片记录<br><small>开启「保存图片历史」后，完成分析即可自动保存。</small></div>';
    }
    function confirmDelete(card){
      if(busy)return;
      box.hidden=false;
      box.innerHTML='<p>确定删除'+(card?'「'+esc(card.name)+'」的':'全部 '+cards.length+' 张图片的')+'原图和分析记录？此操作无法撤销。</p><div class="row"><button id="cancelDelete">取消</button><button class="secondary" id="eraseNow">确认删除</button></div>';
      box.scrollIntoView({block:'nearest'});
      $('cancelDelete').onclick=()=>{box.hidden=true};
      $('eraseNow').onclick=async()=>{
        if(busy)return;
        busy=true;box.hidden=true;
        const affected=current&&(!card||card.key===current.card.key)?current:null;
        if(affected)affected.removed=true;
        try{
          await db.remove(card?.key);views.removed?.(card?.key);
          if(affected&&affected===current)report('当前记录已删除，不再自动写入');
          cards=card?cards.filter(c=>c.key!==card.key):[];
          if(valid())paint();
        }catch(e){
          if(affected)affected.removed=false;
          if(valid())info.textContent=archiveError(e);
        }finally{busy=false}
      };
    }
    erase.onclick=()=>confirmDelete(null);
    list.onclick=async e=>{
      const b=e.target.closest('button');if(!b||busy)return;
      if(b.hasAttribute('data-erase'))return confirmDelete(cards[+b.dataset.erase]);
      const card=cards[+b.dataset.openimage];if(!card)return;
      busy=true;box.hidden=true;info.textContent='正在恢复…';
      try{
        const data=await db.read(card.key);
        if(!valid())return;
        if(!data){info.textContent='该记录已从浏览器移除';return}
        if(data.card.kind==='comic'){
          if(await views.restoreGroup(data,valid)){
            if(valid()){close();requestAnimationFrame(()=>document.getElementById('vResult')?.scrollIntoView({block:'start'}))}
          }else if(valid())info.textContent='无法读取漫画原图，请重试。';
          return;
        }
        if(views.isOpen?.())views.leave();
        const file=await restore(data,valid);
        if(!file||!valid())return;
        current={card:data.card,file,sent:true,saved:true,seq:0};
        const source=readState();
        if(source)current.previous=JSON.stringify(snapshot(source),(_,v)=>v instanceof Map||v instanceof Set?[...v]:v);
        report('已恢复本机历史 · 未重新识别');close();
      }catch(e){if(valid())info.textContent='无法恢复这条记录，请检查浏览器中的图片数据。'}
      finally{busy=false}
    };
    if(navigator.storage?.persisted&&navigator.storage.persist){
      navigator.storage.persisted().then(yes=>{
        if(!valid())return;
        keep.hidden=yes;
        if(yes)disk.textContent='已获持久存储权限。清除站点数据仍会删除记录。';
      }).catch(()=>{});
      keep.onclick=async()=>{
        keep.disabled=true;
        const ok=await navigator.storage.persist().catch(()=>false);
        keep.hidden=ok;keep.disabled=false;
        disk.textContent=ok?'已获持久存储权限。清除站点数据仍会删除记录。':'浏览器未授予额外保护。普通模式下关闭网页仍会保留记录。';
      };
    }
    try{await current?.pending;cards=await db.list();if(valid())paint()}
    catch(e){if(valid())info.textContent=archiveError(e)}
  }
  return {save,begin,detach,show,dispose:()=>db.close()};
}
