const valid=n=>typeof n==='string' && n.length>0 && n.length<=160 && !/[\s,\x00-\x1f]/.test(n);
  const names=s=>typeof s==='string'?s.split(' ').filter(valid):[];
  const fields='name,category,post_count,is_deprecated';
  const postFields='id,md5,tag_string_general,tag_string_character,tag_string_copyright,tag_string_artist,tag_string_meta';
  const usable=r=>valid(r?.name)&&!r.is_deprecated&&+r.post_count>0&&[0,1,3,4,5].includes(+r.category);
  const tag=r=>({name:r.name,type:+r.category,count:+r.post_count});
  const fail=code=>Object.assign(new Error(code),{code});
  const sleep=n=>new Promise(resolve=>setTimeout(resolve,n));
  function validate(q){
    if(!q || typeof q!=='object')return false;
    switch(q.mode){
      case 'ping':return true;
      case 'exact':return typeof q.hash==='string'&&/^[a-f0-9]{32}$/.test(q.hash);
      case 'post':return Number.isSafeInteger(q.id)&&q.id>0&&q.id<1e10;
      case 'search':return valid(q.term)&&q.term.length<=80&&!/[\\*%]/.test(q.term)&&[undefined,0,1,3,4,5].includes(q.category);
      case 'verify':return Array.isArray(q.names)&&q.names.length>0&&q.names.length<=40&&q.names.every(valid)&&new URLSearchParams({n:q.names.join(',')}).toString().length<1650;
      case 'similar':return Array.isArray(q.features)&&q.features.length===2&&q.features.every(n=>valid(n)&&/^[a-z0-9_]{2,60}$/.test(n));
      default:return false;
    }
  }
  function createClient({server=false,request=(...a)=>fetch(...a)}={}){
    let next=0,cooldown=0,active=0;
    const memory=new Map(),pending=new Map();
    async function query(endpoint,params){
      const url='https://danbooru.donmai.us/'+endpoint+'.json?'+new URLSearchParams(params);
      if(cooldown>Date.now())throw fail('rate');
      const old=memory.get(url);
      if(old?.expiry>Date.now() && endpoint!=='posts')return old.data;
      if(!server&&pending.has(url))return pending.get(url);
      if(pending.size>=16)throw fail('busy');
      const task=(async()=>{
        const start=Math.max(Date.now(),next);next=start+270;
        await sleep(start-Date.now());
        if(cooldown>Date.now())throw fail('rate');
        if(active>=5)throw fail('busy');
        active++;
        const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8000);
        try{
          const headers={Accept:'application/json'};
          if(server)headers['User-Agent']='TagLens/2.1 (https://taglens-anime.densetulip128.chatgpt.site)';
          const res=await request(url,{headers,signal:ctrl.signal,redirect:'error',...(!server?{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'}:{})});
          if([429,421].includes(res.status)){
            cooldown=Date.now()+Math.min(180,Math.max(5,Number(res.headers.get('Retry-After'))||30))*1000;
            throw fail('rate');
          }
          if(!res.ok)throw fail('http'+res.status);
          let raw;
          try{raw=await res.json()}catch{throw fail(ctrl.signal.aborted?'timeout':'format')}
          if(!Array.isArray(raw)||raw.some(row=>!row||typeof row!=='object'))throw fail('format');
          if(endpoint!=='posts'&&params.limit!==1&&raw.length){
            if(memory.size>=300)memory.delete(memory.keys().next().value);
            memory.set(url,{expiry:Date.now()+5*60*1000,data:raw});
          }
          return raw;
        }catch(e){throw ctrl.signal.aborted?fail('timeout'):e?.code&&typeof e.code==='string'?e:fail('network')}
        finally{clearTimeout(timer);active--}
      })();
      if(!server)pending.set(url,task);
      try{return await task}finally{pending.delete(url)}
    }
    async function execute(q){
      if(q.mode==='ping'){
        const rows=await query('tags',{'search[name]':'1girl',limit:1,only:fields});
        if(!rows.some(r=>usable(r)&&r.name==='1girl'))throw fail('format');
        return {};
      }
      if(q.mode==='exact'||q.mode==='post'){
        const byHash=q.mode==='exact';
        const rows=await query('posts',{tags:byHash?'md5:'+q.hash:'id:'+q.id,limit:1,only:postFields});
        const post=rows.find(r=>Number.isSafeInteger(r.id)&&(byHash?r.md5===q.hash:r.id===q.id));
        if(rows.length&&(!post||typeof post.tag_string_general!=='string'))throw fail('mismatch');
        if(!post)return {hit:null};
        return {hit:{id:post.id,characters:names(post.tag_string_character),artists:names(post.tag_string_artist),
          series:names(post.tag_string_copyright),general:names(post.tag_string_general),meta:names(post.tag_string_meta)}};
      }
      if(q.mode==='similar'){
        const rows=await query('posts',{tags:q.features.join(' '),limit:50,only:'tag_string_general,tag_string_character,tag_string_copyright'});
        return {posts:rows.flatMap(r=>{
          const general=names(r.tag_string_general),characters=names(r.tag_string_character);
          return characters.length===1&&q.features.every(n=>general.includes(n))?[{general,characters,series:names(r.tag_string_copyright)}]:[];
        })};
      }
      if(q.mode==='search'){
        const term=q.term.toLowerCase();
        const params={'search[order]':'count',only:fields,limit:30};
        if(q.category!=null)params['search[category]']=q.category;
        const rows=await query('tags',{...params,'search[name_matches]':'*'+term+'*'});
        if(rows.length&&!rows.some(r=>valid(r.name)&&r.name.includes(term)))throw fail('mismatch');
        const match=r=>usable(r)&&(q.category==null||+r.category===q.category);
        let items=rows.filter(r=>match(r)&&r.name.includes(term)).map(tag);
        // A popular substring must not outrank the exact term, even on page 2.
        if(!items.some(i=>i.name===term)){
          const direct=await query('tags',{...params,'search[name]':term}).catch(()=>[]);
          items.unshift(...direct.filter(r=>match(r)&&r.name===term).map(tag));
          if(!items.some(i=>i.name===term)){
            const alias=await query('tag_aliases',{'search[antecedent_name]':term,'search[status]':'active',only:'antecedent_name,consequent_name,status',limit:5}).catch(()=>[]);
            const target=alias.find(r=>r.status==='active'&&r.antecedent_name===term&&valid(r.consequent_name))?.consequent_name;
            if(target){
              const data=await query('tags',{...params,'search[name]':target}).catch(()=>[]);
              const row=data.find(r=>match(r)&&r.name===target);
              if(row)items=[{...tag(row),alias:term},...items.filter(i=>i.name!==target)];
            }
          }
        }
        // Artist aliases (including non-Latin names) are distinct from tag
        // redirects. Confirm every candidate against active category-1 tags.
        if(q.category===1&&!items.some(t=>t.name===term)&&!term.includes('/')){
          const aliases=await query('artists',{'search[any_name_matches]':'*'+term+'*',
            only:'name,other_names,is_deleted,is_banned',limit:16}).catch(()=>[]);
          const found=new Map();
          for(const a of aliases){
            if(!valid(a.name)||a.is_deleted||a.is_banned||!Array.isArray(a.other_names))continue;
            const alias=a.other_names.find(n=>typeof n==='string'&&n.length<=120&&n.normalize('NFKC').toLowerCase().replace(/\s+/g,'_').includes(term));
            if(alias&&!items.some(t=>t.name===a.name))found.set(a.name,alias);
          }
          const list=[...found.keys()].slice(0,10);
          if(list.length){
            const verified=await query('tags',{...params,'search[name_comma]':list.join(',')}).catch(()=>[]);
            items.push(...verified.filter(r=>match(r)&&list.includes(r.name)).map(r=>({...tag(r),alias:found.get(r.name)})));
          }
        }
        return {items:items.sort((a,b)=>Number(b.name===term)-Number(a.name===term))};
      }
      const wanted=new Set(q.names);
      let rows;
      try{
        rows=await query('tags',{[wanted.size===1?'search[name]':'search[name_comma]']:[...wanted].join(','),limit:100,only:fields});
      }catch(e){
        if(wanted.size===1||!['http400','http422'].includes(e.code))throw e;
      }
      if(wanted.size>1&&(!rows||rows.some(r=>!wanted.has(r.name)))){
        const params=new URLSearchParams({limit:'100',only:fields});
        for(const name of wanted)params.append('search[name][]',name);
        rows=await query('tags',params);
      }
      // Guard against a server that ignores an unsupported search parameter.
      if(rows.some(r=>!wanted.has(r.name)))throw fail('mismatch');
      return {items:rows.filter(usable).map(tag)};
    }
    return async q=>{
      if(!validate(q))return {ok:false,error:'input'};
      try{return {ok:true,via:server?'server':'browser',...await execute(q)}}
      catch(e){return {ok:false,error:typeof e.code==='string'?e.code:'network',via:server?'server':'browser'}}
    };
  }
  // Import untrusted user-supplied metadata as plain tags, never as live verification.
  function importMetadata(text){
    if(!text||text.length>1500000)throw Error('size');
    const data=JSON.parse(text),post=Array.isArray(data)&&data.length===1?data[0]:data;
    if(!post||typeof post!=='object'||Array.isArray(post))throw Error('format');
    const list=[],known=new Set();
    const append=(raw,type)=>{
      if(typeof raw!=='string')return;
      for(const name of raw.trim().split(/\s+/)){
        if(valid(name)&&!known.has(name)&&!/[<>]/.test(name)){
          known.add(name);list.push({name,...(type==null?{}:{type})});
        }
      }
    };
    for(const [key,type] of [['character',4],['copyright',3],['general',0],['artist',1],['meta',5]])append(post['tag_string_'+key],type);
    if(!list.length)append(post.tag_string);
    if(!list.length||list.length>2000)throw Error('format');
    return list;
  }
  const api={validate,createClient,importMetadata};
export default api;
